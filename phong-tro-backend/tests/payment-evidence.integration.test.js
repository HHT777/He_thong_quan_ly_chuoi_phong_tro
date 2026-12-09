const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { randomUUID } = require("node:crypto");
const { Op } = require("sequelize");
const { ThanhToan, GiaoDichThanhToan, KhoanThu, ThongBao, AuditLog, TaiKhoan, ChuTro, TienThuaThanhToan } = require("../src/models");
const { getUploadContext } = require("../src/config/uploadFilesystem");
const confirmation = require("../src/services/paymentConfirmation.service");
const reconciliationService = require("../src/services/paymentReconciliation.service");
const { integration, request, headers, login, createFreshRental } = require("./helpers/integration-api");

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
const evidence = (id) => `/api/v1/payments/${id}/evidence`;
const code = (result) => result.body.code || result.body.error?.code;
const post = (token, path, body = {}, key) => request(path, {
  method: "POST", headers: headers(token, key ? { "Idempotency-Key": key } : {}), body: JSON.stringify(body),
});
function submit(token, bill, amount, key = randomUUID(), bytes = png) {
  const form = new FormData();
  form.append("amount", amount);
  if (bytes) form.append("file", new Blob([bytes], { type: "image/png" }), "proof.png");
  return request(`/api/v1/me/bills/${bill.ma_thanh_toan}/evidence`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Idempotency-Key": key }, body: form,
  });
}
async function createBill(rental, thang, { sent = true, total = 1000000 } = {}) {
  const id = randomUUID().replace(/^(........-....-)4/, (_match, prefix) => `${prefix}5`);
  return ThanhToan.create({
    ma_thanh_toan: id, ma_hop_dong: rental.contract.ma_hop_dong, nam: 2026, thang,
    loai_thanh_toan: "DINH_KY", da_gui: sent, ngay_gui: sent ? new Date() : null,
    tong_phai_tra: total, tong_da_thanh_toan: 0, so_tien_con_no: total,
    trang_thai: total ? "CHUA_THANH_TOAN" : "DA_THANH_TOAN",
  });
}
const confirm = (token, id) => post(token, `/api/khoan-phai-thu/payment/${id}/confirm`);
const cancel = (token, id, reason) => post(token, `/api/v1/payments/${id}/cancel`, { reason });
const balance = async (bill, paid, remaining) => {
  await bill.reload();
  assert.equal(Number(bill.tong_da_thanh_toan), paid);
  assert.equal(Number(bill.so_tien_con_no), remaining);
  const settled = await GiaoDichThanhToan.sum("so_tien", { where: { ma_thanh_toan: bill.ma_thanh_toan, trang_thai_xac_nhan: "DA_XAC_NHAN" } });
  assert.equal(Number(bill.tong_phai_tra), Number(settled || 0) + remaining);
};

test("FIX-05 PAY-01 through PAY-21 evidence, authorization, races, rollback and cancellation on MySQL", async (t) => {
  const owner = await login(integration.landlord);
  const ownerAccount = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
  const name = `pay05${Date.now()}`.slice(0, 15);
  const foreignAccount = await TaiKhoan.create({ ten_dang_nhap: name, mat_khau: "FixturePay05123", vai_tro: "CHU_TRO", trang_thai: "HOAT_DONG", bat_buoc_doi_mat_khau: false });
  await ChuTro.create({ ma_tai_khoan: foreignAccount.ma_tai_khoan, ho_ten: "FIX05 fixture", so_dien_thoai: "0987654398" });
  const otherOwner = await login({ username: name, password: "FixturePay05123" });
  const renter = await createFreshRental(owner, "PAY05");
  const other = await createFreshRental(otherOwner, "PAY05 other");
  const bill = await createBill(renter, 1);
  const draft = await createBill(renter, 2, { sent: false });
  const paid = await createBill(renter, 3, { total: 0 });
  const token = renter.tenantToken;
  const uploads = getUploadContext();
  const proofCount = () => uploads.exists(uploads.resolve("payment-evidence")) ? uploads.list(uploads.resolve("payment-evidence")).length : 0;
  const priorFiles = proofCount();
  const revenue = async () => {
    const query = `/api/v1/reports/cashflow?buildingId=${renter.building.ma_can}`;
    const result = await request(query, { headers: headers(owner) });
    assert.equal(result.response.status, 200, JSON.stringify(result.body));
    return result.body.data.totalRevenue;
  };
  const priorRevenue = await revenue();
  for (const [result, status, expected] of [
    [await submit(token, bill, "1", randomUUID(), null), 422, "PAYMENT_EVIDENCE_REQUIRED"],
    [await submit(token, bill, "1", randomUUID(), Buffer.from("%PDF-1.7")), 415, "INVALID_PAYMENT_EVIDENCE"],
    [await submit(token, bill, "0"), 422, "INVALID_PAYMENT_AMOUNT"],
    [await submit(token, bill, "-1"), 422, "INVALID_PAYMENT_AMOUNT"],
    [await submit(token, draft, "1"), 409, "BILL_NOT_SENT"],
    [await submit(token, paid, "1"), 409, "BILL_NOT_PAYABLE"],
    [await submit(other.tenantToken, bill, "1"), 404, "RESOURCE_NOT_FOUND"],
  ]) {
    assert.equal(result.response.status, status, JSON.stringify(result.body));
    assert.equal(code(result), expected);
  }
  const key = randomUUID();
  const responses = await Promise.all([submit(token, bill, "400000", key), submit(token, bill, "400000", key)]);
  assert.deepEqual(responses.map(r => r.response.status).sort(), [200, 201]);
  const id = responses[0].body.data.ma_giao_dich;
  assert.equal(responses[1].body.data.ma_giao_dich, id);
  assert.equal(responses[0].body.data.trang_thai_xac_nhan, "CHO_XAC_NHAN");
  assert.equal(await GiaoDichThanhToan.count({ where: { ma_thanh_toan: bill.ma_thanh_toan } }), 1);
  assert.equal(await ThongBao.count({ where: { khoa_su_kien: `THANH_TOAN_MINH_CHUNG:${id}` } }), 1);
  assert.equal(proofCount(), priorFiles + 1);
  assert.equal(code(await submit(token, bill, "400001", key)), "IDEMPOTENCY_CONFLICT");
  await balance(bill, 0, 1000000);
  assert.equal(await revenue(), priorRevenue);
  for (const authorized of [owner, token]) {
    const response = await fetch(`${integration.baseUrl}${evidence(id)}`, { headers: headers(authorized) });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/png");
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
  }
  for (const foreign of [other.tenantToken, otherOwner]) {
    const result = await request(evidence(id), { headers: headers(foreign) });
    assert.equal(result.response.status, 404);
    assert.equal(code(result), "RESOURCE_NOT_FOUND");
  }
  await balance(bill, 0, 1000000);
  assert.equal(await KhoanThu.count({ where: { ma_giao_dich_thanh_toan: id } }), 0);
  assert.equal(await AuditLog.count({ where: { entity_id: id } }), 1);
  const legacy = await GiaoDichThanhToan.create({
    ma_thanh_toan: bill.ma_thanh_toan, trang_thai_xac_nhan: "CHO_XAC_NHAN", so_tien: null,
    minh_chung_url: "/demo/images/missing.jpg", nguon_thanh_toan: "THU_TIEN",
  });
  assert.equal(code(await request(evidence(legacy.ma_giao_dich), { headers: headers(owner) })), "PAYMENT_EVIDENCE_NOT_FOUND");
  assert.equal(code(await confirm(owner, legacy.ma_giao_dich)), "INVALID_PAYMENT_AMOUNT");

  // Inject a receipt failure after the DB transaction has updated the payment.
  const hook = t.mock.method(KhoanThu, "create", async () => { throw new Error("fixture receipt write failure"); });
  try {
    await assert.rejects(confirmation.confirm(id, ownerAccount.ma_tai_khoan), /fixture receipt write failure/);
  } finally { hook.mock.restore(); }
  assert.equal((await GiaoDichThanhToan.findByPk(id)).trang_thai_xac_nhan, "CHO_XAC_NHAN");
  await balance(bill, 0, 1000000);

  const approvals = await Promise.all([confirm(owner, id), confirm(owner, id)]);
  assert.deepEqual(approvals.map(r => r.response.status).sort(), [200, 409]);
  assert.equal(code(approvals.find(r => r.response.status === 409)), "PAYMENT_NOT_PENDING");
  assert.equal(await KhoanThu.count({ where: { ma_giao_dich_thanh_toan: id } }), 1);
  assert.equal(await AuditLog.count({ where: { action: "PAYMENT_EVIDENCE_CONFIRMED", entity_id: id, actor_id: ownerAccount.ma_tai_khoan } }), 1);
  await balance(bill, 400000, 600000);
  assert.equal((await submit(token, bill, "400000", key)).body.data.trang_thai_xac_nhan, "DA_XAC_NHAN");
  const second = await submit(token, bill, "300000");
  const excess = await submit(token, bill, "500000");
  const idB = second.body.data.ma_giao_dich;
  assert.equal((await confirm(owner, idB)).response.status, 200);
  assert.equal((await confirm(owner, excess.body.data.ma_giao_dich)).response.status, 200);
  await balance(bill, 1000000, 0);
  assert.equal(await revenue(), priorRevenue + 1000000);
  const surplusId = excess.body.data.ma_giao_dich;
  const surplus = await TienThuaThanhToan.findOne({ where: { ma_giao_dich_nguon: surplusId } });
  assert.equal(Number(surplus.so_tien), 200000);
  assert.equal((await post(otherOwner, `/api/v1/payments/${surplusId}/surplus/resolve`, { action: "refund", reason: "Foreign" })).response.status, 404);
  const reconciliation = `/api/v1/payments/reconciliation?paymentId=${surplusId}&status=SURPLUS`;
  assert.equal((await request(reconciliation, { headers: headers(otherOwner) })).response.status, 404);
  const reconciliationResponse = await request(reconciliation, { headers: headers(owner) });
  assert.equal(reconciliationResponse.response.status, 200, JSON.stringify(reconciliationResponse.body));
  assert.equal(Number(reconciliationResponse.body.data.rows[0].surplusAmount), 200000);

  assert.equal(code(await cancel(owner, id, " ")), "PAYMENT_CANCEL_REASON_REQUIRED");
  assert.equal((await cancel(owner, id, "Ghi nhận nhầm")).response.status, 200);
  assert.equal(code(await cancel(owner, id, "Lần hai")), "PAYMENT_ALREADY_CANCELLED");
  assert.equal(code(await confirm(owner, id)), "PAYMENT_CANCELLED");
  await balance(bill, 600000, 400000);
  assert.equal(await revenue(), priorRevenue + 600000);
  const debt = await request("/api/v1/debt", { headers: headers(owner) });
  assert.equal(debt.response.status, 200, JSON.stringify(debt.body));
  assert.equal(Number(debt.body.data.find(row => row.ma_thanh_toan === bill.ma_thanh_toan)?.so_tien_con_no), 400000);
  const rows = await GiaoDichThanhToan.findAll({ where: { ma_giao_dich: { [Op.in]: [id, idB] } } });
  const a = rows.find(row => row.ma_giao_dich === id);
  assert.equal(a.trang_thai_xac_nhan, "DA_HUY");
  assert.equal(a.ly_do_huy, "Ghi nhận nhầm");
  assert.ok(a.ngay_huy);
  assert.equal(rows.find(row => row.ma_giao_dich === idB).trang_thai_xac_nhan, "DA_XAC_NHAN");
  const reference = a.getDataValue("minh_chung_url");
  assert.equal(fs.statSync(uploads.check(uploads.resolve(reference))).isFile(), true);
  const replacement = await post(owner, `/api/v1/payments/${id}/replace`, { amount: 400000, reason: "Đã đối chiếu lại" });
  assert.equal(replacement.response.status, 201, JSON.stringify(replacement.body));
  assert.equal(replacement.body.data.ma_giao_dich_goc, id);
  assert.equal((await a.reload()).trang_thai_xac_nhan, "DA_HUY");
  await balance(bill, 1000000, 0);

  const raceBill = await createBill(renter, 4);
  const proofs = await Promise.all([submit(token, raceBill, "600000"), submit(token, raceBill, "600000")]);
  assert.ok(proofs.every(result => result.response.status === 201));
  const competing = await Promise.all(proofs.map(result => confirm(owner, result.body.data.ma_giao_dich)));
  assert.deepEqual(competing.map(result => result.response.status), [200, 200]);
  await balance(raceBill, 1000000, 0);
  const nextBill = await createBill(renter, 5);
  const applied = await post(owner, `/api/v1/payments/${surplusId}/surplus/resolve`, { action: "apply", billId: nextBill.ma_thanh_toan, reason: "Bù kỳ sau" });
  assert.equal(applied.response.status, 200, JSON.stringify(applied.body));
  await balance(nextBill, 200000, 800000);
  assert.equal((await cancel(owner, applied.body.data.ma_giao_dich_bu, "Đảo bù" )).response.status, 200);
  await balance(nextBill, 0, 1000000);
  assert.equal((await surplus.reload()).trang_thai, "CHO_DOI_SOAT");
  assert.equal((await post(owner, `/api/v1/payments/${surplusId}/surplus/resolve`, { action: "refund", reason: "Đã hoàn tiền" })).response.status, 200);
});

test("FIX-05 PAY-22/23 selected debt collections preserve partial success and the third bill", async () => {
  const owner = await login(integration.landlord);
  const renter = await createFreshRental(owner, "PAY05 bulk");
  const first = await createBill(renter, 1);
  const second = await createBill(renter, 2);
  const third = await createBill(renter, 3);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  const collect = (bill, amount, key) => post(owner, "/api/khoan-phai-thu/payment/create", {
    ma_khoan_phai_thu: bill.ma_thanh_toan, so_tien: amount, ngay_thanh_toan: day, phuong_thuc: "Tiền mặt",
  }, key);
  const firstKey = randomUUID();
  const result = await collect(first, 400000, firstKey);
  assert.equal(result.response.status, 201, JSON.stringify(result.body));
  assert.equal(code(await collect(second, 1000001, randomUUID())), "PAYMENT_EXCEEDS_OUTSTANDING");
  await balance(first, 400000, 600000);
  await balance(second, 0, 1000000);
  const secondKey = randomUUID();
  const responses = await Promise.all([collect(second, 300000, secondKey), collect(second, 300000, secondKey)]);
  for (const response of responses) assert.equal(response.response.status, 201, JSON.stringify(response.body));
  assert.equal(responses[0].body.data.ma_giao_dich, responses[1].body.data.ma_giao_dich);
  assert.equal((await collect(first, 400000, firstKey)).body.data.ma_giao_dich, result.body.data.ma_giao_dich);
  await balance(first, 400000, 600000);
  await balance(second, 300000, 700000);
  await balance(third, 0, 1000000);
  assert.equal(await GiaoDichThanhToan.count({ where: { ma_thanh_toan: { [Op.in]: [first, second, third].map(row => row.ma_thanh_toan) } } }), 2);
  const report = await request(`/api/v1/reports/cashflow?buildingId=${renter.building.ma_can}&from=${day}&to=${day}`, { headers: headers(owner) });
  assert.equal(report.response.status, 200, JSON.stringify(report.body));
  assert.equal(report.body.data.totalRevenue, 700000);
});

test("Phase 1 ages pending evidence without expiry and handles an entirely unapplied receipt", async () => {
  const username = `phase1${randomUUID().replaceAll("-", "").slice(0, 9)}`;
  const password = "Phase1Fixture123!";
  const account = await TaiKhoan.create({ ten_dang_nhap: username, mat_khau: password, vai_tro: "CHU_TRO", trang_thai: "HOAT_DONG", bat_buoc_doi_mat_khau: false });
  await ChuTro.create({ ma_tai_khoan: account.ma_tai_khoan, ho_ten: "Phase 1 fixture", so_dien_thoai: "0987654397" });
  const owner = await login({ username, password });
  const rental = await createFreshRental(owner, "phase-one-surplus");
  const bill = await createBill(rental, 4, { total: 1000 });
  const submitted = await submit(rental.tenantToken, bill, "1200");
  const paymentId = submitted.body.data.ma_giao_dich;
  await GiaoDichThanhToan.update({ thoi_diem_ghi_nhan: new Date(Date.now() - 73 * 3600000) }, { where: { ma_giao_dich: paymentId } });
  await reconciliationService.remindStalePayments();
  await reconciliationService.remindStalePayments();
  assert.equal(await ThongBao.count({ where: { khoa_su_kien: `PAYMENT_PENDING_LONG:${paymentId}` } }), 1);
  const stale = await request(`/api/v1/payments/reconciliation?status=STALE&paymentId=${paymentId}`, { headers: headers(owner) });
  assert.equal(stale.response.status, 200);
  assert.equal(stale.body.data.rows[0].paymentStatus, "CHO_XAC_NHAN");
  const manual = await post(owner, `/api/v1/bills/${bill.ma_thanh_toan}/mark-paid`, {}, randomUUID());
  assert.equal(manual.response.status, 201);
  const confirmed = await confirm(owner, paymentId);
  assert.equal(confirmed.response.status, 200, JSON.stringify(confirmed.body));
  assert.equal(Number(confirmed.body.data.so_tien), 0);
  assert.equal(await KhoanThu.count({ where: { ma_giao_dich_thanh_toan: paymentId } }), 0);
  await balance(bill, 1000, 0);
  const rejected = await post(owner, `/api/v1/payments/${paymentId}/surplus/resolve`, { action: "reject", reason: "Sao kê không có khoản dư" });
  assert.equal(rejected.response.status, 200);
  assert.equal(rejected.body.data.trang_thai, "TU_CHOI");
  const otherBill = await createBill(rental, 5, { total: 1000 });
  const other = await submit(rental.tenantToken, otherBill, "300");
  const otherId = other.body.data.ma_giao_dich;
  const refusal = await post(owner, `/api/v1/payments/${otherId}/reject`, { reason: "Ảnh không khớp" });
  assert.equal(refusal.response.status, 200);
  assert.equal(refusal.body.data.trang_thai_xac_nhan, "TU_CHOI");
  assert.equal((await confirm(owner, otherId)).response.status, 409);
  await balance(otherBill, 0, 1000);

  const afterMoveOut = await ThanhToan.create({ ma_hop_dong: rental.contract.ma_hop_dong, nam: 2026, thang: 6,
    loai_thanh_toan: "SAU_THANH_LY", tong_phai_tra: 600, tong_da_thanh_toan: 0, so_tien_con_no: 600,
    trang_thai: "CHUA_THANH_TOAN", da_gui: false });
  const markPost = await post(owner, `/api/v1/bills/${afterMoveOut.ma_thanh_toan}/mark-paid`, {}, randomUUID());
  assert.equal(code(markPost), "POST_LIQUIDATION_NOT_SUPPORTED");
  const manualPost = await post(owner, "/api/khoan-phai-thu/payment/create", {
    ma_khoan_phai_thu: afterMoveOut.ma_thanh_toan, so_tien: 250, phuong_thuc: "TIEN_MAT", ngay_thanh_toan: new Date().toISOString(),
  }, randomUUID());
  assert.equal(manualPost.response.status, 201, JSON.stringify(manualPost.body));
  await balance(afterMoveOut, 250, 350);
  assert.equal((await cancel(owner, manualPost.body.data.ma_giao_dich, "Đảo ghi nhận nợ thanh lý")).response.status, 200);
  await balance(afterMoveOut, 0, 600);
});

test("FIX-06 TEN-PAY-12–18 tenant reads pending, confirmed and cancelled amounts after owner actions", async () => {
  const owner = await login(integration.landlord);
  const renter = await createFreshRental(owner, "TEN-PAY");
  const other = await createFreshRental(owner, "TEN-PAY B");
  const bill = await createBill(renter, 1);
  const draft = await createBill(renter, 2, { sent: false });
  const billB = await createBill(other, 1);
  const billId = bill.ma_thanh_toan;
  const billPath = `/api/khoan-phai-thu/${billId}`;
  const historyPath = `/api/khoan-phai-thu/payment/list?ma_thanh_toan=${billId}`;
  const read = (token, path) => request(path, { headers: headers(token) });
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  const revenue = async () => {
    const report = await read(owner, `/api/v1/reports/cashflow?buildingId=${renter.building.ma_can}&from=${day}&to=${day}`);
    assert.equal(report.response.status, 200, JSON.stringify(report.body));
    return report.body.data.totalRevenue;
  };
  const collect = await post(owner, "/api/khoan-phai-thu/payment/create", {
    ma_khoan_phai_thu: billId, ngay_thanh_toan: day, so_tien: 400000, phuong_thuc: "Tiền mặt",
  }, randomUUID());
  assert.equal(collect.response.status, 201, JSON.stringify(collect.body));
  const initialId = collect.body.data.ma_giao_dich;
  const priorRevenue = await revenue();

  const listed = await read(renter.tenantToken, "/api/khoan-phai-thu");
  assert.equal(listed.response.status, 200);
  assert.deepEqual(listed.body.data.map(row => row.ma_thanh_toan), [billId]);
  assert.equal(code(await read(renter.tenantToken, `/api/khoan-phai-thu/${draft.ma_thanh_toan}`)), "RESOURCE_NOT_FOUND");
  assert.equal(code(await submit(renter.tenantToken, draft, "300000")), "BILL_NOT_SENT");
  assert.equal(code(await read(other.tenantToken, billPath)), "RESOURCE_NOT_FOUND");
  const foreignBuilding = await read(renter.tenantToken, `/api/khoan-phai-thu?ma_can=${other.building.ma_can}`);
  assert.deepEqual(foreignBuilding.body.data, []);
  assert.equal(code(await read(renter.tenantToken, `/api/khoan-phai-thu/${billB.ma_thanh_toan}`)), "RESOURCE_NOT_FOUND");
  assert.deepEqual((await read(other.tenantToken, historyPath)).body.data, []);

  const created = await submit(renter.tenantToken, bill, "300000");
  assert.equal(created.response.status, 201, JSON.stringify(created.body));
  const proofId = created.body.data.ma_giao_dich;
  const original = await fetch(`${integration.baseUrl}${evidence(proofId)}`, { headers: headers(owner) });
  assert.equal(original.status, 200);
  assert.deepEqual(Buffer.from(await original.arrayBuffer()), png);
  assert.equal(code(await read(other.tenantToken, `/api/khoan-phai-thu/payment/${proofId}`)), "RESOURCE_NOT_FOUND");
  assert.equal(code(await read(other.tenantToken, evidence(proofId))), "RESOURCE_NOT_FOUND");
  const view = async (state, paid, remaining) => {
    const invoice = await read(renter.tenantToken, billPath);
    assert.equal(invoice.response.status, 200);
    assert.equal(Number(invoice.body.data.tong_da_thanh_toan), paid);
    assert.equal(Number(invoice.body.data.so_tien_con_no), remaining);
    assert.equal(invoice.body.data.trang_thai, "THANH_TOAN_MOT_PHAN");
    assert.equal(invoice.body.data.isOverdue, true);
    assert.equal(invoice.body.data.hopDong.phongTro.canTro.ten_can, renter.building.ten_can);
    const result = await read(renter.tenantToken, historyPath);
    assert.equal(result.response.status, 200);
    assert.equal(result.body.data.length, 2);
    const proof = result.body.data.find(row => row.ma_giao_dich === proofId);
    assert.equal(proof.trang_thai_xac_nhan, state);
    assert.equal(Number(proof.so_tien), 300000);
    assert.equal(result.body.data.find(row => row.ma_giao_dich === initialId).trang_thai_xac_nhan, "DA_XAC_NHAN");
    assert.equal(Object.hasOwn(proof, "ly_do_huy"), false);
    const debt = await read(owner, "/api/v1/debt");
    assert.equal(debt.response.status, 200);
    assert.equal(Number(debt.body.data.find(row => row.ma_thanh_toan === billId)?.so_tien_con_no), remaining);
    return proof;
  };
  await view("CHO_XAC_NHAN", 400000, 600000);
  assert.equal(await revenue(), priorRevenue);
  assert.equal((await confirm(owner, proofId)).response.status, 200);
  assert.equal(code(await confirm(owner, proofId)), "PAYMENT_NOT_PENDING");
  await view("DA_XAC_NHAN", 700000, 300000);
  assert.equal(await revenue(), priorRevenue + 300000);
  assert.equal((await cancel(owner, proofId, "Lần thu ghi nhầm")).response.status, 200);
  assert.ok((await view("DA_HUY", 400000, 600000)).ngay_huy);
  assert.equal(await revenue(), priorRevenue);
  assert.equal(await KhoanThu.count({ where: { ma_giao_dich_thanh_toan: proofId } }), 1);
});
