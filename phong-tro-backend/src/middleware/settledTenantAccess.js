const { ThanhToan, HopDong } = require("../models");

const id = "[0-9a-f-]{36}";
const notificationRead = new RegExp(`^/api/v1/notifications/${id}/read$`, "i");
const notificationDetail = new RegExp(`^/api/v1/notifications/${id}$`, "i");
const evidence = new RegExp(`^/api/v1/me/bills/(${id})/evidence$`, "i");
const startSession = new RegExp(`^/api/v1/payment-simulator/bills/(${id})/sessions$`, "i");
const sessionAccess = new RegExp(`^/api/v1/payment-simulator/sessions/(${id})(?:/events)?$`, "i");
const readPaths = new Set([
  "/api/auth/profile", "/api/v1/me/move-out-settlements",
  "/api/v1/notifications", "/api/v1/notifications/unread-count",
]);

async function allowed(req, tenantId) {
  const path = req.originalUrl.split("?")[0].replace(/\/$/, "");
  if (req.method === "GET" && path === "/api/v1/payment-simulator/status") return true;
  const sessionId = ["GET", "POST"].includes(req.method) && sessionAccess.exec(path)?.[1];
  if (sessionId) {
    const session = await require("../models").PhienThanhToan.findOne({ where: { ma_phien: sessionId, ma_khach_thue: tenantId },
      attributes: ["ma_thanh_toan"] });
    if (!session) return true;
    return Boolean(await ThanhToan.findOne({
      where: { ma_thanh_toan: session.ma_thanh_toan, loai_thanh_toan: "SAU_THANH_LY" }, attributes: ["ma_thanh_toan"],
      include: [{ model: HopDong, as: "hopDong", required: true, attributes: [],
        where: { ma_khach_thue: tenantId, trang_thai: "DA_THANH_LY" } }],
    }));
  }
  if (req.method === "GET") return readPaths.has(path) || notificationDetail.test(path);
  if (req.method === "PATCH") {
    return ["/api/v1/notifications/read", "/api/v1/notifications/read-all"].includes(path) || notificationRead.test(path);
  }
  const billId = req.method === "POST" && (evidence.exec(path)?.[1] || startSession.exec(path)?.[1]);
  if (!billId) return false;
  return Boolean(await ThanhToan.findOne({
    where: { ma_thanh_toan: billId, loai_thanh_toan: "SAU_THANH_LY" }, attributes: ["ma_thanh_toan"],
    include: [{ model: HopDong, as: "hopDong", required: true, attributes: [],
      where: { ma_khach_thue: tenantId, trang_thai: "DA_THANH_LY" } }],
  }));
}

module.exports = { allowed };
