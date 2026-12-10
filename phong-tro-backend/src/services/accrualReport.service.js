const { Op, fn, col, where } = require("sequelize");
const { ThanhToan, ChiTietThanhToan, HopDong, PhongTro, ChiPhiNhaCungCap, KhoanChi, KhoaKy } = require("../models");

const round = (amount) => Math.round(amount * 100) / 100;
const total = (rows, field) => round(rows.reduce((sum, row) => sum + Number(row[field]), 0));
const monthKey = (bill) => `${bill.nam}-${String(bill.thang).padStart(2, "0")}`;
const keyFor = (buildingId, period) => `${buildingId}:${period}`;

async function getAccrual({ from, to, buildingId, ownedBuildingIds, expenseWhere }) {
  const buildingScope = buildingId || (ownedBuildingIds ? { [Op.in]: ownedBuildingIds } : undefined);
  const scope = buildingScope ? { ma_can: buildingScope } : {};
  const period = { ...(from ? { [Op.gte]: from.slice(0, 7) } : {}), ...(to ? { [Op.lte]: to.slice(0, 7) } : {}) };
  const dateWhere = { ...(from ? { [Op.gte]: `${from.slice(0, 7)}-01` } : {}),
    ...(to ? { [Op.lte]: `${to.slice(0, 7)}-${new Date(Date.UTC(Number(to.slice(0, 4)), Number(to.slice(5, 7)), 0)).getUTCDate()}` } : {}) };
  const billPeriod = fn("CONCAT", col("ThanhToan.nam"), "-", fn("LPAD", col("ThanhToan.thang"), 2, "0"));
  const [bills, costs, expenses, locks] = await Promise.all([
    ThanhToan.findAll({ where: { [Op.and]: [
      { [Op.or]: [{ loai_thanh_toan: "DINH_KY", da_gui: true }, { loai_thanh_toan: "SAU_THANH_LY" }] },
      ...(from || to ? [where(billPeriod, period)] : []),
    ] }, include: [
      { model: HopDong, as: "hopDong", attributes: ["ma_phong"], required: true,
        include: [{ model: PhongTro, as: "phongTro", attributes: ["ma_can"], required: true, where: scope }] },
      { model: ChiTietThanhToan, as: "chiTiets", attributes: ["loai_khoan", "so_tien"],
        where: { loai_khoan: ["TIEN_DIEN", "TIEN_NUOC"] }, required: false },
    ] }),
    ChiPhiNhaCungCap.findAll({ where: { ...scope, ...(from || to ? { ky: period } : {}), ban_hien_hanh: 1, trang_thai: "DA_XAC_NHAN" } }),
    KhoanChi.findAll({ where: { ...expenseWhere, ...(from || to ? { ngay_phat_sinh: dateWhere } : {}) } }),
    KhoaKy.findAll({ where: { ...scope, ...(from || to ? { ky: period } : {}), trang_thai: "DA_KHOA" } }),
  ]);
  return summarizeAccrual({ bills, costs, expenses, locks });
}

function summarizeAccrual({ bills, costs, expenses, locks }) {
  const utility = new Map();
  const bucket = (id, periodKey) => {
    const key = keyFor(id, periodKey);
    if (!utility.has(key)) utility.set(key, { buildingId: id, period: periodKey, DIEN: { billed: 0, cost: 0 }, NUOC: { billed: 0, cost: 0 } });
    return utility.get(key);
  };
  for (const bill of bills) {
    const row = bucket(bill.hopDong.phongTro.ma_can, monthKey(bill));
    for (const line of bill.chiTiets) row[line.loai_khoan === "TIEN_DIEN" ? "DIEN" : "NUOC"].billed += Number(line.so_tien);
  }
  for (const cost of costs) bucket(cost.ma_can, cost.ky)[cost.loai].cost += Number(cost.so_tien);
  const warnings = [];
  const unpaid = costs.filter((row) => row.trang_thai_tra === "CHUA_TRA");
  const estimated = costs.filter((row) => row.nguon === "UOC_TINH");
  if (unpaid.length) warnings.push({ code: "SUPPLIER_UNPAID", count: unpaid.length });
  if (estimated.length) warnings.push({ code: "SUPPLIER_ESTIMATED", count: estimated.length });
  for (const lock of locks) warnings.push({ code: "PERIOD_LOCKED", buildingId: lock.ma_can, period: lock.ky });
  if (costs.length) {
    const current = new Set(costs.map((cost) => `${keyFor(cost.ma_can, cost.ky)}:${cost.loai === "DIEN" ? "DIEN_CHUNG" : "NUOC_CHUNG"}`));
    const overlap = expenses.filter((item) => current.has(`${keyFor(item.ma_can, item.ngay_phat_sinh.slice(0, 7))}:${item.loai_khoan_chi}`));
    if (overlap.length) warnings.push({ code: "SUPPLIER_REVIEW_PARALLEL_EXPENSES", count: overlap.length });
    warnings.push({ code: "SUPPLIER_UNCLASSIFIED_EXPENSES" });
  }
  const receivable = total(bills, "tong_phai_tra");
  const expensesIncurred = round(total(costs, "so_tien") + total(expenses, "so_tien"));
  return {
    accrual: { receivable, outstandingReceivable: total(bills, "so_tien_con_no"),
      expensesIncurred, outstandingPayable: total(unpaid, "so_tien"), estimatedExpenses: total(estimated, "so_tien"),
      profit: round(receivable - expensesIncurred) },
    utilityMargin: [...utility.values()].map((row) => ({
      buildingId: row.buildingId, period: row.period,
      electricity: { ...row.DIEN, margin: round(row.DIEN.billed - row.DIEN.cost) },
      water: { ...row.NUOC, margin: round(row.NUOC.billed - row.NUOC.cost) },
    })).sort((a, b) => a.period.localeCompare(b.period) || a.buildingId.localeCompare(b.buildingId)),
    warnings,
  };
}

module.exports = { getAccrual, summarizeAccrual };
