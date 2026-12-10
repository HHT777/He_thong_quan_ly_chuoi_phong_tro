const test = require("node:test");
const assert = require("node:assert/strict");
const { update, validateCompletion } = require("../src/services/incident.service");
const controller = require("../src/controllers/management.controller");
const db = require("../src/config/database");
const { CanTro, ChuTro, KhoanChi, SuCo, PhongTro, HopDong, ChiPhiSuCoKhachThue, AuditLog, ThongBao } = require("../src/models");

const base = { cost: 30000, note: " Sửa xong ", responsible: "CHU_TRO" };

test("FIX-03 validates exact incident cost and rejects coercion to zero", () => {
  for (const cost of [undefined, null, "", " ", [], false, -1, "NaN", "0x11", Infinity, "0.001", "10000000000000000"]) {
    assert.throws(() => validateCompletion({ ...base, cost }), { status: 422, code: "INVALID_INCIDENT_COST" });
  }
  assert.equal(validateCompletion({ ...base, cost: "65000.20" }).cost, "65000.20");
  assert.equal(validateCompletion({ ...base, cost: 0, responsible: "KHACH_THUE" }).cost, "0.00");
});

test("FIX-03 requires a result and a payer only for positive tenant costs", () => {
  for (const note of [undefined, "  ", {}, 37]) {
    assert.throws(() => validateCompletion({ ...base, note }), { code: "INCIDENT_RESULT_REQUIRED" });
  }
  assert.throws(() => validateCompletion({ ...base, note: "x".repeat(1001) }), { code: "INVALID_INCIDENT_RESULT" });
  assert.throws(() => validateCompletion({ ...base, replacement: "x".repeat(256) }), { code: "INVALID_INCIDENT_REPLACEMENT" });
  assert.throws(() => validateCompletion({ ...base, responsible: "OTHER" }), { code: "INVALID_COST_RESPONSIBILITY" });
  assert.throws(() => validateCompletion({ ...base, responsible: "KHACH_THUE" }), { code: "TENANT_RESPONSIBILITY_REQUIRED" });
  assert.equal(validateCompletion({ ...base, responsible: "KHACH_THUE", responsibleTenantId: "TENANT", responsibilityBasis: "Biên bản" }).payerId, "TENANT");
});

test("FIX-03 linked expense cannot be edited or cancelled and foreign owner sees 404", async (t) => {
  const transaction = { LOCK: { UPDATE: "UPDATE" } };
  const item = { ma_khoan_chi: "expense", ma_can: "owned", ma_su_co: "incident", trang_thai: "HIEU_LUC",
    update: async () => assert.fail("linked expense must not be mutated") };
  t.mock.method(db, "transaction", async (fn) => fn(transaction));
  t.mock.method(KhoanChi, "findByPk", async () => item);
  t.mock.method(ChuTro, "findOne", async () => ({ ma_chu_tro: "landlord" }));
  let permitted = "owned";
  t.mock.method(CanTro, "findAll", async () => [{ ma_can: permitted }]);
  const req = { user: { ma_tai_khoan: "landlord", vai_tro: "CHU_TRO" }, params: { id: "expense" } };
  const run = async (handler, body) => {
    let error;
    await controller[handler]({ ...req, body }, { json: () => assert.fail("expected rejection") }, (cause) => { error = cause; });
    return error;
  };
  assert.equal((await run("updateChiPhi", { so_tien: 1 })).code, "INCIDENT_EXPENSE_LOCKED");
  assert.equal((await run("deleteChiPhi", { reason: "Lý do" })).code, "INCIDENT_EXPENSE_LOCKED");
  permitted = "foreign";
  assert.equal((await run("deleteChiPhi", { reason: "Lý do" })).code, "RESOURCE_NOT_FOUND");
});

test("FIX-03 each completion branch uses the same transaction for finance, incident, notification and audit", async (t) => {
  const tx = { LOCK: { UPDATE: "UPDATE" } };
  t.mock.method(CanTro, "findByPk", async () => ({ ma_can: "owned" }));
  t.mock.method(require("../src/models").KhoaKy, "findOne", async () => null);
  const writes = [];
  const remember = (kind) => async (value, { transaction }) => {
    assert.equal(transaction, tx);
    writes.push([kind, value]);
  };
  const incident = {
    ma_su_co: "incident", ma_phong: "room", ma_nguoi_gui: "reporter", phongTro: { ma_can: "owned" },
    ngay_gui: new Date("2026-10-31T19:00:00Z"), trang_thai: "DANG_XU_LY",
    loai_su_co: "NUOC", muc_do_uu_tien: "CAO",
    async update(patch, options) { await remember("incident")(patch, options); Object.assign(this, patch); },
  };
  t.mock.method(db, "transaction", async (fn) => fn(tx));
  t.mock.method(SuCo, "findByPk", async () => incident);
  t.mock.method(ChuTro, "findOne", async () => ({ ma_chu_tro: "landlord" }));
  t.mock.method(CanTro, "findAll", async () => [{ ma_can: "owned" }]);
  t.mock.method(PhongTro, "findByPk", async () => ({ ma_can: "owned" }));
  t.mock.method(HopDong, "findOne", async ({ where, transaction, lock }) => {
    const { Op } = require("sequelize");
    assert.equal(transaction, tx);
    assert.equal(lock, "UPDATE");
    assert.deepEqual(where, {
      ma_phong: "room", ma_khach_thue: "payer",
      ngay_bat_dau: { [Op.lte]: "2026-11-01" }, ngay_ket_thuc: { [Op.gte]: "2026-11-01" },
      trang_thai: { [Op.ne]: "DA_THANH_LY" },
    });
    return { ma_hop_dong: "contract" };
  });
  for (const [model, kind] of [[KhoanChi, "ownerExpense"], [ChiPhiSuCoKhachThue, "tenantPending"]]) {
    t.mock.method(model, "findOne", async () => null);
    t.mock.method(model, "create", remember(kind));
  }
  t.mock.method(ThongBao, "create", remember("notice"));
  t.mock.method(AuditLog, "create", remember("audit"));
  const actor = { ma_tai_khoan: "owner", vai_tro: "CHU_TRO" };
  const complete = { ...base, status: "DA_XU_LY" };
  await update("incident", complete, actor);
  assert.deepEqual(writes.map(([kind]) => kind), ["ownerExpense", "notice", "incident", "audit"]);
  assert.equal(writes[0][1].so_tien, "30000.00");
  assert.equal(writes[0][1].ma_can, "owned");
  assert.equal(writes[3][1].actor_id, "owner");
  assert.ok(writes[3][1].after_json.completedAt);
  await assert.rejects(update("incident", complete, actor), { status: 409 });
  assert.equal(writes.length, 4);

  writes.length = 0;
  incident.trang_thai = "DANG_XU_LY";
  const tenant = { ...complete, responsible: "KHACH_THUE" };
  await update("incident", { ...tenant, cost: 0 }, actor);
  assert.deepEqual(writes.map(([kind]) => kind), ["notice", "incident", "audit"]);

  writes.length = 0;
  incident.trang_thai = "DANG_XU_LY";
  await update("incident", { ...tenant, cost: 65000, responsibleTenantId: "payer", responsibilityBasis: "Biên bản" }, actor);
  assert.deepEqual(writes.map(([kind]) => kind), ["tenantPending", "notice", "incident", "audit"]);
  assert.equal(writes[0][1].ma_hop_dong, "contract");
  assert.equal(writes[0][1].so_tien, "65000.00");
  assert.equal(writes[0][1].trang_thai, "CHO_KHAU_TRU");
});
