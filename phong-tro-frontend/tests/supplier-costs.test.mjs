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
