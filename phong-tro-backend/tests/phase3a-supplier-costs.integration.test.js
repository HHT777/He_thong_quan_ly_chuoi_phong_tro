const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const mysql = require("mysql2/promise");
const { approvedTestTarget } = require("../src/config/testDatabaseSafety");
const { integration, request, headers, login, createFreshRental } = require("./helpers/integration-api");
const { AuditLog, ChuTro, TaiKhoan, HopDong, ThanhToan, ChiTietThanhToan, KhoanChi, ChiPhiNhaCungCap } = require("../src/models");
const { businessDate } = require("../src/utils/businessDate.util");
const { setLocked } = require("../src/services/periodLock.service");

const period = "2026-11";
const date = `${period}-18`;
const base = (rental) => `/api/v1/supplier-costs/${rental.building.ma_can}/${period}`;
const lock = (rental, key = period) => `/api/v1/period-locks/${rental.building.ma_can}/${key}`;
const note = "Đối chiếu với hóa đơn điện nước";
const electric = { nguon: "DONG_HO_TONG", luong: 1100, don_gia: 2800, so_tien: 3080000, trang_thai_tra: "DA_TRA", ngay_tra: date };
const water = { nguon: "HOA_DON_NCC", so_tien: 250000, trang_thai_tra: "CHUA_TRA" };
const call = async (token, method, url, body, expected = 200) => {
  const result = await request(url, { method, headers: headers(token), body: body == null ? undefined : JSON.stringify(body) });
  assert.equal(result.response.status, expected, JSON.stringify(result.body));
  return result.body;
};

test("029 up/up/down/down/up preserves schema constraints on the isolated MySQL test", async () => {
  const target = approvedTestTarget(process.env, process.env.DB_NAME);
  assert.equal(process.env.NODE_ENV, "test");
  assert.equal(process.env.DB_HOST, target.host);
  assert.equal(Number(process.env.DB_PORT), target.port);
  const db = await mysql.createConnection({ ...target, user: process.env.DB_USER, password: process.env.DB_PASSWORD, multipleStatements: true });
  const name = "029_supplier_costs_and_period_locks.sql";
  const sql = (file) => fs.readFileSync(path.join(__dirname, "../migrations", file), "utf8");
  const [up, down] = [sql(name), sql(`rollback/${name}`)];
  const inspect = async () => (await db.query("SELECT table_name TABLE_NAME FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('KhoaKy','ChiPhiNhaCungCap') ORDER BY table_name"))[0].map((row) => row.TABLE_NAME);
  try {
    await db.query(up);
    await db.query(up);
    assert.deepEqual(await inspect(), ["ChiPhiNhaCungCap", "KhoaKy"]);
    await db.query(down);
    await db.query(down);
    assert.deepEqual(await inspect(), []);
    await db.query(up);
    const [indices] = await db.query("SELECT INDEX_NAME, NON_UNIQUE FROM information_schema.statistics WHERE table_schema=DATABASE() AND INDEX_NAME IN ('uq_NCC_current','uq_NCC_version','uq_KhoaKy_period') GROUP BY INDEX_NAME, NON_UNIQUE ORDER BY INDEX_NAME");
    assert.deepEqual(indices.map((row) => [row.INDEX_NAME, row.NON_UNIQUE]), [["uq_KhoaKy_period", 0], ["uq_NCC_current", 0], ["uq_NCC_version", 0]]);
    console.log("[029] up/up/down/down/up and all 3 unique keys verified");
  } finally { await db.end(); }
});

async function billFor(contractId, lines, month = 11) {
  const total = lines.reduce((sum, [, amount]) => sum + amount, 0);
  const bill = await ThanhToan.create({ ma_hop_dong: contractId, nam: 2026, thang: month, da_gui: true, ngay_gui: `${date}T10:00:00Z`,
    tong_phai_tra: total, tong_da_thanh_toan: 0, so_tien_con_no: total, trang_thai: "CHUA_THANH_TOAN" });
  for (const [type, amount] of lines) await ChiTietThanhToan.create({ ma_thanh_toan: bill.ma_thanh_toan, loai_khoan: type, so_tien: amount, dien_giai: "Fixture 3A" });
  return bill;
}

async function receipt(owner, bill, amount, paidOn) {
  return request("/api/khoan-phai-thu/payment/create", { method: "POST", headers: headers(owner, { "Idempotency-Key": randomUUID() }),
    body: JSON.stringify({ ma_khoan_phai_thu: bill.ma_thanh_toan, so_tien: amount, ngay_thanh_toan: `${paidOn}T12:00:00Z`, phuong_thuc: "CHUYEN_KHOAN" }) });
}

const addExpense = (owner, rental, amount, category = "SUA_CHUA") =>
  call(owner, "POST", "/api/management/thu-chi", { ma_can: rental.building.ma_can, pham_vi: "CAN_TRO", ngay_phat_sinh: date, so_tien: amount, loai_khoan_chi: category }, 201);

test("Phase 3A report reconciles November cash, accrual and utility margins", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "supplier-report");
  for (const [i, electricAmount] of [1400000, 1300000, 1300000].entries()) {
    const contract = i === 0 ? rental.contract : (await call(owner, "POST", "/api/hop-dong", {
      ma_khach_thue: rental.tenant.ma_khach_thue,
      ma_phong: (await call(owner, "POST", "/api/phong", {
        ma_can: rental.building.ma_can, so_phong: `Report-${i}`, dien_tich: 25, gia_thue: 3000000, so_nguoi_toi_da: 2, trang_thai: "TRONG",
      }, 201)).data.ma_phong, ngay_bat_dau: "2026-10-01", ngay_ket_thuc: "2027-09-30",
      gia_thue: 3000000, tien_coc: 2500000, don_gia_dien: 4000, don_gia_nuoc: 100000, chi_so_dien_ban_dau: 0,
      dieu_khoan: "Fixture báo cáo", ngay_nhan_coc: "2026-10-01", da_co_ban_giay_ky: true,
    }, 201)).data;
    const bill = await billFor(contract.ma_hop_dong, [["TIEN_PHONG", 3000000], ["TIEN_DIEN", electricAmount], ["TIEN_NUOC", 100000]]);
    const payment = await receipt(owner, bill, 3100000 + electricAmount, date);
    assert.equal(payment.response.status, 201, JSON.stringify(payment.body));
    await bill.reload();
    assert.equal(Number(bill.tong_da_thanh_toan), 3100000 + electricAmount);
    assert.equal(Number(bill.so_tien_con_no), 0);
  }
  await addExpense(owner, rental, 500000);
  await call(owner, "POST", `${base(rental)}/DIEN`, electric, 201);
  await call(owner, "POST", `${base(rental)}/NUOC`, water, 201);
  const report = async () => (await call(owner, "GET", `/api/v1/reports/cashflow?periodType=month&periodValue=${period}&buildingId=${rental.building.ma_can}`)).data;
  const first = await report();
  assert.deepEqual([first.totalRevenue, first.totalExpenses, first.profit], [13300000, 3580000, 9720000]);
  assert.deepEqual(first.accrual, { receivable: 13300000, outstandingReceivable: 0, expensesIncurred: 3830000, outstandingPayable: 250000, estimatedExpenses: 0, profit: 9470000 });
  assert.equal(first.utilityMargin[0].electricity.margin, 920000);
  assert.equal(first.utilityMargin[0].water.margin, 50000);
  await HopDong.update({ don_gia_dien: 5000 }, { where: { ma_hop_dong: rental.contract.ma_hop_dong } });
  assert.equal((await report()).utilityMargin[0].electricity.cost, 3080000);
  await call(owner, "PUT", `${base(rental)}/NUOC`, { ...water, version: 1, reason: note, nguon: "UOC_TINH", ghi_chu: "Ước theo hóa đơn kỳ trước" });
  assert.equal((await report()).accrual.estimatedExpenses, 250000);
  await call(owner, "POST", `${base(rental)}/NUOC/pay`, { version: 2, ngay_tra: "2099-01-01" }, 422);
  await call(owner, "POST", `${base(rental)}/NUOC/pay`, { version: 2, ngay_tra: date });
  const estimatedPaid = await report();
  assert.equal(estimatedPaid.totalExpenses, 3580000);
  assert.equal(estimatedPaid.accrual.estimatedExpenses, 250000);
  await call(owner, "PUT", `${base(rental)}/DIEN`, { ...electric, version: 1, reason: note, so_tien: 3200000 });
  const history = (await call(owner, "GET", `${base(rental)}/DIEN/history`)).data.costs;
  assert.deepEqual(history.map((row) => [row.phien_ban, row.ban_hien_hanh, Number(row.so_tien)]), [[2, 1, 3200000], [1, null, 3080000]]);
  assert.equal((await report()).totalExpenses, 3700000);
});

test("Phase 3A separates duplicate expenses, enforces lock and ownership, and rolls back a version change", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "supplier-lock");
  const identity = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  const same = (await addExpense(owner, rental, 3000000, "DIEN_CHUNG")).data;
  const different = (await addExpense(owner, rental, 80000, "DIEN_CHUNG")).data;
  const failed = await call(owner, "POST", `${base(rental)}/DIEN`, electric, 409);
  assert.equal(failed.error.code, "SUPPLIER_POSSIBLE_DUPLICATES");
  assert.equal(failed.error.details.expenses.length, 2);
  const duplicateDecision = { sameExpenseIds: [same.ma_khoan_chi], differentExpenseIds: [different.ma_khoan_chi], reason: note };
  const saved = (await call(owner, "POST", `${base(rental)}/DIEN`, { ...electric, duplicateDecision }, 201)).data;
  assert.equal((await KhoanChi.findByPk(same.ma_khoan_chi)).thay_the_boi, saved.ma_chi_phi);
  assert.equal((await KhoanChi.findByPk(different.ma_khoan_chi)).thay_the_boi, null);
  const reportPath = `/api/v1/reports/cashflow?periodType=month&periodValue=${period}&buildingId=${rental.building.ma_can}`;
  assert.equal((await call(owner, "GET", reportPath)).data.totalExpenses, 3160000);
  const races = await Promise.all([1, 2].map(() => request(`${base(rental)}/NUOC`, { method: "POST", headers: headers(owner), body: JSON.stringify(water) })));
  assert.deepEqual(races.map((r) => r.response.status).sort(), [201, 409]);
  AuditLog.addHook("beforeCreate", "phase3-fail", (entry) => { if (entry.action === "SUPPLIER_COST_VERSIONED") throw new Error("forced audit rollback"); });
  try {
    const { write } = require("../src/services/supplierCost.service");
    await assert.rejects(write({ vai_tro: "CHU_TRO", ma_tai_khoan: identity.ma_tai_khoan }, rental.building.ma_can, period, "DIEN", "replace",
      { ...electric, version: 1, reason: note, so_tien: 3200000, duplicateDecision }), /forced audit rollback/);
  } finally { AuditLog.removeHook("beforeCreate", "phase3-fail"); }
  assert.equal(await ChiPhiNhaCungCap.count({ where: { ma_can: rental.building.ma_can, loai: "DIEN" } }), 1);
  assert.equal((await KhoanChi.findByPk(same.ma_khoan_chi)).thay_the_boi, saved.ma_chi_phi);
  const ownerB = await TaiKhoan.create({ ten_dang_nhap: "p3ownerB", mat_khau: "SeparateOwner42", vai_tro: "CHU_TRO", trang_thai: "HOAT_DONG" });
  await ChuTro.create({ ma_tai_khoan: ownerB.ma_tai_khoan, ho_ten: "Building B owner", so_dien_thoai: "0900123499" });
  const outsider = await login({ username: "p3ownerB", password: "SeparateOwner42" });
  await call(outsider, "GET", base(rental), null, 404);
  await call(outsider, "POST", `${lock(rental)}/lock`, {}, 404);
  await call(outsider, "PUT", `${base(rental)}/DIEN`, { ...electric, reason: note, version: 1 }, 404);
  await call(rental.tenantToken, "GET", base(rental), null, 403);
  assert.equal((await call(owner, "POST", `${lock(rental, businessDate().slice(0, 7))}/lock`, {}, 409)).error.code, "PERIOD_NOT_ENDED");
  assert.equal((await call(owner, "POST", `${lock(rental, "2099-01")}/lock`, {}, 409)).error.code, "PERIOD_NOT_ENDED");
  const actor = { vai_tro: "CHU_TRO", ma_tai_khoan: identity.ma_tai_khoan };
  await assert.rejects(setLocked(actor, rental.building.ma_can, period, true, null, new Date("2026-11-30T16:59:59Z")), { code: "PERIOD_NOT_ENDED" });
  const bill = await billFor(rental.contract.ma_hop_dong, [["TIEN_PHONG", 100000]]);
  const payment = await receipt(owner, bill, 25000, date);
  assert.equal(payment.response.status, 201);
  const paymentBody = payment.body;
  await setLocked(actor, rental.building.ma_can, period, true, null, new Date("2026-11-30T17:00:00Z"));
  for (const [method, url, body] of [
    ["POST", `${base(rental)}/DIEN`, electric],
    ["PUT", `${base(rental)}/DIEN`, { ...electric, reason: note, version: 1 }],
    ["POST", `${base(rental)}/DIEN/cancel`, { reason: note, version: 1 }],
    ["POST", `${base(rental)}/NUOC/pay`, { ngay_tra: date, version: 1 }],
    ["POST", "/api/management/thu-chi", { ma_can: rental.building.ma_can, pham_vi: "CAN_TRO", ngay_phat_sinh: date, so_tien: 100, loai_khoan_chi: "SUA_CHUA" }],
    ["PUT", `/api/management/thu-chi/${different.ma_khoan_chi}`, { so_tien: 100 }],
    ["DELETE", `/api/management/thu-chi/${different.ma_khoan_chi}`, { reason: note }],
    ["POST", `/api/v1/payments/${paymentBody.data.ma_giao_dich}/cancel`, { reason: note }],
  ]) {
    const rejected = await call(owner, method, url, body, 409);
    assert.equal(rejected.error?.code || rejected.code, "PERIOD_LOCKED");
  }
  assert.equal((await receipt(owner, bill, 25000, date)).body.code, "PERIOD_LOCKED");
  assert.equal((await receipt(owner, bill, 25000, businessDate())).response.status, 201);
  await bill.reload();
  assert.deepEqual([bill.tong_phai_tra, bill.tong_da_thanh_toan, bill.so_tien_con_no].map(Number), [100000, 50000, 50000]);
  await call(owner, "POST", `${lock(rental)}/unlock`, { reason: "ngắn" }, 422);
  await call(owner, "POST", `${lock(rental)}/unlock`, { reason: note });
  assert.equal((await AuditLog.findOne({ where: { actor_id: identity.ma_tai_khoan, action: "PERIOD_UNLOCKED" } })).reason, note);
  await call(owner, "POST", `${base(rental)}/DIEN/cancel`, { reason: note, version: 1 });
  assert.equal((await KhoanChi.findByPk(same.ma_khoan_chi)).thay_the_boi, null);
});
