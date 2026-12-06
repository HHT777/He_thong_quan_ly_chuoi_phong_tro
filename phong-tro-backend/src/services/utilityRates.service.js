const { Op } = require("sequelize");
const sequelize = require("../config/database");
const { HopDong, PhongTro, LichSuSuaHopDong, ChiSoDien, ThanhToan } = require("../models");
const { assertOwned } = require("./ownership.service");
const { recordChange } = require("./contractLifecycle.service");
const { businessMonth } = require("../utils/businessDate.util");

const fields = ["don_gia_dien", "don_gia_nuoc"];
const parse = (value) => typeof value === "string" ? JSON.parse(value) : value;
const fail = (status, code, message) => Object.assign(new Error(message), { status, code });

async function forPeriod(contract, period, transaction) {
  const rates = Object.fromEntries(fields.map((field) => [field, Number(contract[field])]));
  const rows = await LichSuSuaHopDong.findAll({
    where: { ma_hop_dong: contract.ma_hop_dong }, order: [["thoi_diem_sua", "DESC"], ["ma_lich_su", "DESC"]], transaction,
  });
  for (const row of rows) {
    const after = parse(row.sau_json);
    if (after?.action !== "UTILITY_RATES" || after.contract.effectivePeriod <= period) continue;
    const before = after.contract.priorPeriodRates || parse(row.truoc_json);
    for (const field of fields) rates[field] = Number(before[field]);
  }
  return rates;
}

async function update(user, input) {
  const { buildingId, roomId } = input;
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (typeof buildingId !== "string" || !buildingId.trim() || (roomId != null && typeof roomId !== "string")) {
    throw fail(422, "INVALID_UTILITY_RATE_SCOPE", "Chọn căn trọ và phòng áp dụng.");
  }
  const selectedFields = fields.filter((field) => Object.hasOwn(input, field));
  if (!reason || reason.length > 500 || !selectedFields.length || selectedFields.some((field) => !Number.isSafeInteger(input[field]) || input[field] < 0)) {
    throw fail(422, "INVALID_UTILITY_RATES", "Nhập ít nhất một đơn giá nguyên không âm và lý do từ 1 đến 500 ký tự.");
  }
  const [year, month] = businessMonth(new Date()).split("-").map(Number);
  const effectivePeriod = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 7);
  const rates = Object.fromEntries(selectedFields.map((field) => [field, input[field]]));
  return sequelize.transaction(async (transaction) => {
    await assertOwned(user, "building", buildingId, { transaction });
    if (roomId) {
      const room = await assertOwned(user, "room", roomId, { transaction });
      if (room.ma_can !== buildingId) throw fail(404, "RESOURCE_NOT_FOUND", "Không tìm thấy phòng trong căn đã chọn.");
    }
    const rooms = await PhongTro.findAll({ where: { ma_can: buildingId, ...(roomId ? { ma_phong: roomId } : {}) }, transaction });
    const contracts = await HopDong.findAll({
      where: {
        ma_phong: { [Op.in]: rooms.map((room) => room.ma_phong) },
        trang_thai: { [Op.in]: ["DANG_HIEU_LUC", "SAP_HET_HAN"] },
        ngay_ket_thuc: { [Op.gte]: `${effectivePeriod}-01` },
      }, transaction, lock: transaction.LOCK.UPDATE, order: [["ma_hop_dong", "ASC"]],
    });
    let updated = 0;
    for (const contract of contracts) {
      const changed = selectedFields.filter((field) => Number(contract[field]) !== rates[field]);
      if (!changed.length) continue;
      const [nam, thang] = effectivePeriod.split("-").map(Number);
      const fromPeriod = { [Op.or]: [{ nam: { [Op.gt]: nam } }, { nam, thang: { [Op.gte]: thang } }] };
      const reading = changed.includes("don_gia_dien") && await ChiSoDien.findOne({ where: { ...fromPeriod, ma_phong: contract.ma_phong, loai_chi_so: "DINH_KY", da_xoa: false }, transaction });
      const bill = changed.includes("don_gia_nuoc") && await ThanhToan.findOne({ where: { ...fromPeriod, ma_hop_dong: contract.ma_hop_dong, loai_thanh_toan: "DINH_KY" }, transaction });
      if (reading || bill) throw fail(409, "UTILITY_PERIOD_ALREADY_RECORDED", "Kỳ áp dụng đã có chỉ số hoặc phiếu thu. Chưa cập nhật đơn giá.");
      const before = Object.fromEntries(fields.map((field) => [field, contract[field]]));
      const priorPeriodRates = await forPeriod(contract, `${year}-${String(month).padStart(2, "0")}`, transaction);
      await contract.update(rates, { transaction });
      await recordChange({ contract, before, after: { ...before, ...rates, priorPeriodRates, effectivePeriod, buildingId, roomId: contract.ma_phong },
        reason, actorId: user.ma_tai_khoan, transaction, action: "UTILITY_RATES" });
      updated++;
    }
    return { updated, effectivePeriod };
  });
}

module.exports = { forPeriod, update };
