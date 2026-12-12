const express = require("express");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const sessions = require("../services/paymentSession.service");
const webhook = require("../services/paymentWebhook.service");
const mockpay = require("../services/mockpay.service");

const router = express.Router();
const tenant = authorize("KHACH_THUE");
const landlord = authorize("CHU_TRO");
const requestsByIp = new Map();
let currentMinute;

function webhookLimit(req, res, next) {
  const minute = Math.floor(Date.now() / 60000);
  if (minute !== currentMinute) {
    requestsByIp.clear();
    currentMinute = minute;
  }
  const count = requestsByIp.get(req.ip) || 0;
  if (count >= 60 || (!count && requestsByIp.size >= 1024)) {
    res.set("Retry-After", String(60 - Math.floor(Date.now() / 1000) % 60));
    return res.apiError(429, "WEBHOOK_RATE_LIMIT", "Đã vượt giới hạn gửi webhook.");
  }
  requestsByIp.set(req.ip, count + 1);
  next();
}

function webhookAvailable(_req, res, next) {
  try {
    webhook.requireSecret();
    next();
  } catch (error) {
    if (error.code === "PAYMENT_WEBHOOK_UNAVAILABLE") return res.apiError(error.status, error.code, error.message);
    next(error);
  }
}

router.post("/webhook", webhookAvailable, webhookLimit, express.raw({ type: "application/json", limit: "8kb", inflate: false }),
  async (req, res, next) => {
    try {
      const result = await webhook.verifyAndProcess(req.body, {
        timestamp: req.get("X-Mockpay-Timestamp"),
        digest: req.get("X-Mockpay-Signature"),
      });
      res.apiSuccess(result);
    } catch (error) { next(error); }
  });

router.use(express.json({ limit: "8kb" }), auth);
router.get("/status", tenant, (_req, res) => res.apiSuccess({ enabled: true }));
router.post("/bills/:id/sessions", tenant, async (req, res, next) => {
  try { res.apiSuccess(await sessions.create(req.user, req.params.id, req.body?.amount), null, 201); } catch (error) { next(error); }
});
router.get("/sessions/:id", tenant, async (req, res, next) => {
  try { res.apiSuccess(sessions.dto(await sessions.getTenantSession(req.user, req.params.id))); } catch (error) { next(error); }
});
router.post("/sessions/:id/events", tenant, async (req, res, next) => {
  try { res.apiSuccess(await mockpay.simulate(req.user, req.params.id, req.body?.action)); }
  catch (error) {
    if (error.code === "PAYMENT_WEBHOOK_UNAVAILABLE") return res.apiError(error.status, error.code, error.message);
    next(error);
  }
});
router.get("/events", landlord, async (req, res, next) => {
  try { res.apiSuccess(await webhook.listReview(req.user, req.query)); } catch (error) { next(error); }
});
router.patch("/events/:id", landlord, async (req, res, next) => {
  try { res.apiSuccess(await webhook.review(req.user, req.params.id, req.body)); } catch (error) { next(error); }
});

module.exports = router;
