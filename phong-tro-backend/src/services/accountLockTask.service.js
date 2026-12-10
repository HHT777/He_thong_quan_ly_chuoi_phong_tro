const { Op, Transaction } = require("sequelize");
const sequelize = require("../config/database");
const { TaiKhoan, KhachThue, HopDong, PhongTro, TienCoc, ThanhToan, BienBanTraPhong, GiaoDichThanhToan, ThongBao,
  TienThuaThanhToan, TacVuKhoaTaiKhoan, YeuCau, YeuCauTraPhong } = require("../models");
const { businessDate } = require("../utils/businessDate.util");
const { assertOwned, getLandlordAccountForRoom, getOwnedBuildingIds, notFoundError } = require("./ownership.service");
const { writeAuditLog } = require("./auditLog.service");

const open = "CHO_XAC_NHAN";
const activeWhere = () => ({ trang_thai: { [Op.in]: ["DANG_HIEU_LUC", "SAP_HET_HAN"] }, ngay_ket_thuc: { [Op.gte]: businessDate() } });
const future = (now, key, fallback) => {
  const value = Number(process.env[key]);
  return new Date(now.getTime() + (Number.isSafeInteger(value) && value > 0 && value <= 365 ? value : fallback) * 86400000);
};

async function hasActiveContract(tenantId, transaction) {
  return Boolean(await HopDong.findOne({ where: { ma_khach_thue: tenantId, ...activeWhere() }, attributes: ["ma_hop_dong"], transaction }));
}

async function limitedTenant(tenantId) {
  if (await hasActiveContract(tenantId)) return false;
  return Boolean(await HopDong.findOne({ where: { ma_khach_thue: tenantId, trang_thai: "DA_THANH_LY" }, attributes: ["ma_hop_dong"] }));
}

async function warnings(tenantId, transaction) {
  const contracts = await HopDong.findAll({ where: { ma_khach_thue: tenantId }, attributes: ["ma_hop_dong", "trang_thai"], transaction });
  const ids = contracts.filter((row) => row.trang_thai === "DA_THANH_LY").map((row) => row.ma_hop_dong);
  const allIds = contracts.map((row) => row.ma_hop_dong);
  const [reports, deposits, bills, approved] = await Promise.all([
    BienBanTraPhong.findAll({ where: { ma_hop_dong: ids }, transaction }),
    TienCoc.findAll({ where: { ma_hop_dong: ids }, transaction }),
    ThanhToan.findAll({ where: { ma_hop_dong: allIds }, attributes: ["ma_thanh_toan", "ma_hop_dong", "loai_thanh_toan", "so_tien_con_no"], transaction }),
    YeuCauTraPhong.findOne({ where: { ma_hop_dong: allIds.filter((id) => !ids.includes(id)) }, attributes: ["ma_yeu_cau"],
      include: [{ model: YeuCau, as: "yeuCau", required: true, attributes: [], where: { trang_thai: "DA_PHE_DUYET" } }], transaction }),
  ]);
  const payments = await GiaoDichThanhToan.findAll({ where: { ma_thanh_toan: bills.map((row) => row.ma_thanh_toan) }, attributes: ["ma_giao_dich"], transaction });
  const surplus = await TienThuaThanhToan.count({ where: { ma_giao_dich_nguon: payments.map((row) => row.ma_giao_dich), trang_thai: "CHO_DOI_SOAT" }, transaction });
  const result = [];
  if (approved || ids.some((id) => !reports.some((report) => report.ma_hop_dong === id && report.ngay_quyet_toan))) result.push("Biên bản thanh lý chưa hoàn tất");
  if (reports.some((report) => Number(report.so_tien_coc_duoc_hoan) > Number(deposits.find((deposit) => deposit.ma_hop_dong === report.ma_hop_dong)?.so_tien_da_hoan || 0))) result.push("Cọc chưa được hoàn đủ");
  if (bills.some((bill) => ids.includes(bill.ma_hop_dong) && bill.loai_thanh_toan === "SAU_THANH_LY" && Number(bill.so_tien_con_no) > 0)) result.push("Còn nợ sau thanh lý");
  if (surplus) result.push("Có tiền thừa chờ đối soát");
  return result;
}

async function notify(task, roomId, now, transaction) {
  const ownerId = await getLandlordAccountForRoom(roomId, transaction);
  if (!ownerId) return;
  await require("./notification.service").createIdempotent({ ma_tai_khoan: ownerId,
    loai_thong_bao: "CAN_KHOA_TAI_KHOAN", noi_dung: "Tài khoản khách đã thanh lý đang chờ xác nhận khóa.",
    khoa_su_kien: `ACCOUNT_LOCK:${task.ma_tai_khoan}:${task.ma_bien_ban}:${task.lan_nhac}`, thoi_diem_tao: now }, { transaction });
}

async function createAfterSettlement(tenant, contract, report, actorId, transaction, now = new Date()) {
  if (!tenant?.ma_tai_khoan || await hasActiveContract(tenant.ma_khach_thue, transaction)) return;
  const account = await TaiKhoan.findByPk(tenant.ma_tai_khoan, { transaction });
  if (account?.vai_tro !== "KHACH_THUE" || account.trang_thai !== "HOAT_DONG") return;
  const existing = await TacVuKhoaTaiKhoan.findByPk(account.ma_tai_khoan, { transaction });
  if (existing?.trang_thai === open) return;
  const values = { ma_tai_khoan: account.ma_tai_khoan, ma_bien_ban: report.ma_bien_ban,
    trang_thai: open, lan_nhac: 0, ngay_nhac_tiep: future(now, "ACCOUNT_LOCK_FIRST_REMINDER_DAYS", 3) };
  await TacVuKhoaTaiKhoan.upsert(values, { transaction });
  await notify(values, contract.ma_phong, now, transaction);
  await writeAuditLog({ actorId, action: "ACCOUNT_LOCK_TASK_CREATED", entityType: "TaiKhoan", entityId: account.ma_tai_khoan, after: values, transaction });
}

async function close(accountId, state, transaction) {
  if (!accountId) return;
  const [changed] = await TacVuKhoaTaiKhoan.update({ trang_thai: state, ngay_nhac_tiep: null },
    { where: { ma_tai_khoan: accountId, trang_thai: open }, transaction });
  if (changed) await ThongBao.update({ da_an: true }, { where: {
    loai_thong_bao: "CAN_KHOA_TAI_KHOAN", khoa_su_kien: { [Op.like]: `ACCOUNT_LOCK:${accountId}:%` },
  }, transaction });
}

async function list(user) {
  const buildingIds = await getOwnedBuildingIds(user);
  const reports = await BienBanTraPhong.findAll({ attributes: ["ma_bien_ban", "ma_hop_dong"], include: [{
    model: HopDong, as: "hopDong", attributes: [], required: true, include: [{
      model: PhongTro, as: "phongTro", attributes: [], required: true, where: { ma_can: buildingIds },
    }],
  }] });
  const contractsByReport = new Map(reports.map((report) => [report.ma_bien_ban, report.ma_hop_dong]));
  const tasks = await TacVuKhoaTaiKhoan.findAll({ where: { trang_thai: open, ma_bien_ban: reports.map((report) => report.ma_bien_ban) } });
  const result = [];
  for (const task of tasks) {
    const tenant = await KhachThue.findOne({ where: { ma_tai_khoan: task.ma_tai_khoan } });
    if (tenant && !(await hasActiveContract(tenant.ma_khach_thue))) result.push({
      accountId: task.ma_tai_khoan, reportId: task.ma_bien_ban, contractId: contractsByReport.get(task.ma_bien_ban),
      tenantId: tenant.ma_khach_thue, name: tenant.ho_ten,
    });
  }
  return result;
}

async function assertTaskOwner(user, accountId, transaction) {
  const task = await TacVuKhoaTaiKhoan.findByPk(accountId, { transaction });
  if (task?.trang_thai === open) await assertOwned(user, "moveOut", task.ma_bien_ban, { transaction });
}

async function remind(now = new Date()) {
  const tasks = await TacVuKhoaTaiKhoan.findAll({ where: { trang_thai: open, ngay_nhac_tiep: { [Op.lte]: now } }, limit: 100, order: [["ngay_nhac_tiep", "ASC"]] });
  for (const item of tasks) await sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (transaction) => {
    const tenant = await KhachThue.findOne({ where: { ma_tai_khoan: item.ma_tai_khoan }, transaction, lock: transaction.LOCK.UPDATE });
    if (!tenant) return;
    const task = await TacVuKhoaTaiKhoan.findByPk(item.ma_tai_khoan, { transaction, lock: transaction.LOCK.UPDATE });
    if (task?.trang_thai !== open || !task.ngay_nhac_tiep || task.ngay_nhac_tiep > now) return;
    if (await hasActiveContract(tenant.ma_khach_thue, transaction)) return close(task.ma_tai_khoan, "DA_HUY", transaction);
    const report = await BienBanTraPhong.findByPk(task.ma_bien_ban, { transaction });
    const contract = await HopDong.findByPk(report.ma_hop_dong, { transaction });
    await task.update({ lan_nhac: task.lan_nhac + 1,
      ngay_nhac_tiep: future(now, "ACCOUNT_LOCK_REPEAT_REMINDER_DAYS", 7) }, { transaction });
    await notify(task, contract.ma_phong, now, transaction);
  });
}

async function verifyTarget(user, accountId, reportId) {
  await assertOwned(user, "moveOut", reportId);
  const report = await BienBanTraPhong.findByPk(reportId);
  const contract = report && await HopDong.findByPk(report.ma_hop_dong);
  const tenant = contract && await KhachThue.findByPk(contract.ma_khach_thue);
  if (!tenant || tenant.ma_tai_khoan !== accountId) throw notFoundError();
  return { tenantId: tenant.ma_khach_thue, contractId: contract.ma_hop_dong };
}

module.exports = { hasActiveContract, limitedTenant, warnings, createAfterSettlement, close, list, remind, verifyTarget, assertTaskOwner };
