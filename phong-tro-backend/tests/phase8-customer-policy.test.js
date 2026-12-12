const test = require("node:test");
const assert = require("node:assert/strict");
const db = require("../src/config/database");
const { KhachThue, ChuTro, HopDong } = require("../src/models");
const controller = require("../src/controllers/management.controller");

const user = { vai_tro: "CHU_TRO", ma_tai_khoan: "account" };
const owner = { ma_chu_tro: "owner" };
const transaction = { LOCK: { UPDATE: "update", SHARE: "share" } };

function useMocks(t) {
  t.mock.method(db, "transaction", async (options, work) => {
    return (work || options)(transaction);
  });
  t.mock.method(ChuTro, "findOne", async () => owner);
  t.mock.method(KhachThue, "unscoped", () => KhachThue);
}

function response() {
  return { status() { return this; }, json(payload) { this.payload = payload; } };
}

function rethrow(error) {
  throw error;
}

test("D61 creating a draft binds the landlord in storage and preserves the public DTO", async (t) => {
  useMocks(t);
  t.mock.method(KhachThue, "create", async (values) => {
    assert.equal(values.ma_chu_tro_tao, owner.ma_chu_tro);
    return { get: () => ({ ...values }) };
  });
  const result = response();
  await controller.createKhachThue({
    user, body: { ho_ten: "A tenant", cccd_giay_to: "000000123456", so_dien_thoai: "0900123456" },
  }, result, rethrow);
  assert.equal(result.payload.data.ho_ten, "A tenant");
  assert.ok(!Object.hasOwn(result.payload.data, "ma_chu_tro_tao"));
});

for (const [operation, method] of [["update", "updateKhachThue"], ["destroy", "deleteKhachThue"]]) {
  test(`D61 legal draft ${operation} locks the profile and checks contract history before writing`, async (t) => {
    useMocks(t);
    const sequence = [];
    const row = {
      ma_khach_thue: "draft", ma_chu_tro_tao: owner.ma_chu_tro,
      get: () => ({ ma_khach_thue: "draft" }),
      update: async () => sequence.push("write"),
      destroy: async () => sequence.push("write"),
    };
    t.mock.method(KhachThue, "findByPk", async (_id, options) => {
      assert.equal(options?.transaction, transaction);
      assert.equal(options.lock, transaction.LOCK.UPDATE);
      sequence.push("lock");
      return row;
    });
    t.mock.method(HopDong, "findAll", async ({ transaction: activeTransaction, lock }) => {
      assert.equal(activeTransaction, transaction);
      assert.equal(lock, transaction.LOCK.SHARE);
      sequence.push("history");
      return [];
    });
    await controller[method]({ user, params: { id: "draft" }, body: { ho_ten: "New name" } }, response(), rethrow);
    assert.deepEqual(sequence, ["lock", "history", "write"]);
  });
}
