const { isIP } = require("node:net");
const { normalizeIp, trustedProxy } = require("../config/paymentSimulator");

function clientIp(req, proxy) {
  const peer = normalizeIp(req.socket.remoteAddress);
  if (!proxy || peer !== proxy) return peer;
  const forwarded = normalizeIp(req.get("X-Forwarded-For")?.trim());
  return isIP(forwarded) ? forwarded : peer;
}

function paymentWebhookLimit({ now = Date.now, proxy = trustedProxy() } = {}) {
  const requestsByIp = new Map();
  let currentMinute;
  return (req, res, next) => {
    const seconds = Math.floor(now() / 1000);
    const minute = Math.floor(seconds / 60);
    if (minute !== currentMinute) {
      requestsByIp.clear();
      currentMinute = minute;
    }
    const ip = clientIp(req, proxy);
    const count = requestsByIp.get(ip) || 0;
    if (count >= 60 || (!count && requestsByIp.size >= 1024)) {
      res.set("Retry-After", String(60 - seconds % 60));
      return res.apiError(429, "WEBHOOK_RATE_LIMIT", "Đã vượt giới hạn gửi webhook.");
    }
    requestsByIp.set(ip, count + 1);
    next();
  };
}

module.exports = { clientIp, paymentWebhookLimit };
