import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { canCancel, canConfirm, defaultStatus, ellipsis, paymentBadge, paymentDate, paymentMoney, paymentQuery } from "../src/modules/finance/payments.model.mjs";

const source = readFileSync(fileURLToPath(new URL("../src/modules/finance/payments.tab.js", import.meta.url)), "utf8");

test("payment states carry text, tone and icon; deposit offsets cannot be selected or cancelled", () => {
  for (const status of ["CHO_XAC_NHAN", "DA_XAC_NHAN", "DA_HUY"]) {
    const badge = paymentBadge({ trang_thai_xac_nhan: status });
    assert.ok(badge.label && badge.tone && badge.icon);
  }
  assert.equal(defaultStatus(1), "CHO_XAC_NHAN");
  assert.equal(defaultStatus(0), "ALL");
  assert.equal(canConfirm({ trang_thai_xac_nhan: "CHO_XAC_NHAN", nguon_thanh_toan: "KHAU_TRU_COC" }), false);
  assert.equal(canConfirm({ trang_thai_xac_nhan: "CHO_XAC_NHAN", nguon_thanh_toan: "THU_TIEN", so_tien: 0 }), false);
  assert.equal(canConfirm({ trang_thai_xac_nhan: "CHO_XAC_NHAN", nguon_thanh_toan: "THU_TIEN", so_tien: 500000 }), true);
  assert.equal(canCancel({ trang_thai_xac_nhan: "DA_XAC_NHAN", nguon_thanh_toan: "KHAU_TRU_COC" }), false);
  assert.equal(canCancel({ trang_thai_xac_nhan: "DA_XAC_NHAN", nguon_thanh_toan: "THU_TIEN" }), true);
});

test("payment labels, date and server query use existing fields", () => {
  assert.equal(paymentMoney(500000), "500.000 đ");
  assert.match(paymentDate("2026-10-30T01:30:00Z"), /30\/10\/2026.*08:30/);
  assert.equal(ellipsis("Tên khách rất dài", 10), "Tên khách…");
  assert.equal(paymentQuery({ building: "can-1", page: 2 }), "/khoan-phai-thu/payment/list?limit=20&page=2&exclude_zero=1&ma_can=can-1");
  assert.equal(paymentQuery({ building: "can-1", status: "CHO_XAC_NHAN", page: 2 }), "/khoan-phai-thu/payment/list?limit=20&page=2&exclude_zero=1&ma_can=can-1&trang_thai_xac_nhan=CHO_XAC_NHAN");
  assert.equal(paymentQuery({ status: "DA_HUY" }), "/khoan-phai-thu/payment/list?limit=20&page=1&exclude_zero=1&trang_thai_xac_nhan=DA_HUY");
  assert.equal(paymentQuery({ fromDate: "2026-10-12", toDate: "2026-10-13" }), "/khoan-phai-thu/payment/list?limit=20&page=1&exclude_zero=1&from_date=2026-10-12&to_date=2026-10-13");
});

test("screen uses server pagination, aborts stale reads and keeps failed selections", () => {
  assert.match(source, /AbortController/);
  assert.match(source, /sequence !== state\.sequence/);
  assert.match(source, /response\.pagination\?\.total/);
  assert.match(source, /state\.selected\.delete\(row\.ma_giao_dich\);\s+success/);
  assert.match(source, /class="payment-skeleton"/);
  assert.match(source, /Không có giao dịch thanh toán trong phạm vi này/);
  assert.match(source, /empty-state--error/);
  assert.match(source, /class="payment-cards"/);
  assert.match(source, /data-status/);
  assert.match(source, /data-from-date/);
  assert.match(source, /data-to-date/);
  assert.match(source, /state\.status = event\.target\.value; state\.page = 1/);
  const bar = source.match(/const selectionBar = \(\) => \{.*?\};\r?\n    const render/s)?.[0];
  assert.ok(bar);
  assert.doesNotMatch(bar, /paymentMoney|\.reduce\(/);
});

test("FIX-05 opens authorized proof, reports a missing file, and renders cancellation separately", async (t) => {
  const url = new URL("../src/modules/finance/payments.tab.js", import.meta.url);
  const moduleSource = source.replace(/import "[^"\n]+\.css";/g, "")
    .replace(/from "([^"]+)"/g, (_match, path) => `from ${JSON.stringify(new URL(path, url).href)}`);
  const { default: tab } = await import(`data:text/javascript;base64,${Buffer.from(moduleSource).toString("base64")}`);
  const dom = new JSDOM("<main></main>", { url: "http://localhost/#/finance/payments" });
  const globals = { window: globalThis.window, document: globalThis.document, history: globalThis.history };
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, history: dom.window.history });
  t.after(() => { Object.assign(globalThis, globals); dom.window.close(); });
  const create = t.mock.method(URL, "createObjectURL", () => "blob:mock");
  const revoke = t.mock.method(URL, "revokeObjectURL", () => {});
  const id = "ee23c735-b9d4-52e4-9699-a8d0c49a8567";
  const row = { ma_giao_dich: id, trang_thai_xac_nhan: "DA_HUY", nguon_thanh_toan: "THU_TIEN", so_tien: 400000,
    minh_chung_url: "must-not-use-as-path", ly_do_huy: "<sai giao dịch>", ngay_huy: "2026-12-01T01:00:00Z",
    nguoi_huy_id: "owner-id", khoanThu: { ghi_chu: "Ghi chú khi thu" } };
  let reads = 0;
  const main = document.querySelector("main");
  await tab.render({ main, api: {
    get: async () => ({ data: [] }),
    request: async () => ({ data: [row, { ...row, ma_giao_dich: "second" }] }),
    getBlob: async (path) => {
      assert.equal(path, `/v1/payments/${id}/evidence`);
      if (++reads === 1) throw new Error("Không tìm thấy tệp minh chứng");
      return { blob: new Blob([], { type: "image/png" }) };
    },
  } });
  const [first, second] = main.querySelectorAll("details.payment-menu");
  first.open = true;
  first.dispatchEvent(new dom.window.Event("toggle"));
  second.open = true;
  second.dispatchEvent(new dom.window.Event("toggle"));
  assert.equal(first.open, false);
  document.body.click();
  assert.equal(second.open, false);
  main.querySelector("[data-open]").click();
  const drawer = document.querySelector(".payment-drawer");
  assert.match(drawer.textContent, /Ghi chú khi thu/);
  assert.match(drawer.textContent, /<sai giao dịch>/);
  assert.match(drawer.textContent, /owner-id/);
  assert.equal(drawer.querySelector("[data-cancel]"), null);
  const button = drawer.querySelector("[data-evidence]");
  button.click();
  assert.equal(button.disabled, true);
  await new Promise(setImmediate);
  assert.match(drawer.querySelector("[data-evidence-status]").textContent, /Không tìm thấy tệp minh chứng/);
  button.click();
  await new Promise(setImmediate);
  assert.equal(drawer.querySelector("[data-evidence-image]").hidden, false);
  assert.equal(create.mock.callCount(), 1);
  drawer.querySelector("[data-close]").click();
  assert.equal(revoke.mock.callCount(), 1);
});

test("cancel requires a trimmed reason and recorded payments use stable idempotency keys", () => {
  assert.match(source, /reason\.trim\(\) \? \{\} : \{ reason:/);
  assert.match(source, /keys\.keyFor\(scope, payload\)/);
  assert.match(source, /keys\.complete\(scope\)/);
  assert.match(source, /PAYMENT_EXCEEDS_OUTSTANDING|error\.status === 409/);
  assert.match(source, /canCancel\(row\)/);
  assert.doesNotMatch(source, /escapeHtml\(row\.ma_phong\)|\$\{row\.ma_phong\}/);
});
