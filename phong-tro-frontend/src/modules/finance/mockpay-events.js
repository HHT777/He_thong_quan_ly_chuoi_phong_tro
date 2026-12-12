import { escapeHtml, openFormModal } from "../../shared/components/view.js";
import { decimalVnd } from "../../shared/format-money.mjs";

const path = "/v1/payment-simulator/events";
const labels = {
  DA_GHI_THU: "Đã ghi thu", DA_CAP_NHAT: "Đã cập nhật phiên",
  BO_QUA_DA_XU_LY: "Đã xử lý trước đó", CAN_XEM_LAI: "Cần xem lại", TU_CHOI: "Từ chối",
  SESSION_BILL_OR_AMOUNT_MISMATCH: "Lệch mã phiếu hoặc số tiền", FAILED_SESSION: "Phiên đã thất bại",
};

export async function mountMockpayEvents(panel, api, refreshPayments) {
  panel.innerHTML = `<h3>Nhật ký thanh toán trực tuyến</h3>
    <label><input type="checkbox" data-review-only> Chỉ hiện sự kiện cần xem lại</label>
    <p role="status" data-event-message></p><div class="table-wrap" data-events></div>
    <div class="table-actions"><button type="button" class="btn btn--secondary" data-prev>Trang trước</button>
    <button type="button" class="btn btn--secondary" data-next>Trang sau</button></div>`;
  const filter = panel.querySelector("[data-review-only]");
  const content = panel.querySelector("[data-events]");
  const status = panel.querySelector("[data-event-message]");
  const prev = panel.querySelector("[data-prev]");
  const next = panel.querySelector("[data-next]");
  let page = 1;
  let version = 0;
  let rows = [];

  async function load() {
    const request = ++version;
    prev.disabled = next.disabled = true;
    content.replaceChildren();
    status.textContent = "Đang tải nhật ký…";
    try {
      const { data } = await api.get(`${path}?page=${page}${filter.checked ? "&review=true" : ""}`);
      if (request !== version || !panel.isConnected) return;
      panel.hidden = false;
      rows = data.rows;
      status.textContent = rows.length ? `Trang ${page}` : "Không có sự kiện phù hợp.";
      prev.disabled = page === 1;
      next.disabled = !data.hasNext;
      if (!rows.length) return;
      content.innerHTML = `<table><thead><tr><th>Sự kiện</th><th>Phiếu thu</th><th>Kết quả</th><th>Thao tác</th></tr></thead><tbody>
        ${rows.map((row, index) => `<tr><td><code>${escapeHtml(row.eventId)}</code><br>
          ${escapeHtml(row.type)} · ${decimalVnd(row.amount)} đ<br>${escapeHtml(new Date(row.receivedAt).toLocaleString("vi-VN"))}</td>
          <td><code>${escapeHtml(row.session.billId)}</code>
          ${row.reportedBillId && row.reportedBillId.toLowerCase() !== row.session.billId.toLowerCase() ? `<br>Mã phiếu webhook báo <code>${escapeHtml(row.reportedBillId)}</code>` : ""}
          ${row.session.late ? "<br>Ghi thu đến trễ" : ""}</td>
          <td>${row.reviewed ? "Đã đối soát" : escapeHtml(labels[row.result] || row.result)}
          ${row.reason ? `<br>${escapeHtml(labels[row.reason] || row.reason)}` : ""}</td>
          <td>${row.result === "CAN_XEM_LAI" && !row.reviewed ? `<button type="button" class="btn btn--secondary" data-review-event="${index}">Xử lý</button>` : ""}</td></tr>`).join("")}
        </tbody></table>`;
    } catch (error) {
      if (request !== version || !panel.isConnected) return;
      panel.hidden = error.status === 404;
      status.textContent = error.message;
    }
  }

  filter.onchange = () => { page = 1; void load(); };
  prev.onclick = () => { page--; void load(); };
  next.onclick = () => { page++; void load(); };
  content.addEventListener("click", (event) => {
    const button = event.target.closest("[data-review-event]");
    if (!button) return;
    const row = rows[Number(button.dataset.reviewEvent)];
    const mismatch = row.reportedBillId && row.reportedBillId.toLowerCase() !== row.session.billId.toLowerCase();
    const options = [{ value: "ignore", label: "Đánh dấu bỏ qua" }];
    if (row.session.status !== "SUCCESS") options.push({ value: "record", label: "Xác nhận ghi thu theo số tiền sự kiện" });
    openFormModal({
      title: "Đối soát sự kiện MOCKPAY",
      fields: [{ name: "decision", label: "Cách xử lý", options },
        { name: "reason", label: mismatch ? "Lý do (ít nhất 10 ký tự nếu ghi thu)" : "Lý do", type: "textarea", required: true },
        ...(mismatch && options.length > 1 ? [{ name: "confirmBillMismatch", type: "checkbox",
          label: `Tôi xác nhận ghi thu vào phiếu của phiên ${row.session.billId}. Webhook báo phiếu ${row.reportedBillId}.` }] : [])],
      submitLabel: "Xác nhận",
      submit: async (input) => {
        await api.patch(`${path}/${encodeURIComponent(row.id)}`, { ...input, confirmBillMismatch: input.confirmBillMismatch === "true" });
        await Promise.all([load(), refreshPayments()]);
      },
    });
  });
  await load();
}
