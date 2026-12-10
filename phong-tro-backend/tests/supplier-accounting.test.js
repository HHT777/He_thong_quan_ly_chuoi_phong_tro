const test = require("node:test");
const assert = require("node:assert/strict");
const { businessMonth } = require("../src/utils/businessDate.util");
const { validPeriod } = require("../src/services/periodLock.service");
const { summarizeAccrual } = require("../src/services/accrualReport.service");
const { currentVersion } = require("../src/services/supplierCost.service");

test("accounting month rolls over at 17:00 UTC and accepts only real month keys", () => {
  assert.equal(businessMonth(new Date("2026-11-30T16:59:59.999Z")), "2026-11");
  assert.equal(businessMonth(new Date("2026-11-30T17:00:00.000Z")), "2026-12");
  assert.equal(validPeriod("2026-13"), false);
  assert.equal(validPeriod("2026-11"), true);
});

test("accrual and per-utility margins include unpaid supplier costs and keep estimates visible", () => {
  const bills = [{ nam: 2026, thang: 11, tong_phai_tra: "13300000.00", so_tien_con_no: "300000.00",
    hopDong: { phongTro: { ma_can: "A" } },
    chiTiets: [{ loai_khoan: "TIEN_DIEN", so_tien: 4000000 }, { loai_khoan: "TIEN_NUOC", so_tien: 300000 }] }];
  const costs = [
    { ma_can: "A", ky: "2026-11", loai: "DIEN", so_tien: 3080000, trang_thai_tra: "DA_TRA", nguon: "HOA_DON_NCC" },
    { ma_can: "A", ky: "2026-11", loai: "NUOC", so_tien: 250000, trang_thai_tra: "CHUA_TRA", nguon: "UOC_TINH" },
  ];
  const result = summarizeAccrual({ bills, costs, expenses: [{ so_tien: 500000, ngay_phat_sinh: "2026-11-03" }], locks: [] });
  assert.deepEqual(result.accrual, { receivable: 13300000, outstandingReceivable: 300000, expensesIncurred: 3830000,
    outstandingPayable: 250000, estimatedExpenses: 250000, profit: 9470000 });
  assert.deepEqual(result.utilityMargin[0], { buildingId: "A", period: "2026-11",
    electricity: { billed: 4000000, cost: 3080000, margin: 920000 }, water: { billed: 300000, cost: 250000, margin: 50000 } });
});

test("version number alone cannot make a canceled supplier cost current", () => {
  const active = { phien_ban: 2, ban_hien_hanh: 1 };
  assert.equal(currentVersion([{ phien_ban: 3, ban_hien_hanh: null }, active]), active);
  assert.equal(currentVersion([{ phien_ban: 4, ban_hien_hanh: null }]), undefined);
});
