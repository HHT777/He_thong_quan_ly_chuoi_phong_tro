const test = require("node:test");
const assert = require("node:assert/strict");
const net = require("node:net");

test("direct unit runner strips database configuration and prevents MySQL connections before dialing", () => {
  assert.equal(process.env.NODE_ENV, "test");
  for (const name of ["DB_HOST", "DB_PORT", "DB_NAME"]) assert.ok(!process.env[name], name);
  assert.deepEqual(require("dotenv").config(), { parsed: {} });
  assert.throws(() => require("mysql2").createConnection({ port: 3318 }), { code: "UNIT_TEST_MYSQL_FORBIDDEN" });
  assert.throws(() => require("mysql2/promise").createPool({ port: 3318 }), { code: "UNIT_TEST_MYSQL_FORBIDDEN" });
  assert.throws(() => net.connect({ port: 3318, host: "127.0.0.1" }), { code: "UNIT_TEST_MYSQL_FORBIDDEN" });
});
