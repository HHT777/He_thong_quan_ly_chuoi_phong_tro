const { Op } = require("sequelize");
const { ThanhVienPhong } = require("../models");

async function countBillableOccupants(contractId, options = {}) {
  const where = { ma_hop_dong: contractId };
  if (options.atDate) {
    const date = String(options.atDate).slice(0, 10);
    where.ngay_vao = { [Op.lte]: date };
    where[Op.or] = [{ ngay_roi: null }, { ngay_roi: { [Op.gt]: date } }];
  } else {
    where.trang_thai_cu_tru = "DANG_O";
  }
  const coTenants = await ThanhVienPhong.count({
    where,
    transaction: options.transaction,
  });
  return 1 + coTenants;
}

function calculateWaterCharge(unitPrice, occupantCount, ratio = 1) {
  const price = Number(unitPrice);
  const count = Number(occupantCount);
  const periodRatio = Number(ratio);
  if (!Number.isFinite(price) || price < 0) throw Object.assign(new Error("Đơn giá nước trên hợp đồng không hợp lệ"), { status: 422, code: "INVALID_WATER_UNIT_PRICE" });
  if (!Number.isInteger(count) || count < 1) throw Object.assign(new Error("Không có người đang ở để tính tiền nước"), { status: 422, code: "MISSING_BILLABLE_OCCUPANTS" });
  if (!Number.isFinite(periodRatio) || periodRatio < 0 || periodRatio > 1) throw Object.assign(new Error("Tỷ lệ kỳ tính nước không hợp lệ"), { status: 422, code: "INVALID_BILLING_RATIO" });
  return Math.round(price * count * periodRatio * 100) / 100;
}

async function waterBreakdown(contract, period) {
  const { parsePeriod, daysInMonth, firstPeriodRatio } = require("../utils/billingPeriod.util");
  const { year, month } = parsePeriod(period);
  const monthDays = daysInMonth(year, month);
  const [occupants, rates] = await Promise.all([
    countBillableOccupants(contract.ma_hop_dong, { atDate: `${period}-${monthDays}` }),
    require("./utilityRates.service").forPeriod(contract, period),
  ]);
  const ratio = firstPeriodRatio(contract.ngay_bat_dau, period);
  const unitPrice = rates.don_gia_nuoc;
  return { occupants, unitPrice, ratio, monthDays, billableDays: Math.round(ratio * monthDays),
    total: Math.round(calculateWaterCharge(unitPrice, occupants, ratio)) };
}

module.exports = { countBillableOccupants, calculateWaterCharge, waterBreakdown };
