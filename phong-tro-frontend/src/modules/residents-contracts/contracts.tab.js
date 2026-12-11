import { listTab } from "../../shared/components/tab-factory.js";
import { submitWithPeriodConfirmation } from "../../shared/components/locked-period-confirmation.js";
import { date, money, openFormModal, escapeHtml, confirmAction } from "../../shared/components/view.js";
import { statusLabel } from "../../shared/components/status-labels.mjs";
import { integerVnd, requiredText } from "../../core/idempotency.js";
import { CONTRACT_MONEY_FIELDS, formatVnd, parseVnd, contractDraftFeedback, contractServerErrors } from "./contract-form.js";
import { loadBuildingScope } from "./building-scope.js";
import { openSettlementPrint } from "../operations/settlement-print.js";
import { defaultContractTerms, readableContractTerms } from "./contract-terms.js";
import "./contracts.css";
const reservationPrefill = () => {
  try { return JSON.parse(sessionStorage.getItem("qlpt:contract-reservation") || "null"); } catch (_) { return null; }
};
const safeHistory = (item) => {
  const row = item.data || {};
  const parse = (value) => { try { return typeof value === "string" ? JSON.parse(value) : value || {}; } catch (_) { return {}; } };
  const before = parse(row.truoc_json);
  const afterEnvelope = parse(row.sau_json);
  const after = parse(afterEnvelope.contract || afterEnvelope);
  const type = item.type === "CHANGE" ? ({ CREATE: "Tạo hợp đồng", UPDATE: "Sửa hợp đồng", UTILITY_RATES: "Cập nhật đơn giá điện nước", LIQUIDATE: "Thanh lý" }[afterEnvelope.action] || "Sửa hợp đồng") : ({ RENEWAL: "Gia hạn", ROOM_TRANSFER: "Chuyển phòng" }[item.type] || "Lịch sử");
  const fields = {
    ngay_bat_dau: ["Ngày bắt đầu", date], ngay_ket_thuc: ["Ngày kết thúc", date],
    gia_thue: ["Giá thuê", money], trang_thai: ["Trạng thái", statusLabel],
    don_gia_dien: ["Đơn giá điện", (v) => `${money(v)}/kWh`],
    don_gia_nuoc: ["Đơn giá nước", (v) => `${money(v)}/người/tháng`],
  };
  const details = item.type === "CHANGE" ? Object.entries(fields)
    .filter(([key]) => String(before[key] ?? "") !== String(after[key] ?? ""))
    .map(([key, [label, format]]) => `${label}: ${after[key] == null ? "—" : format(after[key])}${before[key] == null ? "" : ` (trước: ${format(before[key])})`}`)
    : [item.type === "RENEWAL" ? `Ngày kết thúc mới: ${date(row.ngay_ket_thuc_moi)} (trước: ${date(row.ngay_ket_thuc_cu)}, gia hạn ${row.so_thang} tháng)` : `Chuyển phòng ngày ${date(row.ngay_chuyen)}`];
  if (after.effectivePeriod) details.push(`Áp dụng từ kỳ ${after.effectivePeriod}`);
  if (row.ly_do) details.push(`Lý do: ${row.ly_do}`);
  return { type, date: date(item.occurredAt), details };
};
const numericContractValues = (raw) => ({
  ...raw,
  gia_thue: parseVnd(raw.gia_thue, "gia_thue", { positive: true }),
  tien_coc: parseVnd(raw.tien_coc, "tien_coc"),
  don_gia_dien: parseVnd(raw.don_gia_dien, "don_gia_dien"),
  chi_so_dien_ban_dau: Number(raw.chi_so_dien_ban_dau),
  don_gia_nuoc: parseVnd(raw.don_gia_nuoc, "don_gia_nuoc"),
  da_co_ban_giay_ky: raw.da_co_ban_giay_ky === "true",
  ngay_nhan_coc: raw.ngay_nhan_coc || null,
});

async function openContractDetail(context, row) {
  const previousFocus = document.activeElement;
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.innerHTML = `<div class="modal-dialog contract-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="contract-detail-title">
    <div class="modal-header"><h3 class="modal-title" id="contract-detail-title">Chi tiết hợp đồng</h3>
      <button type="button" class="modal-close-btn" data-close aria-label="Đóng chi tiết hợp đồng">×</button></div>
    <div class="modal-body contract-detail-body">
      <div data-detail>Đang tải chi tiết...</div>
      <section class="contract-detail-deposit"><h4>Trả phòng và thanh lý</h4><p>Khách thuê gửi yêu cầu tại Yêu cầu → Trả phòng. Sau khi chủ trọ duyệt và đến ngày trả, mở Trả phòng & thanh lý để kiểm tra phòng, quyết toán cọc và thanh lý hợp đồng.</p><a class="btn btn--secondary" href="#/residents-contracts/requests">Xem yêu cầu trả phòng</a> <a class="btn btn--secondary" href="#/operations/move-outs">Mở trả phòng & thanh lý</a></section>
      <section class="contract-detail-deposit"><h4>Tiền cọc</h4><div data-deposit>Đang tải tiền cọc...</div></section>
      <section class="contract-detail-history"><h4>Lịch sử hợp đồng</h4><div data-history>Đang tải lịch sử...</div></section>
      <div class="contract-print-state" data-print-state></div>
    </div>
    <div class="modal-footer contract-detail-footer"><button type="button" class="btn btn--secondary" data-close>Đóng</button>
      <button type="button" class="btn btn--primary" data-print disabled>In hợp đồng</button></div>
  </div>`;
  const close = () => {
    document.removeEventListener("keydown", onKeydown);
    overlay.remove();
    if (previousFocus?.isConnected) previousFocus.focus();
  };
  const onKeydown = (event) => { if (event.key === "Escape") close(); };
  overlay.addEventListener("click", (event) => { if (event.target === overlay || event.target.closest("[data-close], a[href^='#/']")) close(); });
  document.addEventListener("keydown", onKeydown);
  document.body.appendChild(overlay);
  overlay.querySelector("[data-close]").focus();
  const detail = overlay.querySelector("[data-detail]");
  const deposit = overlay.querySelector("[data-deposit]");
  const history = overlay.querySelector("[data-history]");
  const state = overlay.querySelector("[data-print-state]");
  const printButton = overlay.querySelector("[data-print]");
  let printFrame = null;
  const loadDetail = async () => {
    try {
      const response = await context.api.get(`/hop-dong/${encodeURIComponent(row.ma_hop_dong)}`);
      const contract = response.data || {};
      if (!overlay.isConnected) return;
      detail.innerHTML = `<dl class="contract-detail-grid">
        <div><dt>Khách thuê</dt><dd>${escapeHtml(contract.khachThue?.ho_ten)}</dd></div>
        <div><dt>Phòng</dt><dd>${escapeHtml(contract.phongTro?.so_phong ? `Phòng ${contract.phongTro.so_phong}` : "Không rõ phòng")}</dd></div>
        <div><dt>Giá thuê hợp đồng</dt><dd>${escapeHtml(money(contract.gia_thue))}</dd></div>
        <div><dt>Trạng thái</dt><dd>${escapeHtml(statusLabel(contract.trang_thai))}</dd></div>
        <div><dt>Ngày bắt đầu</dt><dd>${escapeHtml(date(contract.ngay_bat_dau))}</dd></div>
        <div><dt>Ngày kết thúc</dt><dd>${escapeHtml(date(contract.ngay_ket_thuc))}</dd></div>
        <div class="contract-detail-grid__wide"><dt>Điều khoản bổ sung riêng</dt><dd>${escapeHtml(readableContractTerms(contract.dieu_khoan) || "—")}</dd></div>
      </dl>
      <details class="contract-default-terms"><summary>Điều khoản sử dụng phòng và tài sản (mặc định)</summary>
        <ol>${defaultContractTerms.map((term) => `<li><strong>${escapeHtml(term.title)}</strong><p>${escapeHtml(term.text)}</p></li>`).join("")}</ol>
      </details>`;
    } catch (error) {
      if (!overlay.isConnected) return;
      detail.textContent = `Không tải được chi tiết: ${error.message} `;
      const retry = document.createElement("button"); retry.type = "button"; retry.textContent = "Thử lại";
      retry.addEventListener("click", loadDetail); detail.append(retry);
    }
  };
  const loadHistory = async () => {
    try {
      const result = await context.api.get(`/hop-dong/${encodeURIComponent(row.ma_hop_dong)}/history`);
      if (!overlay.isConnected) return;
      const entries = (result.data || []).map(safeHistory);
      history.innerHTML = entries.map((item) => `<div class="contract-history-item"><strong>${escapeHtml(item.type)}</strong><time>${escapeHtml(item.date)}</time>${item.details.map((detail) => `<p>${escapeHtml(detail)}</p>`).join("")}</div>`).join("") || "Chưa có lịch sử.";
    } catch (error) {
      if (overlay.isConnected) history.textContent = `Không tải được lịch sử: ${error.message}`;
    }
  };
  const loadDeposit = async () => {
    try {
      const result = await context.api.get(`/dat-coc?ma_hop_dong=${encodeURIComponent(row.ma_hop_dong)}&limit=1`);
      if (!overlay.isConnected) return;
      const record = result.data?.[0];
      deposit.innerHTML = record ? `<dl class="contract-detail-grid">
        <div><dt>Số tiền cọc</dt><dd>${escapeHtml(money(record.so_tien_coc))}</dd></div>
        <div><dt>Trạng thái</dt><dd>${escapeHtml(statusLabel(record.trang_thai))}</dd></div>
        <div><dt>Ngày nhận cọc</dt><dd>${escapeHtml(date(record.ngay_nhan_coc))}</dd></div>
        <div><dt>Đã hoàn</dt><dd>${escapeHtml(money(record.so_tien_da_hoan))}</dd></div>
        <div><dt>Đã khấu trừ</dt><dd>${escapeHtml(money(record.so_tien_da_khau_tru))}</dd></div>
      </dl>` : "Chưa có hồ sơ tiền cọc cho hợp đồng này.";
    } catch (error) {
      if (!overlay.isConnected) return;
      deposit.textContent = `Không tải được tiền cọc: ${error.message} `;
      const retry = document.createElement("button"); retry.type = "button"; retry.textContent = "Thử lại";
      retry.addEventListener("click", loadDeposit); deposit.append(retry);
    }
  };
  const loadPrint = async () => {
    printButton.disabled = true;
    state.textContent = "Đang chuẩn bị bản in...";
    try {
      const html = await context.api.getHtml(`/hop-dong/${encodeURIComponent(row.ma_hop_dong)}/print`);
      if (!overlay.isConnected) return;
      const frame = document.createElement("iframe");
      frame.title = "Bản in hợp đồng";
      frame.setAttribute("sandbox", "allow-same-origin allow-modals");
      frame.className = "contract-print-frame";
      frame.addEventListener("load", () => {
        if (!overlay.isConnected) return;
        printFrame = frame;
        printButton.disabled = false;
      }, { once: true });
      frame.srcdoc = html;
      state.textContent = "";
      state.append(frame);
    } catch (error) {
      if (!overlay.isConnected) return;
      state.textContent = `Không tải được bản in: ${error.message} `;
      const retry = document.createElement("button"); retry.type = "button"; retry.textContent = "Thử lại";
      retry.addEventListener("click", loadPrint); state.append(retry);
    }
  };
  printButton.addEventListener("click", () => printFrame?.contentWindow?.print());
  await Promise.all([loadDetail(), loadDeposit(), loadHistory(), loadPrint()]);
}

const contractsTab = listTab({ id: "contracts", route: "/residents-contracts/contracts", title: "Hợp đồng", tabLabel: "Hợp đồng", group: "residents-contracts", order: 31, roles: ["CHU_TRO"] }, {
  title: "Hợp đồng",
  description: "",
  endpoint: "/hop-dong?limit=100",
  loadAllPages: true,
  buildingScope: loadBuildingScope,
  buildingScopeInToolbar: true,
  buildingMatch: (row, scope) => scope.matchesContract(row),
  routeContractFilter: {
    param: "contract",
    id: (row) => row.ma_hop_dong,
    label: (row) => [row.khachThue?.ho_ten, row.phongTro?.canTro?.ten_can, row.phongTro?.so_phong ? `Phòng ${row.phongTro.so_phong}` : null].filter(Boolean).join(" · ") || "Hợp đồng thuê phòng",
  },
  statusOptions: [
    { value: "DANG_HIEU_LUC", label: "Đang hiệu lực" },
    { value: "SAP_HET_HAN", label: "Sắp hết hạn" },
    { value: "HET_HAN", label: "Hết hạn" },
    { value: "DA_THANH_LY", label: "Đã thanh lý" },
  ],
  openDetail: openContractDetail,
  columns: [{ label: "Khách thuê", format: (row) => row.khachThue?.ho_ten || "—" }, { label: "Căn", format: (row) => row.phongTro?.canTro?.ten_can || "—" }, { label: "Phòng", format: (row) => row.phongTro?.so_phong || "—" }, { label: "Giá thuê", format: (row) => money(row.gia_thue) }, { label: "Kết thúc", format: (row) => date(row.ngay_ket_thuc) }, { label: "Trạng thái", key: "trang_thai" }],
  create: {
    label: "Tạo hợp đồng",
    endpoint: "/hop-dong",
    fieldErrors: true,
    validate: (raw) => {
      const feedback = contractDraftFeedback(raw);
      if (raw.tenantMode === "existing" && !raw.ma_khach_thue) feedback.errors.form = "Chọn hồ sơ khách thuê.";
      if (raw.tenantMode !== "existing") {
        if (!raw.khach_ho_ten?.trim()) feedback.errors.form = "Nhập họ tên khách thuê.";
        if (!/^\d{9,15}$/.test(raw.khach_so_dien_thoai || "")) feedback.errors.form = "Số điện thoại khách thuê phải có 9–15 chữ số.";
        if (!raw.khach_cccd_giay_to?.trim()) feedback.errors.form = "Nhập CCCD/giấy tờ khách thuê.";
      }
      return feedback;
    },
    onError: contractServerErrors,
    onOpen: async ({ context, form }) => {
      form.classList.add("contract-create-form");
      for (const name of CONTRACT_MONEY_FIELDS) {
        const input = form.elements.namedItem(name);
        input.value = formatVnd(input.value);
        input.addEventListener("beforeinput", (event) => { if (event.data && !/^\d+$/.test(event.data)) event.preventDefault(); });
        input.addEventListener("paste", (event) => { if (!/^\d+$/.test(event.clipboardData.getData("text"))) event.preventDefault(); });
        input.addEventListener("input", () => { input.value = formatVnd(input.value); });
      }
      form.addEventListener("input", () => { form.querySelector("[data-form-warnings]").textContent = contractDraftFeedback(Object.fromEntries(new FormData(form))).warnings.join(" "); });
      const mode = form.elements.namedItem("tenantMode");
      const selected = form.elements.namedItem("ma_khach_thue");
      const search = form.elements.namedItem("tenantSearch");
      const names = ["khach_ho_ten", "khach_so_dien_thoai", "khach_cccd_giay_to"];
      const hint = document.createElement("p"); hint.setAttribute("role", "status");
      form.insertBefore(hint, form.querySelector(".modal-footer"));
      const normalize = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      let tenants = [];
      const update = () => {
        const existing = mode.value === "existing";
        for (const name of names) { const input = form.elements.namedItem(name); input.closest("label").style.display = existing ? "none" : ""; input.required = !existing; }
        selected.closest("label").style.display = existing ? "" : "none"; selected.required = existing;
        search.closest("label").style.display = existing ? "" : "none";
        hint.replaceChildren();
        if (existing) {
          const query = normalize(search.value);
          const selectedId = selected.value;
          selected.replaceChildren(new Option("Chọn hồ sơ khách", ""));
          for (const tenant of tenants.filter((item) => !query || [item.ho_ten, item.so_dien_thoai, item.cccd_giay_to].some((value) => normalize(value).includes(query)))) selected.add(new Option(`${tenant.ho_ten} · ${tenant.so_dien_thoai}`, tenant.ma_khach_thue));
          selected.value = [...selected.options].some((option) => option.value === selectedId) ? selectedId : "";
          const chosen = tenants.find((item) => String(item.ma_khach_thue) === selected.value);
          if (chosen) hint.textContent = `${chosen.ho_ten} · ${chosen.so_dien_thoai} · ${chosen.hopDongs?.some((contract) => ["DANG_HIEU_LUC", "SAP_HET_HAN"].includes(contract.trang_thai)) ? "Có hợp đồng hiệu lực" : "Chưa có hợp đồng hiệu lực"}`;
        } else {
          const phone = normalize(form.elements.namedItem("khach_so_dien_thoai").value);
          const identity = normalize(form.elements.namedItem("khach_cccd_giay_to").value);
          const match = tenants.find((item) => phone && normalize(item.so_dien_thoai) === phone || identity && normalize(item.cccd_giay_to) === identity);
          if (match) {
            hint.append("Khách này đã có hồ sơ — dùng hồ sơ có sẵn? ");
            const use = document.createElement("button"); use.type = "button"; use.textContent = "Dùng hồ sơ có sẵn";
            use.addEventListener("click", () => { mode.value = "existing"; search.value = match.ho_ten; update(); selected.value = String(match.ma_khach_thue); update(); });
            hint.append(use);
          }
        }
      };
      mode.addEventListener("change", update); search.addEventListener("input", update);
      for (const name of names) form.elements.namedItem(name).addEventListener("input", update);
      selected.addEventListener("change", update);
      update();
      try { tenants = (await context.api.get("/management/khach-thue")).data || []; update(); }
      catch (error) { hint.textContent = `Không tải được hồ sơ khách: ${error.message}`; }
    },
    onCreated: () => sessionStorage.removeItem("qlpt:contract-reservation"),
    initial: () => ({ ma_phong: reservationPrefill()?.roomId || "", ma_dat_giu: reservationPrefill()?.reservationId || "", dieu_khoan: "Áp dụng 8 điều khoản mặc định về sử dụng phòng và tài sản." }),
    fields: (scope) => [
      { name: "ma_dat_giu", label: "Mã giữ phòng (nếu có)" },
      { name: "tenantMode", label: "Khách thuê", options: [{ value: "new", label: "Khách mới" }, { value: "existing", label: "Khách đã có" }] },
      { name: "khach_ho_ten", label: "Họ tên khách thuê" }, { name: "khach_so_dien_thoai", label: "Số điện thoại khách thuê" }, { name: "khach_cccd_giay_to", label: "CCCD/Giấy tờ khách thuê" },
      { name: "tenantSearch", label: "Tìm hồ sơ khách" },
      { name: "ma_khach_thue", label: "Hồ sơ khách thuê", options: [{ value: "", label: "Chọn hồ sơ khách" }] },
      { name: "ma_phong", label: "Phòng", options: [{ value: "", label: "Chọn phòng" }, ...scope.rooms.filter((room) => scope.matchesRoom(room.ma_phong) && ["TRONG", "DA_GIU"].includes(room.trang_thai)).map((room) => ({ value: room.ma_phong, label: `${room.canTro?.ten_can || "Căn trọ"} · ${room.so_phong}` }))], required: true },
      { name: "ngay_bat_dau", label: "Ngày bắt đầu", type: "date", required: true },
      { name: "ngay_ket_thuc", label: "Ngày kết thúc", type: "date", required: true },
      { name: "gia_thue", label: "Giá thuê", type: "text", currency: true, required: true },
      { name: "tien_coc", label: "Tiền cọc", type: "text", currency: true, required: true },
      { name: "ngay_nhan_coc", label: "Ngày nhận cọc", type: "date" },
      { name: "don_gia_dien", label: "Đơn giá điện", type: "text", currency: true, required: true },
      { name: "chi_so_dien_ban_dau", label: "Chỉ số điện ban đầu", type: "number", required: true },
      { name: "don_gia_nuoc", label: "Đơn giá nước/người", type: "text", currency: true, required: true },
      { name: "dieu_khoan", label: "Điều khoản bổ sung riêng", type: "textarea", required: true },
      { name: "da_co_ban_giay_ky", label: "Đã có bản giấy ký", type: "checkbox", required: true },
    ],
    map: (raw) => { const result = numericContractValues(raw); if (!result.ma_dat_giu) delete result.ma_dat_giu; delete result.tenantSearch; delete result.tenantMode; if (raw.tenantMode === "new") { result.khachThue = { ho_ten: raw.khach_ho_ten.trim(), so_dien_thoai: raw.khach_so_dien_thoai.trim(), cccd_giay_to: raw.khach_cccd_giay_to.trim() }; delete result.ma_khach_thue; } for (const name of ["khach_ho_ten", "khach_so_dien_thoai", "khach_cccd_giay_to"]) delete result[name]; return result; },
  },
  rowActions: [{
    id: "print-settlement",
    label: "In biên bản thanh lý",
    visible: (row) => row.trang_thai === "DA_THANH_LY",
    run: (context, row) => openSettlementPrint(context.api, row.ma_hop_dong),
  }, {
    id: "detail", label: "Chi tiết", openDetail: true,
  }, {
    id: "move-out", label: "Trả phòng / thanh lý", visible: (row) => ["DANG_HIEU_LUC", "SAP_HET_HAN", "HET_HAN"].includes(row.trang_thai),
    openDetail: true,
  }, {
    id: "transfer", label: "Chuyển phòng", visible: (row) => ["DANG_HIEU_LUC", "SAP_HET_HAN"].includes(row.trang_thai),
    run: async (context, row) => {
      const scope = await loadBuildingScope(context.api);
      const vacant = scope.rooms.filter((room) => scope.matchesRoom(room.ma_phong) && room.trang_thai === "TRONG" && room.ma_phong !== row.ma_phong);
      if (!vacant.length) throw new Error("Không có phòng trống để chuyển.");
      openFormModal({ title: "Chuyển phòng", submitLabel: "Xác nhận chuyển", fields: [
        { name: "targetRoomId", label: "Phòng đích trống", options: vacant.map((room) => ({ value: room.ma_phong, label: room.so_phong })), required: true },
        { name: "transferDate", label: "Ngày chuyển", type: "date", required: true },
        { name: "finalElectricityReading", label: "Chỉ số cuối phòng cũ", type: "number", required: true },
        { name: "initialElectricityReading", label: "Chỉ số đầu phòng mới", type: "number", required: true },
        { name: "newRent", label: "Giá thuê mới", type: "number", required: true },
        { name: "reason", label: "Lý do", type: "textarea", required: true },
      ], initial: { newRent: row.gia_thue }, submit: async (raw) => {
        if (!await confirmAction("Chuyển phòng sẽ chốt điện phòng cũ và cập nhật hợp đồng. Tiếp tục?")) return false;
        const path = `/hop-dong/${encodeURIComponent(row.ma_hop_dong)}/transfers`;
        const result = await submitWithPeriodConfirmation((body) => context.api.post(path, body), { targetRoomId: raw.targetRoomId, transferDate: raw.transferDate, finalElectricityReading: integerVnd(raw.finalElectricityReading, "Chỉ số cuối"), initialElectricityReading: integerVnd(raw.initialElectricityReading, "Chỉ số đầu"), newRent: integerVnd(raw.newRent, "Giá thuê mới", { positive: true }), reason: requiredText(raw.reason, "Lý do") });
        if (!result) return false;
      } });
    },
  }],
});

export default { ...contractsTab, async render(context) {
  await contractsTab.render(context);
  const contractId = new URLSearchParams(window.location.hash.split("?")[1] || "").get("contract");
  if (contractId && context.main.isConnected) await openContractDetail(context, { ma_hop_dong: contractId });
} };
