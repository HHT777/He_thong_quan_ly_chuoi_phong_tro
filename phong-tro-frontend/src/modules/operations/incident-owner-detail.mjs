import { date, escapeHtml } from "../../shared/components/view.js";
import { defaultIncidentCategories, incidentClassificationHelp } from "./incident-classification.mjs";

const PRIORITIES = [
  ["KHAN_CAP", "Khẩn cấp"], ["CAO", "Cao"], ["TRUNG_BINH", "Trung bình"], ["THAP", "Thấp"],
];
const STATUS = { CHO_TIEP_NHAN: "Chờ tiếp nhận", DANG_XU_LY: "Đang xử lý", DA_XU_LY: "Đã xử lý", DA_HUY: "Đã hủy" };
export function sortOwnerIncidents(a, b) {
  const statuses = ["CHO_TIEP_NHAN", "DANG_XU_LY", "DA_XU_LY", "DA_HUY"];
  const priorities = PRIORITIES.map(([code]) => code);
  return statuses.indexOf(a.trang_thai) - statuses.indexOf(b.trang_thai)
    || priorities.indexOf(a.muc_do_uu_tien) - priorities.indexOf(b.muc_do_uu_tien)
    || new Date(a.ngay_gui) - new Date(b.ngay_gui)
    || String(a.ma_su_co).localeCompare(String(b.ma_su_co));
}
const display = (value) => value === null || value === undefined || value === "" ? "Chưa có dữ liệu" : String(value);
const field = (label, value) => `<div class="incident-detail-field"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(display(value))}</dd></div>`;
export const priorityName = (value) => PRIORITIES.find(([code]) => code === value)?.[1] || display(value);
export const incidentCostLabel = (value) => value == null ? "Chưa có dữ liệu" : `${Number(value).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} đ`;

export function incidentReportMarkup(incident) {
  return `<section><h4>Thông tin báo cáo</h4>
    ${incident.suspectedDuplicate ? '<p role="status">Nghi trùng với báo cáo đang mở. Kiểm tra trước khi xử lý.</p>' : ""}
    <dl class="incident-detail-grid">
      ${field("Người gửi", incident.senderName)}${field("Căn trọ", incident.buildingName)}${field("Phòng trọ", incident.roomName)}
      ${field("Loại sự cố ban đầu", incident.originalType)}${field("Ưu tiên ban đầu", incident.originalPriority ? priorityName(incident.originalPriority) : null)}
      ${field("Nội dung", incident.mo_ta)}${field("Ngày gửi", date(incident.ngay_gui))}${field("Chỉnh sửa gần nhất", incident.ngay_chinh_sua ? date(incident.ngay_chinh_sua) : null)}
    </dl></section>`;
}

export async function openIncidentOwnerDetail({ api, incidentId, mode = "VIEW", onChanged }) {
  const incident = (await api.get(`/v1/incidents/${encodeURIComponent(incidentId)}`)).data;
  const receiving = mode === "RECEIVE";
  if (receiving && incident.trang_thai !== "CHO_TIEP_NHAN") throw new Error("Trạng thái đã thay đổi. Vui lòng tải lại danh sách.");
  const storedCategories = receiving ? (await api.get("/incident-categories")).data || [] : [];
  const categories = storedCategories.length ? storedCategories.filter((item) => item.dang_hoat_dong !== false) : defaultIncidentCategories;
  const categoryName = (code) => categories.find((item) => item.ma === code)?.ten || code;
  const categoryOptions = receiving ? [
    ...categories,
    ...(!categories.some((item) => item.ma === incident.loai_su_co) ? [{ ma: incident.loai_su_co, ten: incident.loai_su_co }] : []),
  ] : [];
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.innerHTML = `<div class="modal-dialog incident-detail-dialog" role="dialog" aria-modal="true" aria-label="${receiving ? "Tiếp nhận sự cố" : "Chi tiết sự cố"}">
    <div class="modal-header"><h3 class="modal-title">${receiving ? "Tiếp nhận sự cố" : "Chi tiết sự cố"}</h3><button type="button" class="modal-close-btn" data-close aria-label="Đóng">×</button></div>
    <div class="modal-body">${incidentReportMarkup(incident)}
    <div class="incident-detail-image" data-evidence>Ảnh minh chứng: Chưa có</div>
    <section><h4>Thông tin tiếp nhận</h4><dl class="incident-detail-grid">
      ${field("Loại xác nhận", receiving ? "Chọn bên dưới" : incident.ngay_tiep_nhan ? categoryName(incident.loai_su_co) : "Chưa tiếp nhận")}
      ${field("Ưu tiên xác nhận", receiving ? "Chọn bên dưới" : incident.ngay_tiep_nhan ? priorityName(incident.muc_do_uu_tien) : "Chưa tiếp nhận")}
      ${field("Người tiếp nhận", incident.receiverName)}${field("Thời điểm tiếp nhận", incident.ngay_tiep_nhan ? date(incident.ngay_tiep_nhan) : null)}
      ${field("Trạng thái", STATUS[incident.trang_thai] || incident.trang_thai)}
    </dl></section>
    ${incident.trang_thai === "DA_XU_LY" ? `<section><h4>Thông tin hoàn tất</h4><dl class="incident-detail-grid">
      ${field("Kết quả xử lý", incident.ket_qua_xu_ly)}${field("Thiết bị thay thế", incident.thiet_bi_thay_the)}
      ${field("Chi phí sửa chữa", incidentCostLabel(incident.chi_phi_sua_chua))}${field("Bên chịu phí", incident.doi_tuong_chiu_phi === "KHACH_THUE" ? "Khách thuê" : "Chủ trọ")}
      ${field("Người hoàn tất", incident.completedByName)}${field("Thời điểm hoàn tất", incident.ngay_hoan_tat ? new Date(incident.ngay_hoan_tat).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : null)}
    </dl></section>` : ""}
    ${receiving ? `<form data-receive><label class="modal-field"><span>Loại sự cố xác nhận</span><select class="form-control" name="type" required>${categoryOptions.map((item) => `<option value="${escapeHtml(item.ma)}" ${item.ma === incident.loai_su_co ? "selected" : ""}>${escapeHtml(item.ten)}</option>`).join("")}</select></label>
      <label class="modal-field"><span>Ưu tiên xác nhận</span><select class="form-control" name="priority" required>${PRIORITIES.map(([code, name]) => `<option value="${code}" ${code === incident.muc_do_uu_tien ? "selected" : ""}>${name}</option>`).join("")}</select></label>
      ${incidentClassificationHelp(categoryOptions)}
      <p role="alert" data-error></p><div class="modal-footer"><button type="button" class="btn btn--secondary" data-close>Hủy</button><button type="submit" class="btn btn--primary">Xác nhận tiếp nhận</button></div></form>`
      : `<div class="modal-footer"><button type="button" class="btn btn--secondary" data-close>Đóng</button></div>`}
    </div></div>`;
  let imageUrl;
  const close = () => { if (imageUrl) URL.revokeObjectURL(imageUrl); overlay.remove(); };
  overlay.addEventListener("click", (event) => { if (event.target === overlay || event.target.closest("[data-close]")) close(); });
  document.body.appendChild(overlay);
  overlay.querySelector("[data-receive]")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    const error = form.querySelector("[data-error]");
    submit.disabled = true; error.textContent = "";
    try {
      await api.patch(`/v1/incidents/${encodeURIComponent(incidentId)}`, { status: "DANG_XU_LY", type: form.elements.type.value, priority: form.elements.priority.value });
      close();
      await onChanged?.();
    } catch (cause) { error.textContent = cause.message || "Không thể tiếp nhận sự cố."; submit.disabled = false; }
  });
  if (incident.imageUrl) {
    const evidence = overlay.querySelector("[data-evidence]");
    evidence.textContent = "Đang tải ảnh minh chứng…";
    try {
      const result = await api.getBlob(incident.imageUrl);
      if (!overlay.isConnected) return;
      imageUrl = URL.createObjectURL(result.blob);
      const img = document.createElement("img");
      img.src = imageUrl; img.alt = "Ảnh minh chứng sự cố do Khách thuê gửi";
      evidence.replaceChildren(img);
    } catch { if (overlay.isConnected) evidence.textContent = "Không tải được ảnh minh chứng."; }
  }
}
