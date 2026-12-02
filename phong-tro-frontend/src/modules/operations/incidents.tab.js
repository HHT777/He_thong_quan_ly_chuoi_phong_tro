import { listTab } from "../../shared/components/tab-factory.js";
import { date, renderList } from "../../shared/components/view.js";
import { buildCompletionPayload, showTenantResponsibility } from "./incident-form.mjs";
import { incidentCostLabel, incidentReportMarkup, openIncidentOwnerDetail, priorityName, sortOwnerIncidents } from "./incident-owner-detail.mjs";
import { showIncidentImage } from "./incident-image.mjs";
import "./incidents-form.css";

const incidentConfig = {
  title: "Sự cố",
  description: "",
  endpoint: "/v1/incidents",
  openDetail: (context, row, mode = "VIEW") => openIncidentOwnerDetail({ api: context.api, incidentId: row.ma_su_co, mode, onChanged: () => renderList(context, incidentConfig) }),
  sortRows: sortOwnerIncidents,
  beforeLoad: async (api) => {
    try {
      const rooms = [];
      for (let page = 1; ; page += 1) {
        const response = await api.get(`/phong?limit=100&page=${page}`);
        rooms.push(...(Array.isArray(response.data) ? response.data : []));
        if (!response.pagination?.hasNext) break;
      }
      return new Map(rooms.map((room) => [room.ma_phong, room]));
    } catch {
      return new Map();
    }
  },
  routeContractFilter: {
    param: "incidentId",
    chipLabel: "Sự cố",
    id: (row) => row.ma_su_co,
    label: (row) => row.mo_ta || "Sự cố được chọn",
  },
  transform: (rows, _buildingScope, roomsById) => (Array.isArray(rows) ? rows : []).map((row) => {
    const room = roomsById?.get(row.ma_phong);
    return room ? { ...row, phongTro: { ...room, canTro: room.canTro || null } } : row;
  }),
  statusOptions: [
    { value: "CHO_TIEP_NHAN", label: "Chờ tiếp nhận" },
    { value: "DANG_XU_LY", label: "Đang xử lý" },
    { value: "DA_XU_LY", label: "Đã xử lý" },
  ],
  columns: [{ label: "Phòng", format: (row) => row.phongTro?.so_phong ? `Phòng ${row.phongTro.so_phong}` : "Không rõ phòng" }, { label: "Căn", format: (row) => row.phongTro?.canTro?.ten_can || "—" }, { label: "Nội dung", key: "mo_ta" }, { label: "Ưu tiên", format: (row) => priorityName(row.muc_do_uu_tien) }, { label: "Trạng thái", key: "trang_thai" }, { label: "Chi phí", format: (row) => incidentCostLabel(row.chi_phi_sua_chua) }, { label: "Ngày gửi", format: (row) => date(row.ngay_gui) }],
  rowActions: [
    { id: "detail", label: "Chi tiết", openDetail: true },
    {
      id: "accept",
      label: "Tiếp nhận",
      visible: (row) => row.trang_thai === "CHO_TIEP_NHAN",
      openDetail: true,
      detailMode: "RECEIVE",
    },
    {
      id: "complete",
      label: "Hoàn tất",
      visible: (row) => row.trang_thai === "DANG_XU_LY",
      fields: [
        { name: "responsible", label: "Ai chịu chi phí?", required: true, options: [{ value: "CHU_TRO", label: "Chủ trọ" }, { value: "KHACH_THUE", label: "Khách thuê" }] },
        { name: "responsibleTenantId", label: "Khách đứng tên hợp đồng chịu phí", options: [{ value: "", label: "Chọn khách thuê" }] },
        { name: "cost", label: "Chi phí sửa chữa (đồng)", type: "number", required: true },
        { name: "replacement", label: "Thiết bị thay thế" },
        { name: "note", label: "Kết quả xử lý", type: "textarea", required: true },
        { name: "responsibilityBasis", label: "Lý do khách chịu phí", type: "textarea" },
      ],
      onOpen: async ({ context, row, form }) => {
        form.classList.add("incident-completion-form");
        const submit = form.querySelector('[type="submit"]');
        submit.disabled = true;
        const loading = document.createElement("p");
        loading.setAttribute("role", "status");
        loading.textContent = "Đang tải thông tin báo cáo…";
        form.prepend(loading);
        let incident;
        try {
          incident = (await context.api.get(`/v1/incidents/${encodeURIComponent(row.ma_su_co)}`)).data;
          if (!form.isConnected) return;
          if (incident.trang_thai !== "DANG_XU_LY") throw new Error("Trạng thái đã thay đổi. Hãy tải lại danh sách.");
        } catch (error) {
          loading.setAttribute("role", "alert");
          loading.textContent = error.message || "Không tải được báo cáo. Hãy mở lại biểu mẫu.";
          return;
        }
        loading.remove();
        form.insertAdjacentHTML("afterbegin", incidentReportMarkup(incident));
        if (incident.imageUrl) {
          const imageButton = document.createElement("button");
          imageButton.type = "button";
          imageButton.className = "btn btn--secondary";
          imageButton.textContent = "Xem ảnh minh chứng";
          imageButton.addEventListener("click", () => showIncidentImage(context.api, row.ma_su_co, imageButton));
          form.firstElementChild.append(imageButton);
        }
        const { responsible, cost, responsibleTenantId: tenant, responsibilityBasis: basis } = form.elements;
        cost.min = "0";
        cost.step = "0.01";
        form.elements.note.maxLength = 1000;
        form.elements.replacement.maxLength = 255;
        basis.maxLength = 1000;
        if (incident.doi_tuong_chiu_phi) responsible.value = incident.doi_tuong_chiu_phi;
        for (const payer of incident.responsibleTenants || []) {
          const option = document.createElement("option");
          option.value = payer.id;
          option.textContent = payer.name;
          tenant.append(option);
        }
        const help = document.createElement("p");
        help.className = "incident-form-hint";
        help.setAttribute("role", "status");
        cost.closest(".modal-field").after(help);
        const update = () => {
          const amount = cost.valueAsNumber;
          const tenantMode = amount > 0 && showTenantResponsibility(responsible.value);
          for (const input of [tenant, basis]) {
            input.closest(".modal-field").hidden = !tenantMode;
            input.disabled = !tenantMode;
            input.required = tenantMode;
          }
          const missingPayer = tenantMode && tenant.options.length === 1;
          help.textContent = amount === 0 ? "Không phát sinh khoản chi hoặc khoản phải thu."
            : missingPayer ? "Không có hợp đồng chưa thanh lý phù hợp vào ngày báo sự cố."
            : tenantMode ? "Khoản này chờ khấu trừ cọc khi quyết toán. Phiếu tháng và cọc hiện tại giữ nguyên."
            : amount > 0 ? "Hệ thống ghi một khoản chi sửa chữa cho căn trọ." : "";
          submit.disabled = missingPayer;
        };
        responsible.addEventListener("change", update);
        cost.addEventListener("input", update);
        update();
      },
      map: buildCompletionPayload,
      run: (context, row, values) => context.api.patch(`/v1/incidents/${row.ma_su_co}`, values),
    },
    {
      id: "delete",
      label: "Xóa",
      title: "Xóa báo cáo sự cố",
      submitLabel: "Xóa sự cố",
      successMessage: "Đã xóa báo cáo sự cố.",
      className: "btn--danger",
      visible: (row) => row.trang_thai === "CHO_TIEP_NHAN",
      fields: [{ name: "reason", label: "Lý do xóa", type: "textarea", required: true }],
      map: (raw) => ({ reason: raw.reason.trim() }),
      run: (context, row, values) => context.api.request(`/v1/incidents/${row.ma_su_co}`, { method: "DELETE", body: JSON.stringify(values) }),
    },
  ],
};

export default listTab({ id: "incidents", route: "/operations/incidents", title: "Sự cố", tabLabel: "Sự cố", group: "incidents", order: 51, roles: ["CHU_TRO"] }, incidentConfig);
