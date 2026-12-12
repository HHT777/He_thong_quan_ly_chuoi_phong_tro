const { HopDong, BienBanTraPhong, KhoanKhauTru, TienCoc, ThanhToan, GiaoDichHoanCoc } = require("../models");
const { enabled: simulatorEnabled } = require("../config/paymentSimulator");

async function getRecord(report) {
  const deposit = await TienCoc.findOne({ where: { ma_hop_dong: report.ma_hop_dong },
    attributes: ["ma_tien_coc", "so_tien_coc", "so_tien_da_hoan", "trang_thai"] });
  const [deductions, refunds, bills] = await Promise.all([
    KhoanKhauTru.findAll({ where: { ma_bien_ban_tra_phong: report.ma_bien_ban }, attributes: ["loai_khau_tru", "ly_do", "so_tien"], order: [["ma_khau_tru", "ASC"]] }),
    deposit ? GiaoDichHoanCoc.findAll({ where: { ma_bien_ban_tra_phong: report.ma_bien_ban, ma_tien_coc: deposit.ma_tien_coc },
      attributes: ["ngay_hoan", "so_tien"], order: [["ngay_hoan", "ASC"]] }) : [],
    ThanhToan.findAll({ where: { ma_hop_dong: report.ma_hop_dong, loai_thanh_toan: "SAU_THANH_LY" },
      attributes: ["ma_thanh_toan", "tong_phai_tra", "tong_da_thanh_toan", "so_tien_con_no", "trang_thai"] }),
  ]);
  return { report, deposit: deposit && { so_tien_coc: deposit.so_tien_coc,
    so_tien_da_hoan: deposit.so_tien_da_hoan, trang_thai: deposit.trang_thai }, deductions, refunds, bills };
}

async function listForTenant(user) {
  const reports = await BienBanTraPhong.findAll({
    attributes: { exclude: ["nguoi_lap_id", "snapshot_json"] },
    include: [{ model: HopDong, as: "hopDong", required: true, attributes: [],
      where: { ma_khach_thue: user.ma_khach_thue, trang_thai: "DA_THANH_LY" } }],
    order: [["ngay_kiem_tra", "DESC"]],
  });
  const records = await Promise.all(reports.map(getRecord));
  if (!simulatorEnabled()) return records;
  return records.map((record) => ({ ...record, bills: record.bills.map((bill) => ({
    ...bill.toJSON(), canSimulatePayment: Number(bill.so_tien_con_no) > 0,
  })) }));
}

module.exports = { getRecord, listForTenant };
