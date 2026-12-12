const { randomUUID } = require("node:crypto");
const { SuKienWebhook } = require("../models");
const sessions = require("./paymentSession.service");
const webhook = require("./paymentWebhook.service");

async function simulate(user, sessionId, action, { signingSecret = webhook.requireSecret() } = {}) {
  if (!["SUCCESS", "FAILED", "EXPIRED", "duplicate", "late"].includes(action)) {
    throw sessions.fail(422, "INVALID_SIMULATOR_ACTION", "Thao tác mô phỏng không hợp lệ.");
  }
  const session = await sessions.getTenantSession(user, sessionId);
  const send = (type, { eventId = randomUUID(), billId = session.ma_thanh_toan, amount = session.so_tien } = {}) => {
    const raw = Buffer.from(JSON.stringify({ eventId, type, amount, billId, sessionId }));
    const timestamp = String(Math.floor(Date.now() / 1000));
    const digest = webhook.signature(signingSecret, timestamp, raw).toString("hex");
    return webhook.verifyAndProcess(raw, { timestamp, digest });
  };
  if (action === "duplicate") {
    const prior = await SuKienWebhook.findOne({ where: { provider: "MOCKPAY", ma_phien: sessionId },
      order: [["nhan_luc", "DESC"], ["ma_su_kien", "DESC"]] });
    if (!prior) throw sessions.fail(409, "NO_EVENT_TO_REPLAY", "Phiên chưa có sự kiện để gửi trùng.");
    return send(prior.loai, { eventId: prior.event_id, billId: prior.ma_thanh_toan_bao, amount: prior.so_tien });
  }
  if (action === "late") {
    if (!["PENDING", "EXPIRED"].includes(session.trang_thai)) {
      throw sessions.fail(409, "SESSION_CANNOT_SIMULATE_LATE", "Phiên cần đang chờ hoặc đã hết hạn.");
    }
    if (session.trang_thai === "PENDING") await send("EXPIRED");
    return send("SUCCESS");
  }
  return send(action);
}

module.exports = { simulate };
