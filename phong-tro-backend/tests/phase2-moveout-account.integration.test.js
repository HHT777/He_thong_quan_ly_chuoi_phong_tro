const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");
const jwt = require("jsonwebtoken");
const { approvedTestTarget } = require("../src/config/testDatabaseSafety");
const { TaiKhoan, ChuTro, HopDong, PhongTro, YeuCau, YeuCauTraPhong, ThongBao, TacVuKhoaTaiKhoan, ThanhToan, ChiTietThanhToan, BienBanTraPhong, AuditLog } = require("../src/models");
const { processDueMoveOuts, startToday } = require("../src/services/moveOutRequest.service");
const { remind } = require("../src/services/accountLockTask.service");
const { businessDate, addBusinessDays } = require("../src/utils/businessDate.util");
const { integration, request, headers, login, createFreshRental, createBaseRental } = require("./helpers/integration-api");

const reason = "Chủ trọ và khách đã thống nhất bàn giao phòng hôm nay.";
const payload = { assetsChecked: true, debtReviewed: true, roomCondition: "<Đã kiểm tra>", deduction: 9000000, reason, finalElectricityReading: 10 };
const json = (token, method, path, body) => request(path, { method, headers: headers(token), body: body == null ? undefined : JSON.stringify(body) });
const code = (result) => result.body.error?.code || result.body.code;
const lockPath = (rental) => `/api/v1/accounts/${rental.account.ma_tai_khoan}/status`;
const settlePath = (rental) => `/api/v1/move-outs/${rental.contract.ma_hop_dong}/settle`;

async function fixture(label) {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, label);
  const actor = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  return { owner, rental, actorId: actor.ma_tai_khoan };
}

async function unrelatedOwner() {
  const username = `o${randomUUID().slice(0, 12)}`;
  const password = "SeparateOwner42";
  const account = await TaiKhoan.create({ ten_dang_nhap: username, mat_khau: password, vai_tro: "CHU_TRO", trang_thai: "HOAT_DONG" });
  await ChuTro.create({ ma_tai_khoan: account.ma_tai_khoan, ho_ten: username, so_dien_thoai: "0123456799" });
  return login({ username, password });
}

async function approved(rental, day, status = "DA_PHE_DUYET") {
  const item = await YeuCau.create({ ma_khach_thue: rental.tenant.ma_khach_thue, loai_yeu_cau: "TRA_PHONG",
    trang_thai: status, noi_dung: reason, ngay_gui: new Date() });
  return YeuCauTraPhong.create({ ma_yeu_cau: item.ma_yeu_cau, ma_hop_dong: rental.contract.ma_hop_dong,
    ngay_tra_du_kien: day, ngay_tra_da_duyet: status === "DA_PHE_DUYET" ? day : null });
}

async function createOtherContract(owner, rental) {
  const other = await createBaseRental(owner, "phase2-new-contract");
  const today = businessDate();
  const result = await json(owner, "POST", "/api/hop-dong", {
    ma_phong: other.room.ma_phong, ma_khach_thue: rental.tenant.ma_khach_thue,
    ngay_bat_dau: today, ngay_ket_thuc: addBusinessDays(today, 365), ngay_nhan_coc: today,
    gia_thue: 2500000, tien_coc: 2500000, don_gia_dien: 3500, don_gia_nuoc: 100000,
    chi_so_dien_ban_dau: 0, dieu_khoan: "Hợp đồng mới", da_co_ban_giay_ky: true,
  });
  assert.equal(result.response.status, 201, JSON.stringify(result.body));
}

test("030 preserves token cutoff precision and rejects pre-lock JWT after a same-second unlock", async (t) => {
  const target = approvedTestTarget(process.env, process.env.DB_NAME);
  assert.equal(process.env.NODE_ENV, "test");
  assert.equal(process.env.DB_HOST, target.host);
  assert.equal(Number(process.env.DB_PORT), target.port);
  const sql = (file) => fs.readFileSync(path.join(__dirname, "../migrations", file), "utf8");
  const name = "030_tenant_session_cutoff.sql";
  const db = await mysql.createConnection({ ...target, user: process.env.DB_USER, password: process.env.DB_PASSWORD, multipleStatements: true });
  const columns = async () => (await db.query("SELECT DATETIME_PRECISION FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='TaiKhoan' AND column_name='phienHopLeTu'"))[0];
  try {
    for (const _ of [1, 2]) await db.query(sql(name));
    await db.query(sql(`rollback/${name}`));
    assert.deepEqual(await columns(), []);
    await db.query(sql(`rollback/${name}`));
    await db.query(sql(name));
    assert.equal((await columns())[0].DATETIME_PRECISION, 3);
    const { rental, actorId } = await fixture("same-second-lock");
    const contract = await HopDong.findByPk(rental.contract.ma_hop_dong);
    const account = await TaiKhoan.findByPk(rental.account.ma_tai_khoan);
    const { updateStatus } = require("../src/services/tenantAccount.service");
    const auth = require("../src/services/auth.service");
    await contract.update({ trang_thai: "HET_HAN" });
    const second = Math.ceil((Date.now() + 1) / 1000) * 1000;
    t.mock.timers.enable({ apis: ["Date"], now: second + 100 });
    let oldToken, tiedToken, newToken;
    try {
      oldToken = auth.issueTenantSession(account, rental.tenant.ma_khach_thue).token;
      t.mock.timers.setTime(second + 500);
      tiedToken = auth.issueTenantSession(account, rental.tenant.ma_khach_thue).token;
      await updateStatus(account.ma_tai_khoan, "DA_KHOA", actorId);
      await contract.update({ trang_thai: "DANG_HIEU_LUC" });
      t.mock.timers.setTime(second + 750);
      await updateStatus(account.ma_tai_khoan, "HOAT_DONG", actorId);
      await account.reload();
      newToken = auth.issueTenantSession(account, rental.tenant.ma_khach_thue).token;
    } finally { t.mock.timers.reset(); }
    assert.equal(account.phien_hop_le_tu.getTime(), second + 750);
    assert.equal(Math.floor(jwt.decode(oldToken).iat), Math.floor(jwt.decode(newToken).iat));
    assert.equal((await json(oldToken, "GET", "/api/auth/profile")).response.status, 401);
    assert.equal((await json(tiedToken, "GET", "/api/auth/profile")).response.status, 401);
    assert.equal((await json(newToken, "GET", "/api/auth/profile")).response.status, 200);
    const rollback = await db.query(sql(`rollback/${name}`));
    assert.match(JSON.stringify(rollback[0]), /Rollback blocked: account session cutoffs exist/);
    assert.equal((await columns())[0].DATETIME_PRECISION, 3);
  } finally {
    if (!(await columns()).length) await db.query(sql(name));
    await db.end();
  }
});

test("Phase 2 migration up/down and D16 report on the isolated seed", async () => {
  const target = approvedTestTarget(process.env, process.env.DB_NAME);
  assert.equal(process.env.NODE_ENV, "test");
  assert.equal(process.env.DB_HOST, target.host);
  assert.equal(Number(process.env.DB_PORT), target.port);
  const connection = await mysql.createConnection({ ...target, user: process.env.DB_USER, password: process.env.DB_PASSWORD, multipleStatements: true });
  const sql = (relativePath) => fs.readFileSync(path.join(__dirname, relativePath), "utf8");
  const countTables = async () => Number((await connection.query(
    "SELECT COUNT(*) AS total FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='TacVuKhoaTaiKhoan'",
  ))[0][0].total);
  const up = sql("../migrations/028_account_lock_task.sql");
  const down = sql("../migrations/rollback/028_account_lock_task.sql");
  try {
    assert.equal((await connection.query("SELECT COUNT(*) AS total FROM TacVuKhoaTaiKhoan"))[0][0].total, 0);
    await connection.query(down);
    await connection.query(down);
    assert.equal(await countTables(), 0);
    try {
      await connection.query(up);
      await connection.query(up);
      assert.equal(await countTables(), 1);
      const [constraints] = await connection.query("SELECT constraint_type FROM information_schema.table_constraints WHERE table_schema=DATABASE() AND table_name='TacVuKhoaTaiKhoan'");
      assert.deepEqual(constraints.map((row) => row.CONSTRAINT_TYPE ?? row.constraint_type).sort(), ["CHECK", "FOREIGN KEY", "FOREIGN KEY", "PRIMARY KEY"]);
      const [data] = await connection.query(sql("../../docs/account-lock-legacy-report.sql"));
      console.log(`[PHASE 2 MIGRATION] down×2, up×2; D16 seed report ${JSON.stringify(data[0])}`);
    } finally { if (!await countTables()) await connection.query(up); }
  } finally { await connection.end(); }
});

test("Phase 2 move-out date and permission checks and concurrent due job start on Vietnam midnight", async () => {
  const { owner, rental, actorId } = await fixture("phase2-now");
  const outsider = await unrelatedOwner();
  const vietnamMidnight = new Date("2026-12-10T17:00:00.000Z");
  const today = businessDate(vietnamMidnight);
  assert.equal(today, "2026-12-11");
  assert.equal(businessDate(new Date(vietnamMidnight.valueOf() - 1)), "2026-12-10");
  const detail = await approved(rental, addBusinessDays(businessDate(), 3), "CHO_XU_LY");
  const path = `/api/v1/move-outs/requests/${detail.ma_yeu_cau}/start-today`;
  assert.equal(code(await json(owner, "POST", path, { reason })), "MOVE_OUT_NOT_APPROVED");
  await YeuCau.update({ trang_thai: "DA_PHE_DUYET" }, { where: { ma_yeu_cau: detail.ma_yeu_cau } });
  await detail.update({ ngay_tra_da_duyet: addBusinessDays(businessDate(), 3) });
  const queue = await json(owner, "GET", "/api/v1/move-outs");
  const pending = queue.body.data.find((row) => row.ma_yeu_cau === detail.ma_yeu_cau);
  assert.equal(pending.trang_thai_quy_trinh, "DA_PHE_DUYET");
  assert.equal(pending.co_the_quyet_toan, false);
  assert.equal(code(await json(owner, "POST", path, { reason: "ngắn" })), "INVALID_MOVE_OUT_REASON");
  assert.equal(code(await json(owner, "POST", path, { reason, date: "2020-01-01" })), "MOVE_OUT_TODAY_REQUIRED");
  assert.equal((await json(outsider, "POST", path, { reason })).response.status, 404);
  assert.equal((await json(rental.tenantToken, "POST", path, { reason })).response.status, 403);
  await detail.update({ ngay_tra_da_duyet: today });
  await Promise.all([startToday(detail.ma_yeu_cau, { reason, date: today }, actorId, vietnamMidnight),
    processDueMoveOuts({ now: vietnamMidnight, actorId })]);
  assert.equal((await PhongTro.findByPk(rental.room.ma_phong)).trang_thai, "DANG_XU_LY_TRA_PHONG");
  assert.equal(await AuditLog.count({ where: { entity_id: detail.ma_yeu_cau, action: "MOVE_OUT_DUE_STARTED" } }), 1);
  assert.equal((await HopDong.findByPk(rental.contract.ma_hop_dong)).trang_thai, "DANG_HIEU_LUC");
});

test("D32 opening a legacy locked account rejects its pre-lock JWT", async () => {
  const { owner, rental } = await fixture("D32 legacy lock");
  const account = await TaiKhoan.findByPk(rental.account.ma_tai_khoan);
  await account.update({ trang_thai: "DA_KHOA", phien_hop_le_tu: null });
  assert.equal((await json(rental.tenantToken, "GET", "/api/auth/profile")).response.status, 401);
  const opened = await json(owner, "PATCH", lockPath(rental), { status: "HOAT_DONG" });
  assert.equal(opened.response.status, 200, JSON.stringify(opened.body));
  await account.reload();
  assert.ok(account.phien_hop_le_tu instanceof Date);
  assert.equal((await json(rental.tenantToken, "GET", "/api/auth/profile")).response.status, 401);
  const newToken = await login({ username: rental.unique.phone, password: integration.newAccountPassword });
  assert.equal((await json(newToken, "GET", "/api/auth/profile")).response.status, 200);
});

test("Phase 2 settlement access, notices, scoped print and tasks, reminders and transactional lock", async () => {
  const { owner, rental, actorId } = await fixture("phase2-lock");
  const outsider = await unrelatedOwner();
  assert.equal(code(await json(owner, "PATCH", lockPath(rental), { status: "DA_KHOA" })), "ACCOUNT_HAS_ACTIVE_CONTRACT");
  const now = new Date();
  const detail = await approved(rental, addBusinessDays(businessDate(now), 5));
  const contract = await HopDong.findByPk(rental.contract.ma_hop_dong);
  await contract.update({ trang_thai: "HET_HAN" });
  const earlyLock = await json(owner, "PATCH", lockPath(rental), { status: "DA_KHOA" });
  assert.equal(code(earlyLock), "ACCOUNT_LOCK_CONFIRMATION_REQUIRED");
  assert.ok(earlyLock.body.error.details.warnings.includes("Biên bản thanh lý chưa hoàn tất"));
  await contract.update({ trang_thai: "DANG_HIEU_LUC" });
  assert.equal((await json(owner, "POST", `/api/v1/move-outs/requests/${detail.ma_yeu_cau}/start-today`, { reason })).response.status, 200);
  assert.equal((await AuditLog.findOne({ where: { entity_id: detail.ma_yeu_cau, action: "MOVE_OUT_DUE_STARTED" } })).reason, reason);
  assert.equal((await json(owner, "POST", settlePath(rental), { ...payload, assetsChecked: false })).response.status, 422);
  const settlement = await json(owner, "POST", settlePath(rental), payload);
  assert.equal(settlement.response.status, 200, JSON.stringify(settlement.body));
  assert.equal((await json(owner, "POST", settlePath(rental), payload)).response.status, 409);
  assert.equal((await TaiKhoan.findByPk(rental.account.ma_tai_khoan)).trang_thai, "HOAT_DONG");
  const task = await TacVuKhoaTaiKhoan.findByPk(rental.account.ma_tai_khoan);
  assert.equal(task.lan_nhac, 0);
  const taskList = await json(owner, "GET", "/api/v1/accounts/lock-tasks");
  assert.ok(taskList.body.data.some((row) => row.accountId === task.ma_tai_khoan));
  assert.deepEqual((await json(outsider, "GET", "/api/v1/accounts/lock-tasks")).body.data, []);
  assert.equal((await json(outsider, "PATCH", lockPath(rental), { status: "DA_KHOA" })).response.status, 404);
  const printPath = `/api/v1/move-outs/${rental.contract.ma_hop_dong}/print`;
  const print = await fetch(`${integration.baseUrl}${printPath}`, { headers: headers(owner) });
  assert.equal(print.status, 200);
  const html = await print.text();
  assert.match(html, /Bảng quyết toán/);
  assert.match(html, /&lt;Đã kiểm tra&gt;/);
  assert.equal((await json(outsider, "GET", printPath)).response.status, 404);
  const notice = (await json(rental.tenantToken, "GET", "/api/v1/notifications")).body.data.find((row) => row.loai_thong_bao === "THANH_LY_HOP_DONG");
  assert.ok(notice);
  assert.equal((await json(rental.tenantToken, "PATCH", `/api/v1/notifications/${notice.ma_thong_bao}/read`)).response.status, 200);
  assert.equal((await json(rental.tenantToken, "GET", "/api/auth/profile")).body.data.settledReadOnly, true);
  assert.equal(code(await json(rental.tenantToken, "POST", "/api/v1/requests", {})), "SETTLED_TENANT_READ_ONLY");
  assert.equal(code(await json(rental.tenantToken, "POST", "/api/v1/incidents", {})), "SETTLED_TENANT_READ_ONLY");
  assert.equal(code(await json(rental.tenantToken, "GET", "/api/hop-dong")), "SETTLED_TENANT_READ_ONLY");
  const records = (await json(rental.tenantToken, "GET", "/api/v1/me/move-out-settlements")).body.data;
  assert.equal(records[0].report.ma_bien_ban, task.ma_bien_ban);
  const billId = records[0].bills[0].ma_thanh_toan;
  const regular = await ThanhToan.create({ ma_hop_dong: rental.contract.ma_hop_dong, thang: 11, nam: 2026,
    loai_thanh_toan: "DINH_KY", tong_phai_tra: 10000, tong_da_thanh_toan: 0, so_tien_con_no: 10000, trang_thai: "CHUA_THANH_TOAN" });
  await ChiTietThanhToan.create({ ma_thanh_toan: regular.ma_thanh_toan, loai_khoan: "TIEN_PHONG", so_tien: 10000, dien_giai: "Fixture A2" });
  assert.equal(code(await json(rental.tenantToken, "POST", `/api/v1/me/bills/${regular.ma_thanh_toan}/evidence`, {})), "SETTLED_TENANT_READ_ONLY");
  assert.equal(code(await json(rental.tenantToken, "POST", `/api/v1/me/bills/${randomUUID()}/evidence`, {})), "SETTLED_TENANT_READ_ONLY");
  const proof = new FormData();
  proof.set("amount", "15000");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  proof.set("file", new Blob([png], { type: "image/png" }), "proof.png");
  const submitted = await request(`/api/v1/me/bills/${billId}/evidence`, {
    method: "POST", headers: { Authorization: `Bearer ${rental.tenantToken}`, "Idempotency-Key": randomUUID() }, body: proof,
  });
  assert.equal(submitted.response.status, 201, JSON.stringify(submitted.body));
  const confirmation = await json(owner, "POST", `/api/khoan-phai-thu/payment/${submitted.body.data.ma_giao_dich}/confirm`, {});
  assert.equal(confirmation.response.status, 200, JSON.stringify(confirmation.body));
  const bill = await ThanhToan.findByPk(billId);
  assert.equal(Number(bill.tong_phai_tra), Number(bill.tong_da_thanh_toan) + Number(bill.so_tien_con_no));
  assert.equal(Number(bill.tong_da_thanh_toan), 15000);
  assert.equal(code(await json(owner, "PATCH", lockPath(rental), { status: "DA_KHOA", confirmed: true })), "ACCOUNT_LOCK_CONFIRMATION_REQUIRED");
  const initialNotice = (await json(owner, "GET", "/api/v1/notifications")).body.data.find((row) => row.loai_thong_bao === "CAN_KHOA_TAI_KHOAN");
  assert.match(initialNotice.target.route, new RegExp(task.ma_bien_ban));
  const scheduledAfter = new Date(task.ngay_nhac_tiep) - now;
  assert.ok(Math.abs(scheduledAfter - 3 * 86400000) <= 5000);
  await json(owner, "PATCH", `/api/v1/notifications/${initialNotice.ma_thong_bao}/read`);
  const first = new Date(task.ngay_nhac_tiep);
  await Promise.all([remind(first), remind(first)]);
  await task.reload();
  assert.equal(task.lan_nhac, 1);
  assert.equal(task.ngay_nhac_tiep - first, 7 * 86400000);
  assert.equal(await ThongBao.count({ where: { loai_thong_bao: "CAN_KHOA_TAI_KHOAN", ma_tai_khoan: actorId } }), 2);
  AuditLog.addHook("beforeCreate", "phase2-rollback", (entry) => {
    if (entry.action === "ACCOUNT_LOCKED") throw new Error("phase2 injected audit failure");
  });
  try {
    const { updateStatus } = require("../src/services/tenantAccount.service");
    await assert.rejects(updateStatus(task.ma_tai_khoan, "DA_KHOA", actorId, { confirmed: true, reason }), /injected audit failure/);
  } finally { AuditLog.removeHook("beforeCreate", "phase2-rollback"); }
  assert.equal((await task.reload()).trang_thai, "CHO_XAC_NHAN");
  assert.equal((await TaiKhoan.findByPk(task.ma_tai_khoan)).trang_thai, "HOAT_DONG");
  assert.equal((await json(owner, "PATCH", lockPath(rental), { status: "DA_KHOA", confirmed: true, reason })).response.status, 200);
  assert.equal((await task.reload()).trang_thai, "DA_KHOA");
  assert.equal(await ThongBao.count({ where: { loai_thong_bao: "CAN_KHOA_TAI_KHOAN", ma_tai_khoan: actorId, da_an: false } }), 0);
  assert.equal((await AuditLog.findOne({ where: { action: "ACCOUNT_LOCKED", entity_id: task.ma_tai_khoan } })).reason, reason);
  assert.equal((await json(rental.tenantToken, "GET", "/api/v1/notifications")).response.status, 401);
  for (const [method, route] of [
    ["GET", "/api/v1/me/move-out-settlements"], ["POST", "/api/v1/requests"], ["GET", "/api/auth/profile"],
  ]) assert.equal((await json(rental.tenantToken, method, route, method === "POST" ? {} : undefined)).response.status, 401);
  const reportSql = fs.readFileSync(path.join(__dirname, "../../docs/account-lock-legacy-report.sql"), "utf8");
  const sequelize = require("../src/config/database");
  const [[debt]] = await sequelize.query(reportSql);
  assert.deepEqual({ ...debt }, { affected_accounts: 1, incomplete_records: 0, pending_refunds: 0, pending_debts: 1 });
  await createOtherContract(owner, rental);
  assert.equal((await json(owner, "PATCH", lockPath(rental), { status: "HOAT_DONG" })).response.status, 200);
  assert.equal((await json(rental.tenantToken, "GET", "/api/auth/profile")).response.status, 401);
  const newToken = await login({ username: rental.unique.phone, password: integration.newAccountPassword });
  assert.equal((await json(newToken, "GET", "/api/auth/profile")).response.status, 200);
});

test("D16 counts incomplete and refundable legacy settlements once per locked account", async () => {
  const owner = await login(integration.landlord);
  const actor = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  const oldIncomplete = await createFreshRental(owner, "D16 incomplete and refund");
  const oldComplete = await createFreshRental(owner, "D16 complete control");
  const date = businessDate();
  for (const [rental, incomplete] of [[oldIncomplete, true], [oldComplete, false]]) {
    await HopDong.update({ trang_thai: "DA_THANH_LY", ngay_thanh_ly: date }, { where: { ma_hop_dong: rental.contract.ma_hop_dong } });
    await BienBanTraPhong.create({ ma_hop_dong: rental.contract.ma_hop_dong, ngay_kiem_tra: date,
      ngay_quyet_toan: incomplete ? null : date, tinh_trang_phong: "Fixture D16", tong_khoan_khau_tru: 0,
      so_tien_coc_duoc_hoan: incomplete ? 300000 : 0, nguoi_lap_id: actor.ma_tai_khoan, la_du_lieu_legacy: true });
  }
  const settlement = await json(oldIncomplete.tenantToken, "GET", "/api/v1/me/move-out-settlements");
  assert.equal(settlement.response.status, 200);
  assert.equal(settlement.body.data.length, 1);
  assert.equal(Number(settlement.body.data[0].report.so_tien_coc_duoc_hoan), 300000);
  assert.equal(Number(settlement.body.data[0].deposit.so_tien_da_hoan), 0);
  assert.notEqual(settlement.body.data[0].report.ma_hop_dong, oldComplete.contract.ma_hop_dong);
  await TaiKhoan.update({ trang_thai: "DA_KHOA" }, { where: {
    ma_tai_khoan: [oldIncomplete.account.ma_tai_khoan, oldComplete.account.ma_tai_khoan],
  } });
  const [[totals]] = await require("../src/config/database").query(fs.readFileSync(path.join(__dirname, "../../docs/account-lock-legacy-report.sql"), "utf8"));
  assert.deepEqual({ ...totals }, { affected_accounts: 1, incomplete_records: 1, pending_refunds: 1, pending_debts: 0 });
});

test("Phase 2 another active contract suppresses the task and cancels an existing task", async () => {
  const { owner, rental } = await fixture("phase2-active");
  await createOtherContract(owner, rental);
  const date = businessDate();
  const first = await approved(rental, date);
  assert.equal((await json(owner, "POST", `/api/v1/move-outs/requests/${first.ma_yeu_cau}/start-today`, { reason })).response.status, 200);
  assert.equal((await json(owner, "POST", settlePath(rental), payload)).response.status, 200);
  assert.equal(await TacVuKhoaTaiKhoan.findByPk(rental.account.ma_tai_khoan), null);
  assert.equal((await json(rental.tenantToken, "GET", "/api/hop-dong")).response.status, 200);
  const next = await createFreshRental(owner, "phase2-cancel");
  const last = await approved(next, date);
  await json(owner, "POST", `/api/v1/move-outs/requests/${last.ma_yeu_cau}/start-today`, { reason });
  assert.equal((await json(owner, "POST", settlePath(next), payload)).response.status, 200);
  await createOtherContract(owner, next);
  const task = await TacVuKhoaTaiKhoan.findByPk(next.account.ma_tai_khoan);
  assert.equal(task.trang_thai, "DA_HUY");
  assert.equal(task.ngay_nhac_tiep, null);
  assert.equal((await json(next.tenantToken, "GET", "/api/hop-dong")).response.status, 200);
});
