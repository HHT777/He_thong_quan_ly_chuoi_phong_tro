const test = require("node:test");
const assert = require("node:assert/strict");
const schemas = require("../src/validations/management.validation");
const controller = require("../src/controllers/management.controller");
const db = require("../src/config/database");
const { CanTro, ChuTro, KhoanChi, AuditLog } = require("../src/models");
const { summarizeCashflow } = require("../src/services/cashflowReport.service");

const anBinh = "c5c294c5-65c3-508e-ae56-3a4f28755fb9";
const base = { loai_khoan_chi: "VE_SINH", so_tien: 100000, ngay_phat_sinh: "2026-12-01", pham_vi: "CAN_TRO", ma_can: anBinh };

test("FIX-04 validates both reported An Binh payloads and keeps the date unchanged", () => {
  for (const body of [base, { ...base, loai_khoan_chi: "BAO_TRI", so_tien: 200000, ngay_phat_sinh: "2026-11-01" }]) {
    const result = schemas.createExpense.validate(body);
    assert.equal(result.error, undefined);
    assert.equal(result.value.ma_can, anBinh);
    assert.equal(result.value.ngay_phat_sinh, body.ngay_phat_sinh);
  }
  for (const body of [
    { ...base, ma_can: "invalid" }, { ...base, so_tien: 0 }, { ...base, so_tien: -1 },
    { ...base, so_tien: 100.5 }, { ...base, so_tien: "100" }, { ...base, ngay_phat_sinh: "2026-02-30" },
    { ...base, ngay_phat_sinh: "2026-12-01T00:00:00.000Z" }, { ...base, ma_su_co: null },
  ]) assert.ok(schemas.createExpense.validate(body).error);
  assert.equal(schemas.createExpense.validate({ ...base, ngay_phat_sinh: "2024-02-29" }).error, undefined);
  assert.ok(schemas.updateExpense.validate({ ma_su_co: null }).error);
});

test("FIX-04 expense create enforces ownership and replays an immutable audit fingerprint", async (t) => {
  const tx = { LOCK: { UPDATE: "UPDATE" } };
  t.mock.method(require("../src/models").KhoaKy, "findOne", async () => null);
  let row, audit, creates = 0, authorised = true;
  t.mock.method(db, "transaction", async (fn) => fn(tx));
  t.mock.method(ChuTro, "findOne", async () => ({ ma_chu_tro: "owner" }));
  t.mock.method(ChuTro, "count", async () => 1);
  t.mock.method(CanTro, "findByPk", async () => ({ ma_can: anBinh, ma_chu_tro: authorised ? "owner" : "foreign" }));
  t.mock.method(CanTro, "findAll", async () => authorised ? [{ ma_can: anBinh }] : []);
  t.mock.method(KhoanChi, "findByPk", async () => row);
  t.mock.method(AuditLog, "findOne", async () => audit);
  t.mock.method(KhoanChi, "create", async (value, { transaction }) => {
    assert.equal(transaction, tx);
    if (row) throw Object.assign(new Error("fixture duplicate"), { code: "ER_DUP_ENTRY" });
    creates += 1;
    row = { ...value, get: () => value };
    return row;
  });
  t.mock.method(AuditLog, "create", async (value, { transaction }) => { assert.equal(transaction, tx); audit = value; });
  const run = async (body) => {
    const out = {};
    const req = { body, user: { vai_tro: "CHU_TRO", ma_tai_khoan: "actor" }, get: () => "request-123" };
    const res = { status(code) { out.status = code; return this; }, json(value) { out.body = value; } };
    await controller.createChiPhi(req, res, (error) => { out.error = error; });
    return out;
  };
  assert.equal((await run({ ...base, ma_can: null })).error.code, "EXPENSE_BUILDING_REQUIRED");
  authorised = false;
  assert.equal((await run(base)).error.code, "RESOURCE_NOT_FOUND");
  authorised = true;
  const first = await run(base);
  assert.equal(first.status, 201);
  row.so_tien = 110000;
  const retry = await run(base);
  assert.equal(retry.status, 200);
  assert.equal(retry.body.data.ma_khoan_chi, first.body.data.ma_khoan_chi);
  assert.equal((await run({ ...base, so_tien: 120000 })).error.code, "IDEMPOTENCY_CONFLICT");
  assert.equal(creates, 1);
});

test("FIX-04 changing a scope moves the breakdown while total expenses and profit stay fixed", () => {
  const row = { ma_khoan_chi: "expense", so_tien: 100000, ma_can: anBinh, loai_khoan_chi: "VE_SINH" };
  const calculate = (ma_can) => summarizeCashflow({ receipts: [], expenses: [{ ...row, ma_can }], reports: [] });
  const before = calculate(anBinh), after = calculate(null);
  assert.equal(before.byBuilding.find((item) => item.buildingId === anBinh).expenses, 100000);
  assert.equal(after.byBuilding.find((item) => item.buildingId === null).expenses, 100000);
  assert.equal(after.byBuilding.some((item) => item.buildingId === anBinh), false);
  assert.equal(before.totalExpenses, after.totalExpenses);
  assert.equal(before.totalRevenue, after.totalRevenue);
  assert.equal(before.profit, after.profit);
});
