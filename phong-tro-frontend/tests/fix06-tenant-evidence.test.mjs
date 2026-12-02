import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const sourceUrl = new URL("../src/modules/tenant/tenant-finance.tab.js", import.meta.url);
const source = readFileSync(sourceUrl, "utf8").replace(/import "[^"\n]+\.css";/g, "")
  .replace(/from "([^"]+)"/g, (_whole, path) => `from ${JSON.stringify(new URL(path, sourceUrl).href)}`);
const { default: tab } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
const billId = "ee23c735-b9d4-52e4-9699-a8d0c49a8567";
const evidenceId = "a29afff2-134f-566a-ba66-c8332bdbe824";

function domHarness(t) {
  const dom = new JSDOM("<main></main>", { url: "http://localhost/#/tenant/finance" });
  const previous = Object.fromEntries(["window", "document", "Image", "sessionStorage"].map(key => [key, globalThis[key]]));
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, sessionStorage: dom.window.sessionStorage,
    Image: class { async decode() {} } });
  t.after(() => { Object.assign(globalThis, previous); dom.window.close(); });
  const decode = t.mock.fn(async () => {});
  dom.window.HTMLImageElement.prototype.decode = decode;
  const revoke = t.mock.method(URL, "revokeObjectURL", URL.revokeObjectURL);
  return {
    doc: dom.window.document, event: (name) => new dom.window.Event(name, { cancelable: true, bubbles: true }), decode, revoke,
  };
}
const summary = (remaining, pendingCount) => ({
  currentPeriod: "2026-10", current: { totalDue: 1000000, settledAmount: 1000000 - remaining, remainingAmount: remaining, pendingCount },
  oldDebt: { remainingAmount: 0 }, totalRemainingDue: remaining, postLiquidationDebt: { remainingAmount: 0, bills: [] },
});
const invoice = (paid) => ({
  ma_thanh_toan: billId, thang: 10, nam: 2026, da_gui: true, loai_thanh_toan: "DINH_KY", isOverdue: true,
  tong_phai_tra: 1000000, tong_da_thanh_toan: paid, so_tien_con_no: 1000000 - paid, trang_thai: "THANH_TOAN_MOT_PHAN",
  chiTiets: [], hopDong: { phongTro: { so_phong: "P101", canTro: { ten_can: "An Bình" } } },
});
const proof = (status) => ({ ma_giao_dich: evidenceId, so_tien: 300000, trang_thai_xac_nhan: status, nguon_thanh_toan: "THU_TIEN", evidenceUrl: "ignored-by-client" });
const flush = () => new Promise(setImmediate);
async function until(predicate) {
  for (let i = 0; i < 100; i++) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 3));
  }
  assert.fail("Expected UI state was not reached");
}

test("TEN-PAY-03–12/15/16 tenant form retries once, refreshes an open bill and reads only the protected evidence route", async (t) => {
  const { doc, event, decode, revoke } = domHarness(t);
  const reads = [];
  const requests = [];
  let paid = 400000;
  let status;
  let finish;
  let imageMissing = true;
  const api = {
    async get(path) {
      reads.push(path);
      if (path.includes("billing-summary")) return { data: summary(1000000 - paid, status === "CHO_XAC_NHAN" ? 1 : 0) };
      if (path.includes("/payment/list")) return { data: status ? [proof(status)] : [] };
      if (path === `/khoan-phai-thu/${billId}`) return { data: invoice(paid) };
      const period = new URLSearchParams(path.split("?")[1]).get("ky");
      if (period === "2026-08") throw new Error("Không tải được kỳ này");
      return { data: period === "2026-09" ? [{ ...invoice(paid), thang: 9, ma_thanh_toan: "september" }] : [invoice(paid)] };
    },
    async postForm(path, body, headers) {
      requests.push({ path, body, key: headers["Idempotency-Key"] });
      if (requests.length === 1) return new Promise((_resolve, reject) => { finish = () => reject(new Error("Mất phản hồi")); });
      status = "CHO_XAC_NHAN";
      return { data: proof(status) };
    },
    async getBlob(path) {
      assert.equal(path, `/v1/payments/${evidenceId}/evidence`);
      if (imageMissing) throw new Error("Không tìm thấy tệp minh chứng");
      return { blob: new Blob([png], { type: "image/png" }) };
    },
  };
  const query = selector => doc.querySelector(selector);
  await tab.render({ main: query("main"), api, user: { ma_tai_khoan: "tenant-a" } });
  const periodForm = query("[data-period-form]");
  const choosePeriod = (value) => {
    periodForm.elements.namedItem("period").value = value;
    periodForm.dispatchEvent(event("submit"));
  };
  choosePeriod("2026-09");
  await flush();
  assert.match(query("[data-bills]").textContent, /09\/2026/);
  choosePeriod("2026-08");
  await flush();
  assert.match(query("[data-bills]").textContent, /Không tải được kỳ này/);
  assert.doesNotMatch(query("[data-bills]").textContent, /09\/2026/);
  choosePeriod("2026-10");
  await flush();
  query("[data-bill-detail]").click();
  await flush();
  query("[data-open-proof]").click();
  const form = query("[data-proof-form]");
  const submit = form.querySelector('[type="submit"]');
  const amountInput = form.elements.namedItem("amount");
  const fileInput = form.elements.namedItem("file");
  form.dispatchEvent(event("submit"));
  assert.match(query('[data-proof-error="amount"]').textContent, /Số tiền/);
  assert.match(query('[data-proof-error="file"]').textContent, /chọn ảnh/);
  const choose = file => {
    Object.defineProperty(fileInput, "files", { value: [file], configurable: true });
    fileInput.dispatchEvent(event("change"));
  };
  choose(new File(["%PDF-1.7"], "proof.jpg", { type: "image/jpeg" }));
  await until(() => /JPEG hoặc PNG/.test(query('[data-proof-error="file"]').textContent));
  choose(new File([new Uint8Array(10 * 1024 * 1024 + 1)], "big.png", { type: "image/png" }));
  await until(() => /10 MiB/.test(query('[data-proof-error="file"]').textContent));
  const valid = new File([png], "proof.png", { type: "image/png" });
  choose(valid);
  await until(() => !query("[data-proof-preview]").hidden);
  amountInput.value = "300000";
  form.dispatchEvent(event("submit"));
  form.dispatchEvent(event("submit"));
  await until(() => Boolean(finish));
  assert.equal(requests.length, 1);
  assert.equal(submit.disabled, true);
  finish();
  await until(() => !submit.disabled);
  assert.match(query("[data-proof-message]").textContent, /Mất phản hồi/);
  assert.equal(amountInput.value, "300000");
  assert.equal(fileInput.files[0], valid);
  form.dispatchEvent(event("submit"));
  await until(() => /Chờ xác nhận/.test(query("[data-payments]").textContent));
  assert.match(query("[data-proof-result]").textContent, /Đã gửi minh chứng\. Vui lòng chờ Chủ trọ xác nhận/);
  assert.match(query("[data-bill-info]").textContent, /400\.000 đ.*600\.000 đ/s);
  assert.equal(requests[1].key, requests[0].key);
  assert.equal(requests[0].path, `/v1/me/bills/${billId}/evidence`);
  assert.equal(requests[0].body.get("amount"), "300000");
  assert.deepEqual(Buffer.from(await requests[0].body.get("file").arrayBuffer()), png);
  assert.ok(reads.some(path => path.includes("ky=2026-10")));
  query("[data-view-proof]").click();
  await flush();
  assert.match(query("[data-proof-view-status]").textContent, /Không tìm thấy tệp/);
  imageMissing = false;
  query("[data-view-proof]").click();
  await until(() => !query("[data-proof-view-image]").hidden);
  assert.equal(decode.mock.callCount(), 1);
  const released = revoke.mock.callCount();
  query("[data-close-proof]").click();
  assert.equal(revoke.mock.callCount(), released + 1);

  paid = 700000;
  status = "DA_XAC_NHAN";
  query("[data-refresh-detail]").click();
  await until(() => /Đã xác nhận/.test(query("[data-payments]").textContent));
  assert.match(query("[data-bill-info]").textContent, /700\.000 đ.*300\.000 đ/s);
  assert.match(query("[data-bill-info]").textContent, /Thanh toán một phần/);
  paid = 400000;
  status = "DA_HUY";
  query("[data-refresh-detail]").click();
  await until(() => /Đã hủy/.test(query("[data-payments]").textContent));
  assert.match(query("[data-bill-info]").textContent, /400\.000 đ.*600\.000 đ/s);
  assert.equal(periodForm.elements.namedItem("period").value, "2026-10");
  query("[data-close]").click();
  query("[data-all-periods]").click();
  await flush();
  assert.equal(periodForm.elements.namedItem("period").value, "");
  assert.doesNotMatch(reads.at(-1), /ky=/);
});
