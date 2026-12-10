import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import tab from "../src/modules/finance/supplier-costs.tab.js";

test("Finance supplier tab keeps the selected building and period when saving money entered by the owner", async () => {
  const dom = new JSDOM("<main></main>", { url: "http://fixture/#/finance/supplier-costs?buildingId=B&period=2026-11" });
  const globals = { document: globalThis.document, location: globalThis.location, FormData: globalThis.FormData };
  const { document, location, FormData, Event } = dom.window;
  Object.assign(globalThis, { document, location, FormData });
  try {
    const writes = [];
    const requested = [];
    const api = {
      async get(path) {
        requested.push(path);
        if (path === "/management/can-tro") return { data: [{ ma_can: "A", ten_can: "Căn A" }, { ma_can: "B", ten_can: "Căn B" }] };
        return { data: { costs: [], lock: null } };
      },
      async post(path, payload) { writes.push({ path, payload }); throw new Error("Fixture stops after validation"); },
    };
    assert.ok(tab.roles.includes("CHU_TRO"));
    await tab.render({ api, main: document.querySelector("main") });
    assert.equal(requested[1], "/v1/supplier-costs/B/2026-11");
    document.querySelector('[data-type="DIEN"][data-action="edit"]').click();
    const form = document.querySelector("[data-create-form]");
    assert.equal(form.elements.so_tien.value, "");
    form.elements.so_tien.value = "3080000";
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(writes[0].path, "/v1/supplier-costs/B/2026-11/DIEN");
    assert.equal(writes[0].payload.so_tien, 3080000);
  } finally {
    dom.window.close();
    Object.assign(globalThis, globals);
  }
});

test("Electricity suggestion previews room readings and prefills kWh without writing money", async () => {
  const dom = new JSDOM("<main></main>", { url: "http://fixture/#/finance/supplier-costs?buildingId=A&period=2026-11" });
  const globals = { document: globalThis.document, location: globalThis.location, FormData: globalThis.FormData };
  const { document, location, FormData, Event, HTMLDialogElement } = dom.window;
  Object.assign(globalThis, { document, location, FormData });
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event("close")); };
  const tick = () => new Promise((resolve) => setImmediate(resolve));
  try {
    const reads = [];
    const writes = [];
    const api = {
      async get(path) {
        reads.push(path);
        if (path === "/management/can-tro") return { data: [{ ma_can: "A", ten_can: "Căn A" }] };
        if (!path.includes("electricity-suggestion")) return { data: { costs: [], lock: null } };
        const totalMeterKwh = path.includes("?") ? 1100 : null;
        return { data: {
          roomKwh: 1000, commonKwh: totalMeterKwh ? 100 : null, suggestedKwh: totalMeterKwh ?? 1000,
          totalMeterKwh, fingerprint: "fixture-snapshot", warnings: [],
          rooms: [{ roomName: "P2", status: "COMPLETE", kwh: 400, oldMeterKwh: 150, newMeterKwh: 250, replaced: true, edited: true }],
        } };
      },
      async post(...args) { writes.push(args); throw new Error("Fixture stops after validation"); },
    };
    await tab.render({ api, main: document.querySelector("main") });
    document.querySelector("[data-electricity-suggestion]").click();
    await tick();
    assert.match(document.querySelector("dialog tbody").textContent, /P2.*400 kWh[\s\S]*Đã thay đồng hồ · Đã sửa/);
    const previewForm = document.querySelector("dialog form");
    previewForm.elements.totalMeterKwh.value = "1100";
    previewForm.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await tick();
    assert.equal(reads.at(-1), "/v1/supplier-costs/A/2026-11/electricity-suggestion?totalMeterKwh=1100");
    document.querySelector("[data-use]").click();
    const editor = document.querySelector("[data-create-form]");
    assert.equal(editor.elements.luong.value, "1100");
    assert.equal(editor.elements.so_tien.value, "");
    assert.deepEqual(writes, []);
    editor.elements.so_tien.value = "3080000";
    editor.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await tick();
    assert.equal(writes[0][0], "/v1/supplier-costs/A/2026-11/DIEN");
    assert.deepEqual(writes[0][1].electricitySuggestion, { fingerprint: "fixture-snapshot", totalMeterKwh: 1100 });
    assert.equal(writes[0][1].so_tien, 3080000);
  } finally {
    dom.window.close();
    Object.assign(globalThis, globals);
  }
});
