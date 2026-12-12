const test = require("node:test");
const assert = require("node:assert/strict");
const { enabled, warnIgnoredReset } = require("../src/config/paymentSimulator");

test("D46 gates the simulator across runtime, profile and switch settings", () => {
  for (const [NODE_ENV, APP_PROFILE, PAYMENT_SIMULATOR_ENABLED, expected] of [
    ["production", "", "false", false],
    ["production", "", "true", false],
    ["production", "demo", "false", false],
    ["production", "demo", "true", true],
    ["development", "", "false", false],
    ["development", "", "true", true],
    ["development", "demo", "false", false],
    ["development", "demo", "true", true],
  ]) assert.equal(enabled({ NODE_ENV, APP_PROFILE, PAYMENT_SIMULATOR_ENABLED }), expected);
  assert.equal(enabled({ NODE_ENV: "development" }), false);
});

test("D47 warns when the reset switch is passed outside demo", () => {
  const warnings = [];
  const logger = { warn: (message) => warnings.push(message) };
  warnIgnoredReset({ DEMO_RESET_ON_START: "true" }, logger);
  warnIgnoredReset({ DEMO_RESET_ON_START: "true", APP_PROFILE: "demo" }, logger);
  warnIgnoredReset({}, logger);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /DEMO_RESET_ON_START/);
});
