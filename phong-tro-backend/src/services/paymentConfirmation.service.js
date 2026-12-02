const sequelize = require("../config/database");
const { ThanhToan, GiaoDichThanhToan, KhoanThu, HopDong, PhongTro, KhachThue } = require("../models");
const billService = require("./khoanPhaiThu.service");
const { writeAuditLog } = require("./auditLog.service");
const { buildSnapshot } = require("./receiptSnapshot.service");
const { assertOwned, notFoundError } = require("./ownership.service");

async function confirm(id, actorId) {
  return sequelize.transaction(async (transaction) => {
    const payment = await GiaoDichThanhToan.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!payment) throw notFoundError();
    // Lock the bill before any snapshot read so concurrent collections are
    // visible to updateBillStatus under MySQL REPEATABLE READ.
    const bill = await ThanhToan.findByPk(payment.ma_thanh_toan, {
      include: [{ model: HopDong, as: "hopDong", include: [{ model: PhongTro, as: "phongTro" }, { model: KhachThue, as: "khachThue" }] }],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    await assertOwned({ vai_tro: "CHU_TRO", ma_tai_khoan: actorId }, "payment", id, { transaction });
    if (!bill) throw { status: 404, code: "BILL_NOT_FOUND", message: "Khoản phải thu không tồn tại" };
    if (payment.trang_thai_xac_nhan === "DA_HUY") {
      throw { status: 409, code: "PAYMENT_CANCELLED", message: "Không thể xác nhận giao dịch đã hủy" };
    }
    if (payment.trang_thai_xac_nhan !== "CHO_XAC_NHAN") {
      throw { status: 409, code: "PAYMENT_NOT_PENDING", message: "Chỉ minh chứng chờ xác nhận mới được duyệt" };
    }
    if (payment.nguon_thanh_toan !== "THU_TIEN") {
      throw { status: 409, code: "INVALID_PAYMENT_SOURCE", message: "Chỉ xác nhận giao dịch thu tiền" };
    }
    if (bill.loai_thanh_toan !== "DINH_KY" || !bill.da_gui) throw { status: 409, code: "BILL_NOT_SENT", message: "Chỉ xác nhận minh chứng cho phiếu định kỳ đã gửi" };
    const amount = Number(payment.so_tien);
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw { status: 422, code: "INVALID_PAYMENT_AMOUNT", message: "Số tiền minh chứng phải là số nguyên dương" };
    }
    if (!["CHUA_THANH_TOAN", "THANH_TOAN_MOT_PHAN"].includes(bill.trang_thai) || amount > Number(bill.so_tien_con_no)) {
      throw { status: 409, code: "PAYMENT_EXCEEDS_OUTSTANDING", message: "Số tiền minh chứng vượt số còn phải thanh toán" };
    }
    if (await KhoanThu.findOne({ where: { ma_giao_dich_thanh_toan: payment.ma_giao_dich }, transaction })) {
      throw { status: 409, code: "PAYMENT_RECEIPT_EXISTS", message: "Giao dịch đã có khoản thu" };
    }
    const now = new Date();
    await payment.update({ trang_thai_xac_nhan: "DA_XAC_NHAN", thoi_diem_xac_nhan: now }, { transaction });
    await KhoanThu.create({
      loai_khoan_thu: "THANH_TOAN",
      so_tien: amount,
      ngay_ghi_nhan: now,
      ghi_chu: "Xác nhận minh chứng thanh toán",
      trang_thai_ghi_nhan: "HIEU_LUC",
      ma_giao_dich_thanh_toan: payment.ma_giao_dich,
      ma_can: bill.hopDong.phongTro.ma_can,
      ...await buildSnapshot(bill, amount, transaction),
    }, { transaction });
    await billService.updateBillStatus(bill.ma_thanh_toan, transaction);
    await writeAuditLog({
      transaction, actorId, action: "PAYMENT_EVIDENCE_CONFIRMED", entityType: "GiaoDichThanhToan", entityId: payment.ma_giao_dich,
      after: { billId: bill.ma_thanh_toan, amount },
    });
    if (bill.hopDong.khachThue?.ma_tai_khoan) {
      await require("./notification.service").createIdempotent({
        ma_tai_khoan: bill.hopDong.khachThue.ma_tai_khoan,
        loai_thong_bao: "THANH_TOAN",
        noi_dung: `Minh chứng ${amount.toLocaleString("vi-VN")}đ đã được xác nhận`,
        thoi_diem_tao: new Date(),
        da_doc: false,
        khoa_su_kien: `THANH_TOAN_XAC_NHAN:${payment.ma_giao_dich}`,
      }, { transaction });
    }
    return payment;
  });
}

module.exports = { confirm };
