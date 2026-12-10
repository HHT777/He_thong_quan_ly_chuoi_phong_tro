const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { integration, request, headers, login, createFreshRental } = require("./helpers/integration-api");
const { TaiKhoan, ChuTro, PhongTro, HopDong, ChiSoDien, ThayDongHoDien, LichSuChinhSuaChiSoDien,
  ChiPhiNhaCungCap, KhoanChi, AuditLog, ThanhToan, ChiTietThanhToan } = require("../src/models");

const period = "2026-11";
const call = async (token, method, path, body, expected = 200, extra) => {
  const result = await request(path, { method, headers: headers(token, extra), body: body == null ? undefined : JSON.stringify(body) });
  assert.equal(result.response.status, expected, JSON.stringify(result.body));
  return result.body;
};

async function setup() {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "phase3b-electricity");
  const actor = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  const [one, two, three] = await Promise.all([rental.room, ...["2", "3"].map((label) => PhongTro.create({
    ma_can: rental.building.ma_can, so_phong: `KS-${label}`, dien_tich: 25, gia_thue: 3000000, so_nguoi_toi_da: 2, trang_thai: "TRONG",
  }))]);
  const make = (room, month, value, { pending = false, date, type = "DINH_KY" } = {}) => {
    const when = new Date(date || `2026-${month}-25T09:00:00Z`);
    return ChiSoDien.create({ ma_phong: room.ma_phong, nam: 2026, thang: Number(month), loai_chi_so: type,
      khoa_nghiep_vu: type === "DINH_KY" ? `DINH_KY:2026-${month}` : randomUUID(), chi_so_moi: value,
      don_gia_ap_dung: 4000, trang_thai_xac_nhan: pending ? "CHO_XAC_NHAN" : "DA_XAC_NHAN",
      nguoi_ghi_nhan_id: actor.ma_tai_khoan, nguoi_xac_nhan_id: pending ? null : actor.ma_tai_khoan, ngay_ghi_nhan: when,
      ngay_xac_nhan: pending ? null : when, da_xoa: false });
  };
  await Promise.all([make(one, "10", 100), make(two, "10", 200), make(three, "10", 300)]);
  const close1 = await make(one, "11", 400);
  await make(two, "11", 260);
  const close3 = await make(three, "11", 600, { pending: true });
  await ThayDongHoDien.create({ ma_phong: two.ma_phong, nam: 2026, thang: 11, ngay_thay: "2026-11-14", chi_so_cuoi_cu: 350,
    chi_so_dau_moi: 10, ly_do: "Thay đồng hồ hỏng", nguoi_tao_id: actor.ma_tai_khoan });
  const base = `/api/v1/supplier-costs/${rental.building.ma_can}/${period}`;
  const report = `/api/v1/reports/cashflow?periodType=month&periodValue=${period}&buildingId=${rental.building.ma_can}`;
  return { owner, rental, actor, one, two, three, close1, close3, base, report, make };
}

test("3B suggests 700/1000 kWh from confirmed readings, replacement segments and an optional total meter", async () => {
  const { owner, rental, actor, one, two, three, close1, close3, base, report, make } = await setup();
  const read = async (value) => (await call(owner, "GET", `${base}/electricity-suggestion${value === undefined ? "" : `?totalMeterKwh=${value}`}`)).data;
  const initial = await read();
  assert.equal(initial.roomKwh, 700);
  assert.equal(initial.rooms.find((room) => room.roomId === three.ma_phong).status, "UNCONFIRMED");
  assert.deepEqual(initial.warnings, [{ code: "MISSING_READINGS", count: 1 }]);
  const confirm = await call(owner, "POST", `/api/v1/meter-readings/${close3.ma_chi_so}/confirmations`, {}, 200,
    { "If-Match": "fixture-1", "Idempotency-Key": randomUUID() });
  assert.ok(confirm.success);
  const before = await call(owner, "GET", report);
  const counts = () => Promise.all([ChiPhiNhaCungCap.count(), KhoanChi.count(), AuditLog.count()]);
  const originalCounts = await counts();
  const totals = await read(1100);
  assert.deepEqual([totals.roomKwh, totals.suggestedKwh, totals.commonKwh], [1000, 1100, 100]);
  assert.deepEqual(totals.warnings, []);
  const replacement = totals.rooms.find((room) => room.roomId === two.ma_phong);
  assert.deepEqual([replacement.kwh, replacement.oldMeterKwh, replacement.newMeterKwh, replacement.replaced], [400, 150, 250, true]);
  assert.deepEqual((await read(1300)).warnings, [{ code: "TOTAL_METER_VARIANCE" }]);
  assert.ok((await read(900)).warnings.some((row) => row.code === "NEGATIVE_COMMON_KWH"));
  assert.deepEqual(await counts(), originalCounts);
  assert.deepEqual((await call(owner, "GET", report)).data, before.data);

  const bill = await ThanhToan.create({ ma_hop_dong: rental.contract.ma_hop_dong, nam: 2026, thang: 12, da_gui: true, ngay_gui: new Date(),
    tong_phai_tra: 1200000, tong_da_thanh_toan: 0, so_tien_con_no: 1200000, trang_thai: "CHUA_THANH_TOAN" });
  await ChiTietThanhToan.create({ ma_thanh_toan: bill.ma_thanh_toan, loai_khoan: "TIEN_DIEN", so_tien: 1200000, dien_giai: "300 kWh × 4.000 đ/kWh" });
  await close1.update({ chi_so_moi: 410 });
  await LichSuChinhSuaChiSoDien.create({ ma_chi_so: close1.ma_chi_so, chi_so_cu: 400, chi_so_moi: 410, ly_do: "Kiểm tra lại công tơ", nguoi_sua_id: actor.ma_tai_khoan });
  const corrected = await read(1100);
  assert.equal(corrected.roomKwh, 1010);
  const row = corrected.rooms.find((item) => item.roomId === one.ma_phong);
  assert.deepEqual([row.kwh, row.edited, row.billedKwh, row.billedMismatch], [310, true, 300, true]);
  const payload = { nguon: "DONG_HO_TONG", luong: 1100, don_gia: 2800, so_tien: 3080000, trang_thai_tra: "DA_TRA", ngay_tra: "2026-11-20",
    electricitySuggestion: { fingerprint: corrected.fingerprint, totalMeterKwh: 1100 } };
  assert.equal((await call(owner, "POST", `${base}/DIEN`, { ...payload, luong: 1400 }, 422)).error.code, "ELECTRICITY_VARIANCE_NOTE_REQUIRED");
  const saved = (await call(owner, "POST", `${base}/DIEN`, payload, 201)).data;
  const audit = await AuditLog.findOne({ where: { entity_id: saved.ma_chi_phi, action: "SUPPLIER_COST_CREATED" } });
  const snapshot = audit.after_json.electricitySuggestion;
  assert.equal(snapshot.totalMeterKwh, 1100);
  assert.equal(snapshot.rooms.find((item) => item.roomId === two.ma_phong).kwh, 400);
  const after = (await call(owner, "GET", report)).data;
  assert.deepEqual([after.totalExpenses, after.accrual.expensesIncurred, after.utilityMargin[0].electricity.cost], [3080000, 3080000, 3080000]);
  const lock = `/api/v1/period-locks/${rental.building.ma_can}/${period}/lock`;
  await call(owner, "POST", lock, {});
  await read();
  assert.equal((await call(owner, "POST", `${base}/DIEN`, payload, 409)).error.code, "PERIOD_LOCKED");
  await call(rental.tenantToken, "GET", `${base}/electricity-suggestion`, null, 403);
  const other = await TaiKhoan.create({ ten_dang_nhap: "phase3bowner", mat_khau: "Fixture3BOwner", vai_tro: "CHU_TRO", trang_thai: "HOAT_DONG" });
  await ChuTro.create({ ma_tai_khoan: other.ma_tai_khoan, ho_ten: "Chủ căn khác", so_dien_thoai: "0987654301" });
  const outside = await login({ username: other.ten_dang_nhap, password: "Fixture3BOwner" });
  await call(outside, "GET", `${base}/electricity-suggestion`, null, 404);

  const boundaryRoom = await PhongTro.create({ ma_can: rental.building.ma_can, so_phong: "BIEN", dien_tich: 25,
    gia_thue: 3000000, so_nguoi_toi_da: 2, trang_thai: "TRONG" });
  await make(boundaryRoom, "10", 100, { type: "DAU_HOP_DONG" });
  await make(boundaryRoom, "11", 150, { type: "CHOT_TRA_PHONG", date: "2026-11-30T16:30:00Z" });
  await make(boundaryRoom, "11", 190, { type: "CHOT_TRA_PHONG", date: "2026-11-30T17:30:00Z" });
  assert.equal((await read()).rooms.find((item) => item.roomId === boundaryRoom.ma_phong).kwh, 50);
  const december = (await call(owner, "GET", base.replace(period, "2026-12") + "/electricity-suggestion")).data;
  assert.equal(december.rooms.find((item) => item.roomId === boundaryRoom.ma_phong).kwh, 40);
});
