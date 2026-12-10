import { listTab } from "../../shared/components/tab-factory.js";
import { openFormModal } from "../../shared/components/view.js";
import { showToast } from "../../shared/components/toast.js";
import { loadBuildingScope } from "./building-scope.js";
import { openSettlementPrint } from "../operations/settlement-print.js";
import "./accounts.css";
import "./residents.css";
export default listTab({ id: "tenant-accounts", route: "/residents-contracts/accounts", title: "Tài khoản khách thuê", tabLabel: "Tài khoản", group: "residents-contracts", order: 30.5, roles: ["CHU_TRO"] }, {
  title: "Tài khoản khách thuê",
  description: "",
  endpoint: "/management/khach-thue",
  routeContractFilter: {
    param: "tenantId",
    chipLabel: "Tài khoản",
    id: (row) => row.ma_khach_thue,
    label: (row) => row.ho_ten || "Không tìm thấy tài khoản",
  },
  buildingScope: (api) => loadBuildingScope(api, {
    ignoreSavedSelection: new URLSearchParams(window.location.hash.split("?")[1] || "").has("tenantId"),
  }),
  buildingScopeInToolbar: true,
  buildingMatch: (row, scope) => scope.matchesResident(row),
  actionMenu: true,
  toolbarActions: [{
    id: "lock-tasks",
    label: "Cần xác nhận khóa",
    className: "btn--secondary",
    run: async (context) => {
      try {
        const { data: tasks } = await context.api.get("/v1/accounts/lock-tasks");
        const modal = document.createElement("dialog");
        const heading = document.createElement("h3");
        heading.textContent = "Tài khoản cần xác nhận khóa";
        modal.append(heading);
        if (!tasks.length) modal.append("Không có tài khoản chờ xác nhận.");
        for (const task of tasks) {
          const row = document.createElement("p");
          const account = document.createElement("a");
          account.href = `#/residents-contracts/accounts?${new URLSearchParams({ tenantId: task.tenantId, reportId: task.reportId, contractId: task.contractId })}`;
          account.textContent = task.name;
          account.addEventListener("click", () => modal.close());
          row.append(account);
          modal.append(row);
        }
        const close = document.createElement("button");
        close.className = "btn btn--secondary";
        close.textContent = "Đóng";
        close.addEventListener("click", () => modal.close());
        modal.append(close);
        modal.addEventListener("close", () => modal.remove(), { once: true });
        document.body.append(modal);
        modal.showModal();
      } catch (error) {
        showToast(error.message, "error");
      }
    },
  }, {
    id: "create-account",
    label: "Tạo tài khoản",
    className: "btn--primary",
    run: async (context, refresh) => {
      try {
        const response = await context.api.get("/management/khach-thue");
        const eligibleTenants = (response.data || []).filter((tenant) =>
          !tenant.ma_tai_khoan
          && !tenant.taiKhoan
          && (tenant.hopDongs || []).some((contract) => ["DANG_HIEU_LUC", "SAP_HET_HAN"].includes(contract.trang_thai))
        );
        if (!eligibleTenants.length) {
          showToast("Chưa có khách thuê đủ điều kiện cấp tài khoản.", "info");
          return;
        }

        openFormModal({
          title: "Tạo tài khoản khách thuê",
          fields: [{
            name: "tenantId",
            label: "Khách thuê",
            type: "select",
            required: true,
            options: eligibleTenants.map((tenant) => {
              const contract = (tenant.hopDongs || []).find((item) => ["DANG_HIEU_LUC", "SAP_HET_HAN"].includes(item.trang_thai));
              const room = contract?.phongTro?.so_phong;
              const building = contract?.phongTro?.canTro?.ten_can;
              return {
                value: tenant.ma_khach_thue,
                label: [tenant.ho_ten, [building, room && `Phòng ${room}`].filter(Boolean).join(" · "), tenant.so_dien_thoai].filter(Boolean).join(" — "),
              };
            }),
          }],
          submitLabel: "Tạo tài khoản",
          submit: async ({ tenantId }) => {
            await context.api.post("/v1/accounts", { tenantId });
            await refresh();
          },
        });
      } catch (error) {
        showToast(error.message || "Không tải được danh sách khách thuê.", "error");
      }
    },
  }],
  columns: [
    { label: "Họ tên", key: "ho_ten", className: "tenant-account-name" },
    { label: "Điện thoại", key: "so_dien_thoai", className: "tenant-account-phone" },
    { label: "Căn", className: "tenant-account-building", format: (row) => {
      const contract = (row.hopDongs || []).find((item) => ["DANG_HIEU_LUC", "SAP_HET_HAN"].includes(item.trang_thai)) || (row.hopDongs || [])[0];
      return contract?.phongTro?.canTro?.ten_can || "—";
    } },
    { label: "Phòng", className: "tenant-account-room", format: (row) => {
      const contract = (row.hopDongs || []).find((item) => ["DANG_HIEU_LUC", "SAP_HET_HAN"].includes(item.trang_thai)) || (row.hopDongs || [])[0];
      return contract?.phongTro?.so_phong || "—";
    } },
    { label: "Hợp đồng", className: "tenant-account-contract", format: (row) => {
      const contract = (row.hopDongs || []).find((item) => ["DANG_HIEU_LUC", "SAP_HET_HAN"].includes(item.trang_thai));
      return contract ? contract.trang_thai === "SAP_HET_HAN" ? "Sắp hết hạn" : "Đang hiệu lực" : "Không có hợp đồng hiệu lực";
    } },
    { label: "Tên đăng nhập", className: "tenant-account-username", format: (row) => row.taiKhoan?.ten_dang_nhap || "—" },
    { label: "Trạng thái", className: "tenant-account-status", format: (row) => row.taiKhoan?.trang_thai || "CHUA_CAP" },
  ],
  rowActions: [
    {
      id: "print-settlement",
      label: "Xem biên bản thanh lý",
      visible: (row) => {
        const params = new URLSearchParams(window.location.hash.split("?")[1] || "");
        return params.get("tenantId") === row.ma_khach_thue && params.has("contractId");
      },
      run: (context) => openSettlementPrint(context.api, new URLSearchParams(window.location.hash.split("?")[1] || "").get("contractId")),
    },
    {
      id: "create",
      label: "Tạo tài khoản",
      visible: (row) => !row.ma_tai_khoan && (row.hopDongs || []).some((contract) => ["DANG_HIEU_LUC", "SAP_HET_HAN"].includes(contract.trang_thai)),
      confirm: (row) => `Tạo tài khoản cho ${row.ho_ten}, dùng số điện thoại ${row.so_dien_thoai} làm tên đăng nhập? Chỉ tạo được khi hợp đồng còn hiệu lực và đã nhận cọc.`,
      run: (context, row) => context.api.post("/v1/accounts", { tenantId: row.ma_khach_thue }),
    },
    {
      id: "lock",
      label: "Khóa tài khoản",
      visible: (row) => row.taiKhoan?.trang_thai === "HOAT_DONG",
      fields: [{ name: "reason", label: "Lý do khóa (bắt buộc khi có cảnh báo)", type: "textarea", maxLength: 1000 }],
      onOpen: async ({ context, row, form }) => {
        const submit = form.querySelector('button[type="submit"]');
        submit.disabled = true;
        const message = document.createElement("p");
        message.setAttribute("role", "status");
        message.textContent = `Đang kiểm tra tài khoản ${row.taiKhoan.ten_dang_nhap}…`;
        form.prepend(message);
        try {
          const { data } = await context.api.get(`/v1/accounts/${row.ma_tai_khoan}/lock-preview`);
          message.textContent = data.warnings.join(" · ") || `Xác nhận khóa tài khoản ${row.taiKhoan.ten_dang_nhap}?`;
          form.elements.reason.required = data.warnings.length > 0;
          submit.disabled = false;
        } catch (error) {
          message.textContent = error.message;
        }
      },
      run: async (context, row, { reason }) => {
        try {
          await context.api.patch(`/v1/accounts/${row.ma_tai_khoan}/status`, { status: "DA_KHOA", confirmed: true, reason });
          window.dispatchEvent(new Event("isk19:notifications-changed"));
        } catch (error) {
          if (error.details?.warnings?.length) error.message += ` (${error.details.warnings.join(" · ")})`;
          throw error;
        }
      },
    },
    {
      id: "unlock",
      label: "Mở khóa",
      visible: (row) => row.taiKhoan?.trang_thai === "DA_KHOA",
      run: (context, row) => context.api.patch(`/v1/accounts/${row.ma_tai_khoan}/status`, { status: "HOAT_DONG" }),
    },
    {
      id: "reset",
      label: "Reset mật khẩu",
      visible: (row) => Boolean(row.ma_tai_khoan),
      confirm: () => "Đặt lại mật khẩu về giá trị mặc định?",
      run: (context, row) => context.api.post("/v1/accounts/reset-password", { tenantId: row.ma_khach_thue }),
    },
  ],
});
