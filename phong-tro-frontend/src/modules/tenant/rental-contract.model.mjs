import { datePadded, escapeHtml, money } from "../../shared/components/view.js";
import { statusLabel } from "../../shared/components/status-labels.mjs";

const currentStates = new Set(["DANG_HIEU_LUC", "SAP_HET_HAN"]);
const shown = (value) => escapeHtml(value == null || value === "" ? "—" : value);
const price = (value) => value == null ? "—" : money(value);
const date = (value) => value ? datePadded(value) : "—";
const json = (value) => { if (typeof value === "object") return value || {}; try { return JSON.parse(value || "{}"); } catch { return {}; } };

export const currentFirst = (a, b) => Number(currentStates.has(b.trang_thai)) - Number(currentStates.has(a.trang_thai))
  || String(b.ngay_bat_dau || "").localeCompare(String(a.ngay_bat_dau || ""));

export async function loadContracts(api) {
  const rows = [];
  for (let page = 1; ; page += 1) {
    const result = await api.get(`/hop-dong?limit=100&page=${page}`);
    if (!Array.isArray(result.data)) throw new Error("Phản hồi danh sách hợp đồng không hợp lệ");
    rows.push(...result.data);
    if (!result.pagination?.hasNext) break;
    if (page >= Number(result.pagination.totalPages || 0)) throw new Error("Phân trang hợp đồng không hợp lệ");
  }
  return rows.sort(currentFirst);
}

export function overviewMarkup(rows) {
  if (!rows.length) return '<div class="panel empty-state"><h2>Chưa có hợp đồng thuê phòng</h2><p>Khi Chủ trọ lập hợp đồng cho bạn, thông tin phòng và hợp đồng sẽ hiện ở đây.</p></div>';
  const card = (row) => `<article class="panel panel--padded" data-contract-card><h3>${shown(row.phongTro?.canTro?.ten_can)} · Phòng ${shown(row.phongTro?.so_phong)}</h3>
    <p>${shown(statusLabel(row.trang_thai))} · ${shown(date(row.ngay_bat_dau))} – ${shown(date(row.ngay_ket_thuc))}</p>
    <p>Giá thuê theo hợp đồng: <strong>${shown(price(row.gia_thue))}</strong></p>
    <button type="button" class="btn btn--secondary" data-contract-detail="${shown(row.ma_hop_dong)}">Xem chi tiết</button></article>`;
  const current = rows.filter((row) => currentStates.has(row.trang_thai));
  const previous = rows.filter((row) => !currentStates.has(row.trang_thai));
  return `<div class="content-card-stack"><section class="content-card-stack" aria-label="Hợp đồng hiện hành"><h2>Hợp đồng hiện hành</h2>${current.length ? current.map(card).join("") : '<p class="panel panel--padded">Không có hợp đồng đang hiệu lực.</p>'}</section>
    <section class="content-card-stack" aria-label="Hợp đồng trước đây"><h2>Hợp đồng trước đây</h2>${previous.length ? previous.map(card).join("") : '<p class="panel panel--padded">Chưa có hợp đồng trước đây.</p>'}</section></div>`;
}

export function detailMarkup(contract) {
  const room = contract.phongTro || {};
  const field = (label, value) => `<div><dt>${label}</dt><dd>${shown(value)}</dd></div>`;
  return `<dl class="contract-detail-grid">
    ${field("Căn", room.canTro?.ten_can)}${field("Phòng", room.so_phong)}${field("Trạng thái", statusLabel(contract.trang_thai))}
    ${field("Bắt đầu", date(contract.ngay_bat_dau))}${field("Kết thúc", date(contract.ngay_ket_thuc))}
    ${field("Giá thuê hợp đồng", price(contract.gia_thue))}${field("Đơn giá điện", price(contract.don_gia_dien))}
    ${field("Đơn giá nước", price(contract.don_gia_nuoc))}${field("Phí dịch vụ", price(contract.phi_dich_vu))}
    <div class="contract-detail-grid__wide"><dt>Điều khoản</dt><dd>${shown(contract.dieu_khoan)}</dd></div>
  </dl>`;
}

const changeFields = { gia_thue: "Giá thuê", don_gia_dien: "Đơn giá điện", don_gia_nuoc: "Đơn giá nước", phi_dich_vu: "Phí dịch vụ", ngay_bat_dau: "Ngày bắt đầu", ngay_ket_thuc: "Ngày kết thúc" };
const changeValue = (key, value) => value == null ? "—" : key.startsWith("ngay_") ? date(value) : price(value);

export function historyMarkup(entries) {
  if (!Array.isArray(entries) || !entries.length) return "<p>Chưa có lịch sử thay đổi.</p>";
  return `<ol>${entries.map((entry) => {
    const row = entry.data || {};
    let heading = "Thay đổi hợp đồng";
    let detail = "";
    if (entry.type === "CHANGE") {
      const before = json(row.truoc_json);
      const envelope = json(row.sau_json);
      const after = json(envelope.contract || envelope);
      heading = envelope.action === "CREATED" ? "Tạo hợp đồng" : envelope.action === "LIQUIDATED" ? "Thanh lý hợp đồng" : "Sửa hợp đồng";
      detail = Object.entries(changeFields).filter(([key]) => before[key] != null && after[key] != null && String(before[key]) !== String(after[key]))
        .map(([key, label]) => `${label}: ${changeValue(key, before[key])} → ${changeValue(key, after[key])}`).join("; ");
      if (row.ly_do) detail = `${detail ? `${detail}; ` : ""}${row.ly_do}`;
    } else if (entry.type === "RENEWAL") {
      heading = "Gia hạn hợp đồng";
      detail = `${date(row.ngay_ket_thuc_cu)} → ${date(row.ngay_ket_thuc_moi)} (${row.so_thang ?? "—"} tháng)`;
    } else if (entry.type === "ROOM_TRANSFER") {
      heading = "Chuyển phòng";
      detail = `Ngày ${date(row.ngay_chuyen)}; giá thuê ${price(row.gia_thue_cu)} → ${price(row.gia_thue_moi)}`;
    }
    return `<li><strong>${shown(heading)}</strong> · <time>${shown(date(entry.occurredAt))}</time><p>${shown(detail || "Không có thay đổi đơn giá")}</p></li>`;
  }).join("")}</ol>`;
}

export function violationsMarkup(rows) {
  if (!Array.isArray(rows) || !rows.length) return "<p>Không có vi phạm được ghi nhận.</p>";
  return `<ol>${rows.map((row) => `<li><strong>${shown(row.noi_dung)}</strong><p>Điều khoản: ${shown(row.dieu_khoan_lien_quan)}</p><p>Ngày ghi nhận: ${shown(date(row.ngay_ghi_nhan))}</p>${row.muc_phat == null ? "" : `<p>Mức phạt ghi nhận: ${shown(price(row.muc_phat))}</p>`}</li>`).join("")}</ol>`;
}
