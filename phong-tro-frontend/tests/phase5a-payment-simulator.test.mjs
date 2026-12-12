import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import simulator from "../src/modules/tenant/payment-simulator.tab.js";
import { addSimulatorButton } from "../src/modules/tenant/tenant-payment-simulator.js";
import { mountMockpayEvents } from "../src/modules/finance/mockpay-events.js";
import { tabForRoute } from "../src/core/route-policy.mjs";

const route = "/tenant/payment-simulator";
const path = "/v1/payment-simulator/sessions/mock-session";

function mounted(t) {
  const dom = new JSDOM("<main></main>", { url: `https://example.test/#${route}?session=mock-session` });
  const globals = { window: dom.window, document: dom.window.document, FormData: dom.window.FormData };
  const previous = Object.fromEntries(Object.keys(globals).map((key) => [key, globalThis[key]]));
  Object.assign(globalThis, globals);
  t.after(() => {
    dom.window.close();
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  return dom.window.document.querySelector("main");
}

test("MOCKPAY entry is gated by bill eligibility and submits the outstanding amount", async (t) => {
  const main = mounted(t);
  const requests = [];
  const api = { post: async (...args) => { requests.push(args); return { data: { id: "new-session" } }; } };
  const bill = { ma_thanh_toan: "own-bill", so_tien_con_no: "1000000.25" };
  addSimulatorButton(main, bill, { api });
  assert.equal(main.querySelector("button"), null);
  addSimulatorButton(main, { ...bill, canSimulatePayment: true }, { api });
  main.querySelector("button").click();
  const form = document.querySelector("form");
  const amount = form.elements.namedItem("amount");
  assert.deepEqual([amount.value, amount.max, amount.min, amount.step], ["1000000.25", "1000000.25", "0.01", "0.01"]);
  form.dispatchEvent(new window.Event("submit", { cancelable: true }));
  await new Promise(setImmediate);
  assert.deepEqual(requests, [["/v1/payment-simulator/bills/own-bill/sessions", { amount: "1000000.25" }]]);
  assert.equal(window.location.hash, `#${route}?session=new-session`);
});

test("MOCKPAY renders server state, posts simulator actions and returns to the settlement bill", async (t) => {
  const main = mounted(t);
  assert.equal(tabForRoute([simulator], route, { vai_tro: "CHU_TRO" }), undefined);
  assert.equal(tabForRoute([simulator], route, { vai_tro: "KHACH_THUE", settledReadOnly: true }), simulator);
  const session = { amount: "500000.25", reference: "mock-reference", expiresAt: "2026-12-12T11:30:00Z",
    billId: "own-bill", contractId: "own-contract", postLiquidation: true, status: "PENDING" };
  const sent = [];
  await simulator.render({ main, api: {
    get: async (url) => { assert.equal(url, path); return { data: session }; },
    post: async (...args) => {
      sent.push(args);
      session.status = "SUCCESS";
      return { data: { result: "DA_GHI_THU" } };
    },
  } });
  assert.equal(main.querySelectorAll("[data-action]").length, 5);
  assert.match(main.textContent, /500\.000,25 đ/);
  main.querySelector('[data-action="SUCCESS"]').click();
  await new Promise(setImmediate);
  assert.deepEqual(sent, [[`${path}/events`, { action: "SUCCESS" }]]);
  assert.match(main.textContent, /Đã ghi nhận thanh toán/);
  assert.equal(main.querySelector('[data-action="SUCCESS"]').disabled, true);
  assert.equal(main.querySelector("a").getAttribute("href"), "#/tenant/rental-info?contract=own-contract&billId=own-bill");
});

test("MOCKPAY reconciliation hides unavailable events and scopes the review filter", async (t) => {
  const panel = mounted(t);
  const calls = [];
  await mountMockpayEvents(panel, { get: async () => { throw Object.assign(new Error("Unavailable"), { status: 404 }); } });
  assert.equal(panel.hidden, true);
  await mountMockpayEvents(panel, { get: async (url) => { calls.push(url); return { data: { rows: [] } }; } });
  assert.equal(panel.hidden, false);
  const filter = panel.querySelector("[data-review-only]");
  filter.checked = true;
  filter.dispatchEvent(new window.Event("change"));
  await new Promise(setImmediate);
  assert.deepEqual(calls, ["/v1/payment-simulator/events?page=1", "/v1/payment-simulator/events?page=1&review=true"]);
});

test("D43 shows both bill references and sends explicit consent with the review reason", async (t) => {
  const panel = mounted(t);
  const saved = [];
  const row = {
    id: "event-review", eventId: "event-1", result: "CAN_XEM_LAI", type: "SUCCESS",
    amount: 1000000, receivedAt: "2026-12-12T10:30:00Z", reportedBillId: "reported-bill",
    session: { billId: "session-bill", status: "PENDING" },
  };
  await mountMockpayEvents(panel, { get: async () => ({ data: { rows: [row] } }),
    patch: async (...args) => saved.push(args) }, async () => {});
  assert.match(panel.textContent, /session-bill[\s\S]+reported-bill/);
  panel.querySelector("[data-review-event]").click();
  const form = document.querySelector("form");
  form.elements.decision.value = "record";
  form.elements.reason.value = "Đã kiểm tra mã phiếu";
  form.elements.confirmBillMismatch.checked = true;
  form.dispatchEvent(new window.Event("submit", { cancelable: true }));
  await new Promise(setImmediate);
  assert.deepEqual(saved, [["/v1/payment-simulator/events/event-review",
    { decision: "record", reason: "Đã kiểm tra mã phiếu", confirmBillMismatch: true }]]);
});
