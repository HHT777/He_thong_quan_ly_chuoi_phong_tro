const test = require("node:test");
const assert = require("node:assert/strict");
const { Op } = require("sequelize");
const models = require("../src/models");
const sequelize = require("../src/config/database");
const reservations = require("../src/services/reservation.service");
const namedLock = require("../src/services/dbNamedLock.service");
const config = require("../src/services/systemConfig.service");
const user = { vai_tro: "CHU_TRO", ma_tai_khoan: "owner-a" };
const notFound = { status: 404, code: "RESOURCE_NOT_FOUND" };

function scope(t) {
  t.mock.method(models.ChuTro, "findOne", async ({ where }) => where.ma_tai_khoan === "owner-a" ? { ma_chu_tro: "landlord-a" } : null);
  t.mock.method(models.CanTro, "findAll", async ({ where }) => {
    assert.equal(where.ma_chu_tro, "landlord-a");
    return [{ ma_can: "building-a" }];
  });
}

test("FINAL QA reservation list scopes at SQL and writes stop before status or mutation for another building", async (t) => {
  scope(t);
  t.mock.method(sequelize, "transaction", async function (run) { return run({ LOCK: { UPDATE: "UPDATE" } }); });
  t.mock.method(models.DatGiuPhong, "findAll", async ({ include }) => {
    assert.equal(include[0].required, true);
    assert.deepEqual(include[0].where.ma_can[Op.in], ["building-a"]);
    return [];
  });
  assert.deepEqual(await reservations.list(user), []);
  const foreignRoom = { ma_can: "building-b", trang_thai: "TRONG" };
  t.mock.method(models.PhongTro, "findByPk", async () => foreignRoom);
  t.mock.method(models.DatGiuPhong, "findByPk", async (id) => id === "absent" ? null :
    ({ trang_thai: "DANG_GIU", ma_phong: "room-b", phongTro: foreignRoom }));
  const create = t.mock.method(models.DatGiuPhong, "create", async () => assert.fail("created outside scope"));
  const extend = t.mock.method(models.LichSuGiaHanGiuPhong, "create", async () => assert.fail("extended outside scope"));
  await assert.rejects(reservations.create({
    roomId: "room-b", holderName: "Fixture", phone: "0000000000", amount: 1,
    receivedOn: "2026-12-01", expiresOn: "2026-12-03", terms: "Fixture",
  }, user.ma_tai_khoan), notFound);
  for (const id of ["hold-b", "absent"]) {
    await assert.rejects(reservations.extend(id, { expiresOn: "2026-12-20" }, user.ma_tai_khoan), notFound);
    await assert.rejects(reservations.cancel(id, { reason: "Fixture", refundAmount: 0 }, user.ma_tai_khoan, user), notFound);
    await assert.rejects(reservations.extensionHistory(id, user), notFound);
  }
  assert.equal(create.mock.callCount() + extend.mock.callCount(), 0);
});

test("FINAL QA HTTP debt jobs scope by building while the scheduler can process all buildings", async (t) => {
  scope(t);
  // The service captures this helper at import time.
  t.mock.method(namedLock, "withNamedLock", async (_key, run) => run());
  t.mock.method(config, "getPersistedSystemConfig", async () => ({ timezone: "Asia/Ho_Chi_Minh", billingCronLookbackMonths: 6 }));
  delete require.cache[require.resolve("../src/services/debtLifecycle.service")];
  const service = require("../src/services/debtLifecycle.service");
  t.after(() => { delete require.cache[require.resolve("../src/services/debtLifecycle.service")]; });
  let expectScope = true;
  const list = t.mock.method(models.ThanhToan, "findAll", async ({ include }) => {
    if (expectScope) assert.deepEqual(include[0].include[0].where.ma_can[Op.in], ["building-a"]);
    else assert.equal(include, undefined);
    return [];
  });
  await service.run({ requester: user, actorId: user.ma_tai_khoan });
  expectScope = false;
  await service.run({ actorId: user.ma_tai_khoan });
  assert.equal(list.mock.callCount(), 2);
});

test("FINAL QA asset handlers enforce building scope before modifying or returning assets", async (t) => {
  scope(t);
  t.mock.method(sequelize, "transaction", async (run) => run({ LOCK: { UPDATE: "UPDATE" } }));
  t.mock.method(models.TaiSan, "findAll", async ({ include }) => {
    assert.equal(include[0].required, true);
    assert.deepEqual(include[0].where.ma_can[Op.in], ["building-a"]);
    return [];
  });
  t.mock.method(models.PhongTro, "findByPk", async (id) => ({ ma_can: id === "room-a" ? "building-a" : "building-b" }));
  const write = t.mock.fn(async () => assert.fail("unexpected asset mutation"));
  t.mock.method(models.TaiSan, "findByPk", async (id) => ({
    phongTro: { ma_can: id === "asset-a" ? "building-a" : "building-b" },
    update: write, destroy: write,
  }));
  t.mock.method(models.TaiSan, "create", write);
  const router = require("../src/routes/mvp.routes");
  function invoke(method, path, id, body = {}) {
    const route = router.stack.find(layer => layer.route?.path === path && layer.route.methods[method]).route;
    const res = { status: () => res, json: value => value };
    return route.stack.at(-1).handle({ user, params: { id }, body }, res, error => { throw error; });
  }
  assert.deepEqual((await invoke("get", "/assets")).data, []);
  await assert.rejects(invoke("post", "/assets", null, { name: "Fixture", roomId: "room-b" }), notFound);
  await assert.rejects(invoke("put", "/assets/:id", "asset-b"), notFound);
  await assert.rejects(invoke("put", "/assets/:id", "asset-a", { roomId: "room-b" }), notFound);
  await assert.rejects(invoke("delete", "/assets/:id", "asset-b"), notFound);
  assert.equal(write.mock.callCount(), 0);
});
