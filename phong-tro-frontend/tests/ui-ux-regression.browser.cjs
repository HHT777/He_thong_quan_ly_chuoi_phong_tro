const fs = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { spawn } = require("node:child_process");
const { createServer } = require("node:http");
const { setTimeout: delay } = require("node:timers/promises");

async function run() {
  const bundle = await require("esbuild").build({
    entryPoints: [resolve(__dirname, "ui-ux-regression.browser.mjs")],
    bundle: true, format: "iife", write: false, outfile: "qa-browser.js",
    define: { "import.meta.env": "{}" },
  });
  const server = createServer((req, res) => {
    if (req.url !== "/") { res.statusCode = 404; return res.end(); }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>UI QA fixture</title><style>.qa-fixture-label{padding:10px 20px;background:#183451;color:white}.qa-fixture-main{padding:clamp(8px,2vw,24px);min-width:0}</style>');
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const profile = fs.mkdtempSync(join(tmpdir(), "qlpt-ui-qa-"));
  const chrome = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const child = spawn(chrome, ["--headless", "--disable-gpu", "--no-first-run", "--disable-background-networking",
    "--no-proxy-server", "--remote-debugging-port=0", `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}`],
  { stdio: "ignore", windowsHide: true });
  let spawnError;
  child.on("error", error => { spawnError = error; });
  try {
    const portFile = join(profile, "DevToolsActivePort");
    for (let i = 0; i < 50 && !spawnError && !fs.existsSync(portFile); i++) await delay(100);
    if (spawnError) throw spawnError;
    const port = fs.readFileSync(portFile, "utf8").split(/\r?\n/)[0];
    const cdp = `http://127.0.0.1:${port}`;
    const version = await (await fetch(`${cdp}/json/version`)).json();
    console.log(version.Browser);
    let page;
    for (let i = 0; i < 50 && !page; i++) {
      const pages = await (await fetch(`${cdp}/json/list`)).json();
      page = pages.find(item => item.title === "UI QA fixture");
      if (!page) await delay(100);
    }
    if (!page) throw new Error("Fixture page did not load");
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    try {
      await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
      let sequence = 0;
      const pending = new Map();
      const exceptions = [];
      ws.onmessage = event => {
        const msg = JSON.parse(event.data);
        pending.get(msg.id)?.(msg);
        if (msg.method === "Runtime.exceptionThrown") exceptions.push(msg.params.exceptionDetails.text);
      };
      const call = (method, params = {}) => new Promise((resolve, reject) => {
        const id = ++sequence;
        const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Timeout: ${method}`)); }, 10000);
        pending.set(id, msg => { clearTimeout(timer); pending.delete(id); if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result); });
        ws.send(JSON.stringify({ id, method, params }));
      });
      const evaluate = async (expression) => {
        const result = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
        if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
        return result.result.value;
      };
      await call("Runtime.enable");
      const js = bundle.outputFiles.find(file => file.path.endsWith(".js")).text;
      const css = bundle.outputFiles.find(file => file.path.endsWith(".css")).text;
      await evaluate(`${js};document.head.append(Object.assign(document.createElement("style"),{textContent:${JSON.stringify(css)}}));Boolean(globalThis.uiQa)`);
      const destination = resolve(__dirname, "../../REPORT_FINAL/QA_FINAL/UI_UX_EVIDENCE");
      fs.mkdirSync(destination, { recursive: true });
      const phase = process.argv[2];
      let failures = 0;
      async function exercise(name, operation) {
        try { console.log(name, JSON.stringify(await operation())); }
        catch (error) { failures++; console.error(name, error.message); }
      }
      if (phase === "priority-before" || phase === "after") {
        await call("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
        await exercise("FIX01 priority labels", async () => {
          const localized = await evaluate("uiQa.ownerIncident(true)");
          const capture = await call("Page.captureScreenshot", { format: "png", fromSurface: true });
          fs.writeFileSync(join(destination, `fix01-priority-${phase === "after" ? "after" : "before"}.png`), Buffer.from(capture.data, "base64"));
          if (!localized) throw new Error("Priority column rendered internal enum codes");
          return "FIX01_PRIORITY_LABELS";
        });
      }
      if (phase === "menu-before" || phase === "after") {
        await call("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
        await exercise("FIX05 bottom menu", async () => {
          const clipped = await evaluate("uiQa.openOwnerProof(true)");
          const capture = await call("Page.captureScreenshot", { format: "png", fromSurface: true });
          fs.writeFileSync(join(destination, `fix05-menu-${phase === "after" ? "after" : "before"}.png`), Buffer.from(capture.data, "base64"));
          if (clipped) throw new Error("Bottom row menu extends beyond the table clip");
          return "FIX05_MENU_VISIBLE";
        });
      }
      if (phase !== "menu-before" && phase !== "priority-before") {
      for (const [width, height] of [[1920, 1080], [1366, 768], [1280, 720], [390, 844]]) {
        await call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width === 390 });
        await exercise(`FIX05 ${width}x${height}`, async () => {
          const result = await evaluate("uiQa.openOwnerProof()");
          if (phase === "before" || phase === "after") {
            const capture = await call("Page.captureScreenshot", { format: "png", fromSurface: true });
            if (width === 1366 || width === 390) fs.writeFileSync(join(destination, `fix05-${phase}-${width}x${height}.png`), Buffer.from(capture.data, "base64"));
          }
          const status = await evaluate("uiQa.closeOwnerProof()");
          if (result.lastMenuClipped || Math.abs(result.ratio - 0.8) > 0.01) throw new Error("Menu clipped or image aspect ratio changed");
          return { ...result, status };
        });
      }
      if (phase !== "before") {
        await call("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
        for (const name of ["ownerIncident", "tenantIncident", "expense", "ownerTransactions"]) await exercise(name, () => evaluate(`uiQa.${name}()`));
      }
      }
      console.log("Uncaught browser exceptions:", exceptions.length);
      if (failures || exceptions.length) process.exitCode = 1;
    } finally { ws.close(); }
  } finally { child.kill(); server.close(); }
}
run().catch(error => { console.error(error.message); process.exitCode = 1; });
