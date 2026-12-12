import { escapeHtml, money, openFormModal, shellPage } from "../../shared/components/view.js";
import { mountMockpayEvents } from "./mockpay-events.js";

const statuses = { CHO_XAC_NHAN: "Chờ xác nhận", DA_XAC_NHAN: "Đã xác nhận", DA_HUY: "Đã hủy", TU_CHOI: "Từ chối" };
const filterOptions = { ALL: "Tất cả", MISMATCH: "Lệch số", STALE: "Chờ quá lâu", CANCELLED: "Đã hủy", SURPLUS: "Tiền thừa chờ xử lý" };

export default {
  id: "reconciliation", route: "/finance/reconciliation", group: "finance", title: "Đối soát", tabLabel: "Đối soát", order: 47, roles: ["CHU_TRO"],
  async render({ main, api }) {
    main.innerHTML = shellPage("Đối soát thanh toán", "");
    const root = main.querySelector("[data-content]");
    root.innerHTML = `<form class="panel form-grid" data-reconciliation-filter>
      <label>Mã phiếu thu <input name="billId"></label>
      <label>Mã giao dịch <input name="paymentId"></label>
      <label>Trạng thái <select name="status">${Object.entries(filterOptions).map(([key, label]) => `<option value="${key}">${label}</option>`).join("")}</select></label>
      <button class="btn btn--primary" type="submit">Áp dụng bộ lọc</button>
      </form><p role="status" data-message></p><div class="table-wrap" data-results></div>
      <div class="table-actions"><button class="btn btn--secondary" data-back>Trang trước</button><button class="btn btn--secondary" data-next>Trang sau</button></div>
      <section class="panel" data-mockpay-events hidden></section>`;
    const form = root.querySelector("form");
    const results = root.querySelector("[data-results]");
    const message = root.querySelector("[data-message]");
    const back = root.querySelector("[data-back]");
    const next = root.querySelector("[data-next]");
    const params = new URLSearchParams(window.location.hash.split("?")[1]);
    form.elements.paymentId.value = params.get("paymentId") || "";
    let rows = [], page = 1, revision = 0;

    async function load() {
      const version = ++revision;
      back.disabled = next.disabled = true;
      results.replaceChildren();
      message.textContent = "Đang tải dữ liệu đối soát…";
      const query = new URLSearchParams({ billId: form.elements.billId.value.trim(),
        paymentId: form.elements.paymentId.value.trim(), status: form.elements.status.value, page: String(page) });
      try {
        const response = await api.get(`/v1/payments/reconciliation?${query}`);
        if (version !== revision || !root.isConnected) return;
        rows = response.data.rows;
        back.disabled = page === 1;
        next.disabled = !response.data.hasNext;
        message.textContent = rows.length ? `Trang ${page}` : "Không có dữ liệu phù hợp.";
        if (!rows.length) return;
        results.innerHTML = `<table><thead><tr><th>Phiếu thu</th><th>Đối chiếu</th><th>Giao dịch</th><th>Biên nhận</th><th>Thao tác</th></tr></thead><tbody>${rows.map((row, index) => `
          <tr><td>Phòng ${escapeHtml(row.roomName)} · ${escapeHtml(`${row.month}/${row.year}`)}<br><code>${escapeHtml(row.billId)}</code>${row.billType === "SAU_THANH_LY" ? "<br>Nợ sau thanh lý" : ""}</td>
          <td>${money(row.billed)} phải thu<br>${money(row.confirmedCash)} đã xác nhận<br>${money(row.depositOffset)} khấu trừ cọc<br>${money(row.remaining)} còn nợ${row.mismatch ? "<br><strong>Lệch số</strong>" : ""}</td>
          <td><code>${escapeHtml(row.paymentId || "—")}</code><br>${escapeHtml(statuses[row.paymentStatus] || "—")}${row.stale ? " · <strong>Chờ quá lâu</strong>" : ""}${row.paymentId ? `<br>${money(row.paymentAmount)}` : ""}${row.paymentSource === "CONG_THANH_TOAN" ? "<br>Thanh toán trực tuyến" : ""}</td>
          <td><code>${escapeHtml(row.receiptId || "—")}</code>${row.receiptStatus === "DA_HUY" ? "<br>Đã đảo" : ""}</td>
          <td>${row.paymentStatus === "CHO_XAC_NHAN" ? `<button type="button" class="btn btn--secondary" data-action="reject" data-row="${index}">Từ chối</button>` : ""}
          ${row.paymentStatus === "DA_HUY" && row.receiptId ? `<button type="button" class="btn btn--secondary" data-action="replace" data-row="${index}">Tạo thay thế</button>` : ""}
          ${row.surplusStatus === "CHO_DOI_SOAT" ? `<button type="button" class="btn btn--primary" data-action="surplus/resolve" data-row="${index}">Xử lý ${money(row.surplusAmount)} tiền thừa</button>` : ""}</td></tr>`).join("")}</tbody></table>`;
      } catch (error) {
        if (version === revision && root.isConnected) message.textContent = error.message;
      }
    }

    form.onsubmit = (event) => { event.preventDefault(); page = 1; void load(); };
    back.onclick = () => { page--; void load(); };
    next.onclick = () => { page++; void load(); };
    results.addEventListener("click", (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      const row = rows[Number(button.dataset.row)];
      const action = button.dataset.action;
      const fields = [{ name: "reason", label: "Lý do", type: "textarea", required: true }];
      if (action === "replace") fields.unshift({ name: "amount", label: "Số tiền xác nhận", type: "number", required: true });
      if (action === "surplus/resolve") fields.unshift(
        { name: "action", label: "Cách xử lý", type: "select", options: [{ value: "apply", label: "Bù vào phiếu sau" }, { value: "refund", label: "Ghi nhận đã hoàn" }, { value: "reject", label: "Từ chối" }] },
        { name: "billId", label: "Mã phiếu kỳ sau nếu chọn bù" },
      );
      openFormModal({ title: button.textContent, fields, submitLabel: "Xác nhận", submit: async (raw) => {
        const body = action === "replace" ? { ...raw, amount: Number(raw.amount) } : raw;
        await api.post(`/v1/payments/${encodeURIComponent(row.paymentId)}/${action}`, body);
        await load();
      } });
    });
    await Promise.all([load(), mountMockpayEvents(root.querySelector("[data-mockpay-events]"), api, load)]);
  },
};
