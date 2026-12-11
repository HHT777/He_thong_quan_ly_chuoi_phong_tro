const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");
const { approvedTestTarget } = require("../src/config/testDatabaseSafety");
const { integration, request, headers, login, createFreshRental } = require("./helpers/integration-api");
const { YeuCau, YeuCauTraPhong, DeNghiHuyTraPhong, AuditLog, ThongBao, HopDong, PhongTro, TaiKhoan, ChuTro } = require("../src/models");
const { processDueMoveOuts } = require("../src/services/moveOutRequest.service");
const { businessDate, addBusinessDays } = require("../src/utils/businessDate.util");
const reason = "Khách thuê thay đổi kế hoạch chuyển phòng.";
const call = (token, method, path, body) => request(path, {
  method, headers: headers(token), body: body === undefined ? undefined : JSON.stringify(body),
});
const code = (result) => result.body.error?.code || result.body.code;
const tenantPath = (id, action) => `/api/v1/me/move-out-requests/${id}/${action}`;
const ownerPath = "/api/v1/move-outs/cancellation-proposals";
const startPath = (id) => `/api/v1/move-outs/requests/${id}/start-today`;

async function seedRequest(rental, status, day = businessDate()) {
  const row = await YeuCau.create({
    ma_khach_thue: rental.tenant.ma_khach_thue, loai_yeu_cau: "TRA_PHONG", trang_thai: status, noi_dung: reason,
  });
  await YeuCauTraPhong.create({ ma_yeu_cau: row.ma_yeu_cau, ma_hop_dong: rental.contract.ma_hop_dong, ngay_tra_du_kien: day, ngay_tra_da_duyet: day });
  return row;
}

async function resubmit(rental) {
  const result = await call(rental.tenantToken, "POST", "/api/v1/requests", {
    type: "TRA_PHONG", contractId: rental.contract.ma_hop_dong, content: reason,
    expectedMoveOutDate: addBusinessDays(businessDate(), 30),
  });
  assert.equal(result.response.status, 201, JSON.stringify(result.body));
  return result.body.data.ma_yeu_cau;
}

test("031 runs up/down idempotently, constrains open proposals, and preserves existing history", async () => {
  const target = approvedTestTarget(process.env, process.env.DB_NAME);
  const db = await mysql.createConnection({ ...target, user: process.env.DB_USER, password: process.env.DB_PASSWORD, multipleStatements: true });
  const read = (file) => fs.readFileSync(path.join(__dirname, "../migrations", file), "utf8");
  const name = "031_move_out_cancellation.sql";
  const up = read(name), down = read(`rollback/${name}`);
  const exists = async () => (await db.query("SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='DeNghiHuyTraPhong'"))[0][0].n;
  try {
    await db.query(up); await db.query(up);
    assert.equal(Number(await exists()), 1);
    await db.query(down); await db.query(down);
    assert.equal(Number(await exists()), 0);
    await db.query(up);
    const [indexes] = await db.query("SELECT COLUMN_NAME, NON_UNIQUE FROM information_schema.statistics WHERE table_schema=DATABASE() AND INDEX_NAME='uq_DeNghiHuyTraPhong_open' ORDER BY SEQ_IN_INDEX");
    assert.deepEqual(indexes.map((row) => [row.COLUMN_NAME, row.NON_UNIQUE]), [["maYeuCau", 0], ["dangMo", 0]]);
    const [[fixture]] = await db.query("SELECT maYeuCau FROM YeuCauTraPhong LIMIT 1");
    await DeNghiHuyTraPhong.create({ ma_yeu_cau: fixture.maYeuCau, ly_do_de_nghi: reason });
    await assert.rejects(DeNghiHuyTraPhong.create({ ma_yeu_cau: fixture.maYeuCau, ly_do_de_nghi: reason }), { name: "SequelizeUniqueConstraintError" });
    assert.match(JSON.stringify((await db.query(down))[0]), /Rollback blocked: move-out cancellation history exists/);
    assert.equal(Number(await exists()), 1);
  } finally {
    if (!Number(await exists())) await db.query(up);
    await db.end();
  }
});

test("D34 withdrawal, approval, rejection and cancellation-start races use real API and MySQL", async () => {
  const owner = await login(integration.landlord);
  const actor = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  const username = `o${randomUUID().slice(0, 10)}`;
  const password = "SeparateOwner42";
  const account = await TaiKhoan.create({ ten_dang_nhap: username, mat_khau: password, vai_tro: "CHU_TRO" });
  await ChuTro.create({ ma_tai_khoan: account.ma_tai_khoan, ho_ten: username, so_dien_thoai: "0900123407" });
  const outsider = await login({ username, password });
  const tenantA = await createFreshRental(owner, "D34 withdrawal");
  const tenantB = await createFreshRental(owner, "D34 approval");
  const pending = await seedRequest(tenantA, "CHO_XU_LY");
  const pendingId = pending.ma_yeu_cau;
  const withdraw = (token) => call(token, "POST", tenantPath(pendingId, "withdraw"), { reason });
  assert.equal((await withdraw(tenantB.tenantToken)).response.status, 404);
  const [withdrawn] = await Promise.all([withdraw(tenantA.tenantToken), processDueMoveOuts({ actorId: actor.ma_tai_khoan })]);
  assert.equal(withdrawn.response.status, 200, JSON.stringify(withdrawn.body));
  assert.equal((await pending.reload()).trang_thai, "DA_RUT");
  assert.ok(await YeuCauTraPhong.findByPk(pendingId));
  assert.equal(await AuditLog.count({ where: { action: "MOVE_OUT_REQUEST_WITHDRAWN", entity_id: pendingId } }), 1);
  assert.equal(await ThongBao.count({ where: { khoa_su_kien: `RUT_YEU_CAU_TRA_PHONG:${pendingId}`, ma_tai_khoan: actor.ma_tai_khoan } }), 1);
  assert.equal(code(await withdraw(tenantA.tenantToken)), "MOVE_OUT_WITHDRAWAL_NOT_PENDING");
  assert.ok(await resubmit(tenantA));

  const approved = await seedRequest(tenantB, "DA_PHE_DUYET", addBusinessDays(businessDate(), 2));
  const id = approved.ma_yeu_cau;
  const propose = (note) => call(tenantB.tenantToken, "POST", tenantPath(id, "cancellation-proposals"), { reason: note });
  assert.equal(code(await call(tenantB.tenantToken, "POST", tenantPath(id, "withdraw"), {})), "MOVE_OUT_USE_CANCELLATION_PROPOSAL");
  assert.equal(code(await propose("ngắn")), "INVALID_CANCELLATION_REASON");
  const simultaneous = await Promise.all([propose(reason), propose(reason)]);
  assert.deepEqual(simultaneous.map((r) => r.response.status).sort(), [201, 409]);
  assert.equal(code(simultaneous.find((r) => r.response.status === 409)), "MOVE_OUT_CANCELLATION_ALREADY_OPEN");
  const proposal = simultaneous.find((r) => r.response.status === 201).body.data;
  const decide = (token, decision, note) => call(token, "PATCH", `${ownerPath}/${proposal.id}`, { decision, reason: note });
  assert.deepEqual((await call(outsider, "GET", ownerPath)).body.data, []);
  assert.equal((await decide(outsider, "approve")).response.status, 404);
  assert.equal(code(await decide(owner, "reject")), "INVALID_CANCELLATION_REASON");
  const approvedResult = await decide(owner, "approve", reason);
  assert.equal(approvedResult.response.status, 200, JSON.stringify(approvedResult.body));
  assert.equal((await approved.reload()).trang_thai, "DA_RUT");
  assert.equal((await HopDong.findByPk(tenantB.contract.ma_hop_dong)).trang_thai, "DANG_HIEU_LUC");
  assert.equal((await PhongTro.findByPk(tenantB.room.ma_phong)).trang_thai, "DANG_THUE");
  await processDueMoveOuts({ now: new Date(`${addBusinessDays(businessDate(), 3)}T12:00:00Z`), actorId: actor.ma_tai_khoan });
  assert.equal((await PhongTro.findByPk(tenantB.room.ma_phong)).trang_thai, "DANG_THUE");
  assert.ok(await resubmit(tenantB));

  const rejectedTenant = await createFreshRental(owner, "D34 rejection");
  const rejected = await seedRequest(rejectedTenant, "DA_PHE_DUYET");
  const rejectedId = rejected.ma_yeu_cau;
  const pendingProposal = (await call(rejectedTenant.tenantToken, "POST", tenantPath(rejectedId, "cancellation-proposals"), { reason })).body.data;
  assert.equal((await call(owner, "PATCH", `${ownerPath}/${pendingProposal.id}`, { decision: "reject", reason })).response.status, 200);
  assert.equal((await rejected.reload()).trang_thai, "DA_PHE_DUYET");
  await processDueMoveOuts({ actorId: actor.ma_tai_khoan });
  assert.equal((await PhongTro.findByPk(rejectedTenant.room.ma_phong)).trang_thai, "DANG_XU_LY_TRA_PHONG");
  assert.equal(code(await call(rejectedTenant.tenantToken, "POST", tenantPath(rejectedId, "cancellation-proposals"), { reason })), "MOVE_OUT_CANCELLATION_TOO_LATE");
  assert.equal(code(await call(owner, "PATCH", `${ownerPath}/${pendingProposal.id}`, { decision: "approve" })), "MOVE_OUT_CANCELLATION_TOO_LATE");

  const racing = await createFreshRental(owner, "D34 start race");
  const requestRow = await seedRequest(racing, "DA_PHE_DUYET", addBusinessDays(businessDate(), 2));
  const raceId = requestRow.ma_yeu_cau;
  const opened = (await call(racing.tenantToken, "POST", tenantPath(raceId, "cancellation-proposals"), { reason })).body.data;
  const [decision, start] = await Promise.all([
    call(owner, "PATCH", `${ownerPath}/${opened.id}`, { decision: "approve" }),
    call(owner, "POST", startPath(raceId), { reason }),
  ]);
  assert.deepEqual([decision.response.status, start.response.status].sort(), [200, 409]);
  const won = decision.response.status === 200;
  assert.equal(code(won ? start : decision), won ? "MOVE_OUT_REQUEST_CANCELLED" : "MOVE_OUT_CANCELLATION_TOO_LATE");
  assert.equal((await requestRow.reload()).trang_thai, won ? "DA_RUT" : "DA_PHE_DUYET");
  assert.equal((await DeNghiHuyTraPhong.findByPk(opened.id)).trang_thai, won ? "DA_PHE_DUYET" : "HET_HIEU_LUC");
  assert.equal((await PhongTro.findByPk(racing.room.ma_phong)).trang_thai, won ? "DANG_THUE" : "DANG_XU_LY_TRA_PHONG");
  assert.equal(await ThongBao.count({ where: { khoa_su_kien: `KET_QUA_HUY_TRA_PHONG:${opened.id}` } }), 2);
  assert.equal(await AuditLog.count({ where: { action: "MOVE_OUT_DUE_STARTED", entity_id: raceId } }), won ? 0 : 1);
});

test("D34 audit failure rolls back decision, request and notices", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "D34 rollback");
  const approved = await seedRequest(rental, "DA_PHE_DUYET");
  const result = await call(rental.tenantToken, "POST", tenantPath(approved.ma_yeu_cau, "cancellation-proposals"), { reason });
  assert.equal(result.response.status, 201, JSON.stringify(result.body));
  const id = result.body.data.id;
  const account = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  const { decide } = require("../src/services/moveOutCancellation.service");
  AuditLog.addHook("beforeCreate", "phase4-cancel-rollback", (entry) => {
    if (entry.action === "MOVE_OUT_CANCELLATION_APPROVED") throw new Error("D34 audit injected failure");
  });
  try {
    await assert.rejects(decide({ vai_tro: "CHU_TRO", ma_tai_khoan: account.ma_tai_khoan }, id, { decision: "approve" }), /injected failure/);
  } finally { AuditLog.removeHook("beforeCreate", "phase4-cancel-rollback"); }
  assert.equal((await approved.reload()).trang_thai, "DA_PHE_DUYET");
  assert.equal((await DeNghiHuyTraPhong.findByPk(id)).trang_thai, "CHO_XU_LY");
  assert.equal(await ThongBao.count({ where: { khoa_su_kien: `KET_QUA_HUY_TRA_PHONG:${id}` } }), 0);
  await HopDong.update({ trang_thai: "DA_THANH_LY", ngay_thanh_ly: businessDate() }, { where: { ma_hop_dong: rental.contract.ma_hop_dong } });
  assert.equal(code(await call(rental.tenantToken, "POST", tenantPath(approved.ma_yeu_cau, "withdraw"), {})), "SETTLED_TENANT_READ_ONLY");
  assert.equal(code(await call(rental.tenantToken, "POST", tenantPath(approved.ma_yeu_cau, "cancellation-proposals"), { reason })), "SETTLED_TENANT_READ_ONLY");
});
