const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { integration, request, headers, login, createFreshRental } = require("./helpers/integration-api");
const {
  AuditLog, ChiSoDien, ChiTietThanhToan, GiaoDichThanhToan, LichSuChinhSuaChiSoDien,
  PhongTro, ThanhToan, ThayDongHoDien, ThongBao, TienCoc, YeuCau, YeuCauTraPhong,
} = require("../src/models");
const { businessDate, addBusinessDays } = require("../src/utils/businessDate.util");

async function billFor(rental, period, sent) {
  const [nam, thang] = period.split("-").map(Number);
  const bill = await ThanhToan.create({
    ma_hop_dong: rental.contract.ma_hop_dong, nam, thang, loai_thanh_toan: "DINH_KY", da_gui: sent,
    ngay_gui: sent ? `${period}-02T10:00:00Z` : null, so_lan_gui: sent ? 1 : 0,
    tong_phai_tra: 100000, tong_da_thanh_toan: 0, so_tien_con_no: 100000, trang_thai: "CHUA_THANH_TOAN",
  });
  await ChiTietThanhToan.create({
    ma_thanh_toan: bill.ma_thanh_toan, loai_khoan: "TIEN_PHONG", so_tien: 100000, dien_giai: "D27 fixture",
  });
  return bill;
}

test("D27 rejects writes to a locked period and keeps it stable through unrelated current activity", async () => {
  const owner = await login(integration.landlord);
  const old = await createFreshRental(owner, "D27 closed", { createAccount: false });
  const current = await createFreshRental(owner, "D27 current", { createAccount: false });
  const building = old.building.ma_can;
  await PhongTro.update({ ma_can: building }, { where: { ma_phong: current.room.ma_phong } });
  await TienCoc.update({ so_tien_coc: 5000000 }, { where: { ma_hop_dong: current.contract.ma_hop_dong } });
  const period = "2026-11";
  const today = businessDate();
  const currentPeriod = today.slice(0, 7);
  const sent = await billFor(old, period, true);
  const draft = await billFor(current, period, false);
  const payable = await billFor(current, currentPeriod, true);
  const call = async (method, url, body, expected = 200) => {
    const result = await request(url, {
      method, headers: headers(owner, { "Idempotency-Key": randomUUID(), "If-Match": '"1"' }),
      body: body == null ? undefined : JSON.stringify(body),
    });
    assert.equal(result.response.status, expected, `${method} ${url}: ${JSON.stringify(result.body)}`);
    return result.body;
  };
  const receipt = (bill) => call("POST", "/api/khoan-phai-thu/payment/create", {
    ma_khoan_phai_thu: bill.ma_thanh_toan, so_tien: 25000, ngay_thanh_toan: `${today}T12:00:00Z`, phuong_thuc: "CHUYEN_KHOAN",
  }, 201);
  const reading = (await call("POST", "/api/v1/meter-readings/manual", {
    roomId: old.room.ma_phong, period, readingValue: 10,
  }, 201)).data;
  const readingPath = `/api/v1/meter-readings/${reading.id}`;
  const report = async () => (await call("GET", `/api/v1/reports/cashflow?periodType=month&periodValue=${period}&buildingId=${building}`)).data;
  const note = "Đối chiếu hóa đơn nhà cung cấp";
  await call("POST", `/api/v1/period-locks/${building}/${period}/lock`, {});
  const before = await report();
  const stableReport = ({ periodAccounting, ...rest }) => {
    const { asOf, ...balance } = periodAccounting.currentBalance;
    assert.ok(Number.isFinite(Date.parse(asOf)));
    return { ...rest, periodAccounting: { closed: periodAccounting.closed, currentBalance: balance } };
  };
  const counts = () => Promise.all([
    AuditLog, ThongBao, ChiTietThanhToan, ChiSoDien, LichSuChinhSuaChiSoDien, ThayDongHoDien,
  ].map((model) => model.count()));
  const initialCounts = await counts();
  for (const [method, path, body] of [
    ["POST", "/api/v1/bills/send", { billIds: [draft.ma_thanh_toan] }],
    ["POST", "/api/v1/bills/send", { billIds: [sent.ma_thanh_toan], resend: true }],
    ["POST", `/api/v1/bills/${sent.ma_thanh_toan}/adjustments`, { delta: -1000, reason: note }],
    ["PATCH", readingPath, { readingValue: 11, reason: note }],
    ["DELETE", readingPath, { reason: note }],
    ["POST", "/api/v1/meter-readings/manual", { roomId: current.room.ma_phong, period, readingValue: 20 }],
    ["POST", "/api/v1/meter-replacements", { roomId: current.room.ma_phong, period, replacementDate: "2026-11-15", oldFinalReading: 20, newStartReading: 0, reason: note }],
  ]) {
    const rejected = await call(method, path, body, 409);
    assert.equal(rejected.error?.code || rejected.code, "PERIOD_LOCKED");
  }
  assert.deepEqual(await counts(), initialCounts);
  assert.equal(Boolean((await draft.reload()).da_gui), false);
  assert.equal(Number((await ChiSoDien.findByPk(reading.id.replace(/^mr_/, ""))).chi_so_moi), 10);
  assert.deepEqual(stableReport(await report()), stableReport(before));

  await receipt(payable);
  const approved = await YeuCau.create({
    ma_khach_thue: current.tenant.ma_khach_thue, loai_yeu_cau: "TRA_PHONG", trang_thai: "DA_PHE_DUYET", noi_dung: note, ngay_gui: new Date(),
  });
  await YeuCauTraPhong.create({
    ma_yeu_cau: approved.ma_yeu_cau, ma_hop_dong: current.contract.ma_hop_dong,
    ngay_tra_du_kien: addBusinessDays(today, 3), ngay_tra_da_duyet: addBusinessDays(today, 3),
  });
  await call("POST", `/api/v1/move-outs/requests/${approved.ma_yeu_cau}/start-today`, { reason: note });
  const settled = (await call("POST", `/api/v1/move-outs/${current.contract.ma_hop_dong}/settle`, {
    assetsChecked: true, debtReviewed: true, roomCondition: note, deduction: 10000, reason: note, finalElectricityReading: 10,
  })).data;
  const deduction = await GiaoDichThanhToan.findOne({ where: { ma_thanh_toan: payable.ma_thanh_toan, nguon_thanh_toan: "KHAU_TRU_COC" } });
  assert.equal(Number(deduction?.so_tien), 75000);
  assert.ok(settled.refund > 0);
  await call("POST", `/api/v1/move-outs/${settled.report.ma_bien_ban}/deposit-refunds`, {
    soTien: settled.refund, ngayHoan: today, khoaChongTrung: randomUUID(),
  }, 201);
  await call("POST", `/api/v1/supplier-costs/${building}/${currentPeriod}/NUOC`, {
    nguon: "HOA_DON_NCC", so_tien: 250000, trang_thai_tra: "CHUA_TRA",
  }, 201);
  assert.deepEqual(stableReport(await report()), stableReport(before));

  await receipt(sent);
  const { outstandingReceivable, ...remainingAccrual } = before.accrual;
  assert.equal(outstandingReceivable, 100000);
  const after = await report();
  const expected = stableReport(before);
  expected.accrual = { ...remainingAccrual, outstandingReceivable: 75000 };
  expected.periodAccounting.currentBalance.outstandingReceivable = 75000;
  assert.deepEqual(stableReport(after), expected);
  assert.ok(Date.parse(after.periodAccounting.currentBalance.asOf) > Date.parse(before.periodAccounting.currentBalance.asOf));
});
