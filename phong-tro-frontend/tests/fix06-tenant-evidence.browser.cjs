// Run with CHROME_PATH set to a local Chromium/Chrome binary, or use the Windows default below.
const { mkdtempSync, existsSync, readFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { spawn } = require("node:child_process");
const { createServer } = require("node:http");
const { setTimeout: delay } = require("node:timers/promises");

const checks = `
import tab from "./src/modules/tenant/tenant-finance.tab.js";
globalThis.runTenantPaymentChecks = async () => {
  document.body.innerHTML = "<main></main>";
  const $ = selector => document.querySelector(selector);
  const expect = (ok, message) => { if (!ok) throw new Error(message); };
  async function until(test, message) {
    for (let i = 0; i < 80; i++) {
      if (test()) return;
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    throw new Error(message);
  }
  const id = "ee23c735-b9d4-52e4-9699-a8d0c49a8567";
  const evidenceId = "a29afff2-134f-566a-ba66-c8332bdbe824";
  const canvas = Object.assign(document.createElement("canvas"), { width: 16, height: 16 });
  const graphics = canvas.getContext("2d");
  const makeImage = async (type, color) => {
    graphics.fillStyle = color;
    graphics.fillRect(0, 0, 16, 16);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, type));
    return new File([blob], "proof", {type, lastModified:1});
  };
  const jpeg = await makeImage("image/jpeg", "blue");
  const png = await makeImage("image/png", "red");
  const truncated = new File([jpeg.slice(0, 12)], "proof.jpg", { type:"image/jpeg" });
  const headerOnly = new File([png.slice(0, 33)], "proof.png", { type:"image/png" });
  const requests = [];
  let paid = 400000;
  let status;
  let responseMode = "timeout";
  let imageMissing = true;
  const invoice = (thang) => ({
    ma_thanh_toan:id, thang, nam:2026, da_gui:true, loai_thanh_toan:"DINH_KY", trang_thai:"THANH_TOAN_MOT_PHAN", isOverdue:true,
    tong_phai_tra:1000000, tong_da_thanh_toan:paid, so_tien_con_no:1000000-paid, chiTiets:[],
    hopDong:{phongTro:{so_phong:"P101",canTro:{ten_can:"An Bình"}}}
  });
  const payment = () => ({ ma_giao_dich:evidenceId, so_tien:300000, trang_thai_xac_nhan:status, evidenceUrl:"trusted-flag" });
  const api = {
    async get(path) {
      if (path.includes("billing-summary")) return {data:{currentPeriod:"2026-10",
        current:{remainingAmount:1000000-paid, settledAmount:paid}, oldDebt:{remainingAmount:0}, postLiquidationDebt:{remainingAmount:0,bills:[]}}};
      if (path.includes("payment/list")) return {data:status?[payment()]:[]};
      if (path.endsWith(id)) return {data:invoice(10)};
      const period = new URLSearchParams(path.split("?")[1]).get("ky");
      return {data:period ? [invoice(Number(period.slice(-2)))] : [invoice(10), invoice(9)]};
    },
    async postForm(path, body, headers) {
      expect(path.endsWith(id+"/evidence"), "Wrong submission route");
      expect(body.get("amount") === "300000", "Wrong multipart amount");
      expect(body.get("file").size > 0, "No multipart image");
      requests.push(headers["Idempotency-Key"]);
      if (responseMode === "timeout") throw new Error("Mất phản hồi");
      status = "CHO_XAC_NHAN";
      return {data:payment()};
    },
    async getBlob(path) {
      expect(path.endsWith(evidenceId+"/evidence"), "Wrong protected image route");
      if (imageMissing) throw new Error("Không tìm thấy tệp minh chứng");
      return {blob:png};
    }
  };
  await tab.render({main:$("main"),api,user:{ma_tai_khoan:"browser-fixture"}});
  const periodForm=$("[data-period-form]");
  const filter = (period) => {
    periodForm.elements.namedItem("period").value = period;
    periodForm.requestSubmit();
  };
  expect($("[data-bills]").textContent.includes("09/2026"), "September missing from all periods");
  filter("2026-10");
  await until(() => $("[data-bills]").textContent.includes("10/2026"), "October not rendered");
  expect(!$("[data-bills]").textContent.includes("09/2026"), "September leaked into October filter");
  $("[data-bill-detail]").click();
  await until(() => $("[data-open-proof]"), "No eligible evidence button");
  expect($("[data-bill-info]").textContent.includes("Thanh toán một phần"), "Partial status missing");
  $("[data-open-proof]").click();
  const form=$("[data-proof-form]");
  const file=form.elements.namedItem("file");
  const send=form.querySelector('button[type="submit"]');
  form.elements.namedItem("amount").value="300000";
  function select(value) {
    const transfer=new DataTransfer();
    transfer.items.add(value);
    file.files=transfer.files;
    file.dispatchEvent(new Event("change"));
  }
  for (const invalid of [truncated,headerOnly,new File(["%PDF-1.7"],"fake.jpg",{type:"image/jpeg"})]) {
    select(invalid);
    await until(() => $("[data-proof-error=file]").textContent, "Invalid image accepted");
    expect($("[data-proof-preview]").hidden, "Invalid image was previewed");
  }
  select(jpeg);
  await until(() => !$("[data-proof-preview]").hidden, "Valid JPEG rejected");
  form.requestSubmit();
  await until(() => requests.length===1 && !send.disabled, "JPEG submission did not return");
  expect(form.elements.namedItem("amount").value==="300000" && file.files[0].size===jpeg.size, "Timeout cleared form");
  form.requestSubmit();
  await until(() => requests.length===2 && !send.disabled, "Retry did not return");
  expect(requests[0]===requests[1], "Retry changed key");
  select(png);
  await until(() => !$("[data-proof-preview]").hidden, "Valid PNG rejected");
  responseMode="success";
  form.requestSubmit();
  await until(() => $("[data-payments]").textContent.includes("Chờ xác nhận"), "Pending history not refreshed");
  expect(requests.length===3 && requests[2]!==requests[1], "Changed image reused key");
  expect($("[data-bill-info]").textContent.includes("600.000 đ"), "Pending changed amount");
  $("[data-view-proof]").click();
  await until(() => $("[data-proof-view-status]").textContent.includes("Không tìm thấy"), "Missing image message absent");
  imageMissing=false;
  $("[data-view-proof]").click();
  await until(() => !$("[data-proof-view-image]").hidden, "Protected image not displayed");
  expect($("[data-proof-view-image]").naturalWidth===16, "Protected image failed to decode");
  paid=700000; status="DA_XAC_NHAN";
  $("[data-refresh-detail]").click();
  await until(() => $("[data-payments]").textContent.includes("Đã xác nhận"), "History stayed pending");
  expect($("[data-bill-info]").textContent.includes("300.000 đ"), "Updated balance missing");
  paid=400000; status="DA_HUY";
  $("[data-refresh-detail]").click();
  await until(() => $("[data-payments]").textContent.includes("Đã hủy"), "Cancelled transaction missing");
  expect($("[data-bill-info]").textContent.includes("600.000 đ"), "Cancelled balance missing");
  expect(periodForm.elements.namedItem("period").value==="2026-10", "Refresh cleared selected period");
  $("[data-close]").click();
  $("[data-all-periods]").click();
  await until(() => $("[data-bills]").textContent.includes("09/2026"), "All periods did not restore September");
  return "TENANT_CHROME_MOCK_PASS";
};
`;

async function run() {
  const root = resolve(__dirname, "..");
  const bundle = await require("esbuild").build({
    stdin: { contents: checks, resolveDir: root }, bundle: true, format: "iife", write: false,
    outfile: "tenant-payment-browser.js", define: { "import.meta.env": "{}" },
  });
  const server = createServer((_request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end("<!doctype html><title>Tenant payment browser fixture</title>");
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const profile = mkdtempSync(join(tmpdir(), "qlpt-fix06-chrome-"));
  const chrome = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const child = spawn(chrome, ["--headless", "--disable-gpu", "--no-first-run", "--disable-background-networking",
    "--no-proxy-server", "--remote-debugging-port=0", `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}`],
  { stdio: "ignore", windowsHide: true });
  let spawnError;
  child.on("error", error => { spawnError = error; });
  try {
    const portFile = join(profile, "DevToolsActivePort");
    for (let i = 0; i < 50 && !spawnError && !existsSync(portFile); i++) await delay(100);
    if (spawnError) throw spawnError;
    const port = readFileSync(portFile, "utf8").split(/\r?\n/)[0];
    let page;
    for (let i = 0; i < 40 && !page; i++) {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      page = list.find(item => item.type === "page" && item.title === "Tenant payment browser fixture");
      if (!page) await delay(100);
    }
    if (!page) throw new Error("Chrome did not load the payment fixture page");
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    try {
      await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
      const js = bundle.outputFiles.find(file => file.path.endsWith(".js")).text;
      const css = bundle.outputFiles.find(file => file.path.endsWith(".css"))?.text || "";
      const response = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Chrome smoke timeout")), 18000);
        ws.onmessage = event => {
          const message = JSON.parse(event.data);
          if (message.id === 1) { clearTimeout(timer); resolve(message); }
        };
        ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: {
          expression: `${js};document.head.append(Object.assign(document.createElement("style"),{textContent:${JSON.stringify(css)}}));runTenantPaymentChecks()`,
          awaitPromise: true, returnByValue: true,
        } }));
      });
      const outcome = response.result?.result?.value;
      if (outcome !== "TENANT_CHROME_MOCK_PASS") throw new Error(response.result?.exceptionDetails?.exception?.description || JSON.stringify(response));
      console.log(outcome);
    } finally { ws.close(); }
  } finally {
    child.kill();
    server.close();
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
