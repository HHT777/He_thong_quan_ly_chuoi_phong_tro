const { HopDong, BienBanTraPhong, KhachThue, PhongTro, CanTro } = require("../models");
const { assertOwned, notFoundError } = require("./ownership.service");
const { getRecord } = require("./settlementRecord.service");

const escape = (value) => String(value ?? "—").replace(/[&<>"']/g,
  (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
const amount = (value) => value == null ? "—" : `${new Intl.NumberFormat("vi-VN").format(Number(value))} đ`;
const tr = (label, value) => `<tr><th scope="row">${escape(label)}</th><td>${escape(value)}</td></tr>`;

async function render(user, contractId) {
  await assertOwned(user, "contract", contractId);
  const contract = await HopDong.findByPk(contractId, { include: [
    { model: KhachThue, as: "khachThue", attributes: ["ho_ten"] },
    { model: PhongTro, as: "phongTro", attributes: ["so_phong"], include: [{ model: CanTro, as: "canTro", attributes: ["ten_can"] }] },
  ] });
  const report = await BienBanTraPhong.findOne({ where: { ma_hop_dong: contractId } });
  if (!report || contract?.trang_thai !== "DA_THANH_LY") throw notFoundError();
  const { deposit, deductions, refunds, bills } = await getRecord(report);
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8">
    <title>Biên bản thanh lý hợp đồng</title><style>
    body{max-width:42rem;margin:2rem auto;padding:0 1rem;font:14px/1.55 system-ui,sans-serif;color:#152539}
    table{width:100%;border-collapse:collapse}th,td{border:1px solid #a9a9a9;text-align:left;padding:.4rem}
    tr{break-inside:avoid}@media print{body{max-width:none;margin:0;padding:0;color:#000}}
    </style></head><body><h1>Biên bản thanh lý hợp đồng</h1>
    <p>Mã biên bản ${escape(report.ma_bien_ban)} · Hợp đồng ${escape(contractId)}</p>
    <table><tbody>
    ${tr("Người đứng tên hợp đồng", contract.khachThue?.ho_ten)}
    ${tr("Căn", contract.phongTro?.canTro?.ten_can)}${tr("Phòng", contract.phongTro?.so_phong)}
    ${tr("Ngày kiểm tra", report.ngay_kiem_tra)}${tr("Ngày quyết toán", report.ngay_quyet_toan)}
    ${tr("Tình trạng phòng", report.tinh_trang_phong)}${tr("Ghi chú", report.ghi_chu)}</tbody></table>
    <h2>Bảng quyết toán</h2><table><tbody>
    ${tr("Cọc ban đầu", amount(report.tien_coc_ban_dau ?? deposit?.so_tien_coc))}
    ${tr("Tiền phòng trả trước được hoàn", amount(report.tien_phong_tra_truoc_duoc_hoan))}
    ${deductions.map((line) => tr(line.ly_do, amount(line.so_tien))).join("")}
    ${tr("Tổng khấu trừ", amount(report.tong_khoan_khau_tru))}
    ${tr("Giá trị quyết toán ròng", amount(report.gia_tri_quyet_toan_rong))}
    ${tr("Cọc được hoàn", amount(report.so_tien_coc_duoc_hoan))}
    ${refunds.map((row) => tr(`Hoàn ngày ${row.ngay_hoan}`, amount(row.so_tien))).join("")}
    ${tr("Tổng cọc đã hoàn", amount(deposit?.so_tien_da_hoan))}
    ${tr("Nợ lúc thanh lý", amount(report.so_tien_no_sau_thanh_ly))}
    ${bills.length ? tr("Nợ hiện tại", amount(bills.reduce((total, bill) => total + Number(bill.so_tien_con_no), 0))) : ""}
    </tbody></table></body></html>`;
}

module.exports = { render };
