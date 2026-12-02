import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { sortOwnerIncidents } from "../src/modules/operations/incident-owner-detail.mjs";
import { renderList } from "../src/shared/components/view.js";
import { readFileSync } from "node:fs";

const incident = {
  ma_su_co: "INC-1", trang_thai: "CHO_TIEP_NHAN", senderName: "Khách A", buildingName: "Căn A", roomName: "101",
  originalType: "DIEN", originalPriority: "THAP", loai_su_co: "DIEN", muc_do_uu_tien: "THAP",
  mo_ta: "Mất điện", ngay_gui: "2026-10-20T01:00:00Z", imageUrl: null,
};
const flush = () => new Promise((resolve) => setImmediate(resolve));

test("FIX-03 completion shows a read-only report and keeps a failed form open", async (t) => {
  const tabUrl = new URL("../src/modules/operations/incidents.tab.js", import.meta.url);
  const executable = readFileSync(tabUrl, "utf8").replace(/import "[^"\n]+\.css";/g, "")
    .replace(/from "([^"]+)"/g, (_match, path) => `from ${JSON.stringify(new URL(path, tabUrl).href)}`);
  const { default: tab } = await import(`data:text/javascript;base64,${Buffer.from(executable).toString("base64")}`);
  const dom = new JSDOM("<main></main>", { url: "http://localhost/#/operations/incidents" });
  const globals = { window: globalThis.window, document: globalThis.document, FormData: globalThis.FormData };
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, FormData: dom.window.FormData });
  t.after(() => { Object.assign(globalThis, globals); dom.window.close(); });
  const main = dom.window.document.querySelector("main");
  const row = { ...incident, trang_thai: "DANG_XU_LY", responsibleTenants: [{ id: "TENANT", name: "Khách test" }], suspectedDuplicate: true };
  let fail = true;
  const sent = [];
  await tab.render({ main, api: {
    get: async (path) => ({ data: path.startsWith("/phong") ? [] : path === "/v1/incidents" ? [row] : row }),
    patch: async (_path, body) => {
      sent.push(body);
      if (fail) throw new Error("Ghi khoản chi thất bại");
      row.trang_thai = "DA_XU_LY";
    },
  } });
  main.querySelector('[data-row-action="complete"]').click();
  await flush();
  const form = dom.window.document.querySelector(".incident-completion-form");
  assert.match(form.textContent, /Mất điện/);
  assert.match(form.textContent, /Nghi trùng/);
  assert.equal(form.elements.namedItem("description"), null);
  form.elements.cost.value = "0";
  form.elements.responsible.value = "KHACH_THUE";
  form.elements.responsible.dispatchEvent(new dom.window.Event("change"));
  assert.equal(form.elements.responsibleTenantId.required, false);
  assert.match(form.textContent, /Không phát sinh khoản chi/);
  form.elements.cost.value = "65000";
  form.elements.cost.dispatchEvent(new dom.window.Event("input"));
  assert.equal(form.elements.responsibleTenantId.required, true);
  assert.match(form.textContent, /chờ khấu trừ cọc/);
  form.elements.responsibleTenantId.value = "TENANT";
  form.elements.responsibilityBasis.value = "Biên bản kiểm tra";
  form.elements.note.value = "Đã sửa";
  form.requestSubmit();
  await flush();
  assert.ok(form.isConnected);
  assert.match(form.textContent, /Ghi khoản chi thất bại/);
  fail = false;
  form.requestSubmit();
  await flush();
  assert.equal(form.isConnected, false);
  assert.deepEqual([...main.querySelectorAll("[data-row-action]")].map((button) => button.dataset.rowAction), ["detail"]);
  assert.deepEqual(sent[0], sent[1]);
});

test("FIX-01 priority and older submission order apply before taking a page", () => {
  const rows = ["THAP", "TRUNG_BINH", "CAO", "KHAN_CAP"].flatMap((priority, index) => Array.from({ length: 3 }, (_, n) => ({
    ma_su_co: `${index}-${n}`, trang_thai: "CHO_TIEP_NHAN", muc_do_uu_tien: priority,
    ngay_gui: `2026-10-${String(10 + n).padStart(2, "0")}`,
  })));
  rows.push({ ma_su_co: "done", trang_thai: "DA_XU_LY", muc_do_uu_tien: "KHAN_CAP", ngay_gui: "2026-10-01" });
  const sorted = rows.sort(sortOwnerIncidents);
  assert.deepEqual(sorted.slice(0, 3).map((row) => row.ma_su_co), ["3-0", "3-1", "3-2"]);
  assert.equal(sorted.slice(0, 10).some((row) => row.ma_su_co === "done"), false);
  assert.equal(sorted.at(-1).ma_su_co, "done");
});

test("FIX-01 list filters state and search before slicing the sorted rows", async (t) => {
  const rows = Array.from({ length: 11 }, (_, i) => ({
    ma_su_co: String(i), mo_ta: "Vòi nước " + i, trang_thai: "CHO_TIEP_NHAN",
    muc_do_uu_tien: i === 10 ? "KHAN_CAP" : "THAP", ngay_gui: "2026-10-20",
  }));
  rows.push({ ...rows[10], ma_su_co: "done", mo_ta: "Vòi nước đã sửa", trang_thai: "DA_XU_LY" });
  rows.push({ ...rows[10], ma_su_co: "other", mo_ta: "Cửa phòng", trang_thai: "CHO_TIEP_NHAN" });
  const dom = new JSDOM("<main></main>", {
    url: "http://localhost/#/operations/incidents?status=CHO_TIEP_NHAN&search=voi%20nuoc",
  });
  const { window, document } = globalThis;
  t.after(() => { Object.assign(globalThis, { window, document }); dom.window.close(); });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document });
  const main = dom.window.document.querySelector("main");
  await renderList({ main, api: { get: async () => ({ data: rows }) } }, {
    endpoint: "/v1/incidents",
    title: "Sự cố",
    columns: [{ label: "Nội dung", key: "mo_ta" }],
    statusOptions: [{ value: "CHO_TIEP_NHAN", label: "Chờ tiếp nhận" }],
    sortRows: sortOwnerIncidents,
  });
  const descriptions = [...main.querySelectorAll("tbody td")].map((cell) => cell.textContent);
  assert.equal(descriptions.length, 10);
  assert.equal(descriptions[0], "Vòi nước 10");
  assert.ok(descriptions.every((value) => /^Vòi nước \d+$/.test(value)));
});

test("FIX-01 shared detail modal is read-only and receive mode only posts confirmed classification", async () => {
  const oldWindow = globalThis.window;
  const oldDocument = globalThis.document;
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost:4173" });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  const { openIncidentOwnerDetail } = await import("../src/modules/operations/incident-owner-detail.mjs");
  try {
  const patches = [];
  let changed = 0;
  const api = {
    get: async (path) => ({ data: path === "/incident-categories" ? [{ ma: "DIEN", ten: "Điện" }, { ma: "NUOC", ten: "Nước" }] : incident }),
    patch: async (...args) => { patches.push(args); return { success: true }; },
  };
  await openIncidentOwnerDetail({ api, incidentId: "INC-1" });
  const detail = document.querySelector(".incident-detail-dialog");
  assert.match(detail.textContent, /Khách A/);
  assert.match(detail.textContent, /Mất điện/);
  assert.match(detail.textContent, /101/);
  assert.equal(detail.querySelector("[data-receive]"), null);
  detail.querySelector("[data-close]").click();

  await openIncidentOwnerDetail({ api, incidentId: "INC-1", mode: "RECEIVE", onChanged: () => { changed += 1; } });
  const form = document.querySelector("[data-receive]");
  const help = form.querySelector(".incident-classification-help");
  assert.deepEqual([...help.querySelectorAll("dl:last-child dt")].map((item) => item.textContent), ["Khẩn cấp", "Cao", "Trung bình", "Thấp"]);
  form.querySelector('[name="type"]').value = "NUOC";
  form.querySelector('[name="priority"]').value = "KHAN_CAP";
  form.querySelector('[data-close]').click();
  assert.equal(patches.length, 0, "Hủy modal must not change the incident");

  await openIncidentOwnerDetail({ api, incidentId: "INC-1", mode: "RECEIVE", onChanged: () => { changed += 1; } });
  const active = document.querySelector("[data-receive]");
  active.querySelector('[name="type"]').value = "NUOC";
  active.querySelector('[name="priority"]').value = "KHAN_CAP";
  active.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  await flush();
  assert.deepEqual(patches, [["/v1/incidents/INC-1", { status: "DANG_XU_LY", type: "NUOC", priority: "KHAN_CAP" }]]);
  assert.equal(changed, 1);
  assert.equal(document.querySelector("[data-receive]"), null);
  await openIncidentOwnerDetail({ api: { ...api, get: async (path) => ({ data: path === "/incident-categories" ? [] : incident }) }, incidentId: "INC-1", mode: "RECEIVE" });
  assert.ok(document.querySelector('[name="type"]').options.length > 1, "built-in types remain selectable without category rows");
  document.querySelector("[data-close]").click();
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  let requestedImage = "";
  URL.createObjectURL = () => "blob:incident-evidence";
  URL.revokeObjectURL = () => {};
  try {
    await openIncidentOwnerDetail({ api: {
      ...api,
      get: async () => ({ data: { ...incident, imageUrl: "/v1/incidents/INC-1/image" } }),
      getBlob: async (path) => { requestedImage = path; return { blob: new Blob(["image"]) }; },
    }, incidentId: "INC-1" });
    assert.equal(requestedImage, "/v1/incidents/INC-1/image");
    assert.equal(document.querySelector("[data-evidence] img")?.src, "blob:incident-evidence");
    document.querySelector("[data-close]").click();
  } finally { URL.createObjectURL = originalCreate; URL.revokeObjectURL = originalRevoke; }
  } finally {
    globalThis.window = oldWindow;
    globalThis.document = oldDocument;
    dom.window.close();
  }
});
