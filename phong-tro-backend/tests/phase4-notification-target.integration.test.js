const { test } = require("node:test");
const assert = require("node:assert/strict");
const sequelize = require("../src/config/database");
const { assertOwned } = require("../src/services/ownership.service");
const notification = require("../src/services/notification.service");
const { TaiKhoan, ChuTro, HopDong, ThongBao, ThanhToan, GiaoDichThanhToan, ChiTietThanhToan } = require("../src/models");
const { integration, request, headers, login, createFreshRental } = require("./helpers/integration-api");

test("D35 scopes current bill, debt and payment targets and batches notification lookups", async () => {
  const owner = await login(integration.landlord);
  const actor = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  const outsideAccount = await TaiKhoan.create({ ten_dang_nhap: "d35owner", mat_khau: "DifferentOwner42", vai_tro: "CHU_TRO" });
  await ChuTro.create({ ma_tai_khoan: outsideAccount.ma_tai_khoan, ho_ten: "D35 owner B", so_dien_thoai: "0999999015" });
  const outsider = await login({ username: "d35owner", password: "DifferentOwner42" });
  const rental = await createFreshRental(owner, "D35 home");
  const otherTenant = await createFreshRental(owner, "D35 other tenant");
  const bill = await ThanhToan.create({
    ma_hop_dong: rental.contract.ma_hop_dong, nam: 2026, thang: 11, da_gui: true, ngay_gui: "2026-11-15T09:00:00Z",
    tong_phai_tra: 100000, tong_da_thanh_toan: 0, so_tien_con_no: 100000, trang_thai: "CHUA_THANH_TOAN",
  });
  const billId = bill.ma_thanh_toan;
  await ChiTietThanhToan.create({ ma_thanh_toan: billId, loai_khoan: "TIEN_PHONG", so_tien: 100000, dien_giai: "D35 fixture" });
  const payment = await GiaoDichThanhToan.create({ ma_thanh_toan: billId, so_tien: 10000, trang_thai_xac_nhan: "CHO_XAC_NHAN", thoi_diem_ghi_nhan: new Date() });
  const paymentId = payment.ma_giao_dich;
  const note = (accountId, type, key, content = "Thông báo đối chiếu D35") => ThongBao.create({ ma_tai_khoan: accountId, loai_thong_bao: type, khoa_su_kien: key, noi_dung: content });
  const details = async (token, row, status = 200) => {
    const result = await request(`/api/v1/notifications/${row.ma_thong_bao}`, { headers: headers(token) });
    assert.equal(result.response.status, status, JSON.stringify(result.body));
    return result.body.data;
  };
  const types = [
    ["PHIEU_THU", `PHIEU_THU:${billId}`, `/finance/bills?billId=${billId}`, `/tenant/finance?billId=${billId}`],
    ["CONG_NO", `CONG_NO:CONG_NO:${billId}:2026-11`, `/finance/debts?billId=${billId}`, `/tenant/finance?billId=${billId}`],
    ["THANH_TOAN", `PAYMENT_PENDING_LONG:${paymentId}`, `/finance/reconciliation?paymentId=${paymentId}`, `/tenant/finance?billId=${billId}&paymentId=${paymentId}`],
  ];
  let original;
  for (const [type, key, ownerRoute, tenantRoute] of types) {
    const own = await note(actor.ma_tai_khoan, type, key);
    if (type === "THANH_TOAN") original = own;
    assert.equal((await details(owner, own)).target.route, ownerRoute);
    const recipient = await note(rental.account.ma_tai_khoan, type, key);
    assert.equal((await details(rental.tenantToken, recipient)).target.route, tenantRoute);
    await details(outsider, own, 404);
    for (const [id, token] of [
      [outsideAccount.ma_tai_khoan, outsider], [otherTenant.account.ma_tai_khoan, otherTenant.tenantToken],
    ]) {
      const stale = await note(id, type, key, `Sensitive ${billId} ${paymentId}`);
      const hidden = await details(token, stale);
      assert.equal(hidden.target, null);
      assert.equal(hidden.targetReason, "Bạn không còn quyền xem");
      assert.doesNotMatch(JSON.stringify(hidden), new RegExp(`${billId}|${paymentId}|Sensitive`));
    }
  }
  const legacy = await note(rental.account.ma_tai_khoan, "PHIEU_THU", null, `Phiếu thu ${billId}`);
  assert.equal((await details(rental.tenantToken, legacy)).target.route, `/tenant/finance?billId=${billId}`);
  const noKey = await note(rental.account.ma_tai_khoan, "PHIEU_THU", null);
  const fallback = await details(rental.tenantToken, noKey);
  assert.equal(fallback.target, null);
  assert.equal(fallback.targetFallback, "/tenant/finance");
  const broadcast = await note(rental.account.ma_tai_khoan, "THONG_BAO_CHU_TRO", "BROADCAST:D35", "Thông báo chung");
  assert.deepEqual([(await details(rental.tenantToken, broadcast)).target, (await details(rental.tenantToken, broadcast)).noi_dung], [null, "Thông báo chung"]);

  const measure = async (fn) => {
    const previous = sequelize.options.logging;
    let queries = 0;
    try { sequelize.options.logging = () => { queries += 1; }; await fn(); }
    finally { sequelize.options.logging = previous; }
    return queries;
  };
  const principal = { ma_tai_khoan: actor.ma_tai_khoan, vai_tro: "CHU_TRO" };
  const query = { q: "Nhắc đối soát tải D35", limit: "100" };
  const former = () => measure(async () => {
    const rows = await ThongBao.findAndCountAll({ where: { ma_tai_khoan: actor.ma_tai_khoan, da_an: false, noi_dung: query.q } });
    await Promise.all(rows.rows.map((row) => assertOwned(principal, "payment", row.khoa_su_kien.split(":")[1])));
  });
  const addReminder = async () => {
    const entry = await GiaoDichThanhToan.create({ ma_thanh_toan: billId, so_tien: 10000, trang_thai_xac_nhan: "CHO_XAC_NHAN", thoi_diem_ghi_nhan: new Date() });
    await note(actor.ma_tai_khoan, "THANH_TOAN", `PAYMENT_PENDING_LONG:${entry.ma_giao_dich}`, query.q);
  };
  await addReminder();
  const oldOne = await former();
  const one = await measure(() => notification.list(principal, query));
  for (let i = 0; i < 11; i++) await addReminder();
  const oldMany = await former();
  const many = await measure(() => notification.list(principal, query));
  assert.ok(oldMany > oldOne);
  assert.equal(many, one);
  assert.equal((await notification.list(principal, query)).pagination.total, 12);
  console.log(`[D35 notifications] 1/12 notices before=${oldOne}/${oldMany}, after=${one}/${many}`);

  await payment.update({ trang_thai_xac_nhan: "DA_HUY", thoi_diem_xac_nhan: new Date(), ngay_huy: new Date(), nguoi_huy_id: actor.ma_tai_khoan, ly_do_huy: "Đối chiếu đã hủy" });
  assert.equal((await details(owner, original)).targetReason, "Bản ghi đã bị hủy hoặc không còn tồn tại");
  await HopDong.update({ trang_thai: "DA_THANH_LY", ngay_thanh_ly: "2026-12-10" }, { where: { ma_hop_dong: rental.contract.ma_hop_dong } });
  const closed = await details(rental.tenantToken, legacy);
  assert.equal(closed.target, null);
  assert.equal(closed.targetReason, "Bạn không còn quyền xem");
  assert.doesNotMatch(JSON.stringify(closed), new RegExp(billId));
});
