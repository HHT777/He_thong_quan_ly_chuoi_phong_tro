const test = require("node:test");
const assert = require("node:assert/strict");
const { TienCoc, KhoanThu, GiaoDichHoanCoc } = require("../src/models");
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
  assert.deepEqual(await ledgerCounts(), counts);
});
