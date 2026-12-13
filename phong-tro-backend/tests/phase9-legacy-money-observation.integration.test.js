const test = require("node:test");
const assert = require("node:assert/strict");
const { HopDong, PhongTro, TienCoc, ThanhToan, BienBanTraPhong } = require("../src/models");
const { integration, request, headers, login, createFreshRental } = require("./helpers/integration-api");

function call(token, method, url, body) {
  return request(url, { method, headers: headers(token), body: JSON.stringify(body) });
}

test("D70 observation only: legacy contract editing can close and reopen an owned contract without settlement", async () => {
  const owner = await login(integration.landlord);
  const rental = await createFreshRental(owner, "d70-contract", { createAccount: false });
  const id = rental.contract.ma_hop_dong;
  const where = { ma_hop_dong: id };
  const closed = await call(owner, "PUT", `/api/hop-dong/${id}`, {
    trang_thai: "DA_THANH_LY", ngay_thanh_ly: "2026-11-15", reason: "D70 synthetic lifecycle observation",
  });
  assert.equal(closed.response.status, 200);
  const reportCount = await BienBanTraPhong.count({ where });
  const roomState = (await PhongTro.findByPk(rental.room.ma_phong)).trang_thai;
  const held = (await TienCoc.findOne({ where })).trang_thai;
  assert.equal(reportCount, 0);
  assert.equal(roomState, "DANG_THUE");
  assert.equal(held, "DA_NHAN");
  const reopened = await call(owner, "PUT", `/api/hop-dong/${id}`, {
    trang_thai: "DANG_HIEU_LUC", ngay_thanh_ly: null, reason: "D70 synthetic lifecycle observation",
  });
  assert.equal(reopened.response.status, 200);
  assert.equal((await HopDong.findByPk(id)).trang_thai, "DANG_HIEU_LUC");
  console.log("[D70 contract observation]", JSON.stringify({ close: 200, reopen: 200, reportCount, roomState, held }));
});

test("D70 observation only: legacy bill creation accepts an owned liquidated contract and a locked period", async () => {
  const owner = await login(integration.landlord);
  const locked = await createFreshRental(owner, "d70-locked-invoice", { createAccount: false });
  const closed = await createFreshRental(owner, "d70-closed-invoice", { createAccount: false });
  const period = "2026-11";
  await HopDong.update({ trang_thai: "DA_THANH_LY", ngay_thanh_ly: "2026-11-15" }, {
    where: { ma_hop_dong: closed.contract.ma_hop_dong },
  });
  assert.equal((await call(owner, "POST", `/api/v1/period-locks/${locked.building.ma_can}/${period}/lock`, {})).response.status, 200);

  for (const rental of [closed, locked]) {
    const contractId = rental.contract.ma_hop_dong;
    const written = await call(owner, "POST", "/api/khoan-phai-thu", {
      ma_hop_dong: contractId, ky: period, tien_phong: 100000, tong_phai_thanh_toan: 100000,
    });
    assert.equal(written.response.status, 201);
    const bill = await ThanhToan.findByPk(written.body.data.ma_thanh_toan);
    assert.equal(bill.ma_hop_dong, contractId);
    assert.equal(bill.loai_thanh_toan, "DINH_KY");
    assert.equal(bill.da_gui, false);
    assert.equal(Number(bill.so_tien_con_no), 100000);
  }
  console.log("[D70 bill observation]", JSON.stringify({ liquidated: 201, lockedPeriod: 201, draftOutstanding: 100000 }));
});
