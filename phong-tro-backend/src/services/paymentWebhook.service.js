const { createHash, createHmac, timingSafeEqual, randomUUID } = require("node:crypto");
const { PhienThanhToan, SuKienWebhook, ThanhToan, HopDong, PhongTro, KhachThue, TienThuaThanhToan } = require("../models");
const config = require("../config/paymentSimulator");
const sessions = require("./paymentSession.service");
const lifecycle = require("./paymentLifecycle.service");
const { isDuplicate, createIdempotent } = require("./notification.service");
const { assertOwned, notFoundError, getOwnedBuildingIds } = require("./ownership.service");
const { writeAuditLog } = require("./auditLog.service");

const provider = "MOCKPAY";
const types = new Set(["SUCCESS", "FAILED", "EXPIRED"]);
const { fail, validId, cents, tx } = sessions;

function requireSecret() {
  const secret = config.secret();
  if (!secret) throw fail(503, "PAYMENT_WEBHOOK_UNAVAILABLE", "Webhook thanh toán hiện không khả dụng.");
  return secret;
}

function signature(secret, timestamp, raw) {
  return createHmac("sha256", secret).update(timestamp).update(".").update(raw).digest();
}

function decode(raw, headers, now) {
  const secret = requireSecret();
  const { timestamp, digest } = headers;
  const invalid = () => fail(401, "INVALID_WEBHOOK_SIGNATURE", "Không xác thực được webhook.");
  if (!Buffer.isBuffer(raw) || typeof timestamp !== "string" || !/^\d{1,12}$/.test(timestamp)
    || Math.abs(Math.floor(now.getTime() / 1000) - Number(timestamp)) > config.tolerance()
    || typeof digest !== "string" || !/^[0-9a-f]{64}$/i.test(digest)) throw invalid();
  if (!timingSafeEqual(Buffer.from(digest, "hex"), signature(secret, timestamp, raw))) throw invalid();
  let body;
  try { body = JSON.parse(raw.toString("utf8")); } catch { throw fail(422, "INVALID_WEBHOOK_BODY", "Nội dung sự kiện không hợp lệ."); }
  const amount = cents(body?.amount);
  if (typeof body?.eventId !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(body.eventId)
    || !types.has(body.type) || !validId(body.sessionId) || !validId(body.billId) || !amount) {
    throw fail(422, "INVALID_WEBHOOK_BODY", "Nội dung sự kiện không hợp lệ.");
  }
  return { ...body, amount, bodyDigest: createHash("sha256").update(raw).digest("hex") };
}

function decide(status, type, matches) {
  if (status === "SUCCESS") return "BO_QUA_DA_XU_LY";
  if (type === "SUCCESS") return matches && status !== "FAILED" ? "DA_GHI_THU" : "CAN_XEM_LAI";
  return status === "PENDING" && matches ? "DA_CAP_NHAT" : "BO_QUA_DA_XU_LY";
}

async function notify(accountId, event, message, paymentId, transaction) {
  if (!accountId) return;
  await createIdempotent({
    ma_tai_khoan: accountId, loai_thong_bao: "THANH_TOAN",
    khoa_su_kien: paymentId ? `THANH_TOAN_GHI_NHAN:${paymentId}` : `MOCKPAY_REVIEW:${event.ma_su_kien}`,
    noi_dung: message, thoi_diem_tao: event.nhan_luc,
  }, { transaction });
}

async function credit({ session, bill, event, buildingId, ownerId, actorId, now }, transaction) {
  const amount = cents(event.so_tien);
  const applied = Math.min(amount, cents(bill.so_tien_con_no) || 0);
  const surplus = amount - applied;
  const late = session.trang_thai === "EXPIRED" || session.het_han_luc <= now;
  const payment = await lifecycle.recordConfirmedCash({
    bill, amount: applied / 100, paymentId: randomUUID(), buildingId, recordedAt: now,
    note: "Thanh toán trực tuyến MOCKPAY", source: "CONG_THANH_TOAN",
  }, transaction);
  if (surplus) await TienThuaThanhToan.create({
    ma_giao_dich_nguon: payment.ma_giao_dich, so_tien: surplus / 100,
  }, { transaction });
  await sessions.updateSession(session, { trang_thai: "SUCCESS", dang_cho: null, den_tre: late,
    ma_giao_dich: payment.ma_giao_dich }, now, transaction);
  await writeAuditLog({ transaction, actorId, action: "MOCKPAY_PAYMENT_RECORDED",
    entityType: "GiaoDichThanhToan", entityId: payment.ma_giao_dich,
    after: { eventId: event.ma_su_kien, billId: bill.ma_thanh_toan, applied: applied / 100, surplus: surplus / 100, late } });
  const tenant = await KhachThue.findByPk(session.ma_khach_thue, { attributes: ["ma_tai_khoan"], transaction });
  await notify(tenant?.ma_tai_khoan, event, "Đã ghi nhận thanh toán trực tuyến.", payment.ma_giao_dich, transaction);
  if (late) await notify(ownerId, event, "Đã ghi thu thanh toán trực tuyến đến sau khi phiên hết hạn.", payment.ma_giao_dich, transaction);
}

async function lockSession(id, transaction) {
  const reference = await PhienThanhToan.findByPk(id, { attributes: ["ma_thanh_toan"], transaction });
  if (!reference) return {};
  const bill = await ThanhToan.findByPk(reference.ma_thanh_toan, { transaction, lock: transaction.LOCK.UPDATE });
  const session = await PhienThanhToan.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
  return { bill, session };
}

const eventResult = (event, duplicate = false) => ({
  eventId: event.event_id, result: duplicate ? "BO_QUA_TRUNG" : event.ket_qua,
  ...(duplicate ? { originalResult: event.ket_qua } : {}),
});

async function verifyAndProcess(raw, headers, now = new Date()) {
  const payload = decode(raw, headers, now);
  try {
    return await tx(async (transaction) => {
      let event;
      try {
        event = await SuKienWebhook.create({
          provider, event_id: payload.eventId, loai: payload.type, ma_phien: payload.sessionId,
          ma_thanh_toan_bao: payload.billId, so_tien: payload.amount / 100, ket_qua: "TU_CHOI",
          nhan_luc: now, body_digest: payload.bodyDigest,
        }, { transaction });
      } catch (error) {
        if (isDuplicate(error)) throw fail(409, "DUPLICATE_WEBHOOK_EVENT", "Sự kiện đã được tiếp nhận.");
        throw error;
      }
      const { bill, session } = await lockSession(payload.sessionId, transaction);
      if (!session || !bill) {
        await event.update({ ly_do: "SESSION_NOT_FOUND" }, { transaction });
        return eventResult(event);
      }
      const { buildingId, ownerId } = await sessions.contractOwner(session.ma_hop_dong, transaction);
      const matches = session.ma_thanh_toan.toLowerCase() === payload.billId.toLowerCase() && cents(session.so_tien) === payload.amount;
      const locallyExpired = session.trang_thai === "PENDING" && session.het_han_luc <= now;
      const status = locallyExpired ? "EXPIRED" : session.trang_thai;
      const result = decide(status, payload.type, matches);
      if (result === "DA_GHI_THU") {
        await credit({ session, bill, event, buildingId, ownerId, actorId: ownerId, now }, transaction);
      } else if (result === "DA_CAP_NHAT" || locallyExpired) {
        await sessions.updateSession(session, { trang_thai: locallyExpired ? "EXPIRED" : payload.type, dang_cho: null }, now, transaction);
      }
      const reason = result === "CAN_XEM_LAI" ? matches ? "FAILED_SESSION" : "SESSION_BILL_OR_AMOUNT_MISMATCH" : null;
      await event.update({ ket_qua: result, ly_do: reason }, { transaction });
      if (result === "CAN_XEM_LAI") await notify(ownerId, event, "Cần đối chiếu một sự kiện thanh toán trực tuyến.", null, transaction);
      if (result !== "BO_QUA_DA_XU_LY" || locallyExpired) await writeAuditLog({
        transaction, actorId: ownerId, action: "MOCKPAY_EVENT_PROCESSED",
        entityType: "SuKienWebhook", entityId: event.ma_su_kien,
        after: { sessionId: session.ma_phien, result, status: session.trang_thai }, reason,
      });
      return eventResult(event);
    });
  } catch (error) {
    if (error.code !== "DUPLICATE_WEBHOOK_EVENT") throw error;
    const prior = await SuKienWebhook.findOne({ where: { provider, event_id: payload.eventId } });
    if (!prior) throw error;
    return eventResult(prior, true);
  }
}

async function listReview(user, query) {
  const page = Number(query.page || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000 || (query.review !== undefined && query.review !== "true")) {
    throw fail(422, "INVALID_WEBHOOK_QUERY", "Bộ lọc sự kiện không hợp lệ.");
  }
  const buildings = await getOwnedBuildingIds(user);
  const { rows, count } = await SuKienWebhook.findAndCountAll({
    where: { provider, ...(query.review === "true" ? { ket_qua: "CAN_XEM_LAI", da_doi_soat: false } : {}) },
    include: [{ model: PhienThanhToan, as: "session", required: true, include: [{
      model: HopDong, as: "contract", required: true, attributes: [], include: [{
        model: PhongTro, as: "phongTro", required: true, where: { ma_can: buildings }, attributes: [],
      }],
    }] }],
    order: [["nhan_luc", "DESC"], ["ma_su_kien", "DESC"]], limit: 25, offset: (page - 1) * 25,
  });
  return { rows: rows.map((event) => ({
    id: event.ma_su_kien, eventId: event.event_id, type: event.loai, amount: event.so_tien, result: event.ket_qua,
    reviewed: Boolean(event.da_doi_soat), reason: event.ly_do, receivedAt: event.nhan_luc, session: sessions.dto(event.session),
    reportedBillId: event.ma_thanh_toan_bao,
  })), page, hasNext: page * 25 < count };
}

async function review(user, id, input, now = new Date()) {
  if (!validId(id)) throw notFoundError();
  const reason = typeof input?.reason === "string" ? input.reason.trim() : "";
  if (!["record", "ignore"].includes(input?.decision) || !reason || reason.length > 1000) {
    throw fail(422, "INVALID_WEBHOOK_REVIEW", "Chọn quyết định đối soát và nhập lý do.");
  }
  return tx(async (transaction) => {
    const reference = await SuKienWebhook.findByPk(id, { transaction });
    if (!reference) throw notFoundError();
    const { bill, session } = await lockSession(reference.ma_phien, transaction);
    if (!session) throw notFoundError();
    await assertOwned(user, "bill", bill.ma_thanh_toan, { transaction });
    const event = await SuKienWebhook.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (event.ket_qua !== "CAN_XEM_LAI" || event.da_doi_soat) throw fail(409, "WEBHOOK_REVIEW_CLOSED", "Sự kiện không còn chờ đối soát.");
    const reportedBillId = event.ma_thanh_toan_bao;
    const sessionBillId = bill.ma_thanh_toan;
    if (input.decision === "record") {
      if (reportedBillId.toLowerCase() !== sessionBillId.toLowerCase() && (input.confirmBillMismatch !== true || [...reason].length < 10)) {
        throw fail(422, "WEBHOOK_BILL_MISMATCH_CONFIRMATION_REQUIRED", "Xác nhận ghi vào phiếu của phiên và nhập lý do từ 10 ký tự.");
      }
      if (session.trang_thai === "SUCCESS") throw fail(409, "PAYMENT_SESSION_ALREADY_PAID", "Phiên đã có giao dịch ghi thu.");
      const { buildingId, ownerId } = await sessions.contractOwner(session.ma_hop_dong, transaction);
      await credit({ session, bill, event, buildingId, ownerId, actorId: user.ma_tai_khoan, now }, transaction);
    }
    await event.update({ da_doi_soat: true }, { transaction });
    await writeAuditLog({ transaction, actorId: user.ma_tai_khoan, action: "MOCKPAY_EVENT_REVIEWED",
      entityType: "SuKienWebhook", entityId: id,
      after: { decision: input.decision, paymentId: session.ma_giao_dich, reportedBillId, sessionBillId }, reason });
    return { ...eventResult(event), reviewed: true, paymentId: session.ma_giao_dich };
  });
}

module.exports = { requireSecret, signature, decide, verifyAndProcess, listReview, review };
