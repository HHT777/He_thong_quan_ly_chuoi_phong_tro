const enabled = (env = process.env) => env.PAYMENT_SIMULATOR_ENABLED === "true" && env.NODE_ENV !== "production";
function positiveInteger(input, fallback) {
  const value = Number(input);
  return Number.isSafeInteger(value) && value > 0 && value <= 10080 ? value : fallback;
}
const sessionTtl = (env = process.env) => positiveInteger(env.PAYMENT_SESSION_TTL_MINUTES, 15);
const tolerance = (env = process.env) => positiveInteger(env.PAYMENT_WEBHOOK_TOLERANCE_SECONDS, 300);
const secret = (env = process.env) => env.PAYMENT_WEBHOOK_SECRET?.trim() ? env.PAYMENT_WEBHOOK_SECRET : "";

module.exports = { enabled, sessionTtl, tolerance, secret };
