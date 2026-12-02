import "../src/shared/styles/design-system.css";
import "../src/shared/styles/layout.css";
import "../src/shared/styles/management.css";
import "../src/shared/styles/app.css";
import "../src/shared/styles/vietnamese.css";
import "../src/shared/styles/ui2-shell.css";
import incidents from "../src/modules/operations/incidents.tab.js";
import tenantIncidents from "../src/modules/tenant/tenant-incidents.tab.js";
import expenses from "../src/modules/finance/cashflow.tab.js";
import payments from "../src/modules/finance/payments.tab.js";

const $ = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const until = async (predicate, message) => {
  for (let i = 0; i < 80; i++) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 15));
  }
  throw new Error(message);
};
const buildingId = "c5c294c5-65c3-508e-ae56-3a4f28755fb9";
const building = { ma_can: buildingId, ten_can: "An Bình (fixture)" };
const priorities = ["THAP", "TRUNG_BINH", "CAO", "KHAN_CAP"];
const priorityLabels = ["Thấp", "Trung bình", "Cao", "Khẩn cấp"];
const categoryRows = [{ ma: "DIEN", ten: "Điện" }, { ma: "NUOC", ten: "Nước" }];
const bytes = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="), x => x.charCodeAt(0));
const image = new Blob([bytes], { type: "image/png" });
const mount = (tab, api, role = "CHU_TRO") => tab.render({
  main: $("main"), api, user: { ma_tai_khoan: "ui-qa-fixture", vai_tro: role },
});
const reset = () => {
  document.body.innerHTML = '<header class="qa-fixture-label">UI QA · Dữ liệu mô phỏng</header><main class="qa-fixture-main"></main>';
};
const set = (field, value) => { field.value = value; field.dispatchEvent(new Event("input", { bubbles: true })); field.dispatchEvent(new Event("change", { bubbles: true })); };

globalThis.uiQa = {
  async ownerIncident(priorityOnly = false) {
    reset();
    const rows = Array.from({ length: 12 }, (_, index) => ({
      ma_su_co: `fixture-${index}`, trang_thai: "CHO_TIEP_NHAN", loai_su_co: "DIEN", muc_do_uu_tien: priorities[index % 4],
      originalType: "DIEN", originalPriority: "THAP", senderName: "Khách fixture", buildingName: building.ten_can,
      roomName: "QA-101", mo_ta: `Mô tả fixture ${index}`, ngay_gui: "2026-10-20T01:00:00Z",
      imageUrl: "/fixture/image", responsibleTenants: [{ id: "fixture-tenant", name: "Khách fixture" }], suspectedDuplicate: true,
    }));
    let saves = 0;
    let rejectCompletion = true;
    await mount(incidents, {
      get: async path => ({ data: path === "/v1/incidents" ? rows : path === "/incident-categories" ? categoryRows :
        path.startsWith("/phong") ? [] : rows.find(row => path.endsWith(row.ma_su_co)) }),
      getBlob: async () => ({ blob: image }),
      patch: async (path, body) => {
        saves++;
        if (body.status === "DA_XU_LY" && rejectCompletion) { rejectCompletion = false; throw new Error("Fixture: lưu chưa thành công"); }
        const row = rows.find(item => path.endsWith(item.ma_su_co));
        Object.assign(row, { trang_thai: body.status, loai_su_co: body.type || row.loai_su_co, muc_do_uu_tien: body.priority || row.muc_do_uu_tien, ket_qua_xu_ly: body.note });
      },
    });
    const detail = () => $(".incident-detail-dialog");
    const rowButton = (action) => $(`[data-row-action="${action}"]`);
    assert(!$("main").textContent.includes("Tạo sự cố"), "Owner create visible");
    assert(all('[data-row-action="detail"]').length === 10, "Pagination or detail count");
    const visiblePriorities = () => all("tbody tr").map(row => {
      const match = /Mô tả fixture (\d+)/.exec(row.textContent);
      return match && priorities[Number(match[1]) % 4];
    });
    const shown = visiblePriorities();
    const expected = priorities.slice().reverse().flatMap(value => [value, value, value]).slice(0, 10);
    assert(shown.length === expected.length && shown.every((label, index) => label === expected[index]), `Priority before pagination: ${shown.join(", ")}`);
    const labelsCorrect = all("tbody tr").every((row, index) => row.cells[3].textContent.trim() === priorityLabels[priorities.indexOf(expected[index])]);
    if (priorityOnly) return labelsCorrect;
    assert(labelsCorrect, "Priority column rendered internal enum codes");
    $("#nextPageBtn").click();
    assert(visiblePriorities().join() === "THAP,THAP", "Priority on second page");
    $("#prevPageBtn").click();
    rowButton("detail").click();
    await until(() => detail()?.textContent.includes("Khách fixture"), "Owner detail missing");
    assert(!detail().querySelector("input,textarea,select"), "Detail editable");
    await until(() => detail().querySelector("img")?.naturalWidth > 0, "Incident image absent");
    detail().querySelector("[data-close]").click();
    rowButton("accept").click();
    await until(() => $("[data-receive]"), "Receive modal missing");
    const form = $("[data-receive]");
    assert(all("[data-receive] select").length === 2 && !form.querySelector("textarea,[type=file]"), "Receive exposes other fields");
    assert(all("[data-receive] .incident-classification-help dl:last-child dt").length === 4, "Owner priorities help missing");
    form.querySelector("[data-close]").click();
    assert(saves === 0, "Cancel performed a write");
    rowButton("accept").click();
    await until(() => $("[data-receive]"), "Receive did not reopen");
    const receive = $("[data-receive]");
    set(receive.elements.namedItem("type"), "NUOC");
    receive.requestSubmit();
    await until(() => !$("[data-receive]") && rows.some(row => row.trang_thai === "DANG_XU_LY"), "Receive did not update fixture");
    await until(() => $("#mgmtStatusFilter"), "List did not refresh");
    set($("#mgmtStatusFilter"), "DANG_XU_LY");
    await until(() => rowButton("complete"), "No complete action after receive");
    rowButton("complete").click();
    await until(() => $(".incident-completion-form"), "Completion modal missing");
    const complete = $(".incident-completion-form");
    set(complete.elements.namedItem("cost"), "0");
    assert(complete.textContent.includes("Không phát sinh khoản chi"), "Zero explanation absent");
    set(complete.elements.namedItem("cost"), "30000");
    set(complete.elements.namedItem("responsible"), "CHU_TRO");
    assert(complete.textContent.includes("khoản chi"), "Owner expense explanation absent");
    set(complete.elements.namedItem("responsible"), "KHACH_THUE");
    set(complete.elements.namedItem("cost"), "65000");
    assert(complete.textContent.includes("chờ khấu trừ cọc"), "Deferred deposit explanation absent");
    set(complete.elements.namedItem("responsibleTenantId"), "fixture-tenant");
    set(complete.elements.namedItem("responsibilityBasis"), "Fixture: biên bản kiểm tra");
    set(complete.elements.namedItem("note"), "Fixture: đã sửa");
    complete.requestSubmit();
    await until(() => complete.textContent.includes("lưu chưa thành công"), "Save error not visible");
    assert(complete.elements.namedItem("cost").value === "65000", "Amount lost on failure");
    complete.requestSubmit();
    await until(() => !complete.isConnected, "Completion did not close");
    assert(rows.filter(row => row.trang_thai === "DA_XU_LY").length === 1, "Fixture not completed");
    await until(() => $("#mgmtStatusFilter"), "No list after completion");
    set($("#mgmtStatusFilter"), "DA_XU_LY");
    assert(all("[data-row-action]").map(button => button.dataset.rowAction).join() === "detail", "Completed row has extra actions");
    return "FIX01_FIX03_DOM";
  },
  async tenantIncident() {
    reset();
    const posts = [];
    await mount(tenantIncidents, {
      get: async path => ({ data: path.includes("context") ? {
        contracts: [{ contractId: "fixture-contract", roomName: "QA-101", buildingName: building.ten_can }],
        categories: categoryRows, priorities,
        imagePolicy: { maxBytes: 1024, mimeTypes: ["image/png"] },
      } : [] }),
      post: async (_path, body, headers) => {
        posts.push({ body, key: headers["Idempotency-Key"] });
        if (posts.length === 1) throw Object.assign(new Error("Fixture: nghi trùng báo cáo đang mở"), { status: 409, code: "INCIDENT_SIMILAR_OPEN" });
        if (posts.length === 2) throw new Error("Fixture: mất phản hồi");
        return { data: { id: "fixture-new" } };
      },
    }, "KHACH_THUE");
    const form = $("[data-incident-form]");
    assert(all("[data-incident-form] .incident-classification-help dl:last-child dt").length === 4, "Tenant priority help missing");
    const type = form.elements.namedItem("type");
    const firstType = [...type.options].find(option => option.value);
    assert(firstType, "Fixture categories did not render");
    set(type, firstType.value);
    set(form.elements.namedItem("description"), "Fixture: đường ống cần kiểm tra");
    form.requestSubmit();
    form.requestSubmit();
    await until(() => $("[data-confirm-similar]"), "Warning not displayed");
    assert(posts.length === 1, "Sent twice");
    assert(!$("[data-message] a"), "Unowned record link visible");
    $("[data-confirm-similar]").click();
    await until(() => $("[data-message]").textContent.includes("mất phản hồi"), "Timeout feedback missing");
    assert(form.elements.namedItem("description").value.includes("đường ống"), "Form discarded");
    form.requestSubmit();
    await until(() => posts.length === 3, "Retry missing");
    assert(posts.every(entry => entry.key === posts[0].key), "Idempotency key changed");
    assert(posts[1].body.confirmSimilar && posts[2].body.confirmSimilar, "Confirmation lost after retry");
    return "FIX02_DOM";
  },
  async expense() {
    reset();
    const saved = [];
    const rows = [{ ma_khoan_chi: "linked", ma_su_co: "fixture-incident", ma_can: buildingId, loai_khoan_chi: "BAO_TRI", so_tien: 30000, ngay_phat_sinh: "2026-12-02", trang_thai: "HIEU_LUC" }];
    await mount(expenses, {
      get: async path => path.includes("can-tro") ? { data: [building] } : { data: rows, chainScopeAvailable: true },
      post: async (_path, body, headers) => {
        saved.push({ body, key: headers["Idempotency-Key"] });
        if (saved.length === 1) throw Object.assign(new Error("Fixture: lỗi căn"), { details: [{ field: "ma_can", message: "Fixture: cần kiểm tra căn" }] });
        rows.push({ ...body, ma_khoan_chi: `qa-${rows.length}`, trang_thai: "HIEU_LUC" });
      },
      put: async (path, body) => Object.assign(rows.find(row => path.endsWith(row.ma_khoan_chi)), body),
    });
    function fill(amount, day, type) {
      $("[data-expense-add]").click();
      const form = $("[data-create-form]");
      for (const [key, value] of Object.entries({ pham_vi: "CAN_TRO", ma_can: buildingId, loai_khoan_chi: type, ngay_phat_sinh: day, so_tien: amount, ghi_chu: "Thuê vệ sinh hành lang" })) set(form.elements.namedItem(key), value);
      return form;
    }
    const first = fill("100000", "2026-12-01", "VE_SINH");
    first.requestSubmit();
    await until(() => first.textContent.includes("cần kiểm tra căn"), "Field error missing");
    assert(first.elements.namedItem("ghi_chu").value.includes("hành lang"), "Form discarded");
    first.requestSubmit();
    await until(() => !first.isConnected, "Retry did not close form");
    assert(saved[0].key === saved[1].key && saved[0].body.ma_can === buildingId, "Retry or UUID mismatch");
    const second = fill("200000", "2026-11-01", "BAO_TRI");
    second.requestSubmit();
    await until(() => !second.isConnected, "Second expense did not save");
    assert(!$('[data-expense-edit="linked"],[data-expense-cancel="linked"]'), "Linked expense offers write action");
    const edit = $('[data-expense-edit="qa-1"]');
    edit.closest("details").querySelector("summary").click();
    edit.click();
    const form = $("[data-create-form]");
    set(form.elements.namedItem("pham_vi"), "TOAN_CHUOI");
    form.requestSubmit();
    await until(() => rows[1].ma_can === null, "Scope transition did not clear building");
    assert(rows.length === 3 && rows[1].so_tien === 100000, "Fixture scope changed identity/amount");
    return "FIX04_DOM";
  },
  async openOwnerProof(menuOnly = false) {
    reset();
    const rows = Array.from({ length: 3 }, (_, index) => ({
      ma_giao_dich: `fixture-payment-${index}`, so_tien: 300000, trang_thai_xac_nhan: index === 0 ? "DA_HUY" : "DA_XAC_NHAN", nguon_thanh_toan: "THU_TIEN",
      minh_chung_url: "/fixture/proof", thoi_diem_ghi_nhan: "2026-12-01T01:00:00Z", ngay_huy: "2026-12-01T04:00:00Z",
      ly_do_huy: "Fixture: đối chiếu nhầm", nguoi_huy_id: "fixture-owner", khoanThu: { ghi_chu: "Ghi chú fixture" },
      thanhToan: { nam: 2026, thang: 10, hopDong: { khachThue: { ho_ten: "Khách fixture" }, phongTro: { so_phong: "QA-101", canTro: building } } },
    }));
    const canvas = Object.assign(document.createElement("canvas"), { width: 640, height: 800 });
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#eef3f8"; ctx.fillRect(0, 0, 640, 800);
    ctx.fillStyle = "#173454"; ctx.font = "32px sans-serif"; ctx.fillText("FIXTURE UI · Không phải biên lai", 38, 86);
    const proof = await new Promise(resolve => canvas.toBlob(resolve));
    let readCount = 0;
    await mount(payments, {
      get: async () => ({ data: [building] }),
      request: async () => ({ data: rows, pagination: { total: rows.length } }),
      getBlob: async path => {
        assert(path.endsWith("fixture-payment-0/evidence"), "Wrong image requested");
        if (++readCount === 1) throw new Error("Không tìm thấy tệp minh chứng");
        return { blob: proof };
      },
    });
    if (innerWidth >= 768) {
      const menus = all(".payment-menu");
      menus[0].querySelector("summary").click();
      await until(() => menus[0].open, "First menu did not open");
      await new Promise(resolve => setTimeout(resolve, 60));
      menus[1].querySelector("summary").click();
      await until(() => !menus[0].open && menus[1].open, "Two menus open");
      await new Promise(resolve => setTimeout(resolve, 60));
      $(".payment-heading").click();
      assert(!menus[1].open, "Outside click did not close menu");
      const bottom = menus.at(-1);
      bottom.querySelector("summary").click();
      const action = bottom.querySelector("[data-cancel]");
      const actionBox = action.getBoundingClientRect();
      const clip = $(".payment-table-wrap").getBoundingClientRect();
      globalThis.uiQa.lastMenuClipped = actionBox.bottom > clip.bottom;
      if (menuOnly) return globalThis.uiQa.lastMenuClipped;
      bottom.open = false;
      menus[0].querySelector("summary").click();
      menus[0].querySelector("[data-open]").click();
    } else $(".payment-card [data-open]").click();
    assert($(".payment-drawer").textContent.includes("Ghi chú fixture") && $(".payment-drawer").textContent.includes("đối chiếu nhầm"), "Cancel metadata missing");
    const closeControl = $("[data-close-evidence]");
    if (closeControl) assert(getComputedStyle(closeControl).display === "none", "Close-image shown before opening");
    $("[data-evidence]").click();
    await until(() => $("[data-evidence-status]").textContent.includes("Không tìm thấy"), "Missing image error absent");
    $("[data-evidence]").click();
    await until(() => $("[data-evidence-image]").naturalWidth === 640, "Image missing or wrong");
    if (closeControl) assert(getComputedStyle($("[data-evidence]")).display === "none", "Open-image still visible after opening");
    $("[data-evidence-image]").scrollIntoView({ block: "center" });
    const img = $("[data-evidence-image]");
    const box = img.getBoundingClientRect();
    return { viewport: [innerWidth, innerHeight], closeControl: Boolean($("[data-close-evidence]")), lastMenuClipped: innerWidth >= 768 ? globalThis.uiQa.lastMenuClipped : null,
      ratio: box.width / box.height, scrollable: $(".payment-drawer__body").scrollHeight > $(".payment-drawer__body").clientHeight };
  },
  closeOwnerProof() {
    const button = $("[data-close-evidence]");
    assert(button && !button.hidden, "No separate close-image control");
    button.click();
    assert($(".payment-drawer") && $("[data-evidence-image]").hidden && !$("[data-evidence]").hidden, "Closing image affected drawer");
    assert(getComputedStyle(button).display === "none" && document.activeElement === $("[data-evidence]"), "Close-image did not restore launcher focus");
    return "FIX05_IMAGE_CLOSE";
  },
  async ownerTransactions() {
    reset();
    const rows = [
      { ma_giao_dich: "original", so_tien: 400000, trang_thai_xac_nhan: "DA_XAC_NHAN", nguon_thanh_toan: "THU_TIEN" },
      { ma_giao_dich: "proof", so_tien: 300000, trang_thai_xac_nhan: "CHO_XAC_NHAN", nguon_thanh_toan: "THU_TIEN" },
    ];
    const writes = [];
    await mount(payments, {
      get: async () => ({ data: [building] }),
      request: async () => ({ data: rows, pagination: { total: rows.length } }),
      post: async (path, body) => {
        writes.push({ path, body });
        if (writes.length === 1) throw new Error("Fixture: xác nhận chưa thành công");
        if (path.endsWith("/proof/confirm")) rows[1].trang_thai_xac_nhan = "DA_XAC_NHAN";
        if (path.endsWith("/proof/cancel")) Object.assign(rows[1], { trang_thai_xac_nhan: "DA_HUY", ly_do_huy: body.reason, ngay_huy: new Date().toISOString(), nguoi_huy_id: "fixture-owner" });
      },
    });
    $('[data-open="proof"]').click();
    function accept() {
      $(".payment-drawer [data-confirm]").click();
      $("[data-confirm-message]").parentElement.querySelector("[data-accept]").click();
    }
    accept();
    await until(() => $(".toast--error")?.textContent.includes("xác nhận chưa thành công"), "Receipt failure not shown");
    await until(() => !$(".payment-drawer [data-confirm]").disabled, "Confirm still locked");
    accept();
    await until(() => !$(".payment-drawer") && $('[data-cancel="proof"]'), "Confirmed row did not refresh");
    assert(!$('[data-row="proof"] [data-select]'), "Confirmed row still selectable");
    const cancel = $('[data-cancel="proof"]');
    cancel.closest("details").querySelector("summary").click();
    cancel.click();
    const form = $("[data-create-form]");
    form.requestSubmit();
    assert(writes.length === 2, "Cancellation called without reason");
    set(form.elements.namedItem("reason"), "Fixture: ghi nhận nhầm");
    form.requestSubmit();
    await until(() => !form.isConnected && !$('[data-cancel="proof"]'), "Cancelled row did not refresh");
    assert(writes[0].path === writes[1].path && writes[2].path.endsWith("/proof/cancel"), "Wrong transaction targeted");
    assert($('[data-cancel="original"]'), "Original receipt action disappeared");
    assert($('[data-row="proof"]').textContent.includes("Đã hủy"), "Cancelled history missing");
    return "FIX05_TRANSACTION_DOM";
  },
};
