import { shellPage } from "../../shared/components/view.js";
import { showToast } from "../../shared/components/toast.js";
import { summaryMarkup, postDebtMarkup, billsMarkup, billDetailMarkup, paymentsMarkup, canSubmitEvidence, billListPath, paymentListPath, requestLoader } from "./tenant-billing.model.mjs";
import { bindEvidenceForm, evidenceFormMarkup } from "./tenant-payment-evidence.js";
import { addSimulatorButton } from "./tenant-payment-simulator.js";
import "../residents-contracts/contracts.css";
import "../../shared/components/content-card.css";
import "./tenant-finance.css";

let activeDetail;
function sectionLoader(slot, api, render, bind = () => {}) {
  return requestLoader(api, {
    active: () => slot.isConnected,
    loading: () => { slot.innerHTML = '<p role="status">Đang tải dữ liệu...</p>'; },
    ready: (response) => { slot.innerHTML = render(response); bind(slot, response); },
    error: (error, retry) => {
      slot.innerHTML = '<p role="alert" data-error></p><button type="button" class="btn btn--secondary" data-retry>Thử lại</button>';
      slot.querySelector("[data-error]").textContent = error.message || "Không thể tải dữ liệu";
      slot.querySelector("[data-retry]").addEventListener("click", retry);
    },
  });
}
function bindDetails(slot, context, refresh, alive) {
  slot.querySelectorAll("[data-bill-detail]").forEach((button) => button.addEventListener("click", () => {
    if (!button.disabled) openBill(context, button.dataset.billDetail, button, refresh, alive);
  }));
}
function openBill(context, id, trigger, refreshPage, alive, paymentId) {
  if (activeDetail?.id === id) return;
  activeDetail?.close(); trigger.disabled = true;
  const overlay = document.createElement("div"); overlay.className = "modal-overlay";
  overlay.innerHTML = '<div class="modal-dialog contract-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="tenant-bill-title"><div class="modal-header"><h3 id="tenant-bill-title">Chi tiết phiếu và lịch sử thanh toán</h3><button type="button" class="modal-close-btn" data-close aria-label="Đóng">×</button></div><div class="modal-body contract-detail-body"><p role="status" data-proof-result hidden></p><section data-bill-info></section><section><h4>Lịch sử giao dịch</h4><div data-payments></div><div data-proof-view hidden><p role="status" data-proof-view-status></p><img class="tenant-proof-image" data-proof-view-image alt="Ảnh minh chứng thanh toán" hidden><button type="button" class="btn btn--secondary" data-close-proof>Đóng ảnh</button></div></section></div><div class="modal-footer"><button type="button" class="btn btn--secondary" data-refresh-detail>Cập nhật số liệu</button><button type="button" class="btn btn--secondary" data-close>Đóng</button></div></div>';
  const viewer = overlay.querySelector("[data-proof-view]");
  const viewImage = viewer.querySelector("[data-proof-view-image]");
  const viewStatus = viewer.querySelector("[data-proof-view-status]");
  let clearForm = () => {};
  let imageVersion = 0;
  let imageUrl;
  let imageTrigger;
  let paymentPage = 1;
  const clearImage = (restoreFocus = false) => {
    imageVersion++;
    viewer.hidden = true;
    viewImage.hidden = true;
    viewImage.removeAttribute("src");
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    if (restoreFocus && imageTrigger?.isConnected) imageTrigger.focus();
    imageUrl = undefined;
    imageTrigger = undefined;
  };
  const close = () => {
    clearForm();
    clearImage();
    document.removeEventListener("keydown", onKeydown);
    window.removeEventListener("hashchange", close); window.removeEventListener("isk19:session-expired", close);
    overlay.remove(); trigger.disabled = false;
    if (activeDetail?.overlay === overlay) activeDetail = null;
    if (trigger.isConnected) trigger.focus();
  };
  const onKeydown = (event) => { if (event.key === "Escape") close(); };
  document.addEventListener("keydown", onKeydown);
  window.addEventListener("hashchange", close, { once: true }); window.addEventListener("isk19:session-expired", close, { once: true });
  overlay.addEventListener("click", (event) => { if (event.target === overlay || event.target.closest("[data-close]")) close(); });
  document.body.appendChild(overlay);
  overlay.querySelector("[data-close]").focus();
  const loadBill = sectionLoader(overlay.querySelector("[data-bill-info]"), context.api,
    (result) => billDetailMarkup(result.data) + (canSubmitEvidence(result.data) ? evidenceFormMarkup : ""),
    (slot, result) => {
      addSimulatorButton(slot, result.data, context);
      clearForm = slot.querySelector("[data-proof-form]") ? bindEvidenceForm(slot, result.data, context, async (payment) => {
        const pending = payment.trang_thai_xac_nhan === "CHO_XAC_NHAN";
        const message = pending ? "Đã gửi minh chứng. Vui lòng chờ Chủ trọ xác nhận." : "Minh chứng này đã được ghi nhận trước đó. Xem trạng thái trong lịch sử.";
        const feedback = overlay.querySelector("[data-proof-result]");
        feedback.textContent = message;
        feedback.hidden = false;
        showToast(message, "success");
        paymentPage = 1;
        await Promise.all([reload({ force: true, received: true }), refreshPage({ detail: false, force: true })]);
      }) : () => {};
    });
  const viewProof = async (payment, button) => {
    clearImage();
    const version = imageVersion;
    imageTrigger = button;
    viewer.hidden = false;
    viewStatus.textContent = "Đang tải ảnh minh chứng…";
    button.disabled = true;
    try {
      const { blob } = await context.api.getBlob(`/v1/payments/${encodeURIComponent(payment.ma_giao_dich)}/evidence`);
      if (version !== imageVersion || !overlay.isConnected) return;
      if (!["image/png", "image/jpeg"].includes(blob.type)) throw new Error("Tệp minh chứng không phải ảnh hợp lệ.");
      imageUrl = viewImage.src = URL.createObjectURL(blob);
      await viewImage.decode();
      if (version !== imageVersion || !overlay.isConnected) return;
      viewImage.hidden = false;
      viewStatus.textContent = "";
    } catch (error) {
      if (version !== imageVersion || !overlay.isConnected) return;
      if (imageUrl) {
        URL.revokeObjectURL(imageUrl);
        imageUrl = undefined;
        viewImage.removeAttribute("src");
      }
      viewStatus.textContent = error.name === "EncodingError" ? "Không thể hiển thị ảnh minh chứng." : (error.message || "Không thể tải ảnh minh chứng.");
    } finally { button.disabled = false; }
  };
  const loadPayments = sectionLoader(overlay.querySelector("[data-payments]"), context.api, (result) => paymentsMarkup(result.data, result.pagination), (slot, response) => {
    paymentPage = response.pagination?.page || 1;
    const pageTo = (page) => { clearImage(); paymentPage = page; return loadPayments(paymentListPath(id, page)); };
    slot.querySelector("[data-payment-prev]")?.addEventListener("click", () => pageTo(paymentPage - 1));
    slot.querySelector("[data-payment-next]")?.addEventListener("click", () => pageTo(paymentPage + 1));
    slot.querySelectorAll("[data-view-proof]").forEach((button) => button.addEventListener("click", () =>
      viewProof(response.data[Number(button.dataset.viewProof)], button)));
    if (paymentId) [...slot.querySelectorAll("[data-payment-id]")]
      .find((row) => row.dataset.paymentId === paymentId)?.scrollIntoView?.({ block: "nearest" });
  });
  function reload(options) {
    if (!overlay.isConnected || !alive()) return;
    if (!options?.received && overlay.querySelector('[data-proof-form][aria-busy="true"]')) return;
    clearForm();
    clearImage();
    return Promise.all([
      loadBill(`/khoan-phai-thu/${encodeURIComponent(id)}`, options),
      loadPayments(paymentListPath(id, paymentPage), options),
    ]);
  }
  activeDetail = { id, overlay, close, reload };
  overlay.querySelector("[data-close-proof]").onclick = () => clearImage(true);
  const detailRefresh = overlay.querySelector("[data-refresh-detail]");
  detailRefresh.onclick = async () => {
    detailRefresh.disabled = true;
    try { await refreshPage({ force: true }); }
    finally { detailRefresh.disabled = false; }
  };
  reload();
}

export default {
  id: "tenant-finance", route: "/tenant/finance", title: "Tài chính", tabLabel: "Khoản phải trả", group: "tenant-finance", order: 20, roles: ["KHACH_THUE"],
  async render(context) {
    activeDetail?.close();
    context.main.innerHTML = shellPage("Khoản phải trả", "");
    const content = context.main.querySelector("[data-content]");
    const alive = () => content.isConnected;
    const refreshButton = document.createElement("button");
    refreshButton.type = "button"; refreshButton.className = "btn btn--secondary content-card-action";
    refreshButton.textContent = "Cập nhật số liệu";
    content.before(refreshButton);
    content.innerHTML = '<div class="content-card-stack"><section class="panel panel--padded" data-summary></section><section class="panel panel--padded"><h2>Lịch sử phiếu</h2><form class="tenant-finance-period-form" data-period-form><label>Kỳ xem lịch sử <input class="form-control" type="month" name="period" aria-label="Kỳ xem lịch sử"></label><div class="tenant-finance-period-form__actions"><button type="submit" class="btn btn--primary">Xem kỳ</button><button type="button" class="btn btn--secondary" data-all-periods>Tất cả kỳ</button></div></form><div class="content-card-stack" data-bills></div></section><section class="panel panel--padded" data-post-debt></section></div>';
    const summarySlot = content.querySelector("[data-summary]"); const postSlot = content.querySelector("[data-post-debt]");
    const loadSummary = sectionLoader(summarySlot, context.api, (result) => summaryMarkup(result.data), (_slot, result) => {
      postSlot.innerHTML = postDebtMarkup(result.data.postLiquidationDebt); bindDetails(postSlot, context, refresh, alive);
    });
    const form = content.querySelector("[data-period-form]"); let period = ""; let page = 1;
    const loadBills = sectionLoader(content.querySelector("[data-bills]"), context.api, (result) => billsMarkup(result.data, result.pagination), (slot, result) => {
      bindDetails(slot, context, refresh, alive);
      page = result.pagination?.page || 1;
      slot.querySelector("[data-bill-prev]")?.addEventListener("click", () => { page = result.pagination.page - 1; loadBills(billListPath(period, page)); });
      slot.querySelector("[data-bill-next]")?.addEventListener("click", () => { page = result.pagination.page + 1; loadBills(billListPath(period, page)); });
    });
    form.addEventListener("submit", (event) => { event.preventDefault(); period = form.elements.namedItem("period").value; page = 1; loadBills(billListPath(period, page)); });
    content.querySelector("[data-all-periods]").addEventListener("click", () => { period = ""; page = 1; form.reset(); loadBills(billListPath(period, page)); });
    let refreshVersion = 0;
    const refresh = async ({ detail = true, force = false } = {}) => {
      if (!alive() || (refreshButton.disabled && !force)) return;
      const version = ++refreshVersion;
      refreshButton.disabled = true; refreshButton.textContent = "Đang cập nhật...";
      refreshButton.setAttribute("aria-busy", "true");
      postSlot.textContent = "";
      try { await Promise.all([loadSummary("/v1/me/billing-summary", { force }), loadBills(billListPath(period, page), { force }), detail && activeDetail?.reload({ force })]); }
      finally {
        if (version === refreshVersion) {
          refreshButton.disabled = false; refreshButton.textContent = "Cập nhật số liệu";
          refreshButton.removeAttribute("aria-busy");
        }
      }
    };
    refreshButton.addEventListener("click", refresh);
    await refresh();
    const params = new URLSearchParams(globalThis.window?.location?.hash?.split("?")[1] || "");
    const billId = params.get("billId");
    if (billId && alive()) openBill(context, billId, refreshButton, refresh, alive, params.get("paymentId"));
  },
};
