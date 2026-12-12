const { isIP } = require("node:net");

const normalizeIp = (ip = "") => ip.startsWith("::ffff:") && isIP(ip.slice(7)) === 4 ? ip.slice(7) : ip;
function trustedProxy(env = process.env) {
  const ip = normalizeIp(env.PAYMENT_WEBHOOK_TRUSTED_PROXY?.trim());
  return isIP(ip) ? ip : "";
}
const isDemo = (env = process.env) => env.APP_PROFILE === "demo";
const enabled = (env = process.env) => env.PAYMENT_SIMULATOR_ENABLED === "true"
  && (env.NODE_ENV !== "production" || isDemo(env));
function warnIgnoredReset(env = process.env, logger = console) {
  if (env.DEMO_RESET_ON_START === "true" && !isDemo(env)) {
    logger.warn("DEMO_RESET_ON_START bị bỏ qua ngoài chế độ demo.");
  }
}
function positiveInteger(input, fallback) {
  const value = Number(input);
  return Number.isSafeInteger(value) && value > 0 && value <= 10080 ? value : fallback;
}
const sessionTtl = (env = process.env) => positiveInteger(env.PAYMENT_SESSION_TTL_MINUTES, 15);
const tolerance = (env = process.env) => positiveInteger(env.PAYMENT_WEBHOOK_TOLERANCE_SECONDS, 300);
const secret = (env = process.env) => env.PAYMENT_WEBHOOK_SECRET?.trim() ? env.PAYMENT_WEBHOOK_SECRET : "";

module.exports = { enabled, isDemo, warnIgnoredReset, sessionTtl, tolerance, secret, trustedProxy, normalizeIp };
