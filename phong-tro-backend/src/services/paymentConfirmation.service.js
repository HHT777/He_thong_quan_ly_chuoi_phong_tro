const sequelize = require("../config/database");
const { Transaction } = require("sequelize");
const { KhoanThu, HopDong, PhongTro, KhachThue, TienThuaThanhToan } = require("../models");
const { writeAuditLog } = require("./auditLog.service");
const { lockPaymentForOwner, recordConfirmedCash } = require("./paymentLifecycle.service");

async function confirm(id, actorId) {
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (transaction) => {
    const { bill, payment } = await lockPaymentForOwner(id, actorId, transaction);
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
    if (await KhoanThu.findOne({ where: { ma_giao_dich_thanh_toan: payment.ma_giao_dich }, transaction })) {
      throw { status: 409, code: "PAYMENT_RECEIPT_EXISTS", message: "Giao dịch đã có khoản thu" };
    }
    const now = new Date();
    const contract = await HopDong.findByPk(bill.ma_hop_dong, {
      include: [{ model: PhongTro, as: "phongTro" }, { model: KhachThue, as: "khachThue" }], transaction,
    });
    const applied = Math.min(amount, Math.max(0, Number(bill.so_tien_con_no)));
    const surplus = Math.round((amount - applied) * 100) / 100;
    await recordConfirmedCash({ bill, payment, amount: applied, recordedAt: now,
      buildingId: contract.phongTro.ma_can, note: "Xác nhận minh chứng thanh toán" }, transaction);
    if (surplus > 0) await TienThuaThanhToan.create({ ma_giao_dich_nguon: payment.ma_giao_dich, so_tien: surplus }, { transaction });
    await writeAuditLog({
      transaction, actorId, action: "PAYMENT_EVIDENCE_CONFIRMED", entityType: "GiaoDichThanhToan", entityId: payment.ma_giao_dich,
      after: { billId: bill.ma_thanh_toan, amount, applied, surplus },
    });
    if (contract.khachThue?.ma_tai_khoan) {
      await require("./notification.service").createIdempotent({
        ma_tai_khoan: contract.khachThue.ma_tai_khoan,
        loai_thong_bao: "THANH_TOAN",
        noi_dung: `Minh chứng ${amount.toLocaleString("vi-VN")}đ đã được xác nhận${surplus > 0 ? `, có ${surplus.toLocaleString("vi-VN")}đ chờ đối soát` : ""}`,
        thoi_diem_tao: new Date(),
        da_doc: false,
        khoa_su_kien: `THANH_TOAN_XAC_NHAN:${payment.ma_giao_dich}`,
      }, { transaction });
    }
    return payment;
  });
}

module.exports = { confirm };
