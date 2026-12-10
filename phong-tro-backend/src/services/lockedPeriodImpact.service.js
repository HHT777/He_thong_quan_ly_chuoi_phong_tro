const { createHash } = require("node:crypto");
const { Op } = require("sequelize");
const { KhoaKy, ThanhToan } = require("../models");
const { rowPeriod } = require("./periodLock.service");

async function checkImpact({ contractId, buildings, date, operation, confirmation, transaction }) {
  const locked = await KhoaKy.findAll({
    where: { ma_can: [...new Set(buildings)], trang_thai: "DA_KHOA" },
    attributes: ["ma_can", "ky"], order: [["ma_can", "ASC"], ["ky", "ASC"]], transaction,
  });
  if (!locked.length) return [];
  const bills = await ThanhToan.findAll({
    where: { ma_hop_dong: contractId, [Op.or]: [{ loai_thanh_toan: "DINH_KY", da_gui: true }, { loai_thanh_toan: "SAU_THANH_LY" }] },
    attributes: ["nam", "thang", "so_tien_con_no"], transaction,
  });
  const operationPeriod = date.slice(0, 7);
  const warnings = locked.flatMap((lock) => {
    const affectedBills = bills.filter((bill) => rowPeriod(bill) === lock.ky
      && (operation === "transfer" || lock.ky === operationPeriod || Number(bill.so_tien_con_no) > 0)).length;
    return affectedBills || lock.ky === operationPeriod
      ? [{ code: "LOCKED_PERIOD_IMPACT", period: lock.ky, buildingId: lock.ma_can, affectedBills }] : [];
  });
  if (!warnings.length) return warnings;
  const fingerprint = createHash("sha256").update(JSON.stringify({ contractId, buildings, date, operation, warnings })).digest("hex");
  if (confirmation !== fingerprint) {
    throw Object.assign(new Error("Thao tác ảnh hưởng kỳ đã khóa. Xác nhận sau khi xem các kỳ bị ảnh hưởng."), {
      status: 409, code: "LOCKED_PERIOD_CONFIRMATION_REQUIRED", details: { warnings, confirmation: fingerprint },
    });
  }
  return warnings;
}

module.exports = { checkImpact };
