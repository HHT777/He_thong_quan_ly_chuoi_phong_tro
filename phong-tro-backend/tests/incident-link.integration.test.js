const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { TaiKhoan, ChuTro, SuCo, AuditLog, KhoanChi, ChiPhiSuCoKhachThue } = require("../src/models");
const { integration, request, headers, login, createFreshRental } = require("./helpers/integration-api");

test("FIX-01 landlord receives tenant incident without losing the submitted classification", async () => {
  const ownerToken = await login(integration.landlord);
  const accountB = await TaiKhoan.create({ ten_dang_nhap: `fix01b${Date.now()}`.slice(0, 15), mat_khau: await bcrypt.hash("fix01-owner-test1", 10), vai_tro: "CHU_TRO", trang_thai: "HOAT_DONG", bat_buoc_doi_mat_khau: false });
  await ChuTro.create({ ma_tai_khoan: accountB.ma_tai_khoan, ho_ten: "FIX-01 owner B", so_dien_thoai: "0987654320" });
  const otherToken = jwt.sign({ ma_tai_khoan: accountB.ma_tai_khoan, ten_dang_nhap: accountB.ten_dang_nhap, vai_tro: "CHU_TRO" }, process.env.JWT_SECRET, { expiresIn: "1h" });
  const call = (token, method, path, body) => request(`/api/v1${path}`, { method, headers: headers(token), ...(body ? { body: JSON.stringify(body) } : {}) });
  try {
    const rental = await createFreshRental(ownerToken, "fix01-owner");
    const body = { contractId: rental.contract.ma_hop_dong, type: "DIEN", priority: "THAP", description: "Ổ điện hỏng" };
    const countBefore = await SuCo.count();
    assert.equal((await call(ownerToken, "POST", "/incidents", body)).response.status, 403);
    assert.equal(await SuCo.count(), countBefore);
    const sent = await call(rental.tenantToken, "POST", "/incidents", body);
    assert.equal(sent.response.status, 201, JSON.stringify(sent.body));
    const id = sent.body.data.id;
    const sender = (await SuCo.findByPk(id)).ma_nguoi_gui;
    assert.equal((await call(rental.tenantToken, "PATCH", `/incidents/${id}`, { type: "THIET_BI", priority: "CAO", description: body.description })).response.status, 200);
    assert.equal((await call(otherToken, "GET", `/incidents/${id}`)).response.status, 404);
    assert.equal((await call(otherToken, "PATCH", `/incidents/${id}`, { status: "DANG_XU_LY" })).response.status, 404);
    assert.equal((await call(ownerToken, "PATCH", `/incidents/${id}`, { status: "DANG_XU_LY", description: "changed" })).response.status, 400);
    const received = await call(ownerToken, "PATCH", `/incidents/${id}`, { status: "DANG_XU_LY", type: "NUOC", priority: "KHAN_CAP" });
    assert.equal(received.response.status, 200, JSON.stringify(received.body));
    const stored = await SuCo.findByPk(id);
    assert.ok(stored.nguoi_tiep_nhan_id);
    assert.ok(stored.ngay_tiep_nhan instanceof Date);
    assert.equal((await call(ownerToken, "PATCH", `/incidents/${id}`, { status: "DANG_XU_LY" })).response.status, 409);
    const detail = await call(ownerToken, "GET", `/incidents/${id}`);
    assert.equal(detail.response.status, 200);
    assert.equal(detail.body.data.originalType, "DIEN");
    assert.equal(detail.body.data.originalPriority, "THAP");
    assert.equal(detail.body.data.loai_su_co, "NUOC");
    assert.equal(detail.body.data.muc_do_uu_tien, "KHAN_CAP");
    assert.equal(detail.body.data.mo_ta, body.description);
    assert.equal(Object.hasOwn(detail.body.data, "hinh_anh_url"), false);
    assert.ok(detail.body.data.senderName);
    assert.ok(detail.body.data.roomName);
    const history = await AuditLog.findAll({ where: { entity_type: "SuCo", entity_id: id }, order: [["id", "ASC"]] });
    assert.deepEqual(history.map((row) => row.action), ["INCIDENT_CREATED", "INCIDENT_EDITED", "INCIDENT_RECEIVED"]);
    assert.deepEqual(history[0].after_json, { status: "CHO_TIEP_NHAN", type: "DIEN", priority: "THAP" });
    assert.deepEqual(history[1].before_json, { type: "DIEN", priority: "THAP" });
    assert.deepEqual(history[1].after_json, { status: "CHO_TIEP_NHAN", type: "THIET_BI", priority: "CAO" });
    assert.deepEqual(history[2].before_json, { type: "THIET_BI", priority: "CAO" });
    assert.equal(history[2].after_json.type, "NUOC");
    assert.equal(history[2].after_json.priority, "KHAN_CAP");
    assert.deepEqual(history.map((row) => row.actor_id), [sender, sender, stored.nguoi_tiep_nhan_id]);
    assert.ok(history.every((row) => row.created_at instanceof Date));
    assert.equal((await call(ownerToken, "DELETE", `/incidents/${id}`, { reason: "Báo trùng" })).response.status, 409);
    assert.equal((await call(ownerToken, "PATCH", `/incidents/${id}`, { status: "DA_XU_LY", responsible: "CHU_TRO", cost: 0, note: "Đã sửa xong" })).response.status, 200);
    assert.equal((await call(ownerToken, "PATCH", `/incidents/${id}`, { status: "DA_XU_LY", responsible: "CHU_TRO", cost: 0, note: "Lặp" })).response.status, 409);
    const tenantResult = await call(rental.tenantToken, "GET", `/incidents/${id}`);
    assert.equal(tenantResult.body.data.response, "Đã sửa xong");

    const rows = [];
    for (const [priority, day] of [["THAP", 1], ["KHAN_CAP", 3], ["TRUNG_BINH", 1], ["KHAN_CAP", 2], ["CAO", 1]]) {
      rows.push(await SuCo.create({
        ma_nguoi_gui: sender, ma_phong: stored.ma_phong, loai_su_co: "DIEN",
        mo_ta: "Fixture thứ tự FIX-01", muc_do_uu_tien: priority, trang_thai: "CHO_TIEP_NHAN",
        ngay_gui: new Date(Date.UTC(2026, 9, day)),
      }));
    }
    const list = await call(ownerToken, "GET", "/incidents");
    assert.equal(list.response.status, 200);
    const ids = new Set(rows.map((row) => row.ma_su_co));
    assert.deepEqual(list.body.data.filter((row) => ids.has(row.ma_su_co)).map((row) => row.ma_su_co), [3, 1, 4, 2, 0].map((i) => rows[i].ma_su_co));
    const removed = rows[0].ma_su_co;
    assert.equal((await call(ownerToken, "DELETE", `/incidents/${removed}`, { reason: "" })).response.status, 422);
    assert.equal((await call(ownerToken, "DELETE", `/incidents/${removed}`, { reason: "Báo cáo thử trùng" })).response.status, 200);
    const deleted = await SuCo.findByPk(removed);
    assert.equal(deleted.da_xoa, true);
    assert.equal(deleted.nguoi_xoa_id, stored.nguoi_tiep_nhan_id);
    assert.ok(deleted.ngay_xoa instanceof Date);
    assert.equal(deleted.mo_ta, rows[0].mo_ta);
    assert.equal(await KhoanChi.count({ where: { ma_su_co: removed } }), 0);
    assert.equal(await ChiPhiSuCoKhachThue.count({ where: { ma_su_co: removed } }), 0);
    assert.equal((await call(ownerToken, "GET", "/incidents")).body.data.some((row) => row.ma_su_co === removed), false);
  } finally {
    await accountB.update({ trang_thai: "DA_KHOA" });
  }
});
