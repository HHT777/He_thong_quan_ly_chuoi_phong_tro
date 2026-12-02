const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const jwt = require("jsonwebtoken");
const { TaiKhoan, ChuTro, SuCo, HopDong, KhoanChi, ChiPhiSuCoKhachThue, ThanhToan, TienCoc, KhoanThu, ThongBao, AuditLog } = require("../src/models");
const { integration, login, headers, request, createFreshRental } = require("./helpers/integration-api");
const { update } = require("../src/services/incident.service");

test("FIX-03 completion writes the correct ledger exactly once and rolls back failures", async (t) => {
  const token = await login(integration.landlord);
  const rental = await createFreshRental(token, "fix03-finance");
  const owner = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  const contractId = rental.contract.ma_hop_dong;
  const roomId = rental.room.ma_phong;
  const actor = { ma_tai_khoan: owner.ma_tai_khoan, vai_tro: "CHU_TRO" };
  const send = (method, path, body, bearer = token) => request(path, {
    method, headers: headers(bearer), ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const complete = { status: "DA_XU_LY", responsible: "CHU_TRO", cost: 30000, note: "Đã sửa", replacement: "Van" };
  const tenantPaid = { ...complete, cost: 65000, responsible: "KHACH_THUE", responsibleTenantId: rental.tenant.ma_khach_thue, responsibilityBasis: "Biên bản kiểm tra" };
  const base = "/api/v1/incidents/";
  const fixture = (status = "DANG_XU_LY") => SuCo.create({
    ma_nguoi_gui: owner.ma_tai_khoan, ma_phong: roomId, loai_su_co: "NUOC", muc_do_uu_tien: "CAO",
    mo_ta: "Báo cáo test " + randomUUID(), trang_thai: status, ngay_gui: new Date("2026-11-01T00:00:00Z"),
  });
  const ledger = async () => ({
    bills: (await ThanhToan.findAll({ where: { ma_hop_dong: contractId }, order: [["thang", "ASC"]], raw: true })),
    deposit: (await TienCoc.findOne({ where: { ma_hop_dong: contractId }, raw: true })),
    receipts: await KhoanThu.count({ where: { ma_can: rental.building.ma_can } }),
  });
  const state = async (id) => ({
    status: (await SuCo.findByPk(id)).trang_thai,
    expenses: await KhoanChi.count({ where: { ma_su_co: id } }),
    pending: await ChiPhiSuCoKhachThue.count({ where: { ma_su_co: id } }),
    completionNotices: await ThongBao.count({ where: { ma_su_co: id, loai_thong_bao: "KET_QUA_SU_CO" } }),
    audit: await AuditLog.count({ where: { entity_type: "SuCo", entity_id: id, action: "INCIDENT_COMPLETED" } }),
  });
  for (const thang of [9, 10]) await ThanhToan.create({
    ma_hop_dong: contractId, nam: 2026, thang, loai_thanh_toan: "DINH_KY",
    tong_phai_tra: 1000000, tong_da_thanh_toan: 0, so_tien_con_no: 1000000, trang_thai: "CHUA_THANH_TOAN",
  });
  const before = await ledger();

  const open = await fixture();
  const id = open.ma_su_co;
  for (const invalid of [{ cost: -1 }, { cost: null }, { cost: "một trăm" }, { cost: "1.001" }, { note: "   " }, { responsible: "KHAC" }]) {
    assert.equal((await send("PATCH", base + id, { ...complete, ...invalid })).response.status, 422);
  }
  const second = await TaiKhoan.create({
    ten_dang_nhap: ("f03" + Date.now()).slice(0, 15), mat_khau: "FIX03FixtureOnly!", vai_tro: "CHU_TRO",
    trang_thai: "HOAT_DONG", bat_buoc_doi_mat_khau: false,
  });
  await ChuTro.create({ ma_tai_khoan: second.ma_tai_khoan, ho_ten: "FIX-03 B", so_dien_thoai: "0000000000" });
  const foreignToken = jwt.sign({ ma_tai_khoan: second.ma_tai_khoan, vai_tro: "CHU_TRO" }, process.env.JWT_SECRET, { expiresIn: "1h" });
  assert.equal((await send("PATCH", base + id, complete, foreignToken)).response.status, 404);
  const race = await Promise.all([send("PATCH", base + id, complete), send("PATCH", base + id, complete)]);
  assert.deepEqual(race.map((result) => result.response.status).sort(), [200, 409]);
  assert.equal((await send("PATCH", base + id, complete)).response.status, 409);
  assert.deepEqual(await state(id), { status: "DA_XU_LY", expenses: 1, pending: 0, completionNotices: 1, audit: 1 });
  const audit = await AuditLog.findOne({ where: { entity_id: id, action: "INCIDENT_COMPLETED" } });
  assert.equal(audit.actor_id, owner.ma_tai_khoan);
  assert.ok(audit.after_json.completedAt);
  const item = await KhoanChi.findOne({ where: { ma_su_co: id } });
  assert.equal(Number(item.so_tien), 30000);
  assert.equal(item.ma_can, rental.building.ma_can);
  const url = "/api/management/thu-chi/" + item.ma_khoan_chi;
  assert.equal((await send("PUT", url, { so_tien: 1 })).body.code, "INCIDENT_EXPENSE_LOCKED");
  assert.equal((await send("DELETE", url, { reason: "Sai" })).body.code, "INCIDENT_EXPENSE_LOCKED");
  assert.equal((await send("DELETE", url, { reason: "Sai" }, foreignToken)).response.status, 404);
  assert.equal(Number((await item.reload()).so_tien), 30000);
  assert.equal(item.trang_thai, "HIEU_LUC");

  const zero = (await fixture()).ma_su_co;
  assert.equal((await send("PATCH", base + zero, { ...complete, cost: 0, responsible: "KHACH_THUE" })).response.status, 200);
  assert.deepEqual(await state(zero), { status: "DA_XU_LY", expenses: 0, pending: 0, completionNotices: 1, audit: 1 });
  const paid = (await fixture()).ma_su_co;
  assert.equal((await send("PATCH", base + paid, tenantPaid)).response.status, 200);
  assert.deepEqual(await state(paid), { status: "DA_XU_LY", expenses: 0, pending: 1, completionNotices: 1, audit: 1 });
  const pending = await ChiPhiSuCoKhachThue.findOne({ where: { ma_su_co: paid } });
  assert.equal(Number(pending.so_tien), 65000);
  assert.equal(pending.ma_hop_dong, contractId);
  assert.equal(pending.trang_thai, "CHO_KHAU_TRU");
  assert.equal((await HopDong.findByPk(contractId)).ma_khach_thue, rental.tenant.ma_khach_thue);
  assert.deepEqual(await ledger(), before);

  const waiting = await fixture("CHO_TIEP_NHAN");
  assert.equal((await send("PATCH", base + waiting.ma_su_co, complete)).response.status, 409);
  assert.equal((await send("DELETE", base + waiting.ma_su_co, { reason: "   " })).response.status, 422);
  assert.equal((await send("DELETE", base + waiting.ma_su_co, { reason: "Báo trùng" })).response.status, 200);
  assert.equal((await send("PATCH", base + waiting.ma_su_co, complete)).response.status, 404);
  const deleted = await waiting.reload();
  assert.equal(deleted.da_xoa, true);
  assert.equal(deleted.ly_do_xoa, "Báo trùng");
  assert.ok(deleted.ngay_xoa);

  const faults = [
    [KhoanChi, "create", complete],
    [ChiPhiSuCoKhachThue, "create", tenantPaid],
    [SuCo.prototype, "update", complete],
  ];
  for (const [target, method, payload] of faults) {
    const failing = (await fixture()).ma_su_co;
    const original = await state(failing);
    const mock = t.mock.method(target, method, async () => { throw Error("FIX03 injected write failure"); });
    try {
      await assert.rejects(update(failing, payload, actor), /FIX03 injected write failure/);
    } finally { mock.mock.restore(); }
    assert.deepEqual(await state(failing), original);
    assert.deepEqual(await ledger(), before);
  }
});
