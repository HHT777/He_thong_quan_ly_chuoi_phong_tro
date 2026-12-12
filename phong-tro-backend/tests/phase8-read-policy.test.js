const test = require("node:test");
const assert = require("node:assert/strict");
const { CanTro, ChuTro, KhachThue, HopDong, PhongTro } = require("../src/models");
const controller = require("../src/controllers/management.controller");

const user = { vai_tro: "CHU_TRO", ma_tai_khoan: "owner-account" };
const response = { json() {} };
const next = (error) => { throw error; };

test("D66 even the ordinary building listing scopes the database query to the owner", async (t) => {
  t.mock.method(ChuTro, "findOne", async () => ({ ma_chu_tro: "owner" }));
  const listing = t.mock.method(CanTro, "findAll", async (options) => {
    assert.equal(options.where?.ma_chu_tro, "owner");
    return [];
  });
  await controller.listCanTro({ user, query: {} }, response, next);
  assert.equal(listing.mock.callCount(), 1);
});

test("D66 detail queries declare scopes and the safe account projection before reading", async (t) => {
  t.mock.method(ChuTro, "findOne", async () => ({ ma_chu_tro: "owner" }));
  t.mock.method(CanTro, "findByPk", async () => ({}));
  t.mock.method(KhachThue, "findByPk", async () => ({}));
  t.mock.method(CanTro, "findAll", async () => []);
  t.mock.method(PhongTro, "findAll", async () => []);
  t.mock.method(HopDong, "findAll", async () => []);
  const building = t.mock.method(CanTro, "findOne", async ({ where }) => {
    assert.equal(where.ma_chu_tro, "owner");
    assert.equal(where.ma_can, "id");
    return {};
  });
  const customer = t.mock.method(KhachThue, "findOne", async ({ where, include }) => {
    assert.equal(where.ma_khach_thue, "id");
    assert.ok(Object.getOwnPropertySymbols(where).length);
    const account = include.find((part) => part.as === "taiKhoan");
    assert.ok(account.attributes.includes("ten_dang_nhap"));
    assert.ok(!account.attributes.includes("mat_khau"));
    return {};
  });
  await controller.getCanTro({ user, params: { id: "id" } }, response, next);
  await controller.getKhachThue({ user, params: { id: "id" } }, response, next);
  assert.equal(building.mock.callCount(), 1);
  assert.equal(customer.mock.callCount(), 1);
});
