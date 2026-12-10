const sequelize = require("../config/database");
const { CanTro, KhoaKy } = require("../models");
const { businessMonth } = require("../utils/businessDate.util");
const { assertOwned } = require("./ownership.service");
const { writeAuditLog } = require("./auditLog.service");

const fail = (status, code, message) => Object.assign(new Error(message), { status, code });
const validPeriod = (period) => typeof period === "string" && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(period);

async function lockBuilding(buildingId, transaction) {
  return CanTro.findByPk(buildingId, { attributes: ["ma_can"], transaction, lock: transaction.LOCK.UPDATE });
}

async function assertPeriodOpen(buildingId, date, transaction) {
  if (!buildingId || !date) return;
  const period = validPeriod(date) ? date : businessMonth(date);
  await lockBuilding(buildingId, transaction);
  const row = await KhoaKy.findOne({ where: { ma_can: buildingId, ky: period }, transaction, lock: transaction.LOCK.UPDATE });
  if (row?.trang_thai === "DA_KHOA") {
    throw Object.assign(fail(409, "PERIOD_LOCKED", `Kỳ ${period} đã khóa. Mở khóa kỳ trong Tài chính để ghi hoặc điều chỉnh.`), { details: { buildingId, period } });
  }
}

function rowPeriod(row) {
  return `${row.nam}-${String(row.thang).padStart(2, "0")}`;
}

function readingPeriod(row) {
  return row.loai_chi_so === "DINH_KY" ? rowPeriod(row) : businessMonth(row.ngay_ghi_nhan);
}

async function setLocked(user, buildingId, period, locked, reason, now = new Date()) {
  if (!validPeriod(period)) throw fail(422, "INVALID_PERIOD", "Kỳ phải có định dạng YYYY-MM");
  if (locked && period >= businessMonth(now)) throw fail(409, "PERIOD_NOT_ENDED", "Chỉ khóa kỳ đã kết thúc theo giờ Việt Nam");
  const note = typeof reason === "string" ? reason.trim() : "";
  if (!locked && (note.length < 10 || note.length > 1000)) throw fail(422, "UNLOCK_REASON_REQUIRED", "Nhập lý do mở khóa từ 10 đến 1000 ký tự");
  return sequelize.transaction(async (transaction) => {
    await assertOwned(user, "building", buildingId, { transaction });
    await lockBuilding(buildingId, transaction);
    let row = await KhoaKy.findOne({ where: { ma_can: buildingId, ky: period }, transaction, lock: transaction.LOCK.UPDATE });
    if (locked && row?.trang_thai === "DA_KHOA") return row;
    if (!locked && row?.trang_thai !== "DA_KHOA") throw fail(409, "PERIOD_NOT_LOCKED", "Kỳ chưa được khóa");
    const before = row?.get({ plain: true });
    const actorId = user.ma_tai_khoan;
    const values = locked
      ? { trang_thai: "DA_KHOA", nguoi_khoa_id: actorId, thoi_diem_khoa: now, nguoi_mo_id: null, thoi_diem_mo: null, ly_do_mo: null }
      : { trang_thai: "DA_MO", nguoi_mo_id: actorId, thoi_diem_mo: now, ly_do_mo: note };
    row = row ? await row.update(values, { transaction }) : await KhoaKy.create({ ma_can: buildingId, ky: period, ...values }, { transaction });
    await writeAuditLog({ transaction, actorId, action: locked ? "PERIOD_LOCKED" : "PERIOD_UNLOCKED", entityType: "KhoaKy",
      entityId: row.ma_khoa_ky, before, after: row, reason: locked ? undefined : note });
    return row;
  });
}

module.exports = { validPeriod, rowPeriod, readingPeriod, assertPeriodOpen, setLocked };
