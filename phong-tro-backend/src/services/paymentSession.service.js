const { randomUUID } = require("node:crypto");
const { Op, Transaction } = require("sequelize");
const sequelize = require("../config/database");
const { PhienThanhToan, ThanhToan, HopDong, PhongTro, CanTro, ChuTro } = require("../models");
const { sessionTtl } = require("../config/paymentSimulator");
const { writeAuditLog } = require("./auditLog.service");
const { notFoundError } = require("./ownership.service");

const fail = (status, code, message) => Object.assign(new Error(message), { status, code });
const validId = (id) => typeof id === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
function cents(input) {
  if (!["number", "string"].includes(typeof input) || !/^\d+(?:\.\d{1,2})?$/.test(String(input))) return null;
  const [whole, fraction = ""] = String(input).split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(result) && result > 0 ? result : null;
}
const tx = (work) => sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, work);
const dto = (row) => ({
  id: row.ma_phien, billId: row.ma_thanh_toan, amount: row.so_tien, status: row.trang_thai, expiresAt: row.het_han_luc,
  reference: row.ma_tham_chieu, late: Boolean(row.den_tre), paymentId: row.ma_giao_dich || null,
  contractId: row.ma_hop_dong, postLiquidation: row.bill?.loai_thanh_toan === "SAU_THANH_LY",
});

async function contractOwner(contractId, transaction) {
  const contract = await HopDong.findByPk(contractId, { transaction, include: [{
    model: PhongTro, as: "phongTro", include: [{
      model: CanTro, as: "canTro", include: [{ model: ChuTro, as: "chuTro", attributes: ["ma_tai_khoan"] }],
    }],
  }] });
  return { contract, buildingId: contract?.phongTro?.ma_can, ownerId: contract?.phongTro?.canTro?.chuTro?.ma_tai_khoan };
}

function requireTenantBill(user, bill, contract) {
  if (user.vai_tro !== "KHACH_THUE") throw fail(403, "FORBIDDEN", "Chỉ khách thuê được mở phiên.");
  if (!bill || !contract || contract.ma_khach_thue !== user.ma_khach_thue) throw notFoundError();
  if (bill.loai_thanh_toan === "SAU_THANH_LY" && contract.trang_thai === "DA_THANH_LY") return;
  if (user.settledReadOnly || !bill.da_gui || bill.loai_thanh_toan !== "DINH_KY") {
    throw fail(409, "BILL_NOT_PAYABLE", "Phiếu chưa đủ điều kiện thanh toán.");
  }
}

async function updateSession(row, values, now, transaction) {
  return row.update({ ...values, cap_nhat_luc: now }, { transaction });
}

async function expireOne(row, now, transaction, actorId) {
  if (row.trang_thai !== "PENDING" || row.het_han_luc > now) return false;
  const { ownerId } = actorId ? {} : await contractOwner(row.ma_hop_dong, transaction);
  await updateSession(row, { trang_thai: "EXPIRED", dang_cho: null }, now, transaction);
  await writeAuditLog({ transaction, actorId: actorId || ownerId, action: "PAYMENT_SESSION_EXPIRED",
    entityType: "PhienThanhToan", entityId: row.ma_phien, after: { status: "EXPIRED" } });
  return true;
}

async function create(user, billId, input, now = new Date()) {
  if (!validId(billId)) throw notFoundError();
  const amount = cents(input);
  if (!amount) throw fail(422, "INVALID_PAYMENT_AMOUNT", "Nhập số tiền dương với tối đa hai chữ số thập phân.");
  return tx(async (transaction) => {
    const bill = await ThanhToan.findByPk(billId, { transaction, lock: transaction.LOCK.UPDATE });
    const contract = bill && await HopDong.findByPk(bill.ma_hop_dong, { transaction });
    requireTenantBill(user, bill, contract);
    if (amount > (cents(bill.so_tien_con_no) || 0)) throw fail(422, "PAYMENT_AMOUNT_EXCEEDS_DEBT", "Số tiền vượt dư nợ hiện tại.");
    const pending = await PhienThanhToan.findOne({ where: { ma_thanh_toan: billId, dang_cho: 1 }, transaction, lock: transaction.LOCK.UPDATE });
    if (pending && !await expireOne(pending, now, transaction, user.ma_tai_khoan)) {
      throw Object.assign(fail(409, "PAYMENT_SESSION_ALREADY_PENDING", "Phiếu đã có phiên đang chờ."), { details: { sessionId: pending.ma_phien } });
    }
    const row = await PhienThanhToan.create({
      ma_thanh_toan: billId, ma_hop_dong: contract.ma_hop_dong, ma_khach_thue: user.ma_khach_thue, so_tien: amount / 100,
      trang_thai: "PENDING", dang_cho: 1, het_han_luc: new Date(now.getTime() + sessionTtl() * 60000),
      ma_tham_chieu: randomUUID(), tao_luc: now, cap_nhat_luc: now,
    }, { transaction });
    await writeAuditLog({ transaction, actorId: user.ma_tai_khoan, action: "PAYMENT_SESSION_CREATED",
      entityType: "PhienThanhToan", entityId: row.ma_phien, after: dto(row) });
    return dto(row);
  });
}

async function getTenantSession(user, sessionId) {
  if (!validId(sessionId)) throw notFoundError();
  const row = await PhienThanhToan.findOne({ where: { ma_phien: sessionId, ma_khach_thue: user.ma_khach_thue },
    include: [{ model: ThanhToan, as: "bill" }, { model: HopDong, as: "contract" }] });
  if (!row) throw notFoundError();
  requireTenantBill(user, row.bill, row.contract);
  return row;
}

async function expireDue(now = new Date()) {
  const result = await PhienThanhToan.findAll({
    where: { trang_thai: "PENDING", het_han_luc: { [Op.lte]: now } },
    attributes: ["ma_phien"], limit: 100, order: [["het_han_luc", "ASC"], ["ma_phien", "ASC"]],
  });
  let expired = 0;
  for (const { ma_phien } of result) {
    if (await tx(async (transaction) => {
      const session = await PhienThanhToan.findByPk(ma_phien, { transaction, lock: transaction.LOCK.UPDATE });
      return session && await expireOne(session, now, transaction);
    })) expired += 1;
  }
  return expired;
}

module.exports = { cents, validId, fail, tx, dto, contractOwner, updateSession, create, getTenantSession, expireDue };
