const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const routesDir = path.resolve(__dirname, "../src/routes");
const reconciliationRoutes = new Set([
  "mvp.routes.js POST /payments/:id/reject", "mvp.routes.js POST /payments/:id/replace",
  "mvp.routes.js POST /payments/:id/surplus/resolve", "mvp.routes.js GET /payments/reconciliation",
]);
const phase2Routes = new Map([
  ["mvp.routes.js POST /move-outs/requests/:id/start-today", "landlord"],
  ["mvp.routes.js GET /accounts/lock-tasks", "landlord"],
  ["mvp.routes.js GET /accounts/:id/lock-preview", "landlord"],
  ["mvp.routes.js GET /me/move-out-settlements", "tenant"],
  ["mvp.routes.js GET /move-outs/:contractId/print", "landlord"],
]);
const phase3Routes = new Set([
  "mvp.routes.js GET /supplier-costs/:buildingId/:period",
  "mvp.routes.js GET /supplier-costs/:buildingId/:period/electricity-suggestion",
  "mvp.routes.js GET /supplier-costs/:buildingId/:period/:type/history",
  "mvp.routes.js POST /supplier-costs/:buildingId/:period/:type",
  "mvp.routes.js PUT /supplier-costs/:buildingId/:period/:type",
  "mvp.routes.js POST /supplier-costs/:buildingId/:period/:type/cancel",
  "mvp.routes.js POST /supplier-costs/:buildingId/:period/:type/pay",
  "mvp.routes.js POST /period-locks/:buildingId/:period/lock",
  "mvp.routes.js POST /period-locks/:buildingId/:period/unlock",
]);
const phase4Routes = new Map([
  ["mvp.routes.js GET /notifications/:id", null],
  ["mvp.routes.js POST /me/move-out-requests/:id/withdraw", "tenant"],
  ["mvp.routes.js POST /me/move-out-requests/:id/cancellation-proposals", "tenant"],
  ["mvp.routes.js GET /move-outs/cancellation-proposals", "landlord"],
  ["mvp.routes.js PATCH /move-outs/cancellation-proposals/:id", "landlord"],
]);
const simulatorRoutes = new Map([
  ["POST /webhook", "webhookAvailable"],
  ["GET /status", "tenant"],
  ["POST /bills/:id/sessions", "tenant"],
  ["GET /sessions/:id", "tenant"],
  ["POST /sessions/:id/events", "tenant"],
  ["GET /events", "landlord"],
  ["PATCH /events/:id", "landlord"],
]);
const phase1 = [
  "hopDong.routes.js POST /", "hopDong.routes.js GET /:id", "hopDong.routes.js PUT /:id",
  "hopDong.routes.js POST /:id/transfers",
  "datCoc.routes.js POST /", "datCoc.routes.js POST /:id/confirm", "datCoc.routes.js POST /:id/cancel",
  "khoanPhaiThu.routes.js POST /", "khoanPhaiThu.routes.js POST /payment/create",
  "khoanPhaiThu.routes.js POST /payment/:id/confirm", "khoanPhaiThu.routes.js GET /payment/stats",
  "mvp.routes.js POST /accounts", "mvp.routes.js PATCH /accounts/:id/status",
  "mvp.routes.js POST /accounts/reset-password", "mvp.routes.js POST /discounts",
  "mvp.routes.js POST /bills/:id/adjustments", "mvp.routes.js POST /billing-adjustments",
  "mvp.routes.js PATCH /billing-adjustments/:id", "mvp.routes.js POST /billing-adjustments/:id/toggle",
  "mvp.routes.js POST /bills/preview", "mvp.routes.js POST /bills/generate",
  "mvp.routes.js POST /bills/:id/mark-paid", "mvp.routes.js POST /bills/mark-all-paid",
  "mvp.routes.js POST /payments/:id/cancel", "mvp.routes.js POST /move-outs/:contractId/settle",
  "mvp.routes.js POST /move-outs/:id/deposit-refunds",
];

test("authz route manifest: inventory changes require explicit review", () => {
  const signatures = fs.readdirSync(routesDir).filter((file) => file.endsWith(".routes.js"))
    .flatMap((file) => [...fs.readFileSync(path.join(routesDir, file), "utf8")
      .matchAll(/router\.(get|post|put|patch|delete)\(\s*"([^"]+)"/g)]
      .map((match) => `${file} ${match[1].toUpperCase()} ${match[2]}`))
    .filter((signature) => !signature.startsWith("paymentSimulator.routes.js ") && !reconciliationRoutes.has(signature) && !phase2Routes.has(signature) && !phase3Routes.has(signature) && !phase4Routes.has(signature));
  assert.equal(signatures.length, 147, "A new or removed route must be classified in AUTHZ_MATRIX.md");
  assert.equal(new Set(signatures).size, signatures.length, "Duplicate method/path registration in a route file");
  assert.equal(phase1.length, 26);
  for (const route of phase1) assert.ok(signatures.includes(route), `Phase 1 route missing: ${route}`);
  const digest = crypto.createHash("sha256").update(signatures.sort().join("\n")).digest("hex");
  assert.equal(digest, "f15b93a9a79dafbe3bbfb110b624452646cb2ed1bacc715f3b76d640372e98fd",
    "Route signature changed: review ownership scope and update the manifest deliberately");
  const matrix = fs.readFileSync(path.resolve(__dirname, "../../docs/AUTHZ_MATRIX.md"), "utf8");
  const documented = [...matrix.matchAll(/^\| ([A-Za-z]+\.routes\.js) \| (GET|POST|PUT|PATCH|DELETE) \| (\/[^| ]*) \|/gm)]
    .map((match) => `${match[1]} ${match[2]} ${match[3]}`)
    .filter((signature) => !signature.startsWith("paymentSimulator.routes.js ") && !reconciliationRoutes.has(signature) && !phase2Routes.has(signature) && !phase3Routes.has(signature) && !phase4Routes.has(signature));
  assert.equal(documented.length, 147, "The matrix records current routes and the already reviewed tenant routes");
  assert.match(matrix, /^\| mvp\.routes\.js \| GET \| \/dashboard\/insights \| UI-2a FR-132\/158:/m);
  assert.match(matrix, /^\| mvp\.routes\.js \| POST \| \/system-config\/:key\/reset \| FR-200:/m);
  assert.match(matrix, /^\| mvp\.routes\.js \| GET \| \/dashboard\/summary \| BE-1 FR-024\/144:/m);
  assert.deepEqual(documented.filter((route) => signatures.includes(route)).sort(), signatures, "Route inventory and authorization matrix differ");
  assert.match(matrix, /^\| phong\.routes\.js \| GET \| \/ \| BE-1 FR-024:/m);
  assert.match(matrix, /^\| phong\.routes\.js \| GET \| \/:id \| BE-1 FR-026:/m);
});

test("MOCKPAY routes are documented, scoped and mounted only behind the feature gate", () => {
  const source = fs.readFileSync(path.join(routesDir, "paymentSimulator.routes.js"), "utf8");
  const matrix = fs.readFileSync(path.resolve(__dirname, "../../docs/AUTHZ_MATRIX.md"), "utf8");
  const app = fs.readFileSync(path.resolve(__dirname, "../src/app.js"), "utf8");
  const routes = [...source.matchAll(/router\.(get|post|patch)\("\s*([^"]+)"/g)]
    .map(([, method, route]) => `${method.toUpperCase()} ${route}`);
  assert.deepEqual(routes.sort(), [...simulatorRoutes.keys()].sort());
  assert.match(app, /if \(require\("\.\/config\/paymentSimulator"\)\.enabled\(\)\)/);
  assert.ok(source.indexOf('router.post("/webhook"') < source.indexOf("router.use(express.json"));
  assert.ok(app.indexOf("app.use(simulatorPrefix") < app.indexOf("app.use(express.json"));
  for (const [signature, middleware] of simulatorRoutes) {
    const [method, route] = signature.split(" ");
    assert.ok(source.includes(`router.${method.toLowerCase()}("${route}", ${middleware},`), signature);
    assert.ok(matrix.includes(`| paymentSimulator.routes.js | ${method} | ${route} |`), signature);
  }
});

test("move-out and account lock routes are documented and role-scoped", () => {
  const source = fs.readFileSync(path.join(routesDir, "mvp.routes.js"), "utf8");
  const matrix = fs.readFileSync(path.resolve(__dirname, "../../docs/AUTHZ_MATRIX.md"), "utf8");
  for (const [signature, role] of [...phase2Routes, ...phase4Routes]) {
    const [file, method, route] = signature.split(" ");
    assert.equal(source.split(`router.${method.toLowerCase()}("${route}", ${role ? `${role},` : "async"}`).length, 2, signature);
    assert.ok(matrix.includes(`| ${file} | ${method} | ${route} |`), signature);
  }
});

test("payment reconciliation and supplier routes are documented and require landlord access", () => {
  const source = fs.readFileSync(path.join(routesDir, "mvp.routes.js"), "utf8");
  const matrix = fs.readFileSync(path.resolve(__dirname, "../../docs/AUTHZ_MATRIX.md"), "utf8");
  for (const signature of [...reconciliationRoutes, ...phase3Routes]) {
    const [file, method, route] = signature.split(" ");
    const declaration = `router.${method.toLowerCase()}("${route}", landlord,`;
    assert.equal(source.split(declaration).length, 2, signature);
    assert.ok(matrix.includes(`| ${file} | ${method} | ${route} |`), signature);
  }
});
