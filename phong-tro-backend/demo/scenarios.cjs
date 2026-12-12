const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const bcrypt = require("bcryptjs");
const m = require("../src/models");
const { id, seedTransaction } = require("./seed-transaction.cjs");
const { demoTarget, markerKey, completeMarker } = require("./target.cjs");
const { getUploadContext } = require("../src/config/uploadFilesystem");
const { businessDate, addBusinessDays } = require("../src/utils/businessDate.util");
const contracts = require("../src/services/hopDong.service");
const bills = require("../src/services/khoanPhaiThu.service");
const billing = require("../src/services/billingCron.service");
const ledger = require("../src/services/paymentLifecycle.service");
const sessions = require("../src/services/paymentSession.service");
const webhook = require("../src/services/paymentWebhook.service");
const move = require("../src/services/moveOutRequest.service");
const cancel = require("../src/services/moveOutCancellation.service");
const settlement = require("../src/services/moveOut.service");
const supplier = require("../src/services/supplierCost.service");
const periodLock = require("../src/services/periodLock.service");
const evidence = require("../src/services/paymentEvidence.service");
const { getCashflow } = require("../src/services/cashflowReport.service");
const { writeAuditLog } = require("../src/services/auditLog.service");
const { createIdempotent } = require("../src/services/notification.service");

const loginFor = (number) => `00090${String(number).padStart(5, "0")}`;
const ownerLogin = loginFor(0);
const stage = (name) => Object.assign(new Error("Demo seed failed"), { demoStage: name });

async function signed(session, key, type, now, amount = session.amount) {
  const raw = Buffer.from(JSON.stringify({ eventId: key, type, sessionId: session.id, billId: session.billId, amount }));
  const timestamp = String(Math.floor(now.getTime() / 1000));
  const digest = webhook.signature(webhook.requireSecret(), timestamp, raw).toString("hex");
  return webhook.verifyAndProcess(raw, { timestamp, digest }, now);
}

async function account(number, role, hash, transaction) {
  return m.TaiKhoan.create({ ma_tai_khoan: id(`account:${number}`), ten_dang_nhap: loginFor(number),
    mat_khau: hash, vai_tro: role, trang_thai: "HOAT_DONG", bat_buoc_doi_mat_khau: false }, { transaction });
}

async function checkAccounting() {
  const sequelize = require("../src/config/database");
  const [rows] = await sequelize.query(`
    SELECT b.maThanhToan
    FROM ThanhToan b
    LEFT JOIN GiaoDichThanhToan p ON p.maThanhToan=b.maThanhToan AND p.trangThaiXacNhan='DA_XAC_NHAN'
    GROUP BY b.maThanhToan,b.tongPhaiTra,b.soTienConNo,b.tongDaThanhToan
    HAVING b.soTienConNo<0 OR b.tongPhaiTra<>COALESCE(SUM(p.soTien),0)+b.soTienConNo
      OR b.tongDaThanhToan<>COALESCE(SUM(p.soTien),0)`);
  assert.equal(rows.length, 0);
}

const reportExpected = [13300000, 3580000, 9720000, 13300000, 3830000, 250000, 9470000, 920000, 50000];
function reportValues(report) {
  return [report.totalRevenue, report.totalExpenses, report.profit, report.accrual.receivable,
    report.accrual.expensesIncurred, report.accrual.outstandingPayable, report.accrual.profit,
    report.utilityMargin[0].electricity.margin, report.utilityMargin[0].water.margin];
}

async function run({ now = new Date(), failAt } = {}) {
  demoTarget();
  const password = process.env.DEMO_ACCOUNT_PASSWORD;
  if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password) > 72) throw stage("ACCOUNT_PASSWORD_REQUIRED");
  const hash = await bcrypt.hash(password, 12);
  const today = businessDate(now);
  const previous = addBusinessDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
  const current = today.slice(0, 7);
  const monthStart = `${previous}-01`;
  const start = addBusinessDays(monthStart, -40);
  const reportDay = `${previous}-18`;
  const paymentsDay = new Date(`${reportDay}T03:00:00Z`);
  const roster = {};
  const targets = {};
  const createdFiles = [];
  let step = "ACCOUNTS";
  function checkpoint(name) {
    step = name;
    if (failAt === name) throw stage(name);
  }

  try {
    return await seedTransaction(async (transaction, keepId) => {
      assert.equal(await m.TaiKhoan.count(), 0, "Expected an empty demo before seeding");
      const ownerAccount = await account(0, "CHU_TRO", hash, transaction);
      const actor = ownerAccount.ma_tai_khoan;
      const owner = { ma_tai_khoan: actor, vai_tro: "CHU_TRO" };
      const landlord = await m.ChuTro.create({ ma_chu_tro: id("owner"), ho_ten: "Chủ trọ demo", so_dien_thoai: ownerLogin, ma_tai_khoan: actor }, { transaction });
      const building = async (key, title) => m.CanTro.create({
        ma_can: id(`building:${key}`), ten_can: title, dia_chi: "Địa chỉ giả lập", ma_chu_tro: landlord.ma_chu_tro,
      }, { transaction });
      const general = await building("general", "Demo · Công nợ và thanh lý");
      const utilities = await building("utility", "Demo · Điện nước 3A");
      const locked = await building("locked", "Demo · Chỉ số và kỳ đã khóa");
      async function rental(key, number, site = general, { end = addBusinessDays(today, 180), initial = 0 } = {}) {
        const login = loginFor(number);
        const accountRow = await account(number, "KHACH_THUE", hash, transaction);
        const room = await m.PhongTro.create({ ma_phong: id(`room:${key}`), ma_can: site.ma_can, so_phong: key,
          dien_tich: 25, gia_thue: 3000000, so_nguoi_toi_da: 2, trang_thai: "TRONG" }, { transaction });
        const contract = await contracts.createHopDong({
          ma_hop_dong: id(`contract:${key}`), ma_phong: room.ma_phong, ngay_bat_dau: start, ngay_ket_thuc: end,
          gia_thue: 3000000, don_gia_dien: 4000, don_gia_nuoc: 100000, tien_coc: 2500000, ngay_nhan_coc: start,
          dieu_khoan: "Hợp đồng dùng thử", da_co_ban_giay_ky: true, chi_so_dien_ban_dau: initial,
          khachThue: { ma_khach_thue: id(`tenant:${key}`), ho_ten: `Khách demo ${key}`, so_dien_thoai: login,
            cccd_giay_to: `DEMO-${key}`, ma_tai_khoan: accountRow.ma_tai_khoan },
        }, actor);
        roster[key] = { login, contractId: contract.ma_hop_dong, buildingId: site.ma_can, roomId: room.ma_phong };
        return { key, site, room, contract, tenant: { vai_tro: "KHACH_THUE", ma_tai_khoan: accountRow.ma_tai_khoan, ma_khach_thue: contract.ma_khach_thue } };
      }
      async function billFor(r, period, rent, electricity = 0, water = 0) {
        const bill = await bills.createKhoanPhaiThu({ ma_hop_dong: r.contract.ma_hop_dong, ky: period,
          tien_phong: rent, tien_dien: electricity, tien_nuoc: water, tong_phai_thanh_toan: rent + electricity + water }, actor);
        const sentOn = period === current ? now : paymentsDay;
        assert.equal((await billing.sendOne(bill.ma_thanh_toan, actor, sentOn)).sent, true);
        roster[r.key].billId = bill.ma_thanh_toan;
        return bill.reload({ transaction });
      }
      async function cash(r, bill, amount, date = now) {
        return ledger.recordConfirmedCash({ bill, amount, buildingId: r.site.ma_can, recordedAt: date,
          paymentId: id(`cash:${r.key}`), note: "Thu tiền mẫu" }, transaction);
      }

      checkpoint("DEBT");
      for (const [number, key, total, amount, period] of [
        [1, "CN-01", 3000000, 3000000, current], [2, "CN-02", 3000000, 1000000, current],
        [3, "CN-03", 100000, 60000, current], [4, "CN-04", 3000000, 0, previous],
      ]) {
        const r = await rental(key, number);
        const bill = await billFor(r, period, total);
        const session = key === "CN-03" ? await sessions.create(r.tenant, bill.ma_thanh_toan, 100000, now) : null;
        if (amount) await cash(r, bill, amount);
        if (session) assert.equal((await signed(session, `demo-${key}`, "SUCCESS", now)).result, "DA_GHI_THU");
      }
      const debt = await require("../src/services/debtLifecycle.service").run({ now, actorId: actor });
      assert.equal(debt.errors.length, 0);

      checkpoint("MOCKPAY");
      for (const [number, key, outcome] of [[5, "MP-01", "SUCCESS"], [6, "MP-02", "FAILED"],
        [7, "MP-03", "LATE"], [8, "MP-04", "DUPLICATE"], [9, "MP-05", "REVIEW"], [10, "MP-06", "PENDING"]]) {
        const r = await rental(key, number);
        const bill = await billFor(r, current, 3000000);
        const session = await sessions.create(r.tenant, bill.ma_thanh_toan, 1000000, outcome === "LATE" ? new Date(now - 86400000) : now);
        roster[key].sessionId = session.id;
        if (outcome === "PENDING") continue;
        if (outcome === "LATE") assert.equal(await sessions.expireDue(now), 1);
        const event = await signed(session, `demo-${key}`, outcome === "FAILED" ? "FAILED" : "SUCCESS", now,
          outcome === "REVIEW" ? 1000001 : session.amount);
        assert.equal(event.result, { FAILED: "DA_CAP_NHAT", REVIEW: "CAN_XEM_LAI" }[outcome] || "DA_GHI_THU");
        if (outcome === "DUPLICATE") assert.equal((await signed(session, `demo-${key}`, "SUCCESS", now)).result, "BO_QUA_TRUNG");
      }

      checkpoint("UTILITIES");
      for (const [number, electricity] of [[11, 1400000], [12, 1300000], [13, 1300000]]) {
        const r = await rental(`DN-${number - 10}`, number, utilities);
        const bill = await billFor(r, previous, 3000000, electricity, 100000);
        await cash(r, bill, 3100000 + electricity, paymentsDay);
      }
      const management = require("../src/controllers/management.controller");
      let expense;
      await management.createChiPhi({ user: owner, get: () => undefined,
        body: { ma_can: utilities.ma_can, pham_vi: "CAN_TRO", ngay_phat_sinh: reportDay, so_tien: 500000, loai_khoan_chi: "SUA_CHUA" } },
      { status: () => ({ json: (response) => { expense = response.data; } }) }, (error) => { throw error; });
      assert.ok(expense);
      await supplier.write(owner, utilities.ma_can, previous, "DIEN", "create",
        { nguon: "DONG_HO_TONG", luong: 1100, don_gia: 2800, so_tien: 3080000, trang_thai_tra: "DA_TRA", ngay_tra: reportDay });
      await supplier.write(owner, utilities.ma_can, previous, "NUOC", "create",
        { nguon: "HOA_DON_NCC", so_tien: 250000, trang_thai_tra: "CHUA_TRA" });
      await supplier.write(owner, locked.ma_can, previous, "NUOC", "create",
        { nguon: "UOC_TINH", ghi_chu: "Dựa theo hóa đơn tháng trước", so_tien: 250000, trang_thai_tra: "CHUA_TRA" });
      const meter = await rental("DN-METER", 14, locked, { initial: 200 });
      const missing = await rental("DN-MISSING", 15, locked, { initial: 300 });
      const meterController = require("../src/controllers/meterReading.controller");
      async function reading(r, period, value) {
        await meterController.manual({ body: { roomId: r.room.ma_phong, period, readingValue: value }, user: owner,
          get: () => "demo-electric-reading" }, { apiSuccess() {}, apiError(status, code) { throw stage(code); } },
        (error) => { throw error; });
      }
      const meterBaseline = addBusinessDays(monthStart, -1).slice(0, 7);
      await reading(meter, meterBaseline, 200);
      await reading(missing, meterBaseline, 300);
      await require("../src/services/meterReplacement.service").create({ roomId: meter.room.ma_phong, period: previous,
        replacementDate: `${previous}-14`, oldFinalReading: 350, newStartReading: 10, reason: "Thay công tơ hỏng" }, {}, owner);
      await reading(meter, previous, 260);
      await periodLock.setLocked(owner, locked.ma_can, previous, true, null, now);
      targets.utilityBuildingId = utilities.ma_can;
      targets.lockedBuildingId = locked.ma_can;
      targets.period = previous;

      checkpoint("MOVE_OUT");
      for (const [number, key, disposition] of [[16, "TP-01", "due"], [17, "TP-02", "start"],
        [18, "TP-03", "withdraw"], [19, "TP-04", "propose"], [20, "TP-05", "confirm"], [21, "TK-01", "debt"], [22, "TK-02", "refund"]]) {
        const r = await rental(key, number, general, disposition === "due" ? { end: today } : {});
        if (disposition === "debt") await billFor(r, previous, 9000000);
        const expectedMoveOutDate = disposition === "due" ? today : addBusinessDays(today, 10);
        const reason = "Demo đã thống nhất ngày bàn giao.";
        const request = await move.create(r.tenant, { type: "TRA_PHONG", contractId: r.contract.ma_hop_dong,
          expectedMoveOutDate, content: `Tình huống ${key}`, earlyReturnReason: reason });
        roster[key].requestId = request.ma_yeu_cau;
        if (disposition === "withdraw") {
          await cancel.withdraw(r.tenant, request.ma_yeu_cau, { reason });
          continue;
        }
        await move.approve({ request, approvedDate: expectedMoveOutDate, earlyReturnReason: reason, actorId: actor, transaction });
        await request.update({ trang_thai: "DA_PHE_DUYET", nguoi_xu_ly_id: actor, ngay_duyet: now }, { transaction });
        if (["propose", "confirm"].includes(disposition)) {
          const proposal = await cancel.propose(r.tenant, request.ma_yeu_cau, { reason });
          roster[key].proposalId = proposal.id;
          if (disposition === "confirm") await cancel.decide(owner, proposal.id, { decision: "approve", reason });
        }
        if (disposition === "due") assert.equal((await move.processDueMoveOuts({ now, actorId: actor })).processed, 1);
        if (["debt", "refund"].includes(disposition)) {
          await move.startToday(request.ma_yeu_cau, { reason }, actor, now);
          const result = await settlement.settle(r.contract.ma_hop_dong, { assetsChecked: true, debtReviewed: true,
            roomCondition: "Bàn giao đủ", inspectionDate: disposition === "refund" ? monthStart : today, finalElectricityReading: 0 }, actor, { now });
          roster[key].reportId = result.report.ma_bien_ban;
        }
      }

      checkpoint("NOTICE");
      const cancelled = await rental("TB-01", 23);
      const cancelledBill = await billFor(cancelled, current, 3000000);
      const payment = await cash(cancelled, cancelledBill, 1000000);
      await ledger.cancel(payment.ma_giao_dich, "Đảo khoản thu của kịch bản demo", actor);
      const notice = await createIdempotent({ ma_tai_khoan: cancelled.tenant.ma_tai_khoan, loai_thong_bao: "THANH_TOAN",
        noi_dung: "Thông báo mẫu liên kết một lần thu đã hủy.", khoa_su_kien: `THANH_TOAN_GHI_NHAN:${payment.ma_giao_dich}` }, { transaction });
      roster["TB-01"].notificationId = notice.row.ma_thong_bao;

      checkpoint("EVIDENCE");
      const proof = await rental("MC-01", 24);
      const proofBill = await billFor(proof, current, 3000000);
      const image = readFileSync(path.join(__dirname, "../seed/demo-seed-image.jpg"));
      const proofId = ledger.deterministicUuid(`payment-evidence:${proof.tenant.ma_tai_khoan}:demo-evidence-v1`);
      keepId(proofId);
      const upload = getUploadContext();
      const input = { amount: "1000000" };
      const file = { buffer: image, mimetype: "image/jpeg" };
      const { digest } = evidence.validateSubmission(proofBill.ma_thanh_toan, input, file, "demo-evidence-v1");
      const target = upload.resolve("payment-evidence", `${proofId}-${digest}`);
      if (!upload.exists(target)) createdFiles.push(target);
      const submission = await evidence.submit(proof.tenant, proofBill.ma_thanh_toan, input, file, "demo-evidence-v1");
      assert.equal(submission.payment.ma_giao_dich, proofId);
      roster["MC-01"].paymentId = proofId;

      checkpoint("VERIFY");
      await checkAccounting();
      const report = await getCashflow({ from: monthStart, to: addBusinessDays(`${current}-01`, -1), buildingId: utilities.ma_can,
        ownedBuildingIds: [utilities.ma_can] });
      assert.deepEqual(reportValues(report), reportExpected);
      await writeAuditLog({ transaction, actorId: actor, action: "DEMO_SEED_COMPLETE", entityType: "CauHinhHeThong",
        entityId: id("demo-marker"), after: { version: 1, scenarios: Object.keys(roster).length } });
      await m.CauHinhHeThong.bulkCreate([
        { ma_cau_hinh: id("demo-index"), khoa: "DEMO_SCENARIOS_V1", gia_tri: { roster, targets }, nguoi_cap_nhat_id: actor },
        { ma_cau_hinh: id("demo-marker"), khoa: markerKey, gia_tri: completeMarker, nguoi_cap_nhat_id: actor },
      ], { transaction });
      return { roster, targets };
    });
  } catch (error) {
    const uploads = getUploadContext();
    for (const target of createdFiles) if (uploads.exists(target)) uploads.unlink(target);
    const failure = stage(error.demoStage || step);
    failure.code = error.code || error.parent?.code || error.name;
    failure.location = (error.stack || "").match(/\/app\/(?:demo|src)\/[\w./-]+:\d+:\d+/g)?.slice(0, 6) || [];
    throw failure;
  }
}

module.exports = { run, checkAccounting, reportValues, reportExpected, ownerLogin };
