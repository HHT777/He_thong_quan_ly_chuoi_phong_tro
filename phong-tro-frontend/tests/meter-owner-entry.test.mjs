import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

test("owner sees previous reading, edits a confirmed value, views history and saves without OCR", async (t) => {
  const url = new URL("../src/modules/operations/meter-readings.tab.js", import.meta.url);
  const source = readFileSync(url, "utf8").replace(/import "[^"\n]+\.css";/g, "")
    .replace(/from "([^"]+)"/g, (_match, path) => `from ${JSON.stringify(new URL(path, url).href)}`);
  const { default: tab } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
  const dom = new JSDOM("<main></main>", { url: "http://localhost/#/operations/meter-readings" });
  const oldWindow = globalThis.window, oldDocument = globalThis.document;
  globalThis.window = dom.window; globalThis.document = dom.window.document;
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  dom.window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  t.after(() => { globalThis.window = oldWindow; globalThis.document = oldDocument; dom.window.close(); });

  const reading = { id: "reading-1", room: { id: "room-1", code: "302" }, period: "2026-10", readingType: "DINH_KY", readingValue: 1350,
    previousReading: 1300, status: "DA_XAC_NHAN", submittedAt: "2026-10-12T00:00:00Z" };
  const requests = [];
  const api = {
    get: async (path) => {
      if (path.startsWith("/phong?")) return { data: [{ ma_can: "building-1", ma_phong: "room-1", so_phong: "302", canTro: { ten_can: "Bình Minh" } }], pagination: { hasNext: false } };
      if (path === "/v1/system-config") return { data: [] };
      if (path.startsWith("/v1/meter-readings?")) return { data: [reading], meta: { totalPages: 1 } };
      if (path.startsWith("/v1/meter-replacements?")) return { data: [] };
      if (path.endsWith("/water")) return { data: { billedTotal: 200000 } };
      if (path === "/khoan-phai-thu?ky=2026-11&ma_phong=room-1") return { data: [{
        loai_thanh_toan: "DINH_KY",
        chiTiets: [{ loai_khoan: "TIEN_NUOC", so_tien: 200000, dien_giai: "2 người × 100.000 đ/người" }],
      }] };
      if (path.endsWith("/history")) return { data: [{ previousValue: 1350, newValue: 1345, reason: "Đọc nhầm số cuối", changedAt: "2026-10-13T00:00:00Z", changedBy: "chutro" }] };
      throw new Error(`Unexpected GET ${path}`);
    },
    patch: async (path, body) => { requests.push({ path, body }); reading.readingValue = body.readingValue; return { data: reading }; },
    getBlob: async (path) => {
      assert.equal(path, "/v1/private-files/reading-1");
      return { blob: new Blob(["fixture"], { type: "image/png" }) };
    },
    post: async (path, body) => { requests.push({ path, body }); return { data: reading }; },
  };
  const main = document.querySelector("main");
  window.location.hash = "#/operations/meter-readings?buildingId=building-1&roomId=room-1&period=2026-10";
  await tab.render({ main, api });
  const filters = main.querySelector("[data-meter-filter]");
  assert.equal(filters.elements.buildingId.value, "building-1");
  assert.equal(filters.elements.roomId.value, "room-1");
  assert.equal(filters.elements.period.value, "2026-10");
  await new Promise(setImmediate);

  assert.match(main.querySelector(".meter-history thead").textContent, /Chỉ số kỳ trước/);
  assert.doesNotMatch(main.querySelector(".meter-history thead").textContent, /Loại/);
  assert.match(main.querySelector("[data-history]").textContent, /1300/);
  main.querySelector("[data-edit]").click();
  const edit = main.querySelector("[data-meter-edit-form]");
  edit.elements.readingValue.value = "1345";
  edit.elements.reason.value = "Đọc nhầm số cuối";
  edit.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(setImmediate);
  assert.equal(requests[0].path, "/v1/meter-readings/reading-1");
  assert.deepEqual(requests[0].body, { readingValue: 1345, reason: "Đọc nhầm số cuối" });

  main.querySelector("[data-view-history]").click();
  await new Promise(setImmediate);
  assert.match(main.querySelector("[data-meter-changes]").textContent, /1350 → 1345 kWh/);
  assert.match(main.querySelector("[data-meter-changes]").textContent, /Người sửa: chutro/);
  const water = main.querySelector("[data-meter-water]").textContent;
  assert.match(water, /Số người ở:2 người/);
  assert.match(water, /100\.000 đ\/người\/kỳ/);
  assert.match(water, /30\/30 ngày/);
  assert.match(water, /200\.000 đ/);

  filters.elements.period.value = "2026-11";
  filters.elements.period.dispatchEvent(new dom.window.Event("change"));
  const entry = main.querySelector("[data-ocr-form]");
  entry.elements.readingValue.value = "1400";
  entry.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(setImmediate);
  assert.equal(requests[1].path, "/v1/meter-readings/manual");
  assert.deepEqual(requests[1].body, { roomId: "room-1", period: "2026-11", readingValue: 1400 });

  reading.status = "CHO_XAC_NHAN";
  reading.evidenceImage = { id: "reading-1" };
  filters.elements.period.dispatchEvent(new dom.window.Event("change"));
  await new Promise(setImmediate);
  main.querySelector("[data-confirm]").click();
  await new Promise(setImmediate);
  const review = main.querySelector("[data-meter-review]");
  assert.equal(review.open, true);
  assert.equal(requests.length, 2, "opening the review must not confirm the reading");
  assert.equal(review.querySelector("[data-review-submit]").disabled, true);
  const preview = review.querySelector("[data-review-image]");
  assert.match(preview.src, /^blob:/);
  preview.dispatchEvent(new dom.window.Event("load"));
  assert.equal(preview.hidden, false);
  review.querySelector("form").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(setImmediate);
  assert.equal(requests[2].path, "/v1/meter-readings/reading-1/confirmations");
  assert.equal(review.open, false);
  review.dispatchEvent(new dom.window.Event("close"));
});
