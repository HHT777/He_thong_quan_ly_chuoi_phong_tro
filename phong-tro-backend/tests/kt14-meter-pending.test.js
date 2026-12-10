const test = require("node:test");
const assert = require("node:assert/strict");
const models = require("../src/models");
const sequelize = require("../src/config/database");
const controller = require("../src/controllers/meterReading.controller");
const meterService = require("../src/services/meterReading.service");
const replacement = require("../src/services/meterReplacement.service");
const utilityRates = require("../src/services/utilityRates.service");

test("utility rate updates preserve the previous month's prices even after multiple edits for the same effective month", async (t) => {
  const oldRates = { don_gia_dien: 3500, don_gia_nuoc: 80000 };
  const contract = { ma_hop_dong: "contract", don_gia_dien: 4100, don_gia_nuoc: 100000 };
  t.mock.method(models.LichSuSuaHopDong, "findAll", async () => [
    { truoc_json: { don_gia_dien: 4000, don_gia_nuoc: 90000 }, sau_json: { action: "UTILITY_RATES", contract: { effectivePeriod: "2027-01", priorPeriodRates: oldRates } } },
    { truoc_json: oldRates, sau_json: { action: "UTILITY_RATES", contract: { effectivePeriod: "2027-01", priorPeriodRates: oldRates } } },
  ]);
  assert.deepEqual(await utilityRates.forPeriod(contract, "2026-12"), oldRates);
  assert.deepEqual(await utilityRates.forPeriod(contract, "2027-01"), { don_gia_dien: 4100, don_gia_nuoc: 100000 });
});

test("water-only update preserves electricity and does not check for electrical readings", async (t) => {
  t.mock.method(sequelize, "transaction", async (callback) => callback({ LOCK: { UPDATE: "UPDATE" } }));
  t.mock.method(models.ChuTro, "findOne", async () => ({ ma_chu_tro: "owner" }));
  t.mock.method(models.CanTro, "findByPk", async () => ({ ma_can: "building", ma_chu_tro: "owner" }));
  t.mock.method(models.PhongTro, "findAll", async () => [{ ma_phong: "room" }]);
  t.mock.method(models.LichSuSuaHopDong, "findAll", async () => []);
  t.mock.method(models.LichSuSuaHopDong, "create", async () => ({}));
  t.mock.method(models.AuditLog, "create", async () => ({}));
  t.mock.method(models.ThanhToan, "findOne", async () => null);
  t.mock.method(models.ChiSoDien, "findOne", async () => assert.fail("water-only update should not check the electrical reading"));
  const contract = { ma_hop_dong: "contract", ma_phong: "room", don_gia_dien: 3500, don_gia_nuoc: 80000,
    async update(patch) { assert.deepEqual(patch, { don_gia_nuoc: 100000 }); Object.assign(this, patch); } };
  t.mock.method(models.HopDong, "findAll", async () => [contract]);
  assert.equal((await utilityRates.update(user, { buildingId: "building", don_gia_nuoc: 100000, reason: "New price" })).updated, 1);
  assert.equal(contract.don_gia_dien, 3500);
});

const user = { vai_tro: "CHU_TRO", ma_tai_khoan: "owner-account" };

function setup(t, lockedStatus = "DA_XAC_NHAN") {
  t.mock.method(sequelize, "transaction", async (callback) => callback({ LOCK: { UPDATE: "UPDATE" } }));
  t.mock.method(models.ChuTro, "findOne", async () => ({ ma_chu_tro: "owner" }));
  t.mock.method(models.CanTro, "findAll", async () => [{ ma_can: "building" }]);
  t.mock.method(meterService, "editingMinimum", async () => 10);
  const changes = [];
  t.mock.method(models.LichSuChinhSuaChiSoDien, "create", async (value) => { changes.push(value); });
  t.mock.method(models.AuditLog, "create", async () => ({}));
  let writes = 0;
  let value = 15;
  t.mock.method(models.ChiSoDien, "findByPk", async (id, options) => {
    if (id !== "reading") return null;
    if (!options?.lock) return { ma_chi_so: id, ma_phong: "room", nam: 2026, thang: 10, chi_so_moi: value, phongTro: { ma_can: "building" } };
    return { ma_chi_so: id, ma_phong: "room", nam: 2026, thang: 10, loai_chi_so: "CHOT_TRA_PHONG",
      ngay_ghi_nhan: new Date("2026-10-31T16:59:00Z"), chi_so_moi: value, trang_thai_xac_nhan: lockedStatus,
      da_xoa: lockedStatus === "DELETED", update(next) { writes += 1; if (lockedStatus === "DELETED") assert.fail("deleted reading must not be written"); value = next.chi_so_moi; } };
  });
  const count = () => writes;
  count.changes = changes;
  return count;
}

async function invoke(method, body) {
  let result;
  await controller[method](
    { user, params: { readingId: "reading" }, body, get: () => "test-header" },
    { apiSuccess: (data) => { result = data; }, apiError: (status, code) => { result = { status, code }; } },
    (error) => { result = error; },
  );
  return result;
}

test("confirmed meter reading can be corrected with before/after history but cannot be deleted", async (t) => {
  t.mock.method(require("../src/services/periodLock.service"), "assertPeriodOpen", async () => {});
  const writes = setup(t);
  const updated = await invoke("update", { readingValue: 20, reason: "Ảnh mờ" });
  assert.equal(updated.readingValue, 20);
  assert.deepEqual(writes.changes.map(({ chi_so_cu, chi_so_moi, ly_do, nguoi_sua_id }) => ({ chi_so_cu, chi_so_moi, ly_do, nguoi_sua_id })),
    [{ chi_so_cu: 15, chi_so_moi: 20, ly_do: "Ảnh mờ", nguoi_sua_id: "owner-account" }]);
  assert.equal((await invoke("remove", { reason: "Gửi nhầm" })).code, "CONFIRMED_READING_CANNOT_BE_DELETED");
  assert.equal(writes(), 1);
});

test("deleted meter reading cannot be edited, deleted again or confirmed", async (t) => {
  const writes = setup(t, "DELETED");
  assert.equal((await invoke("update", { readingValue: 20, reason: "Ảnh mờ" })).code, "RESOURCE_NOT_FOUND");
  assert.equal((await invoke("remove", { reason: "Gửi nhầm" })).code, "RESOURCE_NOT_FOUND");
  assert.equal((await invoke("confirm", {})).code, "RESOURCE_NOT_FOUND");
  assert.equal(writes(), 0);
});

test("owner records a room reading without an OCR image and still checks the previous reading", async (t) => {
  t.mock.method(require("../src/services/periodLock.service"), "assertPeriodOpen", async () => {});
  t.mock.method(sequelize, "transaction", async (callback) => callback({ LOCK: { UPDATE: "UPDATE" } }));
  t.mock.method(models.ChuTro, "findOne", async () => ({ ma_chu_tro: "owner" }));
  t.mock.method(models.CanTro, "findAll", async () => [{ ma_can: "building" }]);
  t.mock.method(models.PhongTro, "findByPk", async () => ({ ma_phong: "room", ma_can: "building" }));
  t.mock.method(models.HopDong, "findOne", async () => ({ ma_phong: "room", ma_khach_thue: "tenant", don_gia_dien: 3500 }));
  t.mock.method(models.LichSuSuaHopDong, "findAll", async () => []);
  t.mock.method(models.ChiSoDien, "findOne", async () => null);
  t.mock.method(meterService, "editingMinimum", async () => 1300);
  t.mock.method(models.AuditLog, "create", async () => ({}));
  const saved = [];
  t.mock.method(models.ChiSoDien, "create", async (values) => { saved.push(values); return { ma_chi_so: "new-reading" }; });
  t.mock.method(models.ChiSoDien, "findByPk", async () => ({ ma_chi_so: "new-reading", ma_phong: "room", nam: 2026, thang: 11, chi_so_moi: 1345, trang_thai_xac_nhan: "DA_XAC_NHAN", don_gia_ap_dung: 3500, phongTro: { ma_phong: "room", ma_can: "building" } }));
  const created = await invoke("manual", { roomId: "room", period: "2026-11", readingValue: 1345 });
  assert.equal(created.readingValue, 1345);
  assert.equal(saved[0].anh_cong_to_url, null);
  assert.equal(saved[0].khoa_nghiep_vu, "DINH_KY:2026-11");
  assert.equal(saved[0].ma_phong, "room");
  assert.equal((await invoke("manual", { roomId: "room", period: "2026-11", readingValue: 1299 })).code, "READING_BELOW_PREVIOUS");
  assert.equal(saved.length, 1);
});

test("owner can read the corrected value, reason and editor from meter history", async (t) => {
  setup(t);
  t.mock.method(models.LichSuChinhSuaChiSoDien, "findAll", async ({ where }) => {
    assert.equal(where.ma_chi_so, "reading");
    return [{ chi_so_cu: "1350.00", chi_so_moi: "1345.00", ly_do: "Đọc nhầm số cuối", nguoi_sua_id: "owner-account", thoi_diem_sua: "2026-10-13T00:00:00Z" }];
  });
  t.mock.method(models.TaiKhoan, "findByPk", async () => ({ ten_dang_nhap: "chutro" }));
  assert.deepEqual(await invoke("history", {}), [{ previousValue: 1350, newValue: 1345, reason: "Đọc nhầm số cuối", changedAt: "2026-10-13T00:00:00Z", changedBy: "chutro" }]);
});

test("replacement consumption adds the old and new meter segments", () => {
  const oldMeter = { chi_so_cuoi_cu: 1230, san_luong_cu_uoc_tinh: null, chi_so_dau_moi: 5 };
  const estimated = { chi_so_cuoi_cu: null, san_luong_cu_uoc_tinh: 20, chi_so_dau_moi: 5 };
  assert.deepEqual(replacement.consumption(oldMeter, 1200, 17), { oldKwh: 30, newKwh: 12, totalKwh: 42 });
  assert.deepEqual(replacement.consumption(estimated, 1200, 17), { oldKwh: 20, newKwh: 12, totalKwh: 32 });
  assert.deepEqual(replacement.consumption(null, 1200, 1230), { oldKwh: null, newKwh: null, totalKwh: 30 });
  assert.throws(() => replacement.consumption(oldMeter, 1200, 4), { code: "INVALID_ELECTRICITY_AMOUNT" });
});

test("estimated old consumption requires a reason and valid readings", () => {
  const input = { period: "2026-10", replacementDate: "2026-10-15", estimatedOldKwh: 20, newStartReading: 5 };
  assert.throws(() => replacement.validate(input, 1200), { code: "REASON_REQUIRED" });
  assert.equal(replacement.validate({ ...input, reason: "Công tơ cũ hỏng" }, 1200).san_luong_cu_uoc_tinh, 20);
  assert.throws(() => replacement.validate({ ...input, oldFinalReading: 1201, reason: "Sai" }, 1200), { code: "METER_REPLACEMENT_SOURCE_REQUIRED" });
  assert.throws(() => replacement.validate({ period: "2026-10", replacementDate: "2026-10-15", oldFinalReading: 1199, newStartReading: 5, reason: "Thay" }, 1200), { code: "READING_BELOW_PREVIOUS" });
});

test("the following period uses the confirmed new meter reading as its minimum", async (t) => {
  t.mock.method(models.ThayDongHoDien, "findOne", async () => null);
  t.mock.method(models.ChiSoDien, "findOne", async () => ({ chi_so_moi: 17 }));
  assert.equal(await meterService.submissionMinimum("room", "2026-11"), 17);
});

test("a foreign owner cannot create a replacement", async (t) => {
  t.mock.method(sequelize, "transaction", async (callback) => callback({ LOCK: { UPDATE: "UPDATE" } }));
  t.mock.method(models.ChuTro, "findOne", async () => ({ ma_chu_tro: "owner" }));
  t.mock.method(models.PhongTro, "findByPk", async () => ({ ma_phong: "foreign-room", ma_can: "foreign-building" }));
  t.mock.method(models.CanTro, "findAll", async () => [{ ma_can: "own-building" }]);
  t.mock.method(models.ThayDongHoDien, "create", async () => assert.fail("foreign replacement must not be inserted"));
  await assert.rejects(replacement.create({ roomId: "foreign-room", period: "2026-10" }, {}, user), { status: 404, code: "RESOURCE_NOT_FOUND" });
});

test("a room cannot record a second replacement in the same period", async (t) => {
  t.mock.method(require("../src/services/periodLock.service"), "assertPeriodOpen", async () => {});
  t.mock.method(sequelize, "transaction", async (callback) => callback({ LOCK: { UPDATE: "UPDATE" } }));
  t.mock.method(models.ChuTro, "findOne", async () => ({ ma_chu_tro: "owner" }));
  t.mock.method(models.PhongTro, "findByPk", async () => ({ ma_phong: "room", ma_can: "building" }));
  t.mock.method(models.CanTro, "findAll", async () => [{ ma_can: "building" }]);
  t.mock.method(models.ThayDongHoDien, "findOne", async () => ({ ma_thay_dong_ho: "existing" }));
  t.mock.method(models.ThayDongHoDien, "create", async () => assert.fail("second replacement must not be inserted"));
  await assert.rejects(replacement.create({ roomId: "room", period: "2026-10" }, {}, user), { status: 409, code: "METER_ALREADY_REPLACED" });
});

test("replacement refuses an already confirmed end-of-period reading", async (t) => {
  t.mock.method(require("../src/services/periodLock.service"), "assertPeriodOpen", async () => {});
  t.mock.method(sequelize, "transaction", async (callback) => callback({ LOCK: { UPDATE: "UPDATE" } }));
  t.mock.method(models.ChuTro, "findOne", async () => ({ ma_chu_tro: "owner" }));
  t.mock.method(models.PhongTro, "findByPk", async () => ({ ma_phong: "room", ma_can: "building" }));
  t.mock.method(models.CanTro, "findAll", async () => [{ ma_can: "building" }]);
  t.mock.method(models.ThayDongHoDien, "findOne", async () => null);
  t.mock.method(models.HopDong, "findAll", async () => []);
  t.mock.method(meterService, "periodBaseline", async () => 1200);
  t.mock.method(models.ChiSoDien, "findOne", async () => ({ trang_thai_xac_nhan: "DA_XAC_NHAN" }));
  t.mock.method(models.ThayDongHoDien, "create", async () => assert.fail("confirmed period must not be replaced"));
  await assert.rejects(replacement.create({ roomId: "room", period: "2026-10", replacementDate: "2026-10-15", oldFinalReading: 1230, newStartReading: 5, reason: "Thay công tơ" }, {}, user),
    { status: 409, code: "METER_READING_ALREADY_CONFIRMED" });
});
