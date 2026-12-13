const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const bcrypt = require("bcryptjs");
const { TienCoc, KhoanThu, GiaoDichHoanCoc, AuditLog, TaiKhoan, ChuTro } = require("../src/models");
const deposits = require("../src/services/datCoc.service");
const { integration, request, headers, login, createFreshRental } = require("./helpers/integration-api");

async function fixture(owner, label, { pending = false, createAccount = false } = {}) {
  const rental = await createFreshRental(owner, label, { createAccount });
  const deposit = await TienCoc.findOne({ where: { ma_hop_dong: rental.contract.ma_hop_dong } });
  if (pending) await deposit.update({ trang_thai: "CHUA_NHAN", ngay_nhan_coc: null });
  return { rental, deposit };
}

function post(token, depositId, action) {
  return request(`/api/dat-coc/${depositId}/${action}`, { method: "POST", headers: headers(token) });
}

async function ledgerCounts() {
  return Promise.all([KhoanThu.count(), GiaoDichHoanCoc.count()]);
}

test("D68 refunded legacy deposit rejects a second confirmation without changing the ledger", async () => {
  const owner = await login(integration.landlord);
  const { deposit } = await fixture(owner, "d68-refund-replay", { pending: true });
  const id = deposit.ma_tien_coc;
  const received = await post(owner, id, "confirm");
  assert.equal(received.response.status, 200);
  assert.equal(received.body.data.trang_thai, "DA_NHAN");
  const refund = await post(owner, id, "cancel");
  assert.equal(refund.response.status, 200);
  assert.equal(refund.body.data.trang_thai, "DA_HOAN");
  assert.equal(Number(refund.body.data.so_tien_da_hoan), 2500000);
  const counts = await ledgerCounts();

  const replay = await post(owner, id, "confirm");
  await deposit.reload();
  const observed = {
    http: replay.response.status,
    state: deposit.trang_thai,
    refunded: Number(deposit.so_tien_da_hoan),
  };
  console.log("[D68 confirm after refund]", JSON.stringify(observed));
  assert.deepEqual(observed, { http: 409, state: "DA_HOAN", refunded: 2500000 });
  assert.equal(replay.body.code, "INVALID_DEPOSIT_STATE");
  assert.deepEqual(await ledgerCounts(), counts);
});

test("D68 pending mixed requests end in a complete receipt or refund", async () => {
  const owner = await login(integration.landlord);
  const { deposit } = await fixture(owner, "d68-mixed-pending", { pending: true });
  const before = await ledgerCounts();
  const [confirmed, cancelled] = await Promise.all([
    post(owner, deposit.ma_tien_coc, "confirm"),
    post(owner, deposit.ma_tien_coc, "cancel"),
  ]);
  assert.equal(confirmed.response.status, 200);
  await deposit.reload();
  if (cancelled.response.status === 200) {
    assert.equal(deposit.trang_thai, "DA_HOAN");
    assert.equal(Number(deposit.so_tien_da_hoan), 2500000);
  } else {
    assert.equal(cancelled.response.status, 409);
    assert.equal(cancelled.body.code, "INVALID_DEPOSIT_STATE");
    assert.equal(deposit.trang_thai, "DA_NHAN");
    assert.equal(Number(deposit.so_tien_da_hoan), 0);
  }
  assert.deepEqual(await ledgerCounts(), before);
});

test("D68 legacy updates protect final states and allow refund of the remaining deposit", async () => {
  const owner = await login(integration.landlord);
  const partial = await fixture(owner, "d68-partial-refund");
  const full = await fixture(owner, "d68-full-deduction");
  const update = (deposit, body) => request(`/api/dat-coc/${deposit.ma_tien_coc}`, {
    method: "PUT", headers: headers(owner), body: JSON.stringify(body),
  });
  const before = await ledgerCounts();
  const deducted = await update(partial.deposit, { trang_thai: "DA_KHAU_TRU_MOT_PHAN", so_tien_da_khau_tru: 500000 });
  assert.equal(deducted.response.status, 200);
  assert.equal(deducted.body.data.hopDong.ma_hop_dong, partial.rental.contract.ma_hop_dong);
  assert.equal((await post(owner, partial.deposit.ma_tien_coc, "cancel")).response.status, 200);
  await partial.deposit.reload();
  assert.equal(partial.deposit.trang_thai, "DA_HOAN");
  assert.equal(Number(partial.deposit.so_tien_da_hoan), 2000000);
  assert.equal((await update(full.deposit, { trang_thai: "DA_KHAU_TRU_TOAN_BO", so_tien_da_khau_tru: 2500000 })).response.status, 200);

  for (const current of [partial.deposit, full.deposit]) {
    await current.reload();
    const saved = current.get({ plain: true });
    for (const result of [
      await update(current, { trang_thai: "DA_NHAN", so_tien_da_hoan: 0 }),
      await post(owner, current.ma_tien_coc, "confirm"),
      await post(owner, current.ma_tien_coc, "cancel"),
    ]) {
      assert.equal(result.response.status, 409);
      assert.equal(result.body.code, "INVALID_DEPOSIT_STATE");
    }
    await current.reload();
    assert.deepEqual(current.get({ plain: true }), saved);
  }
  assert.deepEqual(await ledgerCounts(), before);
});

test("D68 owner scope is opaque and an audit failure rolls back the deposit write", async (t) => {
  const owner = await login(integration.landlord);
  const { deposit, rental } = await fixture(owner, "d68-permission-rollback", { createAccount: true });
  const username = randomUUID().replaceAll("-", "").slice(0, 15);
  const password = randomUUID();
  const account = await TaiKhoan.create({
    ten_dang_nhap: username, mat_khau: await bcrypt.hash(password, 4), vai_tro: "CHU_TRO",
    trang_thai: "HOAT_DONG", bat_buoc_doi_mat_khau: false,
  });
  await ChuTro.create({ ma_tai_khoan: account.ma_tai_khoan, ho_ten: "D68 landlord", so_dien_thoai: "0900123123" });
  const other = await login({ username, password });
  const id = deposit.ma_tien_coc;
  const denied = await post(other, id, "cancel");
  const unknown = await post(other, randomUUID(), "cancel");
  assert.equal(denied.response.status, 404);
  assert.equal(unknown.response.status, 404);
  assert.deepEqual(denied.body, unknown.body);
  assert.equal((await post(rental.tenantToken, id, "cancel")).response.status, 403);

  const actor = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  const counts = await ledgerCounts();
  const audits = await AuditLog.count({ where: { entity_type: "TienCoc", entity_id: id } });
  const before = deposit.get({ plain: true });
  const auditWrite = t.mock.method(AuditLog, "create", async (_fields, { transaction }) => {
    assert.ok(transaction);
    const changed = await TienCoc.findByPk(id, { transaction });
    assert.equal(changed.trang_thai, "DA_HOAN");
    throw new Error("fixture audit failure");
  });
  await assert.rejects(deposits.cancelDeposit(id, { vai_tro: "CHU_TRO", ma_tai_khoan: actor.ma_tai_khoan }), /fixture audit failure/);
  auditWrite.mock.restore();
  await deposit.reload();
  assert.deepEqual(deposit.get({ plain: true }), before);
  assert.equal(await AuditLog.count({ where: { entity_type: "TienCoc", entity_id: id } }), audits);
  assert.deepEqual(await ledgerCounts(), counts);
});
