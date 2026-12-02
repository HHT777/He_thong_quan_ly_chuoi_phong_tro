const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { SuCo, ThongBao, KhoanChi, ChiPhiSuCoKhachThue } = require("../src/models");
const { integration, login, headers, request, createFreshRental } = require("./helpers/integration-api");

test("FIX-02 MySQL serializes submissions and preserves privacy and recurrence", async () => {
  const owner = await login(integration.landlord);
  const first = await createFreshRental(owner, "fix02-a");
  const second = await createFreshRental(owner, "fix02-b");
  const secondEndpoint = process.env.TEST_INCIDENT_SECOND_URL;
  const sendSecond = secondEndpoint ? async (path, options) => {
    const endpoint = new URL(secondEndpoint);
    assert.equal(endpoint.hostname, "127.0.0.1");
    assert.equal(endpoint.protocol, "http:");
    assert.notEqual(endpoint.origin, new URL(integration.baseUrl).origin);
    const response = await fetch(new URL(path, endpoint), options);
    return { response, body: await response.json() };
  } : request;
  const send = (rental, data, key = randomUUID(), transport = request) => transport("/api/v1/incidents", {
    method: "POST", headers: headers(rental.tenantToken, { "Idempotency-Key": key }),
    body: JSON.stringify({ contractId: rental.contract.ma_hop_dong, type: "DIEN", priority: "THAP", ...data }),
  });
  const change = (method, id, data) => request("/api/v1/incidents/" + id, {
    method, headers: headers(owner), ...(data ? { body: JSON.stringify(data) } : {}),
  });
  const body = { description: "Mất điện phòng thử" };
  const key = randomUUID();
  const results = await Promise.all([send(first, body, key), send(first, body, key, sendSecond)]);
  assert.deepEqual(results.map((r) => r.response.status).sort(), [200, 201]);
  const id = results[0].body.data.id;
  assert.equal(results[1].body.data.id, id);
  assert.equal(await ThongBao.count({ where: { ma_su_co: id, loai_thong_bao: "SU_CO_MOI" } }), 1);
  assert.equal((await send(first, { ...body, priority: "CAO" }, key)).body.error.code, "IDEMPOTENCY_CONFLICT");
  for (const classification of [{ type: "NUOC" }, { priority: "KHAN_CAP" }]) {
    const warning = await send(first, { description: "  MẤT  ĐIỆN phòng thử ", ...classification });
    assert.equal(warning.response.status, 409);
    assert.equal(warning.body.error.code, "INCIDENT_SIMILAR_OPEN");
    assert.deepEqual(warning.body.error.details, { ownIncidentId: id });
  }
  const secondRoom = await send(second, body);
  assert.equal(secondRoom.response.status, 201);
  const secondReporter = (await SuCo.findByPk(secondRoom.body.data.id)).ma_nguoi_gui;
  const other = await send(first, { description: "Ổ cắm lỏng" });
  assert.equal(other.response.status, 201);
  const hiddenReport = await SuCo.create({
    ma_nguoi_gui: secondReporter,
    ma_phong: first.room.ma_phong, loai_su_co: "DIEN", muc_do_uu_tien: "CAO",
    mo_ta: "Mô tả của báo cáo khác", trang_thai: "CHO_TIEP_NHAN",
  });
  const privateWarning = await send(first, { description: hiddenReport.mo_ta });
  assert.equal(privateWarning.response.status, 409);
  assert.equal(privateWarning.body.error.details, null);
  assert.ok(!JSON.stringify(privateWarning.body).includes(hiddenReport.ma_su_co));
  const override = await send(first, { ...body, confirmSimilar: true });
  assert.equal(override.response.status, 201);
  const extra = override.body.data.id;
  assert.equal((await change("GET", extra)).body.data.suspectedDuplicate, true);
  assert.equal((await change("DELETE", extra, { reason: "Báo cáo trùng" })).response.status, 200);
  assert.equal((await SuCo.findByPk(extra)).da_xoa, true);
  assert.equal(await KhoanChi.count({ where: { ma_su_co: extra } }), 0);
  assert.equal(await ChiPhiSuCoKhachThue.count({ where: { ma_su_co: extra } }), 0);
  assert.equal((await change("PATCH", id, { status: "DANG_XU_LY", priority: "CAO" })).response.status, 200);
  const retry = await send(first, body, key, sendSecond);
  assert.equal(retry.response.status, 200);
  assert.equal(retry.body.data.id, id);
  assert.equal((await change("PATCH", id, { status: "DA_XU_LY", cost: 0, responsible: "CHU_TRO", note: "Đã sửa" })).response.status, 200);
  assert.equal((await send(first, body)).response.status, 201);
});
