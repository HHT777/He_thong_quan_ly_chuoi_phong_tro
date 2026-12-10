const { test } = require("node:test");
const assert = require("node:assert/strict");
const { integration, request, headers, login, createFreshRental, createBaseRental } = require("./helpers/integration-api");
const { AuditLog, BienBanTraPhong, HopDong, ThanhToan, YeuCau, YeuCauTraPhong } = require("../src/models");
const { businessDate } = require("../src/utils/businessDate.util");

test("D31 discloses locked periods and audits deliberate confirmations for transfer and settlement", async () => {
  const owner = await login(integration.landlord);
  const reason = "Xác nhận ảnh hưởng đến kỳ đã khóa";
  const period = "2026-11";
  const call = async (url, body, status) => {
    const result = await request(url, { method: "POST", headers: headers(owner), body: JSON.stringify(body) });
    assert.equal(result.response.status, status, JSON.stringify(result.body));
    return result.body;
  };
  const prepare = async (label) => {
    const rental = await createFreshRental(owner, label, { createAccount: false });
    await ThanhToan.create({
      ma_hop_dong: rental.contract.ma_hop_dong, nam: 2026, thang: 11, tong_phai_tra: 0, tong_da_thanh_toan: 0,
      so_tien_con_no: 0, trang_thai: "DA_THANH_TOAN", da_gui: true, ngay_gui: "2026-11-01T00:00:00Z",
    });
    await call(`/api/v1/period-locks/${rental.building.ma_can}/${period}/lock`, {}, 200);
    return rental;
  };
  const expected = (rental) => [{ code: "LOCKED_PERIOD_IMPACT", period, buildingId: rental.building.ma_can, affectedBills: 1 }];
  const transfer = await prepare("D31 transfer");
  const target = await createBaseRental(owner, "D31 destination");
  const contractId = transfer.contract.ma_hop_dong;
  const transferPath = `/api/hop-dong/${contractId}/transfers`;
  const move = { targetRoomId: target.room.ma_phong, transferDate: businessDate(), finalElectricityReading: 10, initialElectricityReading: 0, newRent: 2600000, reason };
  const preview = (await call(transferPath, move, 409)).error;
  assert.equal(preview.code, "LOCKED_PERIOD_CONFIRMATION_REQUIRED");
  assert.deepEqual(preview.details.warnings, expected(transfer));
  assert.equal((await HopDong.findByPk(contractId)).ma_phong, transfer.room.ma_phong);
  const moved = (await call(transferPath, { ...move, lockedPeriodConfirmation: preview.details.confirmation }, 201)).data;
  assert.deepEqual(moved.warnings, expected(transfer));
  const audit = await AuditLog.findOne({ where: { action: "ROOM_TRANSFERRED", entity_id: moved.history.ma_lich_su } });
  assert.deepEqual(audit.after_json.lockedPeriodImpact, expected(transfer));

  const rental = await prepare("D31 settlement");
  const today = businessDate();
  const item = await YeuCau.create({ ma_khach_thue: rental.tenant.ma_khach_thue, loai_yeu_cau: "TRA_PHONG", trang_thai: "DA_PHE_DUYET", noi_dung: reason });
  await YeuCauTraPhong.create({ ma_yeu_cau: item.ma_yeu_cau, ma_hop_dong: rental.contract.ma_hop_dong, ngay_tra_du_kien: today, ngay_tra_da_duyet: today });
  await call(`/api/v1/move-outs/requests/${item.ma_yeu_cau}/start-today`, { reason }, 200);
  const path = `/api/v1/move-outs/${rental.contract.ma_hop_dong}/settle`;
  const payload = { assetsChecked: true, debtReviewed: true, roomCondition: reason, finalElectricityReading: 10, inspectionDate: "2026-11-20" };
  const warning = (await call(path, payload, 409)).error;
  assert.deepEqual(warning.details.warnings, expected(rental));
  assert.equal(await BienBanTraPhong.count({ where: { ma_hop_dong: rental.contract.ma_hop_dong } }), 0);
  const settled = (await call(path, { ...payload, lockedPeriodConfirmation: warning.details.confirmation }, 200)).data;
  assert.deepEqual(settled.warnings, expected(rental));
  const settlementAudit = await AuditLog.findOne({ where: { action: "MOVE_OUT_SETTLED", entity_id: settled.report.ma_bien_ban } });
  assert.deepEqual(settlementAudit.after_json.lockedPeriodImpact, expected(rental));
});
