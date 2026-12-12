const test = require("node:test");
const assert = require("node:assert/strict");
const {
  TaiKhoan, HopDong, PhongTro, TaiSan, TienCoc, ChiSoDien, ThanhToan,
  ChiTietThanhToan, GiaoDichThanhToan, KhoanThu, KhoanKhauTru,
  BienBanTraPhong, GiaoDichHoanCoc, ViPhamHopDong, SuCo,
  ChiPhiSuCoKhachThue, YeuCau, YeuCauTraPhong, ThanhVienPhong,
} = require("../src/models");
const moveOutRequestService = require("../src/services/moveOutRequest.service");
const moveOutService = require("../src/services/moveOut.service");
const cashflowReportService = require("../src/services/cashflowReport.service");
const { businessDate } = require("../src/utils/businessDate.util");
const { integration, request, headers, login, createBaseRental, createFreshRental } = require("./helpers/integration-api");

// Keep the entire fixture on one Vietnam business day, independent of the machine clock.
const FIXED_NOW = new Date("2026-10-31T19:00:00.000Z");
const today = () => businessDate(FIXED_NOW);

async function prepareMoveOut(_landlord, fresh) {
  // These cases exercise settlement on a simulated month boundary. Seed the
  // already-approved request so the live HTTP server's wall clock is irrelevant.
  const approved = await YeuCau.create({
    loai_yeu_cau: "TRA_PHONG", ma_khach_thue: fresh.tenant.ma_khach_thue,
    noi_dung: "Quyết toán C.2", ngay_gui: FIXED_NOW, trang_thai: "DA_PHE_DUYET",
  });
  await YeuCauTraPhong.create({
    ma_yeu_cau: approved.ma_yeu_cau, ma_hop_dong: fresh.contract.ma_hop_dong,
    ngay_tra_du_kien: today(), ngay_tra_da_duyet: today(), ly_do_tra_som: "Hai bên thống nhất trả sớm",
  });
  await moveOutRequestService.processDueMoveOuts({ now: FIXED_NOW });
  assert.equal((await PhongTro.findByPk((await HopDong.findByPk(fresh.contract.ma_hop_dong)).ma_phong)).trang_thai, "DANG_XU_LY_TRA_PHONG");
  return approved.ma_yeu_cau;
}

function baseSettlement(overrides = {}) {
  return {
    assetsChecked: true,
    debtReviewed: true,
    roomCondition: "Đạt yêu cầu",
    deduction: 0,
    finalElectricityReading: 0,
    ...overrides,
  };
}

test("D55 settlement charges for occupancy on the inspection date", async (t) => {
  const executionTime = new Date("2026-11-20T03:00:00.000Z");
  const inspectionDate = "2026-11-15";
  const landlord = await login(integration.landlord);
  const actor = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  const cases = [
    { label: "leave-after", joined: "2026-11-01", left: "2026-11-16", occupants: 2, water: 100000 },
    { label: "join-after", joined: "2026-11-16", occupants: 1, water: 50000 },
    { label: "leave-before", joined: "2026-11-01", left: "2026-11-14", occupants: 1, water: 50000 },
    { label: "leave-on-date", joined: "2026-11-01", left: inspectionDate, occupants: 1, water: 50000 },
    { label: "one-occupant", occupants: 1, water: 50000 },
    { label: "today", date: "2026-11-20", joined: "2026-11-01", occupants: 2, water: 133333.33 },
  ];
  for (const scenario of cases) {
    await t.test(scenario.label, async () => {
      const fresh = await createFreshRental(landlord, `d55-${scenario.label}`, { createAccount: false });
      await prepareMoveOut(landlord, fresh);
      const contractId = fresh.contract.ma_hop_dong;
      const member = scenario.joined && await ThanhVienPhong.create({
        ma_phong: fresh.room.ma_phong, ma_hop_dong: contractId, ho_ten: "D55 household member",
        so_dien_thoai: "0912345678", ngay_vao: scenario.joined, ngay_roi: scenario.left ?? null,
        trang_thai_cu_tru: scenario.left ? "DA_ROI" : "DANG_O",
      });
      const payload = baseSettlement({ inspectionDate: scenario.date ?? inspectionDate });
      const result = await moveOutService.settle(contractId, payload, actor.ma_tai_khoan, { now: executionTime });
      assert.equal(result.snapshot.water, scenario.water, "Water charge in VND");
      assert.equal(result.snapshot.occupants, scenario.occupants);
      const persisted = await KhoanKhauTru.findOne({ where: {
        ma_bien_ban_tra_phong: result.report.ma_bien_ban, loai_khau_tru: "TIEN_NUOC_CUOI",
      } });
      assert.equal(Number(persisted.so_tien), scenario.water);
      if (scenario.label === "join-after") {
        await member.reload();
        assert.equal(member.ngay_roi, "2026-11-20");
      }
      await assert.rejects(moveOutService.settle(contractId, payload, actor.ma_tai_khoan, { now: executionTime }), { status: 409 });
      await result.report.reload();
      assert.equal(result.report.snapshot_json.water, scenario.water);
    });
  }
});

async function recordRepairPendingSettlement(landlord, rental, actorId) {
  const incident = await SuCo.create({
    loai_su_co: "HONG_THIET_BI", muc_do_uu_tien: "THAP", mo_ta: "Hỏng khóa",
    trang_thai: "DANG_XU_LY", ma_nguoi_gui: actorId, ma_phong: rental.room.ma_phong, ngay_gui: FIXED_NOW,
  });
  const completed = await request(`/api/v1/incidents/${incident.ma_su_co}`, {
    method: "PATCH", headers: headers(landlord), body: JSON.stringify({
      status: "DA_XU_LY", responsible: "KHACH_THUE", cost: 65000, note: "Đã sửa khóa",
      responsibleTenantId: rental.tenant.ma_khach_thue, responsibilityBasis: "Biên bản kiểm tra",
    }),
  });
  assert.equal(completed.response.status, 200, JSON.stringify(completed.body));
  const charge = await ChiPhiSuCoKhachThue.findOne({ where: { ma_su_co: incident.ma_su_co } });
  assert.equal(charge.trang_thai, "CHO_KHAU_TRU");
  assert.equal(Number(charge.so_tien), 65000);
  return charge;
}

test("FR-187/188 Vietnam business day controls settlement, meter month and refund at UTC month boundary", async () => {
  const instant = FIXED_NOW; // 2026-11-01 02:00 in Vietnam.
  const landlord = await login(integration.landlord);
  const fresh = await createFreshRental(landlord, "settlement-vietnam-boundary");
  const requestId = await prepareMoveOut(landlord, fresh);
  // A legacy approved request without its approved date must not be settled.
  await YeuCauTraPhong.update({ ngay_tra_da_duyet: null }, { where: { ma_yeu_cau: requestId } });
  const missingDateList = await request("/api/v1/move-outs", { headers: headers(landlord) });
  const missingDateRow = missingDateList.body.data.find((row) => row.ma_yeu_cau === requestId);
  assert.equal(missingDateRow?.tinh_trang_xu_ly, "THIEU_NGAY_TRA");
  assert.equal(missingDateRow?.co_the_quyet_toan, false);
  const actor = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  const missingDateContext = await request(`/api/v1/move-outs/${fresh.contract.ma_hop_dong}/context`, { headers: headers(landlord) });
  assert.equal(missingDateContext.response.status, 409);
  await assert.rejects(
    moveOutService.settle(fresh.contract.ma_hop_dong, baseSettlement({ deduction: 1 }), actor.ma_tai_khoan, { now: instant }),
    { status: 409, code: "MOVE_OUT_APPROVED_DATE_REQUIRED" },
  );
  assert.equal(await BienBanTraPhong.count({ where: { ma_hop_dong: fresh.contract.ma_hop_dong } }), 0);
  await YeuCauTraPhong.update({ ngay_tra_da_duyet: today() }, { where: { ma_yeu_cau: requestId } });
  const settled = await moveOutService.settle(fresh.contract.ma_hop_dong, baseSettlement({ deduction: 1 }), actor.ma_tai_khoan, { now: instant });
  assert.equal(settled.report.ngay_quyet_toan, "2026-11-01");
  assert.equal(settled.report.ngay_kiem_tra, "2026-11-01");
  const finalReading = await ChiSoDien.findOne({ where: { ma_phong: fresh.room.ma_phong, loai_chi_so: "CHOT_TRA_PHONG", khoa_nghiep_vu: fresh.contract.ma_hop_dong } });
  assert.equal(Number(finalReading.nam), 2026);
  assert.equal(Number(finalReading.thang), 11);
  assert.equal(businessDate(finalReading.ngay_ghi_nhan), "2026-11-01");
  const november = await cashflowReportService.getCashflow({ periodType: "month", periodValue: "2026-11", buildingId: fresh.building.ma_can });
  const october = await cashflowReportService.getCashflow({ periodType: "month", periodValue: "2026-10", buildingId: fresh.building.ma_can });
  assert.equal(november.depositDeductions, Math.min(Number(settled.report.tien_coc_ban_dau), Number(settled.report.tong_khoan_khau_tru)));
  assert.equal(november.totalRevenue, november.depositDeductions);
  assert.equal(october.depositDeductions, 0);
  const refund = await moveOutService.recordDepositRefund(settled.report.ma_bien_ban, { soTien: 1, khoaChongTrung: `vn-boundary-${fresh.contract.ma_hop_dong}` }, actor.ma_tai_khoan, { now: instant });
  assert.equal(refund.ngay_hoan, "2026-11-01");
});

test("FR-096/187/188 settlement context, detailed deductions, debt offset and partial refund", async () => {
  const landlord = await login(integration.landlord);
  const fresh = await createFreshRental(landlord, "settlement-positive");
  await prepareMoveOut(landlord, fresh);
  const actor = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });

  const context = await request(`/api/v1/move-outs/${fresh.contract.ma_hop_dong}/context`, { headers: headers(landlord) });
  assert.equal(context.response.status, 200, JSON.stringify(context.body));
  assert.equal(context.body.data.contract.ma_hop_dong, fresh.contract.ma_hop_dong);
  const beforeList = await request("/api/v1/move-outs", { headers: headers(landlord) });
  assert.equal(beforeList.response.status, 200, JSON.stringify(beforeList.body));
  assert.ok(beforeList.body.data.some((row) => row.ma_hop_dong === fresh.contract.ma_hop_dong));
  assert.equal(context.body.data.latestElectricityReading.loai_chi_so, "DAU_HOP_DONG");
  const forbidden = await request(`/api/v1/move-outs/${fresh.contract.ma_hop_dong}/context`, { headers: headers(fresh.tenantToken) });
  assert.equal(forbidden.response.status, 403);

  const asset = await TaiSan.create({ ten_tai_san: "Quạt", so_luong: 1, tinh_trang: "Tốt", ma_phong: fresh.room.ma_phong });
  const violation = await ViPhamHopDong.create({ noi_dung: "Vi phạm nội quy", dieu_khoan_lien_quan: "Điều 4", muc_phat: 30000, ma_hop_dong: fresh.contract.ma_hop_dong });
  const incidentCharge = await recordRepairPendingSettlement(landlord, fresh, actor.ma_tai_khoan);
  const oldBill = await ThanhToan.create({ ma_hop_dong: fresh.contract.ma_hop_dong, thang: 9, nam: 2026, loai_thanh_toan: "DINH_KY", da_gui: true, ngay_gui: FIXED_NOW, tong_phai_tra: 50000, tong_da_thanh_toan: 0, so_tien_con_no: 50000, trang_thai: "CHUA_THANH_TOAN" });
  await ChiTietThanhToan.create({ ma_thanh_toan: oldBill.ma_thanh_toan, loai_khoan: "PHI_PHAT_SINH", so_tien: 50000, dien_giai: "Nợ cũ" });

  const settled = await request(`/api/v1/move-outs/${fresh.contract.ma_hop_dong}/settle`, {
    method: "POST", headers: headers(landlord), body: JSON.stringify(baseSettlement({
      finalElectricityReading: 10,
      deduction: 20000,
      assetDeductions: [{ assetId: asset.ma_tai_san, quantity: 1, amount: 60000, reason: "Mất quạt" }],
      violationDeductions: [{ violationId: violation.ma_vi_pham, amount: 30000 }],
    })),
  });
  assert.equal(settled.response.status, 200, JSON.stringify(settled.body));
  const afterList = await request("/api/v1/move-outs", { headers: headers(landlord) });
  assert.equal(afterList.response.status, 200, JSON.stringify(afterList.body));
  assert.equal(afterList.body.data.some((row) => row.ma_hop_dong === fresh.contract.ma_hop_dong), false);
  assert.ok(Number(settled.body.data.refund) > 0);
  assert.ok(Number(settled.body.data.snapshot.water) > 0);
  assert.ok(Number(settled.body.data.snapshot.proratedRent) > 0);
  const reportId = settled.body.data.report.ma_bien_ban;
  assert.equal(Number((await TienCoc.findOne({ where: { ma_hop_dong: fresh.contract.ma_hop_dong } })).so_tien_da_hoan), 0);
  const lines = await KhoanKhauTru.findAll({ where: { ma_bien_ban_tra_phong: reportId } });
  assert.equal(lines.filter((row) => row.ma_tai_san === asset.ma_tai_san).length, 1);
  assert.equal(lines.filter((row) => row.ma_vi_pham === violation.ma_vi_pham).length, 1);
  assert.equal(lines.filter((row) => row.ma_chi_phi_su_co === incidentCharge.ma_chi_phi_su_co).length, 1);
  assert.equal(Number(lines.find((row) => row.ma_chi_phi_su_co === incidentCharge.ma_chi_phi_su_co).so_tien), 65000);
  assert.equal((await incidentCharge.reload()).trang_thai, "DA_KHAU_TRU");
  const late = await SuCo.create({
    ma_phong: fresh.room.ma_phong, ma_nguoi_gui: actor.ma_tai_khoan, ngay_gui: FIXED_NOW,
    loai_su_co: "NUOC", muc_do_uu_tien: "THAP", mo_ta: "Báo cáo chưa xử lý", trang_thai: "DANG_XU_LY",
  });
  const lateCompletion = await request(`/api/v1/incidents/${late.ma_su_co}`, {
    method: "PATCH", headers: headers(landlord), body: JSON.stringify({
      status: "DA_XU_LY", responsible: "KHACH_THUE", cost: 65000, note: "Đã sửa",
      responsibleTenantId: fresh.tenant.ma_khach_thue, responsibilityBasis: "Biên bản",
    }),
  });
  assert.equal(lateCompletion.response.status, 422);
  assert.equal(lateCompletion.body.error.code, "RESPONSIBLE_CONTRACT_NOT_FOUND");
  assert.equal(await ChiPhiSuCoKhachThue.count({ where: { ma_su_co: late.ma_su_co } }), 0);
  const offset = await GiaoDichThanhToan.findOne({ where: { ma_thanh_toan: oldBill.ma_thanh_toan, nguon_thanh_toan: "KHAU_TRU_COC" } });
  assert.equal(Number(offset.so_tien), 50000);
  assert.equal(await KhoanThu.count({ where: { ma_giao_dich_thanh_toan: offset.ma_giao_dich } }), 0);
  assert.equal(Number((await ThanhToan.findByPk(oldBill.ma_thanh_toan)).so_tien_con_no), 0);

  const refundable = Number(settled.body.data.refund);
  const firstAmount = Math.floor(refundable / 2);
  const refundKey = `refund-${Date.now()}`;
  const firstRefund = await request(`/api/v1/move-outs/${reportId}/deposit-refunds`, {
    method: "POST", headers: headers(landlord), body: JSON.stringify({ soTien: firstAmount, ngayHoan: today(), khoaChongTrung: refundKey }),
  });
  assert.equal(firstRefund.response.status, 201, JSON.stringify(firstRefund.body));
  const replay = await request(`/api/v1/move-outs/${reportId}/deposit-refunds`, {
    method: "POST", headers: headers(landlord), body: JSON.stringify({ soTien: firstAmount, ngayHoan: today(), khoaChongTrung: refundKey }),
  });
  assert.equal(replay.response.status, 201, JSON.stringify(replay.body));
  assert.equal(await GiaoDichHoanCoc.count({ where: { khoa_chong_trung: refundKey } }), 1);
  const exceeded = await request(`/api/v1/move-outs/${reportId}/deposit-refunds`, {
    method: "POST", headers: headers(landlord), body: JSON.stringify({ soTien: refundable, ngayHoan: today(), khoaChongTrung: `${refundKey}-over` }),
  });
  assert.equal(exceeded.response.status, 422);

  const cashflow = await request(`/api/v1/reports/cashflow?from=${today()}&to=${today()}&buildingId=${fresh.building.ma_can}`, { headers: headers(landlord) });
  assert.equal(cashflow.response.status, 200, JSON.stringify(cashflow.body));
  assert.equal(Number(cashflow.body.data.depositDeductions), Number(settled.body.data.totalDeduction));
  assert.equal(Number(cashflow.body.data.cashReceipts), 0);
  assert.equal(Number(cashflow.body.data.totalRevenue), Number(settled.body.data.totalDeduction));
  assert.equal(cashflow.body.data.receiptDetails.filter((row) => row.source === "KHAU_TRU_COC").length, 1);
  const otherPeriod = await request(`/api/v1/reports/cashflow?from=2026-10-14&to=2026-10-14&buildingId=${fresh.building.ma_can}`, { headers: headers(landlord) });
  assert.equal(Number(otherPeriod.body.data.totalRevenue), 0);
});

test("FR-189 zero/negative settlement is idempotent and post-liquidation debt remains collectible", async () => {
  const landlord = await login(integration.landlord);
  const zeroRental = await createFreshRental(landlord, "settlement-zero");
  await prepareMoveOut(landlord, zeroRental);
  const date = new Date(`${today()}T00:00:00Z`);
  const days = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  const currentBill = await ThanhToan.create({ ma_hop_dong: zeroRental.contract.ma_hop_dong, thang: date.getUTCMonth() + 1, nam: date.getUTCFullYear(), loai_thanh_toan: "DINH_KY", da_gui: true, ngay_gui: FIXED_NOW, tong_phai_tra: 2500000, tong_da_thanh_toan: 2500000, so_tien_con_no: 0, trang_thai: "DA_THANH_TOAN" });
  await ChiTietThanhToan.create({ ma_thanh_toan: currentBill.ma_thanh_toan, loai_khoan: "TIEN_PHONG", so_tien: 2500000, dien_giai: "Tiền phòng trả trước" });
  const water = Math.round(100000 * date.getUTCDate() / days * 100) / 100;
  const rent = Math.round(2500000 * date.getUTCDate() / days * 100) / 100;
  const prepaidRefund = Math.round(2500000 * (1 - date.getUTCDate() / days) * 100) / 100;
  const exactOther = Math.round((2500000 + prepaidRefund - water) * 100) / 100;
  const zero = await request(`/api/v1/move-outs/${zeroRental.contract.ma_hop_dong}/settle`, {
    method: "POST", headers: headers(landlord), body: JSON.stringify(baseSettlement({ deduction: exactOther })),
  });
  assert.equal(zero.response.status, 200, JSON.stringify(zero.body));
  assert.equal(Number(zero.body.data.report.gia_tri_quyet_toan_rong), 0);
  assert.equal(Number(zero.body.data.refund), 0);
  assert.equal(Number(zero.body.data.postDebt), 0);
  assert.equal(Number(zero.body.data.snapshot.prepaidRentRefund), prepaidRefund);
  assert.equal(Number(zero.body.data.snapshot.proratedRent), 0);

  const negativeRental = await createFreshRental(landlord, "settlement-negative");
  await prepareMoveOut(landlord, negativeRental);
  const actor = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  const incidentCharge = await recordRepairPendingSettlement(landlord, negativeRental, actor.ma_tai_khoan);
  const negativeOther = Math.round((2500000 - rent - water - 65000 + 400000) * 100) / 100;
  const negative = await request(`/api/v1/move-outs/${negativeRental.contract.ma_hop_dong}/settle`, {
    method: "POST", headers: headers(landlord), body: JSON.stringify(baseSettlement({ deduction: negativeOther })),
  });
  assert.equal(negative.response.status, 200, JSON.stringify(negative.body));
  assert.equal(Number(negative.body.data.postDebt), 400000);
  const repeated = await request(`/api/v1/move-outs/${negativeRental.contract.ma_hop_dong}/settle`, {
    method: "POST", headers: headers(landlord), body: JSON.stringify(baseSettlement({ deduction: negativeOther })),
  });
  assert.equal(repeated.response.status, 409);
  assert.equal(await KhoanKhauTru.count({ where: { ma_chi_phi_su_co: incidentCharge.ma_chi_phi_su_co } }), 1);
  assert.equal((await incidentCharge.reload()).trang_thai, "DA_KHAU_TRU");
  assert.equal(Number(negative.body.data.refund), 0);
  const postBills = await ThanhToan.findAll({ where: { ma_hop_dong: negativeRental.contract.ma_hop_dong, loai_thanh_toan: "SAU_THANH_LY" } });
  assert.equal(postBills.length, 1);
  assert.equal((await TaiKhoan.findByPk(negativeRental.account.ma_tai_khoan)).trang_thai, "HOAT_DONG");

  const debt = await request("/api/v1/debt", { headers: headers(landlord) });
  assert.equal(debt.response.status, 200);
  assert.ok(debt.body.data.some((row) => row.ma_thanh_toan === postBills[0].ma_thanh_toan));
  const paid = await request("/api/khoan-phai-thu/payment/create", {
    method: "POST", headers: headers(landlord, { "Idempotency-Key": `post-debt-${postBills[0].ma_thanh_toan}` }),
    body: JSON.stringify({ ma_khoan_phai_thu: postBills[0].ma_thanh_toan, so_tien: 400000, ngay_thanh_toan: `${today()}T12:00:00Z`, phuong_thuc: "CHUYEN_KHOAN" }),
  });
  assert.equal(paid.response.status, 201, JSON.stringify(paid.body));
  assert.equal(Number((await ThanhToan.findByPk(postBills[0].ma_thanh_toan)).so_tien_con_no), 0);
  const report = await request(`/api/v1/reports/cashflow?from=${today()}&to=${today()}&buildingId=${negativeRental.building.ma_can}`, { headers: headers(landlord) });
  assert.equal(report.response.status, 200, JSON.stringify(report.body));
  assert.equal(Number(report.body.data.depositDeductions), 2500000);
  assert.equal(Number(report.body.data.cashReceipts), 400000);
  assert.equal(Number(report.body.data.totalRevenue), 2900000);
});

test("FR-190 settlement rolls back all lifecycle state after a mid-transaction failure", async () => {
  const landlord = await login(integration.landlord);
  const fresh = await createFreshRental(landlord, "settlement-rollback");
  await prepareMoveOut(landlord, fresh);
  const deposit = await TienCoc.findOne({ where: { ma_hop_dong: fresh.contract.ma_hop_dong } });
  await deposit.update({ trang_thai: "CHUA_NHAN", ngay_nhan_coc: null });
  const beforeReadings = await ChiSoDien.count({ where: { ma_phong: fresh.room.ma_phong } });
  await assert.rejects(
    moveOutService.settle(fresh.contract.ma_hop_dong, baseSettlement(), (await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } })).ma_tai_khoan),
    (error) => error.code === "DEPOSIT_NOT_RECEIVED",
  );
  assert.equal(await ChiSoDien.count({ where: { ma_phong: fresh.room.ma_phong } }), beforeReadings);
  assert.equal(await BienBanTraPhong.count({ where: { ma_hop_dong: fresh.contract.ma_hop_dong } }), 0);
  assert.equal((await HopDong.findByPk(fresh.contract.ma_hop_dong)).trang_thai, "DANG_HIEU_LUC");
  assert.equal((await PhongTro.findByPk(fresh.room.ma_phong)).trang_thai, "DANG_XU_LY_TRA_PHONG");
  assert.equal((await TienCoc.findByPk(deposit.ma_tien_coc)).trang_thai, "CHUA_NHAN");
  assert.equal((await TaiKhoan.findByPk(fresh.account.ma_tai_khoan)).trang_thai, "HOAT_DONG");
});

test("FR-195 transfer then move-out in the same month uses the transferred-room reading", async () => {
  const landlord = await login(integration.landlord);
  const fresh = await createFreshRental(landlord, "transfer-move-out");
  const targetBase = await createBaseRental(landlord, "transfer-move-out-target");
  const transferred = await request(`/api/hop-dong/${fresh.contract.ma_hop_dong}/transfers`, {
    method: "POST", headers: headers(landlord), body: JSON.stringify({
      targetRoomId: targetBase.room.ma_phong, transferDate: today(), newRent: 2500000,
      finalElectricityReading: 5, initialElectricityReading: 10, reason: "Chuyển rồi trả trong tháng",
    }),
  });
  assert.equal(transferred.response.status, 201, JSON.stringify(transferred.body));
  await prepareMoveOut(landlord, fresh);
  const settled = await request(`/api/v1/move-outs/${fresh.contract.ma_hop_dong}/settle`, {
    method: "POST", headers: headers(landlord), body: JSON.stringify(baseSettlement({ finalElectricityReading: 15 })),
  });
  assert.equal(settled.response.status, 200, JSON.stringify(settled.body));
  assert.equal(settled.body.data.snapshot.previousElectricityReading, 10);
  assert.equal(settled.body.data.snapshot.electricity, 17500);
  const final = await ChiSoDien.findOne({ where: { ma_phong: targetBase.room.ma_phong, loai_chi_so: "CHOT_TRA_PHONG" } });
  assert.ok(final);
});
