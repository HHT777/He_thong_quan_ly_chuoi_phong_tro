import { escapeHtml, money, openFormModal, shellPage } from "../../shared/components/view.js";
import { expenseLabel } from "./report.model.mjs";
import { expensePayload, expenseCreateKey, expenseFormErrors, filterExpenses } from "./cashflow.model.mjs";
import "./cashflow.css";

const endpoint = "/management/thu-chi";
const categories = ["SUA_CHUA", "BAO_TRI", "VE_SINH", "DIEN_CHUNG", "NUOC_CHUNG", "KHAC"];
const naturalExpenseNotes = {
  SUA_CHUA: "Sửa chữa cơ sở vật chất",
  BAO_TRI: "Bảo trì thiết bị và khu vực chung",
  VE_SINH: "Vệ sinh khu vực chung",
  DIEN_CHUNG: "Thanh toán điện khu vực chung",
  NUOC_CHUNG: "Thanh toán nước khu vực chung",
  KHAC: "Chi phí vận hành",
};
const displayExpenseNote = (row) => {
  const note = String(row.ghi_chu || "").trim();
  if (!note || /SEED_HIST_2026|giả lập|mô phỏng/i.test(note)) return naturalExpenseNotes[row.loai_khoan_chi] || "Chi phí vận hành";
  return note;
};

const fields = (buildings, row, chainScopeAvailable) => [
  { name: "loai_khoan_chi", label: "Loại khoản chi", options: [...new Set([...categories, ...(row?.loai_khoan_chi ? [row.loai_khoan_chi] : [])])].map((code) => ({ value: code, label: expenseLabel(code) })), required: true },
  { name: "so_tien", label: "Số tiền (VND)", type: "number", required: true },
  { name: "ngay_phat_sinh", label: "Ngày phát sinh", type: "date", required: true },
  { name: "pham_vi", label: "Phạm vi", options: [
    { value: "CAN_TRO", label: "Một căn" },
    ...(chainScopeAvailable ? [{ value: "TOAN_CHUOI", label: "Toàn chuỗi" }] : []),
  ], required: true },
  { name: "ma_can", label: "Căn trọ (khi chọn Một căn)", options: [{ value: "", label: "Chọn căn" }, ...buildings.map((building) => ({ value: building.ma_can, label: building.ten_can }))] },
  { name: "ghi_chu", label: "Ghi chú", type: "textarea" },
];

export default {
  id: "cashflow", route: "/finance/cashflow", title: "Thu chi", tabLabel: "Thu chi", group: "finance", order: 43, roles: ["CHU_TRO"],
  async render(context) {
    context.main.innerHTML = shellPage("Thu chi", "");
    const content = context.main.querySelector("[data-content]");
    content.classList.add("cashflow-page");
    content.innerHTML = '<div class="cashflow-state" role="status">Đang tải khoản chi...</div>';
    let buildings;
    try {
      const response = await context.api.get("/management/can-tro?scope=owned");
      buildings = Array.isArray(response.data) ? response.data : [];
    } catch (error) {
      content.innerHTML = `<div class="cashflow-state" role="alert">Không tải được danh sách căn: ${escapeHtml(error.message)}</div>`;
      return;
    }
    const buildingNames = new Map(buildings.map((row) => [row.ma_can, row.ten_can]));
    let rows = [];
    let chainScopeAvailable = false;
    let selectedBuildingId = "";
    let fromDate = "";
    let toDate = "";
    let status = "loading";
    let errorMessage = "";
    const paint = () => {
      const visibleRows = filterExpenses(rows, { buildingId: selectedBuildingId, fromDate, toDate });
      const body = status === "loading" ? '<p role="status">Đang tải khoản chi...</p>' : status === "error"
        ? `<p role="alert">${escapeHtml(errorMessage)}</p><button type="button" data-expense-retry>Thử lại</button>`
        : visibleRows.length ? `<div class="cashflow-table-scroll"><table><thead><tr><th>Loại chi</th><th>Căn</th><th>Ngày</th><th>Số tiền</th><th>Ghi chú</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>${visibleRows.map((row) => `<tr><td>${escapeHtml(expenseLabel(row.loai_khoan_chi))}</td><td>${escapeHtml(row.ma_can ? buildingNames.get(row.ma_can) : "Toàn chuỗi")}</td><td>${escapeHtml(row.ngay_phat_sinh)}</td><td class="cashflow-amount">${escapeHtml(money(row.so_tien))}</td><td class="cashflow-note">${escapeHtml(displayExpenseNote(row))}</td><td><span class="cashflow-status ${row.trang_thai === "DA_HUY" ? "cashflow-status--cancelled" : ""}">${row.trang_thai === "DA_HUY" ? "Đã hủy" : row.thay_the_boi ? "Đã thay thế" : "Hiệu lực"}</span></td><td><details class="cashflow-menu"><summary aria-label="Thao tác khoản chi">⋯</summary><div class="cashflow-menu__content"><button type="button" data-expense-view="${escapeHtml(row.ma_khoan_chi)}">Xem chi tiết</button>${row.trang_thai === "HIEU_LUC" && !row.ma_su_co ? `<button type="button" data-expense-edit="${escapeHtml(row.ma_khoan_chi)}">Sửa</button><button type="button" class="cashflow-menu__danger" data-expense-cancel="${escapeHtml(row.ma_khoan_chi)}">Xóa</button>` : ""}</div></details></td></tr>`).join("")}</tbody></table></div>`
          : `<p>${fromDate || toDate ? "Không có khoản chi trong khoảng ngày đã chọn." : selectedBuildingId ? "Không có khoản chi ở căn này." : "Chưa có khoản chi cho các căn đang quản lý."}</p>`;
      content.innerHTML = `<section class="cashflow-panel"><div class="cashflow-heading"><div><h2>Khoản chi</h2><p>Hủy khoản chi sẽ lưu lý do và không tính vào báo cáo.</p></div><button type="button" class="btn btn--primary" data-expense-add ${buildings.length || chainScopeAvailable ? "" : "disabled"}>+ Thêm khoản chi</button></div><div class="cashflow-filters"><label>Căn<select id="cashflow-building-filter" data-expense-building-filter><option value="">Tất cả căn</option>${buildings.map((building) => `<option value="${escapeHtml(building.ma_can)}" ${building.ma_can === selectedBuildingId ? "selected" : ""}>${escapeHtml(building.ten_can)}</option>`).join("")}</select></label><label>Từ ngày<input type="date" data-expense-from-date value="${escapeHtml(fromDate)}"></label><label>Đến ngày<input type="date" data-expense-to-date value="${escapeHtml(toDate)}"></label></div><p class="cashflow-filter-error" data-expense-date-error role="alert" hidden></p>${body}</section>`;
    };
    const refresh = async () => {
      status = "loading"; paint();
      try {
        const response = await context.api.get(endpoint);
        rows = Array.isArray(response.data) ? response.data : [];
        chainScopeAvailable = response.chainScopeAvailable === true;
        status = "ready"; errorMessage = "";
      } catch (error) { status = "error"; errorMessage = error.message; }
      paint();
    };
    const openExpense = (row) => {
      if (row && (row.ma_su_co || row.trang_thai !== "HIEU_LUC")) return;
      let key, previousPayload;
      return openFormModal({
      title: row ? "Sửa khoản chi" : "Thêm khoản chi", fields: fields(buildings, row, chainScopeAvailable),
      initial: row ? { ...row, so_tien: String(row.so_tien).replace(/^(\d+)\.0+$/, "$1") }
        : { ngay_phat_sinh: new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }), pham_vi: buildings.length ? "CAN_TRO" : "TOAN_CHUOI", ma_can: buildings[0]?.ma_can || "" },
      submitLabel: row ? "Lưu thay đổi" : "Thêm khoản chi",
      fieldErrors: true,
      onError: expenseFormErrors,
      onOpen: ({ form }) => {
        const { ma_can: building, pham_vi: scope, so_tien: amount } = form.elements;
        amount.min = "1";
        amount.step = "1";
        const updateScope = () => {
          const chain = scope.value === "TOAN_CHUOI";
          building.disabled = chain;
          building.required = !chain;
          building.closest(".modal-field").hidden = chain;
        };
        scope.addEventListener("change", updateScope);
        updateScope();
      },
      submit: async (raw) => {
        const payload = expensePayload(raw, [...categories, ...(row?.loai_khoan_chi ? [row.loai_khoan_chi] : [])]);
        if (payload.ma_can && !buildingNames.has(payload.ma_can)) throw new Error("Căn trọ không hợp lệ.");
        if (row) await context.api.put(`${endpoint}/${encodeURIComponent(row.ma_khoan_chi)}`, payload);
        else {
          const encoded = JSON.stringify(payload);
          if (encoded !== previousPayload) { key = expenseCreateKey(); previousPayload = encoded; }
          await context.api.post(endpoint, payload, { "Idempotency-Key": key });
        }
        await refresh();
      },
      });
    };
    const openExpenseDetails = (row) => {
      const overlay = document.createElement("div");
      overlay.className = "modal-overlay";
      const entries = [
        ["Loại chi", expenseLabel(row.loai_khoan_chi)],
        ["Căn", row.ma_can ? buildingNames.get(row.ma_can) || "Căn không còn trong danh sách" : "Toàn chuỗi"],
        ["Ngày phát sinh", row.ngay_phat_sinh],
        ["Số tiền", money(row.so_tien)],
        ["Trạng thái", row.trang_thai === "DA_HUY" ? "Đã hủy" : row.thay_the_boi ? "Đã thay thế" : "Hiệu lực"],
        ["Ghi chú", displayExpenseNote(row)],
        ...(row.ly_do_huy ? [["Lý do xóa", row.ly_do_huy]] : []),
      ];
      overlay.innerHTML = `<div class="modal-dialog cashflow-detail" role="dialog" aria-modal="true" aria-labelledby="cashflow-detail-title"><div class="modal-header"><h3 class="modal-title" id="cashflow-detail-title">Chi tiết khoản chi</h3><button type="button" class="modal-close-btn" aria-label="Đóng" data-cashflow-close>×</button></div><dl class="cashflow-detail__list">${entries.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl><div class="modal-footer"><button type="button" class="btn btn--secondary" data-cashflow-close>Đóng</button></div></div>`;
      const close = () => overlay.remove();
      overlay.addEventListener("click", (event) => { if (event.target === overlay || event.target.closest("[data-cashflow-close]")) close(); });
      document.body.appendChild(overlay);
    };
    content.addEventListener("click", (event) => {
      if (event.target.closest("[data-expense-retry]")) { refresh(); return; }
      if (event.target.closest("[data-expense-add]")) { openExpense(null); return; }
      const view = event.target.closest("[data-expense-view]");
      if (view) { const row = rows.find((item) => item.ma_khoan_chi === view.dataset.expenseView); if (row) openExpenseDetails(row); return; }
      const edit = event.target.closest("[data-expense-edit]");
      if (edit) { const row = rows.find((item) => item.ma_khoan_chi === edit.dataset.expenseEdit); if (row) openExpense(row); return; }
      const cancel = event.target.closest("[data-expense-cancel]");
      if (!cancel) return;
      const row = rows.find((item) => item.ma_khoan_chi === cancel.dataset.expenseCancel);
      if (!row || row.ma_su_co || row.trang_thai !== "HIEU_LUC") return;
      openFormModal({ title: "Hủy khoản chi", fields: [{ name: "reason", label: "Lý do hủy", type: "textarea", required: true }], submitLabel: "Xác nhận hủy",
        submit: async ({ reason }) => {
          if (!reason.trim()) throw new Error("Cần nhập lý do hủy.");
          await context.api.request(`${endpoint}/${encodeURIComponent(row.ma_khoan_chi)}`, { method: "DELETE", body: JSON.stringify({ reason: reason.trim() }) });
          await refresh();
        } });
    });
    content.addEventListener("change", (event) => {
      const filter = event.target.closest("[data-expense-building-filter]");
      if (filter) { selectedBuildingId = filter.value; paint(); return; }
      if (!event.target.matches("[data-expense-from-date], [data-expense-to-date]")) return;
      const nextFrom = content.querySelector("[data-expense-from-date]").value;
      const nextTo = content.querySelector("[data-expense-to-date]").value;
      const invalid = Boolean(nextFrom && nextTo && nextFrom > nextTo);
      const error = content.querySelector("[data-expense-date-error]");
      error.textContent = invalid ? "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc." : "";
      error.hidden = !invalid;
      if (invalid) return;
      fromDate = nextFrom; toDate = nextTo; paint();
    });
    await refresh();
  },
};
