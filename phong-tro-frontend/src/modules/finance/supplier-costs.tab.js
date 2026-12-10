import { escapeHtml, money, openFormModal, shellPage, confirmAction } from "../../shared/components/view.js";
import { showToast } from "../../shared/components/toast.js";
import { openElectricitySuggestion } from "./electricity-suggestion.js";

const meta = { id: "supplier-costs", route: "/finance/supplier-costs", title: "Chi phí điện/nước", tabLabel: "Chi phí điện/nước", group: "finance", order: 44, roles: ["CHU_TRO"] };
const types = { DIEN: "Điện", NUOC: "Nước" };
const sources = { HOA_DON_NCC: "Hóa đơn nhà cung cấp", DONG_HO_TONG: "Đồng hồ tổng", UOC_TINH: "Ước tính" };
const escape = escapeHtml;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format();
const dateField = (name, label, required = false) => ({ name, label, type: "date", required });
const reasonField = { name: "reason", label: "Lý do", type: "textarea", required: true, maxLength: 1000 };

function editFields(editing) {
  return [
    { name: "nguon", label: "Nguồn", type: "select", required: true, options: Object.entries(sources).map(([value, label]) => ({ value, label })) },
    { name: "luong", label: "Tiêu thụ (kWh hoặc m³)", type: "number", min: 0, step: "0.001" },
    { name: "don_gia", label: "Đơn giá bình quân tham khảo", type: "number", min: 0, step: "0.01" },
    { name: "so_tien", label: "Số tiền thực tế (đ)", type: "number", min: 0, step: "0.01", required: true },
    { name: "so_hoa_don", label: "Số hóa đơn", maxLength: 100 }, dateField("ngay_hoa_don", "Ngày hóa đơn"),
    { name: "trang_thai_tra", label: "Trạng thái trả", type: "select", required: true,
      options: [{ value: "CHUA_TRA", label: "Chưa trả" }, { value: "DA_TRA", label: "Đã trả" }] },
    dateField("ngay_tra", "Ngày trả"),
    { name: "ghi_chu", label: "Ghi chú / cách ước tính", type: "textarea", maxLength: 1000 },
    ...(editing ? [reasonField] : []),
  ];
}

function duplicateModal(expenses, submit) {
  openFormModal({
    title: "Đối soát với khoản chi đã ghi",
    submitLabel: "Xác nhận và lưu",
    fields: [
      ...expenses.map((item) => ({ name: item.id, label: `${item.date} · ${money(item.amount)}${item.note ? ` · ${item.note}` : ""}`,
        type: "select", required: true, options: [{ value: "", label: "Chọn cách xử lý" }, { value: "same", label: "Cùng một khoản" }, { value: "different", label: "Khác khoản" }] })),
      reasonField,
    ],
    submit: (raw) => submit({
      sameExpenseIds: expenses.filter((item) => raw[item.id] === "same").map((item) => item.id),
      differentExpenseIds: expenses.filter((item) => raw[item.id] === "different").map((item) => item.id),
      reason: raw.reason,
    }),
  });
}

function appLink(buildingId, period) {
  return `#/finance/supplier-costs?${new URLSearchParams({ buildingId, period })}`;
}

export default { ...meta, async render(context) {
  const params = new URLSearchParams(location.hash.split("?")[1] || "");
  const defaultPeriod = today().slice(0, 7);
  context.main.innerHTML = shellPage("Chi phí điện/nước", "");
  const content = context.main.querySelector("[data-content]");
  const buildings = (await context.api.get("/management/can-tro")).data;
  if (!content.isConnected) return;
  if (!buildings.length) { content.textContent = "Chưa có căn để ghi chi phí."; return; }
  content.innerHTML = `<form class="panel form-grid" data-filters>
    <label>Căn<select name="buildingId">${buildings.map((row) => `<option value="${escape(row.ma_can)}">${escape(row.ten_can)}</option>`).join("")}</select></label>
    <label>Kỳ<input name="period" type="month" required></label>
    <button type="submit" class="btn btn--secondary">Xem kỳ</button></form>
    <section class="panel" data-supplier-result aria-live="polite"></section>`;
  const form = content.querySelector("[data-filters]");
  const selected = buildings.some((row) => row.ma_can === params.get("buildingId")) ? params.get("buildingId") : buildings[0].ma_can;
  form.elements.buildingId.value = selected;
  form.elements.period.value = params.get("period") || defaultPeriod;
  const slot = content.querySelector("[data-supplier-result]");
  form.onsubmit = (event) => {
    event.preventDefault();
    const link = appLink(form.elements.buildingId.value, form.elements.period.value);
    if (location.hash === link) void load(); else location.hash = link;
  };
  async function load() {
    const buildingId = form.elements.buildingId.value;
    const period = form.elements.period.value;
    const scope = `${encodeURIComponent(buildingId)}/${encodeURIComponent(period)}`;
    const base = `/v1/supplier-costs/${scope}`;
    slot.textContent = "Đang tải chi phí…";
    try {
      const { data } = await context.api.get(base);
      if (!slot.isConnected) return;
      const locked = data.lock?.trang_thai === "DA_KHOA";
      slot.innerHTML = `<header><h3>Kỳ ${escape(period)}</h3><p>${locked ? "Đã khóa" : "Đang mở"}</p>
        <button type="button" class="btn btn--secondary" data-lock-action ${!locked && period >= defaultPeriod ? "disabled" : ""}>${locked ? "Mở khóa kỳ" : "Khóa kỳ"}</button></header>
        <p>Đối chiếu điện/nước chung đã ghi trong Thu – chi. Khoản ghi ở mục Khác hoặc Toàn chuỗi cần tự đối chiếu.</p>
        <button type="button" class="btn btn--secondary" data-electricity-suggestion>Gợi ý từ chỉ số điện</button>
        <div class="table-wrap"><table><thead><tr><th>Loại</th><th>Nguồn</th><th>Số tiền</th><th>Trạng thái trả</th><th>Thao tác</th></tr></thead><tbody>
        ${Object.entries(types).map(([type, label]) => {
          const row = data.costs.find((item) => item.loai === type);
          return `<tr><th>${label}</th><td>${row ? escape(sources[row.nguon]) : "—"} ${row?.warnings.length ? "<p>Số tiền lệch so với lượng × đơn giá tham khảo.</p>" : ""}</td>
            <td>${row ? money(row.so_tien) : "—"}</td><td>${row ? row.ngay_tra ? `Đã trả · ${escape(row.ngay_tra)}` : "Chưa trả" : "—"}</td><td>
            <button class="btn btn--secondary" data-type="${type}" data-action="history">Lịch sử</button>
            ${locked ? "" : `<button class="btn btn--secondary" data-type="${type}" data-action="edit">${row ? "Sửa" : "Thêm"}</button>
            ${row && !row.ngay_tra ? `<button class="btn btn--secondary" data-type="${type}" data-action="pay">Đã trả</button>` : ""}
            ${row ? `<button class="btn btn--secondary" data-type="${type}" data-action="cancel">Hủy</button>` : ""}`}</td></tr>`;
        }).join("")}</tbody></table></div>`;
      slot.querySelector("[data-lock-action]").onclick = async () => {
        if (locked) {
          openFormModal({ title: "Mở khóa kỳ", fields: [reasonField], submit: async (value) => {
            await context.api.post(`/v1/period-locks/${scope}/unlock`, value); await load();
          } });
        } else if (await confirmAction(`Khóa kỳ ${period} của căn này?`)) {
          try { await context.api.post(`/v1/period-locks/${scope}/lock`, {}); await load(); }
          catch (error) { showToast(error.message, "error"); }
        }
      };
      let selectedSuggestion;
      slot.querySelector("[data-electricity-suggestion]").onclick = () => {
        openElectricitySuggestion(context.api, base, locked, (suggestion) => {
          selectedSuggestion = suggestion;
          slot.querySelector('[data-type="DIEN"][data-action="edit"]')?.click();
        });
      };
      slot.querySelectorAll("[data-type]").forEach((button) => button.onclick = async () => {
        const { type, action } = button.dataset;
        const row = data.costs.find((item) => item.loai === type);
        const path = `${base}/${type}`;
        if (action === "history") {
          try {
            const { data: history } = await context.api.get(`${path}/history`);
            const dialog = document.createElement("dialog");
            const close = document.createElement("button");
            close.textContent = "Đóng";
            close.onclick = () => dialog.close();
            dialog.innerHTML = `<h3>Lịch sử chi phí ${escape(types[type].toLowerCase())}</h3>${history.costs.length
              ? `<ul>${history.costs.map((entry) => `<li>Bản ${Number(entry.phien_ban)} · ${escape(sources[entry.nguon])} · ${money(entry.so_tien)} · ${entry.trang_thai === "DA_HUY" ? "Đã hủy" : entry.ban_hien_hanh ? "Hiện hành" : "Đã thay thế"}</li>`).join("")}</ul>`
              : "<p>Chưa có phiên bản.</p>"}`;
            dialog.append(close); document.body.append(dialog); dialog.onclose = () => dialog.remove(); dialog.showModal();
          } catch (error) { showToast(error.message, "error"); }
          return;
        }
        if (action !== "edit") {
          openFormModal({ title: action === "pay" ? "Ghi nhận đã trả" : "Hủy chi phí", fields: action === "pay" ? [dateField("ngay_tra", "Ngày trả", true)] : [reasonField],
            initial: { ngay_tra: today() }, submit: async (raw) => { await context.api.post(`${path}/${action}`, { ...raw, version: row.phien_ban }); await load(); } });
          return;
        }
        let editModal;
        const suggestion = type === "DIEN" ? selectedSuggestion : null;
        selectedSuggestion = null;
        const initial = row || { nguon: "HOA_DON_NCC", trang_thai_tra: "CHUA_TRA" };
        openFormModal({ title: row ? "Sửa chi phí điện/nước" : "Thêm chi phí điện/nước", fields: editFields(Boolean(row)),
          initial: suggestion ? { ...initial, nguon: initial.nguon === "UOC_TINH" ? "HOA_DON_NCC" : initial.nguon,
            luong: suggestion.suggestedKwh, so_tien: "" } : initial, onOpen: ({ overlay, form: editor }) => {
            editModal = overlay;
            for (const field of editFields(Boolean(row)).filter((entry) => entry.type === "number")) {
              editor.elements[field.name].step = field.step;
              editor.elements[field.name].min = field.min;
            }
          },
          submit: async (raw) => {
            const payload = { ...raw, ...(row ? { version: row.phien_ban } : {}),
              ...Object.fromEntries(["luong", "don_gia", "so_tien"].map((key) => [key, raw[key] === "" ? null : Number(raw[key])])),
              ngay_hoa_don: raw.ngay_hoa_don || null, ngay_tra: raw.ngay_tra || null };
            if (suggestion) payload.electricitySuggestion = { fingerprint: suggestion.fingerprint, totalMeterKwh: suggestion.totalMeterKwh };
            const send = (body) => row ? context.api.put(path, body) : context.api.post(path, body);
            try { await send(payload); await load(); }
            catch (error) {
              if (error.code !== "SUPPLIER_POSSIBLE_DUPLICATES") throw error;
              duplicateModal(error.details.expenses, async (duplicateDecision) => {
                await send({ ...payload, duplicateDecision }); editModal.remove(); await load();
              });
              return false;
            }
          } });
      });
    } catch (error) { slot.textContent = error.message; }
  }
  await load();
} };
