import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expensePayload, filterExpenses } from "../src/modules/finance/cashflow.model.mjs";
import { JSDOM } from "jsdom";

test("FIX-04 expense modal sends the selected UUID and keeps fields and request key after failure", async (t) => {
  const url = new URL("../src/modules/finance/cashflow.tab.js", import.meta.url);
  const source = readFileSync(url, "utf8").replace(/import "[^"\n]+\.css";/g, "")
    .replace(/from "([^"]+)"/g, (_match, path) => `from ${JSON.stringify(new URL(path, url).href)}`);
  const { default: tab } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
  const dom = new JSDOM("<main></main>", { url: "http://localhost/#/finance/cashflow" });
  const globals = { window: globalThis.window, document: globalThis.document, FormData: globalThis.FormData };
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, FormData: dom.window.FormData });
  t.after(() => { Object.assign(globalThis, globals); dom.window.close(); });
  const main = dom.window.document.querySelector("main");
  const id = "c5c294c5-65c3-508e-ae56-3a4f28755fb9";
  const sent = [];
  let saved;
  const edits = [];
  await tab.render({ main, api: {
    get: async (path) => path === "/management/can-tro?scope=owned"
      ? { data: [{ ma_can: id, ten_can: "An Bình" }] } : { data: saved ? [saved] : [], chainScopeAvailable: true },
    post: async (_path, payload, headers) => {
      sent.push({ payload, key: headers["Idempotency-Key"] });
      if (sent.length === 1) throw Object.assign(new Error("Lỗi validation"), { details: [{ field: "ma_can", message: "Căn trọ không hợp lệ." }] });
      saved = { ...payload, ma_khoan_chi: "saved-expense", so_tien: "100000.00", trang_thai: "HIEU_LUC" };
    },
    put: async (path, payload) => edits.push({ path, payload }),
  } });
  main.querySelector("[data-expense-add]").click();
  const form = dom.window.document.querySelector("[data-create-form]");
  const e = form.elements;
  e.pham_vi.value = "TOAN_CHUOI";
  e.pham_vi.dispatchEvent(new dom.window.Event("change"));
  assert.equal(e.ma_can.disabled, true);
  e.pham_vi.value = "CAN_TRO";
  e.pham_vi.dispatchEvent(new dom.window.Event("change"));
  assert.equal(e.ma_can.required, true);
  e.loai_khoan_chi.value = "VE_SINH";
  e.so_tien.value = "100000";
  e.ngay_phat_sinh.value = "2026-12-01";
  e.ma_can.value = id;
  e.ghi_chu.value = "Thuê vệ sinh hành lang";
  form.requestSubmit();
  await new Promise(setImmediate);
  assert.equal(form.querySelector('[data-field-error="ma_can"]').textContent, "Căn trọ không hợp lệ.");
  assert.equal(e.ghi_chu.value, "Thuê vệ sinh hành lang");
  assert.equal(e.ma_can.value, id);
  form.requestSubmit();
  await new Promise(setImmediate);
  assert.equal(form.isConnected, false);
  assert.deepEqual(sent[0], sent[1]);
  assert.deepEqual(sent[0].payload, { loai_khoan_chi: "VE_SINH", so_tien: 100000, ngay_phat_sinh: "2026-12-01", pham_vi: "CAN_TRO", ma_can: id, ghi_chu: "Thuê vệ sinh hành lang" });
  main.querySelector('[data-expense-edit="saved-expense"]').click();
  const editForm = dom.window.document.querySelector("[data-create-form]");
  editForm.elements.pham_vi.value = "TOAN_CHUOI";
  editForm.elements.pham_vi.dispatchEvent(new dom.window.Event("change"));
  editForm.requestSubmit();
  await new Promise(setImmediate);
  assert.deepEqual(edits, [{ path: "/management/thu-chi/saved-expense", payload: {
    ...sent[0].payload, pham_vi: "TOAN_CHUOI", ma_can: null,
  } }]);
});

test("thu chi giữ tab riêng và lập payload khoản chi có phạm vi căn", () => {
  const tab = readFileSync(new URL("../src/modules/finance/cashflow.tab.js", import.meta.url), "utf8");
  assert.match(tab, /route: "\/finance\/cashflow"/);
  assert.match(tab, /context\.api\.put/);
  assert.match(tab, /method: "DELETE"/);
  const payload = expensePayload({ loai_khoan_chi: "VE_SINH", so_tien: "300000", ngay_phat_sinh: "2026-10-25", pham_vi: "CAN_TRO", ma_can: "can-a", ghi_chu: " Lau don " }, ["VE_SINH"]);
  assert.deepEqual(payload, { loai_khoan_chi: "VE_SINH", so_tien: 300000, ngay_phat_sinh: "2026-10-25", pham_vi: "CAN_TRO", ma_can: "can-a", ghi_chu: "Lau don" });
  assert.throws(() => expensePayload({ ...payload, so_tien: "-1" }, ["VE_SINH"]));
  assert.throws(() => expensePayload({ ...payload, so_tien: "1.5" }, ["VE_SINH"]));
  assert.throws(() => expensePayload({ ...payload, ngay_phat_sinh: "bad" }, ["VE_SINH"]));
  assert.deepEqual(expensePayload({ ...payload, pham_vi: "TOAN_CHUOI" }, ["VE_SINH"]).ma_can, null);
});

test("lọc khoản chi theo căn và ngày phát sinh, gồm hai ngày biên", () => {
  const rows = [
    { ma_can: "can-a", ngay_phat_sinh: "2026-10-01" },
    { ma_can: "can-a", ngay_phat_sinh: "2026-10-15" },
    { ma_can: "can-a", ngay_phat_sinh: "2026-10-31" },
    { ma_can: "can-b", ngay_phat_sinh: "2026-10-15" },
  ];
  assert.deepEqual(filterExpenses(rows, { buildingId: "can-a", fromDate: "2026-10-15", toDate: "2026-10-31" }), [rows[1], rows[2]]);
  assert.deepEqual(filterExpenses(rows, { fromDate: "2026-10-15", toDate: "2026-10-15" }), [rows[1], rows[3]]);
  assert.match(readFileSync(new URL("../src/modules/finance/cashflow.tab.js", import.meta.url), "utf8"), /data-expense-from-date.*data-expense-to-date/s);
});
