const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { createHmac, randomBytes, randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");
const { integration, request, headers, login, createFreshRental } = require("./helpers/integration-api");
const {
  AuditLog, ChuTro, ChiTietThanhToan, GiaoDichThanhToan, KhoanThu, PhienThanhToan,
  SuKienWebhook, TaiKhoan, ThanhToan, ThongBao, TienThuaThanhToan, YeuCau, YeuCauTraPhong,
} = require("../src/models");
const sequelize = require("../src/config/database");
const { approvedTestTarget } = require("../src/config/testDatabaseSafety");
const { checkSchema, requiredSchema } = require("../src/services/schemaReadiness.service");
const { businessDate, addBusinessDays } = require("../src/utils/businessDate.util");
const sessions = require("../src/services/paymentSession.service");

const prefix = "/api/v1/payment-simulator";
const webhookPath = `${prefix}/webhook`;
const jsonHeaders = { "content-type": "application/json" };
const day = businessDate();
const previousPeriod = addBusinessDays(`${day.slice(0, 7)}-01`, -1).slice(0, 7);

async function api(url, method, token, data, expected = 200, send = request) {
  const { body, response } = await send(url, { method, headers: token ? headers(token, { "Idempotency-Key": randomUUID() }) : jsonHeaders,
    body: data === undefined ? undefined : JSON.stringify(data) });
  assert.equal(response.status, expected, `${method} ${url}: ${JSON.stringify(body)}`);
  return body.data ?? body.error ?? body;
}

function signed(payload, { secret = process.env.PAYMENT_WEBHOOK_SECRET, offset = 0, sign = true } = {}) {
  const timestamp = String(Math.floor(Date.now() / 1000) + offset);
  const body = JSON.stringify(payload, null, 2) + "\n";
  const signature = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return { method: "POST", headers: sign ? {
    ...jsonHeaders, "X-Mockpay-Timestamp": timestamp, "X-Mockpay-Signature": signature,
  } : jsonHeaders, body };
}

async function deliver(payload, expected = 200, options, send = request) {
  const { body, response } = await send(webhookPath, signed(payload, options));
  assert.equal(response.status, expected, JSON.stringify(body));
  return body.data ?? body.error;
}

function eventFor(session, type = "SUCCESS", overrides = {}) {
  return { eventId: randomUUID(), type, sessionId: session.id, billId: session.billId, amount: session.amount, ...overrides };
}

async function localApp(overrides, run) {
  const old = Object.fromEntries(Object.keys(overrides).map((key) => [key, process.env[key]]));
  const file = require.resolve("../src/app");
  let server;
  try {
    Object.assign(process.env, overrides);
    delete require.cache[file];
    const app = require(file);
    app.locals.schemaReady = true;
    app.locals.paymentSimulatorReady = true;
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const send = async (url, options) => {
      const response = await fetch(`http://127.0.0.1:${server.address().port}${url}`, options);
      return { response, body: await response.json() };
    };
    return await run(send);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    delete require.cache[file];
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

async function migrate(direction) {
  const target = approvedTestTarget(process.env, process.env.TEST_DB_NAME);
  const conn = await mysql.createConnection({
    ...target, user: process.env.TEST_DB_USER, password: process.env.TEST_DB_PASSWORD, multipleStatements: true,
  });
  const filename = path.resolve(__dirname, "../migrations", direction === "down" ? "rollback" : "", "032_payment_simulator.sql");
  try { return (await conn.query(readFileSync(filename, "utf8")))[0]; }
  finally { await conn.end(); }
}

async function assertIndexes() {
  const [rows] = await sequelize.query(`SELECT INDEX_NAME AS name, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS columns_list
    FROM information_schema.statistics WHERE table_schema=DATABASE() AND NON_UNIQUE=0
    AND INDEX_NAME IN ('uq_PhienThanhToan_pending', 'uq_SuKienWebhook_event')
    GROUP BY INDEX_NAME ORDER BY INDEX_NAME`);
  assert.deepEqual(rows, [
    { name: "uq_PhienThanhToan_pending", columns_list: "maThanhToan,dangCho" },
    { name: "uq_SuKienWebhook_event", columns_list: "provider,eventId" },
  ]);
}

async function billFor(rental, amount, period = previousPeriod, sent = true) {
  const [nam, thang] = period.split("-").map(Number);
  const bill = await ThanhToan.create({ ma_hop_dong: rental.contract.ma_hop_dong, nam, thang,
    tong_phai_tra: amount, tong_da_thanh_toan: 0, so_tien_con_no: amount, trang_thai: "CHUA_THANH_TOAN",
    da_gui: sent, ngay_gui: sent ? new Date(`${period}-02T00:00:00Z`) : null, so_lan_gui: sent ? 1 : 0,
  });
  await ChiTietThanhToan.create({ ma_thanh_toan: bill.ma_thanh_toan, loai_khoan: "TIEN_PHONG", so_tien: amount, dien_giai: "Phiếu test MOCKPAY" });
  return bill;
}

const start = (bill, token, amount, expected = 201) =>
  api(`${prefix}/bills/${bill.ma_thanh_toan}/sessions`, "POST", token, { amount }, expected);
const sessionPath = (session) => `${prefix}/sessions/${session.id}`;
const action = (session, token, name, expected = 200) =>
  api(`${sessionPath(session)}/events`, "POST", token, { action: name }, expected);
const payments = (bill) => GiaoDichThanhToan.findAll({ where: { ma_thanh_toan: bill.ma_thanh_toan } });
const receipts = async (bill) => KhoanThu.findAll({ where: { ma_giao_dich_thanh_toan: (await payments(bill)).map((row) => row.ma_giao_dich) } });

async function accounting(owner, bill, billed, applied, remaining, depositOffset = 0) {
  await bill.reload();
  assert.equal(Number(bill.tong_phai_tra), billed);
  assert.equal(Number(bill.tong_da_thanh_toan), applied + depositOffset);
  assert.equal(Number(bill.so_tien_con_no), remaining);
  const { rows } = await api(`/api/v1/payments/reconciliation?billId=${bill.ma_thanh_toan}`, "GET", owner);
  assert.ok(rows.length);
  for (const row of rows) {
    assert.deepEqual([+row.billed, +row.confirmedCash, +row.depositOffset, +row.remaining, +row.mismatch], [billed, applied, depositOffset, remaining, 0]);
  }
}

const writeCounts = () => Promise.all([SuKienWebhook, GiaoDichThanhToan, KhoanThu, AuditLog].map((model) => model.count()));

test("032 migrates twice in each direction on MySQL and enforces both unique indexes", async () => {
  await migrate("up");
  await migrate("up");
  await assertIndexes();
  for (let pass = 0; pass < 2; pass++) {
    const result = await migrate("down");
    assert.ok(result.some((rows) => rows[0]?.migration_status === "Rollback allowed"));
    const [rows] = await sequelize.query("SELECT TABLE_NAME FROM information_schema.tables WHERE table_schema=DATABASE() AND TABLE_NAME IN ('PhienThanhToan','SuKienWebhook')");
    assert.deepEqual(rows, []);
  }
  assert.equal((await checkSchema(sequelize, requiredSchema("core"))).ready, true);
  assert.equal((await checkSchema(sequelize, requiredSchema("simulator"))).ready, false);
  await migrate("up");
  await assertIndexes();
});

test("MOCKPAY records a partial payment once under duplicate and concurrent webhook delivery", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "MOCKPAY partial");
  const bill = await billFor(rental, 3000000);
  const session = await start(bill, rental.tenantToken, 1000000);
  const event = eventFor(session);
  const results = await Promise.all([deliver(event), deliver(event)]);
  assert.deepEqual(results.map(({ result }) => result).sort(), ["BO_QUA_TRUNG", "DA_GHI_THU"]);
  assert.deepEqual(await deliver(event), { eventId: event.eventId, result: "BO_QUA_TRUNG", originalResult: "DA_GHI_THU" });
  assert.equal(await SuKienWebhook.count({ where: { event_id: event.eventId } }), 1);
  const [payment] = await payments(bill);
  assert.equal((await payments(bill)).length, 1);
  assert.equal(payment.nguon_thanh_toan, "CONG_THANH_TOAN");
  assert.deepEqual((await receipts(bill)).map((row) => [+row.so_tien, row.ngay_ghi_nhan]), [[1000000, day]]);
  const repeated = await deliver(eventFor(session, "FAILED"));
  assert.equal(repeated.result, "BO_QUA_DA_XU_LY");
  assert.equal((await api(sessionPath(session), "GET", rental.tenantToken)).status, "SUCCESS");
  await accounting(owner, bill, 3000000, 1000000, 2000000);
  const result = await migrate("down");
  assert.ok(result.some((rows) => rows[0]?.migration_status === "Rollback blocked: payment simulator history exists"));
  await assertIndexes();
});

test("MOCKPAY rejects bad signatures and stale or missing headers without any writes, and fails closed without a secret", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "MOCKPAY signature");
  const bill = await billFor(rental, 3000000);
  const session = await start(bill, rental.tenantToken, 1000000);
  const payload = eventFor(session);
  const before = await writeCounts();
  for (const options of [{ secret: randomBytes(32) }, { offset: -301 }, { sign: false }]) {
    assert.equal((await deliver(payload, 401, options)).code, "INVALID_WEBHOOK_SIGNATURE");
  }
  await localApp({ PAYMENT_WEBHOOK_SECRET: "" }, async (send) => {
    assert.equal((await deliver(payload, 503, { secret: randomBytes(32) }, send)).code, "PAYMENT_WEBHOOK_UNAVAILABLE");
  });
  assert.deepEqual(await writeCounts(), before);
  await accounting(owner, bill, 3000000, 0, 3000000);
});

test("MOCKPAY preserves fractional receipt amounts in the snapshot and reconciliation", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "MOCKPAY decimals");
  const bill = await billFor(rental, 3000000);
  const session = await start(bill, rental.tenantToken, "500000.25");
  assert.equal((await deliver(eventFor(session))).result, "DA_GHI_THU");
  const [receipt] = await receipts(bill);
  assert.deepEqual([+receipt.so_tien, +receipt.doanh_thu_gop, +receipt.giam_tru_phan_bo], [500000.25, 500000.25, 0]);
  await accounting(owner, bill, 3000000, 500000.25, 2499999.75);
});

test("MOCKPAY routes are disabled by default and in production, and simulator actions verify their signatures", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "MOCKPAY gate");
  const bill = await billFor(rental, 3000000);
  const session = await start(bill, rental.tenantToken, 1000000);
  const urls = [
    ["GET", `${prefix}/status`], ["POST", `${prefix}/bills/${bill.ma_thanh_toan}/sessions`],
    ["GET", sessionPath(session)], ["POST", `${sessionPath(session)}/events`],
    ["POST", webhookPath], ["GET", `${prefix}/events`], ["PATCH", `${prefix}/events/${randomUUID()}`],
  ];
  for (const overrides of [
    { PAYMENT_SIMULATOR_ENABLED: "" }, { PAYMENT_SIMULATOR_ENABLED: "true", NODE_ENV: "production", APP_PROFILE: "" },
    { PAYMENT_SIMULATOR_ENABLED: "false", NODE_ENV: "production", APP_PROFILE: "demo" },
  ]) {
    await localApp(overrides, async (send) => {
      for (const [method, url] of urls) await api(url, method, null, undefined, 404, send);
    });
  }
  await localApp({ PAYMENT_SIMULATOR_ENABLED: "true", NODE_ENV: "production", APP_PROFILE: "demo" }, async (send) => {
    assert.deepEqual(await api(`${prefix}/status`, "GET", rental.tenantToken, undefined, 200, send), { enabled: true });
  });
  const before = await writeCounts();
  const webhook = require("../src/services/paymentWebhook.service");
  const originalSignature = webhook.signature;
  try {
    const wrongSecret = randomBytes(32);
    webhook.signature = (_configured, timestamp, raw) => originalSignature(wrongSecret, timestamp, raw);
    await localApp({}, async (send) => {
      const error = await api(`${sessionPath(session)}/events`, "POST", rental.tenantToken, { action: "SUCCESS" }, 401, send);
      assert.equal(error.code, "INVALID_WEBHOOK_SIGNATURE");
    });
  } finally { webhook.signature = originalSignature; }
  assert.deepEqual(await writeCounts(), before);
  await accounting(owner, bill, 3000000, 0, 3000000);
  assert.equal((await action(session, rental.tenantToken, "SUCCESS")).result, "DA_GHI_THU");
  assert.equal((await action(session, rental.tenantToken, "duplicate")).result, "BO_QUA_TRUNG");
  await accounting(owner, bill, 3000000, 1000000, 2000000);
});

test("MOCKPAY sends mismatches and FAILED successes to scoped review and audits both decisions", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "MOCKPAY review");
  const bill = await billFor(rental, 3000000);
  const session = await start(bill, rental.tenantToken, 1000000);
  const events = [eventFor(session, "SUCCESS", { amount: 1500000 }), eventFor(session, "SUCCESS", { billId: randomUUID() })];
  for (const event of events) {
    assert.equal((await deliver(event)).result, "CAN_XEM_LAI");
    await accounting(owner, bill, 3000000, 0, 3000000);
    assert.equal((await receipts(bill)).length, 0);
  }
  assert.equal((await action(session, rental.tenantToken, "FAILED")).result, "DA_CAP_NHAT");
  assert.equal((await api(sessionPath(session), "GET", rental.tenantToken)).status, "FAILED");
  events.push(eventFor(session));
  assert.equal((await deliver(events.at(-1))).result, "CAN_XEM_LAI");
  await accounting(owner, bill, 3000000, 0, 3000000);
  const candidates = (await api(`${prefix}/events?review=true`, "GET", owner)).rows;
  const rows = events.map((event) => candidates.find((row) => row.eventId === event.eventId));
  assert.ok(rows.every(Boolean));
  assert.deepEqual(rows.map((row) => row.reason), ["SESSION_BILL_OR_AMOUNT_MISMATCH", "SESSION_BILL_OR_AMOUNT_MISMATCH", "FAILED_SESSION"]);
  for (const row of rows) assert.equal(await ThongBao.count({ where: { khoa_su_kien: `MOCKPAY_REVIEW:${row.id}` } }), 1);
  const review = (row, token, decision, expected = 200) => api(`${prefix}/events/${row.id}`, "PATCH", token, { decision, reason: "Đã kiểm tra MOCKPAY" }, expected);
  const outsiderAcct = await TaiKhoan.create({ ten_dang_nhap: "mockpay-owner-b", mat_khau: "TestOwnerMockpay42", vai_tro: "CHU_TRO", trang_thai: "HOAT_DONG" });
  await ChuTro.create({ ma_tai_khoan: outsiderAcct.ma_tai_khoan, ho_ten: "Chủ trọ B", so_dien_thoai: "0900123498" });
  const outsider = await login({ username: "mockpay-owner-b", password: "TestOwnerMockpay42" });
  await createFreshRental(outsider, "MOCKPAY owner B", { createAccount: false });
  assert.deepEqual((await api(`${prefix}/events`, "GET", outsider)).rows, []);
  await api(`${prefix}/events`, "GET", rental.tenantToken, undefined, 403);
  await review(rows[0], outsider, "record", 404);
  await review(rows[0], owner, "ignore");
  await review(rows[2], owner, "record");
  await review(rows[1], owner, "record", 409);
  await review(rows[1], owner, "ignore");
  const { rows: remaining } = await api(`${prefix}/events?review=true`, "GET", owner);
  assert.ok(rows.every((row) => !remaining.some((event) => event.id === row.id)));
  const audits = await AuditLog.findAll({ where: { action: "MOCKPAY_EVENT_REVIEWED", entity_id: rows.map((row) => row.id) } });
  assert.deepEqual(audits.map((audit) => audit.after_json.decision).sort(), ["ignore", "ignore", "record"]);
  const [{ ma_giao_dich: paymentId }] = await payments(bill);
  await api(`/api/v1/payments/reconciliation?paymentId=${paymentId}`, "GET", outsider, undefined, 404);
  await accounting(owner, bill, 3000000, 1000000, 2000000);
});

test("MOCKPAY expires without a receipt and records a late success with notice", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "MOCKPAY expiry");
  const bill = await billFor(rental, 3000000);
  const first = await start(bill, rental.tenantToken, 500000);
  await PhienThanhToan.update({ het_han_luc: new Date(Date.now() - 1000) }, { where: { ma_phien: first.id } });
  const before = await writeCounts();
  assert.ok(await sessions.expireDue() >= 1);
  const after = await writeCounts();
  assert.deepEqual(after.slice(0, 3), before.slice(0, 3));
  assert.equal(await AuditLog.count({ where: { action: "PAYMENT_SESSION_EXPIRED", entity_id: first.id } }), 1);
  assert.equal((await api(sessionPath(first), "GET", rental.tenantToken)).status, "EXPIRED");
  await accounting(owner, bill, 3000000, 0, 3000000);
  assert.equal((await deliver(eventFor(first))).result, "DA_GHI_THU");
  const session = await api(sessionPath(first), "GET", rental.tenantToken);
  assert.equal(session.late, true);
  assert.equal(await ThongBao.count({ where: { khoa_su_kien: `THANH_TOAN_GHI_NHAN:${session.paymentId}` } }), 2);
  await accounting(owner, bill, 3000000, 500000, 2500000);

  const second = await start(bill, rental.tenantToken, 500000);
  assert.equal((await action(second, rental.tenantToken, "EXPIRED")).result, "DA_CAP_NHAT");
  assert.equal((await api(sessionPath(second), "GET", rental.tenantToken)).status, "EXPIRED");
  await accounting(owner, bill, 3000000, 500000, 2500000);
  assert.equal((await action(second, rental.tenantToken, "late")).result, "DA_GHI_THU");
  assert.equal((await api(sessionPath(second), "GET", rental.tenantToken)).late, true);
  await accounting(owner, bill, 3000000, 1000000, 2000000);
});

test("D43 requires consent and a reason for mismatched bill reviews and credits only the session bill", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "MOCKPAY D43");
  const bill = await billFor(rental, 3000000);
  const reported = await billFor(rental, 3000000, day.slice(0, 7));
  const session = await start(bill, rental.tenantToken, 1000000);
  const event = eventFor(session, "SUCCESS", { billId: reported.ma_thanh_toan });
  assert.equal((await deliver(event)).result, "CAN_XEM_LAI");
  const { rows } = await api(`${prefix}/events?review=true`, "GET", owner);
  const review = rows.find((row) => row.eventId === event.eventId);
  assert.equal(review.reportedBillId, reported.ma_thanh_toan);
  assert.equal(review.session.billId, bill.ma_thanh_toan);
  const url = `${prefix}/events/${review.id}`;
  for (const decision of [{ reason: "Ngắn", confirmBillMismatch: true }, { reason: "Có chứng từ đối chiếu", confirmBillMismatch: false }]) {
    const rejected = await api(url, "PATCH", owner, { decision: "record", ...decision }, 422);
    assert.equal(rejected.code, "WEBHOOK_BILL_MISMATCH_CONFIRMATION_REQUIRED");
  }
  await accounting(owner, bill, 3000000, 0, 3000000);
  const reason = "Có chứng từ đối chiếu";
  await api(url, "PATCH", owner, { decision: "record", reason, confirmBillMismatch: true });
  await accounting(owner, bill, 3000000, 1000000, 2000000);
  await accounting(owner, reported, 3000000, 0, 3000000);
  const audit = await AuditLog.findOne({ where: { action: "MOCKPAY_EVENT_REVIEWED", entity_id: review.id } });
  assert.deepEqual([audit.reason, audit.after_json.reportedBillId, audit.after_json.sessionBillId],
    [reason, reported.ma_thanh_toan, bill.ma_thanh_toan]);
});

test("MOCKPAY routes only the portion exceeding the remaining balance to unapplied surplus", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "MOCKPAY surplus");
  const bill = await billFor(rental, 100000);
  const session = await start(bill, rental.tenantToken, 100000);
  await api("/api/khoan-phai-thu/payment/create", "POST", owner, {
    ma_khoan_phai_thu: bill.ma_thanh_toan, so_tien: 60000, ngay_thanh_toan: `${day}T12:00:00Z`, phuong_thuc: "CHUYEN_KHOAN",
  }, 201);
  assert.equal((await deliver(eventFor(session))).result, "DA_GHI_THU");
  const online = (await payments(bill)).find((payment) => payment.nguon_thanh_toan === "CONG_THANH_TOAN");
  const surplus = await TienThuaThanhToan.findOne({ where: { ma_giao_dich_nguon: online.ma_giao_dich } });
  assert.deepEqual([+online.so_tien, +surplus.so_tien, surplus.trang_thai], [40000, 60000, "CHO_DOI_SOAT"]);
  assert.deepEqual((await receipts(bill)).map((row) => +row.so_tien).sort(), [40000, 60000]);
  await accounting(owner, bill, 100000, 100000, 0);
  const reportPath = `/api/v1/reports/cashflow?periodType=month&periodValue=${day.slice(0, 7)}&buildingId=${rental.building.ma_can}`;
  assert.equal((await api(reportPath, "GET", owner)).totalRevenue, 100000);
});

test("MOCKPAY serializes session creation and rejects foreign, draft and invalid amounts", async () => {
  const owner = await login(integration.landlord);
  const foreign = await login(integration.otherTenant);
  const rental = await createFreshRental(owner, "MOCKPAY concurrent session");
  const bill = await billFor(rental, 3000000);
  const draft = await billFor(rental, 3000000, day.slice(0, 7), false);
  for (const amount of [0, -1, 3000001, "1.001"]) await start(bill, rental.tenantToken, amount, 422);
  await start(bill, foreign, 1000000, 404);
  await start(bill, owner, 1000000, 403);
  await start(draft, rental.tenantToken, 1000000, 409);
  const replies = await Promise.all([1, 2].map(() => request(`${prefix}/bills/${bill.ma_thanh_toan}/sessions`, {
    method: "POST", headers: headers(rental.tenantToken), body: JSON.stringify({ amount: 1000000 }),
  })));
  assert.deepEqual(replies.map(({ response }) => response.status).sort(), [201, 409]);
  const created = replies.find(({ response }) => response.status === 201).body.data;
  assert.equal(replies.find(({ response }) => response.status === 409).body.error.details.sessionId, created.id);
  assert.equal(await PhienThanhToan.count({ where: { ma_thanh_toan: bill.ma_thanh_toan, dang_cho: 1 } }), 1);
  await api(sessionPath(created), "GET", foreign, undefined, 404);
  await action(created, foreign, "SUCCESS", 404);
  await accounting(owner, bill, 3000000, 0, 3000000);
});

test("D12 only opens MOCKPAY sessions for the settled tenant's own post-liquidation debt", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "MOCKPAY settlement debt");
  const foreign = await createFreshRental(owner, "MOCKPAY foreign settlement");
  const old = await billFor(rental, 9000000);
  const foreignBill = await billFor(foreign, 3000000);
  const move = await YeuCau.create({
    ma_khach_thue: rental.tenant.ma_khach_thue, loai_yeu_cau: "TRA_PHONG",
    trang_thai: "DA_PHE_DUYET", noi_dung: "Trả phòng để kiểm tra quyền thanh toán.", ngay_gui: new Date(),
  });
  const contractId = rental.contract.ma_hop_dong;
  await YeuCauTraPhong.create({ ma_yeu_cau: move.ma_yeu_cau, ma_hop_dong: contractId, ngay_tra_du_kien: day, ngay_tra_da_duyet: day });
  await api(`/api/v1/move-outs/requests/${move.ma_yeu_cau}/start-today`, "POST", owner, { reason: "Bàn giao phòng" });
  await api(`/api/v1/move-outs/${contractId}/settle`, "POST", owner, {
    assetsChecked: true, debtReviewed: true, roomCondition: "Đã bàn giao", finalElectricityReading: 0, inspectionDate: "2026-11-30",
  });
  await start(old, rental.tenantToken, 100000, 403);
  await start(foreignBill, rental.tenantToken, 100000, 403);
  const bill = await ThanhToan.findOne({ where: { ma_hop_dong: contractId, loai_thanh_toan: "SAU_THANH_LY" } });
  assert.ok(bill);
  await start(bill, foreign.tenantToken, 100000, 404);
  const session = await start(bill, rental.tenantToken, 100000);
  assert.equal((await api(sessionPath(session), "GET", rental.tenantToken)).postLiquidation, true);
  assert.equal((await action(session, rental.tenantToken, "SUCCESS")).result, "DA_GHI_THU");
  await accounting(owner, bill, 9100000, 100000, 9000000);
});

test("MOCKPAY rolls back a receipt write failure and accepts the same event on retry", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "MOCKPAY rollback");
  const bill = await billFor(rental, 3000000);
  const session = await start(bill, rental.tenantToken, 1000000);
  const event = eventFor(session);
  const before = await writeCounts();
  KhoanThu.addHook("afterCreate", "phase5a-rollback", () => { throw new Error("MOCKPAY integration rollback"); });
  try {
    await localApp({}, async (send) => { await deliver(event, 500, undefined, send); });
  } finally { KhoanThu.removeHook("afterCreate", "phase5a-rollback"); }
  assert.deepEqual(await writeCounts(), before);
  assert.equal((await api(sessionPath(session), "GET", rental.tenantToken)).status, "PENDING");
  await accounting(owner, bill, 3000000, 0, 3000000);
  assert.equal((await deliver(event)).result, "DA_GHI_THU");
  assert.equal((await receipts(bill)).length, 1);
  await accounting(owner, bill, 3000000, 1000000, 2000000);
});

test("D30 records MOCKPAY on the receipt date and preserves the locked accounting snapshot", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "MOCKPAY locked period");
  const bill = await billFor(rental, 3000000);
  const building = rental.building.ma_can;
  await api(`/api/v1/period-locks/${building}/${previousPeriod}/lock`, "POST", owner, {});
  const report = (period) => api(`/api/v1/reports/cashflow?periodType=month&periodValue=${period}&buildingId=${building}`, "GET", owner);
  const before = await report(previousPeriod);
  const session = await start(bill, rental.tenantToken, 1000000);
  assert.equal((await deliver(eventFor(session))).result, "DA_GHI_THU");
  const [{ ngay_ghi_nhan: receiptDay }] = await receipts(bill);
  assert.equal(receiptDay, day);
  const after = await report(previousPeriod);
  assert.deepEqual(after.periodAccounting.closed, before.periodAccounting.closed);
  assert.equal(after.periodAccounting.currentBalance.outstandingReceivable, 2000000);
  await accounting(owner, bill, 3000000, 1000000, 2000000);
});

test("MOCKPAY counts a constant number of reconciliation queries across event volumes", async () => {
  const owner = await login(integration.landlord);
  const account = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  const user = { vai_tro: "CHU_TRO", ma_tai_khoan: account.ma_tai_khoan };
  const rental = await createFreshRental(owner, "MOCKPAY query count");
  const bill = await billFor(rental, 3000000);
  const session = await start(bill, rental.tenantToken, 1000000);
  const measure = async () => {
    const previous = sequelize.options.logging;
    let queries = 0;
    sequelize.options.logging = () => { queries++; };
    try {
      const events = await require("../src/services/paymentWebhook.service").listReview(user, { review: "true" });
      return { events, queries };
    } finally { sequelize.options.logging = previous; }
  };
  const initial = await measure();
  for (let index = 0; index < 12; index += 1) await deliver(eventFor(session, "SUCCESS", { amount: 1000001 }));
  const current = await measure();
  assert.equal(current.events.rows.length - initial.events.rows.length, 12);
  assert.ok(initial.queries > 0);
  assert.equal(current.queries, initial.queries);
  console.log(`[Phase 5A reconciliation] ${initial.events.rows.length} → ${current.events.rows.length} events: ${initial.queries} → ${current.queries} queries`);
  await accounting(owner, bill, 3000000, 0, 3000000);
});
