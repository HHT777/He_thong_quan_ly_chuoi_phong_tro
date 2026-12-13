const test = require("node:test");
const assert = require("node:assert/strict");
const { TienCoc, GiaoDichHoanCoc, KhoanThu } = require("../src/models");
const { integration, request, headers, login, createFreshRental } = require("./helpers/integration-api");

test("D65 observes authorized legacy deposit confirmation and cancellation", async () => {
  const owner = await login(integration.landlord);
  const outcomes = [];
  for (const [label, actions] of [
    ["two-confirm", ["confirm", "confirm"]],
    ["two-cancel", ["cancel", "cancel"]],
    ["mixed", ["confirm", "cancel"]],
  ]) {
    const rental = await createFreshRental(owner, `d65-${label}`, { createAccount: false });
    const where = { ma_hop_dong: rental.contract.ma_hop_dong };
    const deposit = await TienCoc.findOne({ where });
    if (label === "two-confirm") {
      await deposit.update({ trang_thai: "CHUA_NHAN", ngay_nhan_coc: null });
    }
    const counts = await Promise.all([GiaoDichHoanCoc.count(), KhoanThu.count()]);
    const call = (action) => request(`/api/dat-coc/${deposit.ma_tien_coc}/${action}`, {
      method: "POST", headers: headers(owner),
    });
    const requests = await Promise.all(actions.map(call));
    const statuses = requests.map((result) => result.response.status);
    assert.deepEqual(statuses, [200, 200]);
    await deposit.reload();
    const refunded = Number(deposit.so_tien_da_hoan);
    const faceValue = Number(deposit.so_tien_coc);
    assert.equal(await TienCoc.count({ where }), 1);
    assert.deepEqual(await Promise.all([GiaoDichHoanCoc.count(), KhoanThu.count()]), counts);
    assert.equal(refunded, label === "two-confirm" ? 0 : faceValue);
    outcomes.push({ label, statuses, finalStatus: deposit.trang_thai, refunded, faceValue });
    if (label === "mixed") {
      assert.equal((await call("cancel")).response.status, 200);
      assert.equal((await call("confirm")).response.status, 200);
      await deposit.reload();
      outcomes.push({ label: "cancel-then-confirm", finalStatus: deposit.trang_thai, refunded: Number(deposit.so_tien_da_hoan) });
    }
  }
  console.log("[D65 deposit observation]", JSON.stringify(outcomes));
});
