const crypto = require("crypto");
const { Transaction } = require("sequelize");
const sequelize = require("../config/database");
const { ThanhToan, GiaoDichThanhToan, KhoanThu, HopDong, PhongTro, KhachThue, TienThuaThanhToan, AuditLog } = require("../models");
const billService = require("./khoanPhaiThu.service");
const { writeAuditLog } = require("./auditLog.service");
const { buildSnapshot } = require("./receiptSnapshot.service");
const { assertOwned, notFoundError } = require("./ownership.service");
const { businessDate } = require("../utils/businessDate.util");
const { assertPeriodOpen } = require("./periodLock.service");
const ownerUser = (actorId) => ({ vai_tro: "CHU_TRO", ma_tai_khoan: actorId });

const fail = (status, message, code) => Object.assign(new Error(message), { status, code });
function deterministicUuid(value) { const hex = crypto.createHash("sha256").update(value).digest("hex").slice(0, 32).split(""); hex[12] = "4"; hex[16] = ((parseInt(hex[16], 16) & 3) | 8).toString(16); return `${hex.slice(0, 8).join("")}-${hex.slice(8, 12).join("")}-${hex.slice(12, 16).join("")}-${hex.slice(16, 20).join("")}-${hex.slice(20).join("")}`; }

async function recordConfirmedCash({ bill, amount, payment, paymentId, buildingId, recordedAt, note, replacesPaymentId, source = "THU_TIEN" }, transaction) {
  const receiptDate = businessDate(recordedAt);
  if (amount > 0 || source === "CONG_THANH_TOAN") await assertPeriodOpen(buildingId, receiptDate, transaction);
  const values = { so_tien: amount, trang_thai_xac_nhan: "DA_XAC_NHAN", thoi_diem_xac_nhan: new Date() };
  if (payment) await payment.update(values, { transaction });
  else payment = await GiaoDichThanhToan.create({
    ...values, ma_giao_dich: paymentId, ma_thanh_toan: bill.ma_thanh_toan,
    thoi_diem_ghi_nhan: recordedAt, nguon_thanh_toan: source,
    ...(replacesPaymentId ? { ma_giao_dich_goc: replacesPaymentId } : {}),
  }, { transaction });
  if (amount > 0) await KhoanThu.create({
    loai_khoan_thu: "THANH_TOAN", so_tien: amount, ngay_ghi_nhan: receiptDate,
    ghi_chu: note, trang_thai_ghi_nhan: "HIEU_LUC", ma_giao_dich_thanh_toan: payment.ma_giao_dich,
    ma_can: buildingId, ...await buildSnapshot(bill, amount, transaction),
  }, { transaction });
  await billService.updateBillStatus(bill.ma_thanh_toan, transaction);
  return payment;
}

async function lockPaymentForOwner(paymentId, actorId, transaction) {
  const reference = await GiaoDichThanhToan.findByPk(paymentId, { attributes: ["ma_thanh_toan"], transaction });
  if (!reference) throw notFoundError();
  const bill = await ThanhToan.findByPk(reference.ma_thanh_toan, {
    transaction, lock: transaction.LOCK.UPDATE,
  });
  const payment = await GiaoDichThanhToan.findByPk(paymentId, { transaction, lock: transaction.LOCK.UPDATE });
  await assertOwned(ownerUser(actorId), "payment", paymentId, { transaction });
  if (!bill || !payment) throw notFoundError();
  return { bill, payment };
}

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
    if (!(bill.loai_thanh_toan === "DINH_KY" && bill.da_gui)
      && !(bill.loai_thanh_toan === "SAU_THANH_LY" && contract.trang_thai === "DA_THANH_LY")) {
      throw fail(409, "Chỉ xác nhận minh chứng cho phiếu định kỳ đã gửi hoặc nợ sau thanh lý", "BILL_NOT_SENT");
    }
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

async function reject(paymentId, reason, actorId) {
  const note = typeof reason === "string" ? reason.trim() : "";
  if (!note || note.length > 1000) throw fail(422, "Cần lý do từ chối tối đa 1000 ký tự", "INVALID_PAYMENT_REJECTION_REASON");
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (transaction) => {
    const { payment } = await lockPaymentForOwner(paymentId, actorId, transaction);
    if (payment.trang_thai_xac_nhan !== "CHO_XAC_NHAN") throw fail(409, "Chỉ từ chối minh chứng đang chờ xác nhận", "PAYMENT_NOT_PENDING");
    await payment.update({ trang_thai_xac_nhan: "TU_CHOI" }, { transaction });
    await writeAuditLog({ transaction, actorId, action: "PAYMENT_REJECTED", entityType: "GiaoDichThanhToan", entityId: paymentId,
      before: { status: "CHO_XAC_NHAN" }, after: { status: "TU_CHOI" }, reason: note });
    return payment;
  });
}

async function replace(paymentId, { amount, reason }, actorId) {
  const note = typeof reason === "string" ? reason.trim() : "";
  if (!Number.isSafeInteger(amount) || amount <= 0 || !note || note.length > 1000) {
    throw fail(422, "Cần số tiền hợp lệ và lý do thay thế tối đa 1000 ký tự", "INVALID_PAYMENT_REPLACEMENT");
  }
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (transaction) => {
    const { bill, payment } = await lockPaymentForOwner(paymentId, actorId, transaction);
    if (payment.trang_thai_xac_nhan !== "DA_HUY" || payment.nguon_thanh_toan !== "THU_TIEN") {
      throw fail(409, "Chỉ được tạo lại giao dịch thu tiền đã hủy", "PAYMENT_NOT_CANCELLED");
    }
    const appliedCredit = await AuditLog.findOne({ where: { action: "PAYMENT_SURPLUS_APPLIED", entity_id: paymentId }, transaction });
    if (appliedCredit) throw fail(409, "Khoản bù đã đảo cần được xử lý lại từ tiền thừa", "PAYMENT_SURPLUS_REPLACEMENT_FORBIDDEN");
    const existing = await GiaoDichThanhToan.findOne({ where: { ma_giao_dich_goc: paymentId }, transaction });
    if (existing) throw fail(409, "Giao dịch đã có bản thay thế", "PAYMENT_REPLACEMENT_EXISTS");
    if (amount > Number(bill.so_tien_con_no)) throw fail(409, "Số tiền thu vượt quá số còn thiếu", "PAYMENT_EXCEEDS_OUTSTANDING");
    const contract = await HopDong.findByPk(bill.ma_hop_dong, { include: [{ model: PhongTro, as: "phongTro" }], transaction });
    const replacement = await recordConfirmedCash({ bill, amount, replacesPaymentId: paymentId,
      buildingId: contract.phongTro.ma_can, recordedAt: new Date(), note }, transaction);
    await writeAuditLog({ transaction, actorId, action: "PAYMENT_REPLACED", entityType: "GiaoDichThanhToan",
      entityId: replacement.ma_giao_dich, before: { paymentId, status: "DA_HUY" }, after: { amount, billId: bill.ma_thanh_toan }, reason: note });
    return replacement;
  });
}

async function resolveSurplus(paymentId, { action, billId, reason }, actorId) {
  const actions = { apply: "DA_BU", refund: "DA_HOAN", reject: "TU_CHOI" };
  const note = typeof reason === "string" ? reason.trim() : "";
  if (!Object.hasOwn(actions, action) || !note || note.length > 1000 || (action === "apply" && !billId)) {
    throw fail(422, "Chọn cách xử lý và nhập lý do tối đa 1000 ký tự", "INVALID_SURPLUS_RESOLUTION");
  }
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (transaction) => {
    const user = ownerUser(actorId);
    const source = await assertOwned(user, "payment", paymentId, { transaction });
    let target;
    if (action === "apply") {
      target = await ThanhToan.findByPk(billId, { transaction, lock: transaction.LOCK.UPDATE });
      await assertOwned(user, "bill", billId, { transaction });
      if (!target) throw notFoundError();
    }
    const surplus = await TienThuaThanhToan.findOne({ where: { ma_giao_dich_nguon: paymentId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!surplus) throw notFoundError();
    if (surplus.trang_thai !== "CHO_DOI_SOAT") throw fail(409, "Tiền thừa đã được xử lý", "SURPLUS_ALREADY_RESOLVED");
    let appliedPayment;
    if (target) {
      const sourceBill = await ThanhToan.findByPk(source.ma_thanh_toan, { transaction });
      const [sourceContract, targetContract] = await Promise.all([
        HopDong.findByPk(sourceBill.ma_hop_dong, { transaction }),
        HopDong.findByPk(target.ma_hop_dong, { include: [{ model: PhongTro, as: "phongTro" }], transaction }),
      ]);
      const period = (bill) => Number(bill.nam) * 12 + Number(bill.thang);
      if (sourceContract.ma_khach_thue !== targetContract.ma_khach_thue || period(target) <= period(sourceBill)
        || Number(surplus.so_tien) > Number(target.so_tien_con_no) || target.loai_thanh_toan !== "DINH_KY" || !target.da_gui) {
        throw fail(409, "Cần chọn phiếu kỳ sau đã gửi của cùng khách và còn đủ số nợ", "SURPLUS_BILL_NOT_ELIGIBLE");
      }
      appliedPayment = await recordConfirmedCash({ bill: target, amount: Number(surplus.so_tien),
        buildingId: targetContract.phongTro.ma_can, recordedAt: new Date(), note }, transaction);
      await writeAuditLog({ transaction, actorId, action: "PAYMENT_SURPLUS_APPLIED", entityType: "GiaoDichThanhToan",
        entityId: appliedPayment.ma_giao_dich, after: { surplusId: surplus.ma_tien_thua, billId, amount: Number(surplus.so_tien) }, reason: note });
    }
    await surplus.update({ trang_thai: actions[action], ma_giao_dich_bu: appliedPayment?.ma_giao_dich || null,
      nguoi_xu_ly_id: actorId, thoi_diem_xu_ly: new Date(), ly_do: note }, { transaction });
    await writeAuditLog({ transaction, actorId, action: "PAYMENT_SURPLUS_RESOLVED", entityType: "TienThuaThanhToan",
      entityId: surplus.ma_tien_thua, before: { status: "CHO_DOI_SOAT" },
      after: { status: actions[action], appliedPaymentId: appliedPayment?.ma_giao_dich || null }, reason: note });
    return surplus;
  });
}

async function recordRemaining(bill, key, actorId, transaction, now = new Date()) {
  if (bill.loai_thanh_toan === "DINH_KY" && !bill.da_gui) throw fail(409, "Phiếu Nháp chưa thể ghi nhận thu", "BILL_NOT_SENT");
  if (bill.loai_thanh_toan === "SAU_THANH_LY" || Number(bill.so_tien_con_no) <= 0) return null;
  const id = deterministicUuid(`mark-paid:${key}:${bill.ma_thanh_toan}`);
  const existing = await GiaoDichThanhToan.findByPk(id, { transaction }); if (existing) return existing;
  const amount = Number(bill.so_tien_con_no);
  const contract = await HopDong.findByPk(bill.ma_hop_dong, { include: [{ model: PhongTro, as: "phongTro" }], transaction });
  const payment = await recordConfirmedCash({ bill, amount, paymentId: id, recordedAt: now,
    buildingId: contract.phongTro.ma_can, note: "Đánh dấu đã đóng" }, transaction);
  await writeAuditLog({ transaction, actorId, action: "BILL_MARKED_PAID", entityType: "ThanhToan", entityId: bill.ma_thanh_toan, after: { paymentId: id, amount } });
  return payment;
}
async function markPaid(billId, key, actorId) {
  if (!key) throw fail(400, "Thiếu Idempotency-Key", "IDEMPOTENCY_KEY_REQUIRED");
  return sequelize.transaction(async (transaction) => { const bill = await ThanhToan.findByPk(billId, { transaction, lock: transaction.LOCK.UPDATE }); await assertOwned(ownerUser(actorId), "bill", billId, { transaction }); if (bill.loai_thanh_toan === "SAU_THANH_LY") throw fail(409, "Không dùng Đã đóng cho nợ sau thanh lý", "POST_LIQUIDATION_NOT_SUPPORTED"); return { payment: await recordRemaining(bill, key, actorId, transaction), bill: await billService.updateBillStatus(billId, transaction) }; });
}
async function markAllPaid({ buildingId, period, key, actorId, failAfter }) {
  if (!key) throw fail(400, "Thiếu Idempotency-Key", "IDEMPOTENCY_KEY_REQUIRED");
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period || ""); if (!buildingId || !match) throw fail(422, "Căn và kỳ YYYY-MM là bắt buộc", "INVALID_MARK_ALL_SCOPE");
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (transaction) => {
    await assertOwned(ownerUser(actorId), "building", buildingId, { transaction });
    const bills = await ThanhToan.findAll({ where: { nam: Number(match[1]), thang: Number(match[2]), loai_thanh_toan: "DINH_KY", da_gui: true }, include: [{ model: HopDong, as: "hopDong", required: true, include: [{ model: PhongTro, as: "phongTro", required: true, where: { ma_can: buildingId } }] }], transaction, lock: transaction.LOCK.UPDATE, order: [["ma_thanh_toan", "ASC"]] });
    const payments = []; for (const bill of bills) { const row = await recordRemaining(bill, key, actorId, transaction); if (row) payments.push(row); if (failAfter && payments.length >= failAfter) throw fail(500, "Lỗi mô phỏng giữa giao dịch", "INJECTED_FAILURE"); }
    return { processed: payments.length, payments };
  });
}
async function cancel(paymentId, reason, actorId) {
  reason = typeof reason === "string" ? reason.trim() : "";
  if (!reason) throw fail(422, "Lý do hủy là bắt buộc", "PAYMENT_CANCEL_REASON_REQUIRED");
  if (reason.length > 1000) throw fail(422, "Lý do hủy tối đa 1000 ký tự", "INVALID_PAYMENT_CANCEL_REASON");
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (transaction) => {
    const { payment } = await lockPaymentForOwner(paymentId, actorId, transaction);
    if (payment.nguon_thanh_toan === "CONG_THANH_TOAN") throw fail(409, "Đối soát giao dịch trực tuyến trước khi điều chỉnh.", "ONLINE_PAYMENT_CANNOT_CANCEL");
    if (payment.nguon_thanh_toan !== "THU_TIEN") throw fail(409, "Không được hủy khoản khấu trừ cọc", "DEPOSIT_OFFSET_CANNOT_CANCEL");
    if (payment.trang_thai_xac_nhan === "DA_HUY") throw fail(409, "Lần thu đã bị hủy", "PAYMENT_ALREADY_CANCELLED");
    if (payment.trang_thai_xac_nhan !== "DA_XAC_NHAN") throw fail(409, "Chỉ được hủy lần thu đã xác nhận", "PAYMENT_NOT_CONFIRMED");
    const receipt = await KhoanThu.findOne({ where: { ma_giao_dich_thanh_toan: paymentId }, transaction, lock: transaction.LOCK.UPDATE }); const now = new Date();
    if (receipt?.trang_thai_ghi_nhan === "HIEU_LUC") await assertPeriodOpen(receipt.ma_can, receipt.ngay_ghi_nhan, transaction);
    await payment.update({ trang_thai_xac_nhan: "DA_HUY", ly_do_huy: reason, ngay_huy: now, nguoi_huy_id: actorId }, { transaction });
    if (receipt?.trang_thai_ghi_nhan === "HIEU_LUC") await receipt.update({ trang_thai_ghi_nhan: "DA_HUY", ly_do_huy: reason, ngay_huy: now }, { transaction });
    const appliedSurplus = await TienThuaThanhToan.findOne({ where: { ma_giao_dich_bu: paymentId }, transaction, lock: transaction.LOCK.UPDATE });
    if (appliedSurplus) {
      await appliedSurplus.update({ trang_thai: "CHO_DOI_SOAT", ma_giao_dich_bu: null,
        nguoi_xu_ly_id: null, thoi_diem_xu_ly: null, ly_do: null }, { transaction });
      await writeAuditLog({ transaction, actorId, action: "PAYMENT_SURPLUS_REOPENED", entityType: "TienThuaThanhToan",
        entityId: appliedSurplus.ma_tien_thua, before: { status: "DA_BU", paymentId }, after: { status: "CHO_DOI_SOAT" }, reason });
    }
    const bill = await billService.updateBillStatus(payment.ma_thanh_toan, transaction);
    await writeAuditLog({ transaction, actorId, action: "PAYMENT_CANCELLED", entityType: "GiaoDichThanhToan", entityId: paymentId, before: { amount: Number(payment.so_tien) }, after: { billRemaining: Number(bill.so_tien_con_no) }, reason });
    return { payment, bill };
  });
}
module.exports = { deterministicUuid, recordConfirmedCash, confirm, reject, replace, resolveSurplus, markPaid, markAllPaid, cancel };
