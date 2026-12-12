const express = require("express");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const sessions = require("../services/paymentSession.service");

const router = express.Router();
const tenant = authorize("KHACH_THUE");
router.use(express.json({ limit: "8kb" }), auth);
router.get("/status", tenant, (_req, res) => res.apiSuccess({ enabled: true }));
router.post("/bills/:id/sessions", tenant, async (req, res, next) => {
  try { res.apiSuccess(await sessions.create(req.user, req.params.id, req.body?.amount), null, 201); } catch (error) { next(error); }
});
router.get("/sessions/:id", tenant, async (req, res, next) => {
  try { res.apiSuccess(sessions.dto(await sessions.getTenantSession(req.user, req.params.id))); } catch (error) { next(error); }
});

module.exports = router;
