import { shellPage, escapeHtml, date, confirmAction } from "../../shared/components/view.js";
import { go } from "../../core/router.js";
import { routeAllowed } from "../../core/router.js";
import { mountInbox } from "./inbox-view.mjs";
import { inboxTarget, openInboxItem, ownerIncidentTarget } from "./notification-target.mjs";
import "./inbox.css";

const TYPE_LABELS = {
  HOP_DONG: "Hợp đồng",
  PHIEU_THU: "Phiếu thu",
  THANH_TOAN_KY: "Phiếu thu",
  CONG_NO: "Công nợ",
  THANH_TOAN: "Thanh toán",
  CHI_SO_DIEN: "Chỉ số điện",
  THONG_BAO_CHU_TRO: "Thông báo",
  SU_CO: "Sự cố",
  SU_CO_MOI: "Sự cố",
  KET_QUA_SU_CO: "Sự cố",
  SU_CO_DA_XU_LY: "Sự cố",
  GIU_PHONG_QUA_HAN: "Giữ phòng",
  CHUYEN_PHONG: "Chuyển phòng",
  THANH_LY_HOP_DONG: "Trả phòng",
  KET_QUA_YEU_CAU: "Yêu cầu",
  YEU_CAU: "Yêu cầu",
  BAT_DAU_TRA_PHONG: "Trả phòng & thanh lý",
  RUT_DUYET_TRA_PHONG: "Trả phòng",
  YEU_CAU_DAT_LAI_MAT_KHAU: "Tài khoản",
  CAN_KHOA_TAI_KHOAN: "Cần xác nhận khóa",
  RUT_YEU_CAU_TRA_PHONG: "Yêu cầu đã rút",
  DE_NGHI_HUY_TRA_PHONG: "Đề nghị hủy trả phòng",
  KET_QUA_HUY_TRA_PHONG: "Kết quả đề nghị hủy",
};

async function getAll(api, path) {
  const rows = [];
  for (let page = 1; ; page += 1) {
    const separator = path.includes("?") ? "&" : "?";
    const response = await api.get(`${path}${separator}limit=100&page=${page}`);
    rows.push(...(Array.isArray(response.data) ? response.data : []));
    if (!response.pagination?.hasNext) return rows;
  }
}

function contractLabels(contracts = []) {
  const labels = new Map();
  for (const contract of contracts) {
    const id = String(contract.ma_hop_dong || "");
    if (!id) continue;
    const parts = [
      contract.khachThue?.ho_ten,
      contract.phongTro?.canTro?.ten_can,
      contract.phongTro?.so_phong ? `Phòng ${contract.phongTro.so_phong}` : null,
    ].filter(Boolean);
    labels.set(id, { ...contract, label: parts.length ? parts.join(" · ") : "Hợp đồng thuê phòng" });
  }
  return labels;
}

export function notificationTarget(row, _contracts, role) {
  if (role === "CHU_TRO" && ["SU_CO", "SU_CO_MOI", "KET_QUA_SU_CO"].includes(row.loai_thong_bao) && row.target) {
    return ownerIncidentTarget(row);
  }
  return inboxTarget(row, { vai_tro: role }, () => true);
}

function readableContent(row, contracts) {
  let content = String(row.noi_dung || "");
  for (const [id, contract] of contracts) content = content.replaceAll(id, contract.label);
  return content.replace(/\s+/g, " ").trim();
}

export default {
  id: "inbox", route: "/notifications/inbox", title: "Thông báo", tabLabel: "Hộp thư",
  group: "notifications", order: 60, roles: ["CHU_TRO", "KHACH_THUE"],
  async render(context) {
    if (context.user?.vai_tro === "KHACH_THUE") return mountInbox(context, { navigate: go, routeAllowed });
    context.main.innerHTML = shellPage("Thông báo", "");
    const content = context.main.querySelector("[data-content]");
    content.innerHTML = `
      <section class="inbox-panel" aria-label="Hộp thư thông báo">
        <div class="inbox-toolbar">
          <label class="inbox-search"><span class="sr-only">Tìm thông báo</span><input type="search" data-search placeholder="Tìm thông báo..." /></label>
          <span class="inbox-count" data-count role="status"></span>
        </div>
        <p class="inbox-message" data-message role="status" aria-live="polite">Đang tải thông báo...</p>
        <div class="inbox-list" data-list></div>
      </section>`;
    const list = content.querySelector("[data-list]");
    const message = content.querySelector("[data-message]");
    const count = content.querySelector("[data-count]");
    const search = content.querySelector("[data-search]");
    let notifications = [];
    let contracts = new Map();
    const connected = () => content.isConnected;

    const renderRows = () => {
      const query = search.value.trim().toLocaleLowerCase("vi");
      const filtered = notifications.filter((row) => {
        const contentText = readableContent(row, contracts);
        const haystack = `${contentText} ${TYPE_LABELS[row.loai_thong_bao] || "Thông báo"}`.toLocaleLowerCase("vi");
        return haystack.includes(query);
      });
      count.textContent = `${notifications.length} thông báo`;
      list.innerHTML = filtered.length ? filtered.map((row) => `
        <article class="inbox-item" ${notificationTarget(row, contracts, context.user?.vai_tro) || row.targetReason ? `role="link" tabindex="0" data-open-notification="${escapeHtml(row.ma_thong_bao)}"` : ""}>
          <span class="inbox-item__marker" aria-hidden="true"></span>
          <div class="inbox-item__body">
            <div class="inbox-item__meta"><span class="inbox-item__type">${escapeHtml(TYPE_LABELS[row.loai_thong_bao] || "Thông báo")}</span><time>${escapeHtml(date(row.thoi_diem_tao))}</time></div>
            <p>${escapeHtml(readableContent(row, contracts))}</p>
          </div>
          <div class="inbox-item__actions">${notificationTarget(row, contracts, context.user?.vai_tro) ? '<span class="inbox-item__read">Xem mục liên quan →</span>' : ""}<button class="inbox-item__delete" type="button" data-delete-notification="${escapeHtml(row.ma_thong_bao)}" aria-label="Xóa thông báo">Xóa</button></div>
        </article>`).join("") : `<div class="inbox-empty"><strong>${notifications.length ? "Không có thông báo phù hợp" : "Hộp thư đang trống"}</strong><span>${notifications.length ? "Thử thay đổi nội dung tìm kiếm." : "Thông báo mới sẽ xuất hiện tại đây."}</span></div>`;
      list.querySelectorAll("[data-open-notification]").forEach((item) => {
        const open = async () => {
          const row = notifications.find((entry) => String(entry.ma_thong_bao) === item.dataset.openNotification);
          if (!row) return;
          try {
            const { route, reason } = await openInboxItem(context.api, row, context.user, routeAllowed);
            if (!connected()) return;
            window.dispatchEvent(new window.Event("isk19:notifications-changed"));
            if (route) go(route);
            else if (reason) message.textContent = reason;
          } catch (error) {
            if (connected() && error.status !== 401) message.textContent = error.message;
          }
        };
        item.addEventListener("click", (event) => {
          open();
        });
        item.addEventListener("keydown", (event) => {
          if (event.target !== item || !["Enter", " "].includes(event.key)) return;
          event.preventDefault();
          open();
        });
      });
      list.querySelectorAll("[data-delete-notification]").forEach((button) => button.addEventListener("click", async (event) => {
        event.stopPropagation();
        if (!await confirmAction("Xóa thông báo này khỏi hộp thư? Sự cố hoặc yêu cầu liên quan vẫn được giữ nguyên.")) return;
        button.disabled = true;
        try {
          await context.api.del(`/v1/notifications/${encodeURIComponent(button.dataset.deleteNotification)}`);
          if (!connected()) return;
          notifications = notifications.filter((row) => String(row.ma_thong_bao) !== button.dataset.deleteNotification);
          renderRows();
          message.textContent = "Đã xóa thông báo khỏi hộp thư.";
          window.dispatchEvent(new window.Event("isk19:notifications-changed"));
        } catch (error) {
          if (connected() && error.status !== 401) message.textContent = `Không xóa được thông báo: ${error.message}`;
          if (button.isConnected) button.disabled = false;
        }
      }));
    };

    search.addEventListener("input", renderRows);
    try {
      let markError;
      try {
        await context.api.patch("/v1/notifications/read-all", {});
        if (!connected()) return;
        window.dispatchEvent(new window.Event("isk19:notifications-changed"));
      } catch (error) {
        if (error.status === 401 || !connected()) return;
        markError = error;
      }
      const [notificationRows, contractRows] = await Promise.all([
        getAll(context.api, "/v1/notifications"),
        context.user?.vai_tro === "CHU_TRO" ? getAll(context.api, "/hop-dong") : Promise.resolve([]),
      ]);
      if (!connected()) return;
      notifications = notificationRows;
      contracts = contractLabels(contractRows);
      renderRows();
      message.textContent = markError ? `Chưa đánh dấu thông báo đã đọc: ${markError.message}. Tải lại trang để thử lại.` : "";
    } catch (error) {
      if (!connected()) return;
      message.textContent = `Không tải được thông báo: ${error.message}`;
      list.innerHTML = "";
    }
  },
};
