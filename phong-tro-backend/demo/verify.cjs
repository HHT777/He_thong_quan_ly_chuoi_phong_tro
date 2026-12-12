const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const sequelize = require("../src/config/database");
const m = require("../src/models");
const { demoTarget, markerKey } = require("./target.cjs");
const { initialize } = require("./start.cjs");
const { checkAccounting, reportExpected, reportValues, ownerLogin } = require("./scenarios.cjs");

const credentials = () => [process.env.DEMO_ACCOUNT_PASSWORD, process.env.PAYMENT_WEBHOOK_SECRET, process.env.DB_PASSWORD];
function assertClean(value) {
  const serialized = JSON.stringify(value);
  for (const secret of credentials()) if (secret && serialized.includes(secret)) throw new Error("DEMO_SECRET_LEAK");
}

async function index() {
  const result = await m.CauHinhHeThong.findOne({ where: { khoa: "DEMO_SCENARIOS_V1" } });
  return typeof result.gia_tri === "string" ? JSON.parse(result.gia_tri) : result.gia_tri;
}

async function snapshot() {
  await checkAccounting();
  const { roster, targets } = await index();
  const tables = [
    [m.ThanhToan, ["ma_thanh_toan", "ma_hop_dong", "tong_phai_tra", "so_tien_con_no", "trang_thai", "qua_han"]],
    [m.GiaoDichThanhToan, ["ma_giao_dich", "ma_thanh_toan", "so_tien", "trang_thai_xac_nhan", "nguon_thanh_toan"]],
    [m.KhoanThu, ["ma_khoan_thu", "so_tien", "ma_giao_dich_thanh_toan", "trang_thai_ghi_nhan"]],
    [m.TienThuaThanhToan, ["ma_tien_thua", "so_tien", "ma_giao_dich_nguon", "trang_thai"]],
    [m.PhienThanhToan, ["ma_phien", "ma_thanh_toan", "ma_giao_dich", "so_tien", "trang_thai", "den_tre"]],
    [m.SuKienWebhook, ["ma_su_kien", "event_id", "ma_phien", "so_tien", "ket_qua"]],
    [m.YeuCau, ["ma_yeu_cau", "ma_khach_thue", "trang_thai"]],
    [m.HopDong, ["ma_hop_dong", "trang_thai"]],
    [m.PhongTro, ["ma_phong", "trang_thai"]],
    [m.DeNghiHuyTraPhong, ["ma_de_nghi", "ma_yeu_cau", "trang_thai"]],
    [m.TacVuKhoaTaiKhoan, ["ma_tai_khoan", "ma_bien_ban", "trang_thai"]],
    [m.ChiPhiNhaCungCap, ["ma_chi_phi", "ma_can", "so_tien", "nguon", "trang_thai_tra"]],
    [m.ThayDongHoDien, ["ma_thay_dong_ho", "ma_phong", "chi_so_cuoi_cu", "chi_so_dau_moi"]],
    [m.KhoaKy, ["ma_khoa_ky", "ma_can", "trang_thai"]],
  ];
  const data = {};
  for (const [model, attributes] of tables) {
    data[model.name] = await model.findAll({ attributes, order: [[attributes[0], "ASC"]], raw: true });
  }
  assertClean(await m.AuditLog.findAll({ raw: true }));
  const token = await login(ownerLogin);
  const report = await api(`/api/v1/reports/cashflow?periodType=month&periodValue=${targets.period}&buildingId=${targets.utilityBuildingId}`, token);
  assert.deepEqual(reportValues(report), reportExpected);
  const canonical = { roster, targets, data, report: reportValues(report) };
  assertClean(canonical);
  return canonical;
}

async function api(url, token, { method = "GET", body, status = 200, extra = {}, raw = false } = {}) {
  const response = await fetch(`http://demo-web:8080${url}`, {
    method, headers: { "content-type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra },
    body: raw ? body : body === undefined ? undefined : JSON.stringify(body),
  });
  assert.equal(response.status, status, `Unexpected response for ${method} ${url}`);
  if (response.headers.get("content-type")?.startsWith("image/")) return response.arrayBuffer();
  const result = await response.json();
  return result.data ?? result.error ?? result;
}
const login = async (username) => (await api("/api/auth/login", null, { method: "POST", body: {
  ten_dang_nhap: username, mat_khau: process.env.DEMO_ACCOUNT_PASSWORD,
} })).token;

async function checkApi() {
  const { roster, targets } = await index();
  const owner = await login(ownerLogin);
  const summary = async (key) => (await api(`/api/v1/payments/reconciliation?billId=${roster[key].billId}`, owner)).rows;
  for (const [key, balance] of [["CN-01", 0], ["CN-02", 2000000], ["CN-03", 0], ["CN-04", 3000000]]) {
    const rows = await summary(key);
    assert.equal(+rows[0].remaining, balance);
    assert.equal(+rows[0].mismatch, 0);
    if (key === "CN-03") assert.ok(rows.some((row) => Number(row.surplusAmount) === 60000 && row.surplusStatus === "CHO_DOI_SOAT"));
  }
  for (const [key, status, late] of [["MP-01", "SUCCESS", false], ["MP-02", "FAILED", false], ["MP-03", "SUCCESS", true], ["MP-04", "SUCCESS", false], ["MP-05", "PENDING", false]]) {
    const token = await login(roster[key].login);
    const session = await api(`/api/v1/payment-simulator/sessions/${roster[key].sessionId}`, token);
    assert.deepEqual([session.status, session.late], [status, late]);
  }
  const review = await api("/api/v1/payment-simulator/events?review=true", owner);
  assert.ok(review.rows.some((row) => row.eventId === "demo-MP-05" && row.result === "CAN_XEM_LAI"));
  const live = roster["MP-06"];
  const token = await login(live.login);
  const payload = JSON.stringify({ eventId: "selftest-MP-06", sessionId: live.sessionId, billId: live.billId, amount: 1000000, type: "SUCCESS" });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const digest = createHmac("sha256", process.env.PAYMENT_WEBHOOK_SECRET).update(`${timestamp}.${payload}`).digest("hex");
  const send = () => api("/api/v1/payment-simulator/webhook", null, {
    method: "POST", raw: true, body: payload, extra: { "X-Mockpay-Timestamp": timestamp, "X-Mockpay-Signature": digest },
  });
  assert.equal((await send()).result, "DA_GHI_THU");
  assert.equal((await send()).result, "BO_QUA_TRUNG");
  assert.equal((await summary("MP-06")).length, 1);

  const suggestions = await api(`/api/v1/supplier-costs/${targets.lockedBuildingId}/${targets.period}/electricity-suggestion`, owner);
  const replacement = suggestions.rooms.find((room) => room.roomId === roster["DN-METER"].roomId);
  assert.deepEqual([replacement.replaced, replacement.oldMeterKwh, replacement.newMeterKwh], [true, 150, 250]);
  assert.ok(suggestions.warnings.some((item) => item.code === "MISSING_READINGS"));
  const rejected = await api(`/api/v1/supplier-costs/${targets.lockedBuildingId}/${targets.period}/DIEN`, owner, {
    method: "POST", status: 409, body: { nguon: "HOA_DON_NCC", so_tien: 50000, trang_thai_tra: "CHUA_TRA" },
  });
  assert.equal(rejected.code, "PERIOD_LOCKED");

  const dueRoom = await api(`/api/phong/${roster["TP-01"].roomId}`, owner);
  assert.equal(dueRoom.trang_thai, "DANG_XU_LY_TRA_PHONG");
  const started = await api(`/api/v1/move-outs/requests/${roster["TP-02"].requestId}/start-today`, owner,
    { method: "POST", body: { reason: "Bàn giao sớm theo kịch bản" } });
  assert.equal(started.started, true);
  const proposal = await api(`/api/v1/move-outs/cancellation-proposals/${roster["TP-04"].proposalId}`, owner,
    { method: "PATCH", body: { decision: "approve", reason: "Xác nhận hủy theo kịch bản" } });
  assert.equal(proposal.status, "DA_PHE_DUYET");
  const tasks = await api("/api/v1/accounts/lock-tasks", owner);
  for (const key of ["TK-01", "TK-02"]) {
    const settled = await login(roster[key].login);
    assert.ok(tasks.some((task) => task.reportId === roster[key].reportId));
    const records = await api("/api/v1/me/move-out-settlements", settled);
    assert.ok(records.some((row) => row.report.ma_hop_dong === roster[key].contractId));
    await api("/api/v1/me/billing-summary", settled, { status: 403 });
  }
  const notice = await api(`/api/v1/notifications/${roster["TB-01"].notificationId}`, await login(roster["TB-01"].login));
  assert.equal(notice.target, null);
  const proof = await api(`/api/v1/payments/${roster["MC-01"].paymentId}/evidence`, await login(roster["MC-01"].login));
  assert.ok(proof.byteLength > 0);
  await checkAccounting();
  assertClean(await m.AuditLog.findAll({ raw: true }));
  console.log("Demo API verification passed.");
}

async function interrupted() {
  await assert.rejects(initialize({ failAt: "MOCKPAY" }), (error) => {
    if (error.demoStage !== "MOCKPAY") {
      const reason = String(error.code || error.name || "").replace(/[^A-Za-z0-9_]/g, "");
      const phase = String(error.demoStage || "BOOTSTRAP").replace(/[^A-Z0-9_]/g, "");
      throw new Error(`Expected interrupted seed at MOCKPAY, received ${phase} (${reason})`);
    }
    return true;
  });
  assert.equal(await m.CauHinhHeThong.count({ where: { khoa: markerKey } }), 0);
  for (const model of [m.TaiKhoan, m.ThanhToan, m.GiaoDichThanhToan, m.KhoanThu, m.AuditLog]) assert.equal(await model.count(), 0);
  console.log("Demo interrupted seed rolled back at MOCKPAY.");
}

(async () => {
  demoTarget();
  if (process.argv[2] === "snapshot") console.log(JSON.stringify(await snapshot()));
  else if (process.argv[2] === "api") await checkApi();
  else if (process.argv[2] === "interrupted") await interrupted();
  else throw new Error("Unknown verification mode");
})().catch((error) => {
  const text = (error.message || "").split("\n", 1)[0];
  try { assertClean(text); console.error(`Demo verification failed: ${text}`); }
  catch { console.error("Demo verification blocked unsafe output."); }
  process.exitCode = 1;
}).finally(() => sequelize.close());
