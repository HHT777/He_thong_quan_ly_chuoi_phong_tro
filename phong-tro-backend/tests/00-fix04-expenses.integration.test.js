const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { KhoanChi, ChuTro, AuditLog } = require("../src/models");
const { integration, login, headers, request } = require("./helpers/integration-api");

test("FIX-04 expense writes, scope transitions, reporting and cancellation use the same fixture row", async () => {
  assert.equal(await ChuTro.count(), 1, "Run on the fresh single-owner integration seed");
  const token = await login(integration.landlord);
  const anBinh = "c5c294c5-65c3-508e-ae56-3a4f28755fb9";
  const endpoint = "/api/management/thu-chi";
  const call = (method, url, body, key) => request(url, {
    method, headers: headers(token, key ? { "Idempotency-Key": key } : {}),
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const report = async (buildingId) => {
    const result = await call("GET", "/api/v1/reports/cashflow?from=2026-11-01&to=2026-12-31" + (buildingId ? "&buildingId=" + buildingId : ""));
    assert.equal(result.response.status, 200, JSON.stringify(result.body));
    return result.body.data;
  };
  const common = (value) => value.expenseDetails.filter((row) => row.buildingId === null).reduce((sum, row) => sum + Number(row.amount), 0);
  const base = { loai_khoan_chi: "VE_SINH", so_tien: 100000, ngay_phat_sinh: "2026-12-01", pham_vi: "CAN_TRO", ma_can: anBinh, ghi_chu: "Thuê vệ sinh hành lang" };
  const maintenance = { ...base, loai_khoan_chi: "BAO_TRI", so_tien: 200000, ngay_phat_sinh: "2026-11-01" };
  for (const [patch, status] of [[{ ma_can: null }, 422], [{ so_tien: 0 }, 400], [{ so_tien: -1 }, 400], [{ so_tien: 1.2 }, 400], [{ ngay_phat_sinh: "2026-02-30" }, 400]]) {
    assert.equal((await call("POST", endpoint, { ...base, ...patch })).response.status, status);
  }
  const key = randomUUID();
  const replay = await Promise.all([call("POST", endpoint, base, key), call("POST", endpoint, base, key)]);
  assert.deepEqual(replay.map(({ response }) => response.status).sort(), [200, 201]);
  const id = replay[0].body.data.ma_khoan_chi;
  assert.equal(replay[1].body.data.ma_khoan_chi, id);
  assert.equal(replay[0].body.data.ngay_phat_sinh, "2026-12-01");
  assert.equal((await call("POST", endpoint, { ...base, so_tien: 999 }, key)).body.code, "IDEMPOTENCY_CONFLICT");
  assert.equal(await AuditLog.count({ where: { entity_id: id, action: "EXPENSE_CREATED" } }), 1);
  const result = await call("POST", endpoint, maintenance);
  assert.equal(result.response.status, 201);
  assert.equal(result.body.data.ngay_phat_sinh, "2026-11-01");
  const chain = await call("POST", endpoint, { ...maintenance, pham_vi: "TOAN_CHUOI", ma_can: null });
  assert.equal(chain.response.status, 201);
  assert.equal(chain.body.data.ma_can, null);
  const before = await report(), beforeBuilding = await report(anBinh);
  const url = endpoint + "/" + id;
  const moved = await call("PUT", url, { pham_vi: "TOAN_CHUOI" });
  assert.equal(moved.response.status, 200);
  assert.equal(moved.body.data.ma_can, null);
  const after = await report(), afterBuilding = await report(anBinh);
  assert.equal(Math.round(beforeBuilding.totalExpenses - afterBuilding.totalExpenses), 100000);
  assert.equal(Math.round(common(after) - common(before)), 100000);
  assert.equal(after.totalExpenses, before.totalExpenses);
  assert.equal(after.totalRevenue, before.totalRevenue);
  assert.equal(after.profit, before.profit);
  assert.equal(after.expenseDetails.filter((row) => row.expenseId === id).length, 1);
  assert.equal((await call("PUT", url, { pham_vi: "CAN_TRO" })).response.status, 422);
  assert.equal((await call("PUT", url, { pham_vi: "CAN_TRO", ma_can: anBinh })).response.status, 200);
  assert.equal((await report(anBinh)).totalExpenses, beforeBuilding.totalExpenses);
  assert.equal(await KhoanChi.count({ where: { ma_khoan_chi: id } }), 1);
  assert.equal((await call("DELETE", url, { reason: " " })).response.status, 422);
  assert.equal((await call("DELETE", url, { reason: "Hủy dữ liệu thử" })).response.status, 200);
  assert.equal((await call("DELETE", url, { reason: "Lặp" })).response.status, 409);
  assert.equal((await call("PUT", url, { so_tien: 1 })).response.status, 409);
  const cancelled = await KhoanChi.findByPk(id);
  assert.equal(cancelled.trang_thai, "DA_HUY");
  assert.ok(cancelled.nguoi_huy_id && cancelled.ngay_huy);
  assert.equal((await report()).expenseDetails.some((row) => row.expenseId === id), false);
  for (const fixture of [result, chain]) {
    assert.equal((await call("DELETE", endpoint + "/" + fixture.body.data.ma_khoan_chi, { reason: "Hủy dữ liệu thử" })).response.status, 200);
  }
});
