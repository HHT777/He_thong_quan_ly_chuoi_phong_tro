const { Op } = require("sequelize");
const Joi = require("joi");
const sequelize = require("../config/database");
const { ChiPhiNhaCungCap, KhoanChi, KhoaKy } = require("../models");
const { assertOwned, notFoundError } = require("./ownership.service");
const { writeAuditLog } = require("./auditLog.service");
const { parseDate } = require("./cashflowReport.service");
const { businessDate } = require("../utils/businessDate.util");
const { validPeriod, assertPeriodOpen } = require("./periodLock.service");

const fail = (status, code, message, details) => Object.assign(new Error(message), { status, code, details });
const expenseType = { DIEN: "DIEN_CHUNG", NUOC: "NUOC_CHUNG" };
const units = { DIEN: "kWh", NUOC: "m3" };
const validType = (type) => Object.hasOwn(units, type);
const numeric = (precision) => Joi.number().min(0).max(9999999999999).precision(precision).strict();
const date = Joi.string().custom((value, helpers) => {
  try { return parseDate(value, "Ngày"); } catch (_) { return helpers.error("any.invalid"); }
}).allow(null);
const fields = {
  nguon: Joi.string().valid("HOA_DON_NCC", "DONG_HO_TONG", "UOC_TINH").required(),
  luong: numeric(3).greater(0).allow(null), don_gia: numeric(2).allow(null), so_tien: numeric(2).required(),
  so_hoa_don: Joi.string().trim().max(100).allow(null, ""), ngay_hoa_don: date,
  trang_thai_tra: Joi.string().valid("CHUA_TRA", "DA_TRA").required(), ngay_tra: date,
  ghi_chu: Joi.string().trim().max(1000).allow(null, ""),
};
const decision = Joi.object({
  sameExpenseIds: Joi.array().items(Joi.string().guid()).unique().required(),
  differentExpenseIds: Joi.array().items(Joi.string().guid()).unique().required(),
  reason: Joi.string().trim().min(1).max(1000).required(),
});
const scope = (buildingId, ky, loai) => ({ ma_can: buildingId, ky, ...(loai ? { loai } : {}) });
const currentVersion = (rows) => rows.find((row) => row.ban_hien_hanh === 1);

function validateScope(period, type) {
  if (!validPeriod(period) || (type !== undefined && !validType(type))) throw fail(422, "INVALID_SUPPLIER_SCOPE", "Kỳ hoặc loại chi phí không hợp lệ");
}

function validateValues(input, type) {
  const { error, value } = Joi.object(fields).validate(input);
  if (error) throw fail(422, "INVALID_SUPPLIER_COST", error.details[0].message);
  if (value.nguon === "DONG_HO_TONG" && (value.luong == null || value.don_gia == null)) {
    throw fail(422, "SUPPLIER_METER_REQUIRED", "Nhập tiêu thụ và đơn giá đồng hồ tổng");
  }
  if (value.nguon === "UOC_TINH" && (value.ghi_chu?.length || 0) < 10) {
    throw fail(422, "SUPPLIER_ESTIMATE_NOTE_REQUIRED", "Mô tả cách ước tính từ 10 ký tự");
  }
  if (value.trang_thai_tra === "DA_TRA" ? (!value.ngay_tra || value.ngay_tra > businessDate()) : value.ngay_tra != null) {
    throw fail(422, "INVALID_SUPPLIER_PAID_DATE", "Ngày trả chỉ được ghi cho khoản đã trả và không ở tương lai");
  }
  return { ...value, don_vi: units[type] };
}

function view(row) {
  const result = row.get({ plain: true });
  const configured = Number(process.env.SUPPLIER_COST_VARIANCE_PERCENT ?? 10);
  const threshold = Number.isFinite(configured) && configured >= 0 ? configured : 10;
  const mismatch = result.luong != null && result.don_gia != null &&
    Math.abs(Number(result.luong) * Number(result.don_gia) - Number(result.so_tien)) > threshold * Number(result.so_tien) / 100;
  return { ...result, warnings: mismatch ? ["SUPPLIER_AMOUNT_DIFFERS_FROM_AVERAGE"] : [] };
}

async function candidateExpenses(buildingId, period, type, transaction) {
  const [year, month] = period.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return KhoanChi.findAll({
    where: { ma_can: buildingId, loai_khoan_chi: expenseType[type], trang_thai: "HIEU_LUC",
      ngay_phat_sinh: { [Op.between]: [`${period}-01`, `${period}-${lastDay}`] } },
    transaction, lock: transaction.LOCK.UPDATE, order: [["ma_khoan_chi", "ASC"]],
  });
}

function checkDuplicates(candidates, input) {
  const { error, value } = decision.validate(input);
  const ids = candidates.map((row) => row.ma_khoan_chi);
  const decisions = value && !error ? [...value.sameExpenseIds, ...value.differentExpenseIds] : [];
  if (ids.length !== decisions.length || !ids.every((id) => decisions.includes(id))) {
    throw fail(409, "SUPPLIER_POSSIBLE_DUPLICATES", "Xác nhận các khoản chi cùng căn và kỳ trước khi lưu",
      { expenses: candidates.map((row) => ({ id: row.ma_khoan_chi, amount: row.so_tien, date: row.ngay_phat_sinh, note: row.ghi_chu })) });
  }
  return value;
}

async function write(user, buildingId, period, type, action, body = {}) {
  validateScope(period, type);
  return sequelize.transaction(async (transaction) => {
    await assertOwned(user, "building", buildingId, { transaction });
    await assertPeriodOpen(buildingId, period, transaction);
    const where = scope(buildingId, period, type);
    const rows = await ChiPhiNhaCungCap.findAll({ where, transaction, lock: transaction.LOCK.UPDATE, order: [["phien_ban", "DESC"]] });
    const old = currentVersion(rows);
    if (action === "create" && old) throw fail(409, "SUPPLIER_COST_EXISTS", "Căn, kỳ và loại này đã có bản hiện hành");
    if (action !== "create" && !old) throw notFoundError();
    const before = old?.get({ plain: true });
    if (old?.ngay_tra) await assertPeriodOpen(buildingId, old.ngay_tra, transaction);
    const { reason, duplicateDecision, version, electricitySuggestion, ...input } = body;
    if (old && version !== old.phien_ban) throw fail(409, "SUPPLIER_VERSION_CHANGED", "Bản hiện hành đã thay đổi. Tải lại dữ liệu.");
    const note = typeof reason === "string" ? reason.trim() : "";
    if (["replace", "cancel"].includes(action) && (!note || note.length > 1000)) throw fail(422, "SUPPLIER_REASON_REQUIRED", "Nhập lý do tối đa 1000 ký tự");
    const actorId = user.ma_tai_khoan;
    if (action === "cancel") {
      await old.update({ trang_thai: "DA_HUY", ban_hien_hanh: null }, { transaction });
      await KhoanChi.update({ thay_the_boi: null }, { where: { thay_the_boi: old.ma_chi_phi }, transaction });
      await writeAuditLog({ transaction, actorId, action: "SUPPLIER_COST_CANCELLED", entityType: "ChiPhiNhaCungCap",
        entityId: old.ma_chi_phi, before, after: old, reason: note });
      return view(old);
    }
    const candidateValues = action === "pay" ? {
      ...Object.fromEntries(Object.keys(fields).map((key) => [key, old[key]])),
      so_tien: Number(old.so_tien), luong: old.luong == null ? null : Number(old.luong),
      don_gia: old.don_gia == null ? null : Number(old.don_gia), trang_thai_tra: "DA_TRA", ngay_tra: input.ngay_tra,
    } : input;
    const values = validateValues(candidateValues, type);
    if (values.ngay_tra) await assertPeriodOpen(buildingId, values.ngay_tra, transaction);
    const suggestion = electricitySuggestion === undefined ? null
      : await require("./electricitySuggestion.service").verifySuggestion(user, buildingId, period, type, action, electricitySuggestion, values, transaction);
    const expenses = await candidateExpenses(buildingId, period, type, transaction);
    const matches = expenses.length && action !== "pay" ? checkDuplicates(expenses, duplicateDecision) : null;
    const same = matches?.sameExpenseIds || (action === "pay" ? expenses.filter((item) => item.thay_the_boi === old.ma_chi_phi).map((item) => item.ma_khoan_chi) : []);
    if (old) await old.update({ ban_hien_hanh: null }, { transaction });
    const row = await ChiPhiNhaCungCap.create({ ...where, ...values, ban_hien_hanh: 1, trang_thai: "DA_XAC_NHAN",
      phien_ban: (rows[0]?.phien_ban || 0) + 1, nguoi_tao_id: actorId, thoi_diem_tao: new Date() }, { transaction });
    if (old) await KhoanChi.update({ thay_the_boi: null }, { where: { thay_the_boi: old.ma_chi_phi }, transaction });
    if (same.length) await KhoanChi.update({ thay_the_boi: row.ma_chi_phi }, { where: { ma_khoan_chi: same }, transaction });
    await writeAuditLog({ transaction, actorId, action: `SUPPLIER_COST_${{ create: "CREATED", replace: "VERSIONED", pay: "PAID" }[action]}`,
      entityType: "ChiPhiNhaCungCap", entityId: row.ma_chi_phi, before, after: {
        ...view(row), duplicateDecision: matches, ...(suggestion ? { electricitySuggestion: suggestion } : {}),
      },
      reason: note || matches?.reason });
    return view(row);
  });
}

async function list(user, buildingId, period, type) {
  validateScope(period, type);
  await assertOwned(user, "building", buildingId);
  const where = scope(buildingId, period, type);
  const [rows, lock] = await Promise.all([
    ChiPhiNhaCungCap.findAll({ where: type ? where : { ...where, ban_hien_hanh: 1 }, order: [["loai", "ASC"], ["phien_ban", "DESC"]] }),
    KhoaKy.findOne({ where: scope(buildingId, period) }),
  ]);
  return { costs: rows.map(view), lock, categories: expenseType };
}

module.exports = { list, write, currentVersion };
