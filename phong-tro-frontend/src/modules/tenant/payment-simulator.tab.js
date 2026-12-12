import { escapeHtml, shellPage } from "../../shared/components/view.js";
import { decimalVnd } from "../../shared/format-money.mjs";

const statuses = { PENDING: "Đang chờ", SUCCESS: "Thành công", FAILED: "Thất bại", EXPIRED: "Hết hạn" };
const outcomes = {
  DA_GHI_THU: "Đã ghi nhận thanh toán.",
  DA_CAP_NHAT: "Đã cập nhật trạng thái phiên.",
  BO_QUA_TRUNG: "Sự kiện đã được xử lý ở lần gửi trước.",
  BO_QUA_DA_XU_LY: "Phiên đã xử lý, số dư giữ nguyên.",
  CAN_XEM_LAI: "Chủ trọ sẽ kiểm tra sự kiện này.",
  TU_CHOI: "Sự kiện bị từ chối.",
};
const actions = {
  SUCCESS: "Thành công", FAILED: "Thất bại", EXPIRED: "Hết hạn",
  duplicate: "Gửi trùng sự kiện", late: "Gửi trễ (sau khi hết hạn)",
};

export default {
  id: "payment-simulator", route: "/tenant/payment-simulator", group: "tenant",
  title: "Thanh toán trực tuyến (giả lập)", roles: ["KHACH_THUE"], hiddenFromNav: true,
  async render({ main, api }) {
    const id = new URLSearchParams(globalThis.window.location.hash.split("?")[1]).get("session");
    const path = `/v1/payment-simulator/sessions/${encodeURIComponent(id || "")}`;
    main.innerHTML = shellPage("Thanh toán trực tuyến (giả lập)", "");
    const root = main.querySelector("[data-content]");
    root.innerHTML = '<p role="status" data-message>Đang tải phiên thanh toán…</p><section class="panel" data-session hidden></section>';
    const message = root.querySelector("[data-message]");
    const panel = root.querySelector("[data-session]");

    function renderSession(session) {
      const billId = encodeURIComponent(session.billId);
      const back = session.postLiquidation
        ? `#/tenant/rental-info?contract=${encodeURIComponent(session.contractId)}&billId=${billId}`
        : `#/tenant/finance?billId=${billId}`;
      panel.innerHTML = `<h3>MOCKPAY</h3>
        <p>Mã phiên <code>${escapeHtml(session.reference)}</code></p>
        <p>Số tiền <strong>${decimalVnd(session.amount)} đ</strong></p>
        <p>Trạng thái <strong>${escapeHtml(statuses[session.status] || session.status)}</strong>${session.late ? " · Đã ghi thu đến trễ" : ""}</p>
        <p>Hết hạn lúc ${escapeHtml(new Date(session.expiresAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }))}</p>
        <div class="table-actions">${Object.entries(actions).map(([action, label]) => {
          const allowed = action === "duplicate" || session.status === "PENDING" || (action === "late" && session.status === "EXPIRED");
          return `<button class="btn btn--secondary" type="button" data-action="${action}" ${allowed ? "" : "disabled"}>${label}</button>`;
        }).join("")}</div><p><a href="${back}">Quay lại phiếu thu</a></p>`;
      panel.hidden = false;
    }

    try {
      if (!id) throw new Error("Thiếu mã phiên thanh toán.");
      const response = await api.get(path);
      if (!root.isConnected) return;
      renderSession(response.data);
      message.textContent = "";
    } catch (error) {
      message.textContent = error.status === 404 ? "Phiên thanh toán không khả dụng." : error.message;
    }

    panel.addEventListener("click", async (event) => {
      const action = event.target.closest("[data-action]")?.dataset.action;
      if (!action) return;
      const buttons = [...panel.querySelectorAll("[data-action]:enabled")];
      buttons.forEach((button) => { button.disabled = true; });
      try {
        const { data } = await api.post(`${path}/events`, { action });
        message.textContent = outcomes[data.result] || data.result;
        renderSession((await api.get(path)).data);
      } catch (error) {
        message.textContent = error.message;
        buttons.forEach((button) => { button.disabled = false; });
      }
    });
  },
};
