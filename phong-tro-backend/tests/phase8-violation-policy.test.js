const test = require("node:test");
const assert = require("node:assert/strict");
const db = require("../src/config/database");
const { HopDong, ViPhamHopDong } = require("../src/models");
const AuditLog = require("../src/models/AuditLog");
const ownership = require("../src/services/ownership.service");
const violations = require("../src/services/contractViolation.service");

test("D63 an owned violation write checks scope under the contract lock before writing", async (t) => {
  const transaction = { LOCK: { UPDATE: "UPDATE" } };
  const sequence = [];
  t.mock.method(db, "transaction", async (work) => work(transaction));
  t.mock.method(HopDong, "findByPk", async (id, options) => {
    assert.equal(id, "contract");
    assert.deepEqual(options, { transaction, lock: transaction.LOCK.UPDATE });
    sequence.push("lock");
    return { ma_hop_dong: id };
  });
  t.mock.method(ownership, "assertOwned", async (user, type, id, options) => {
    assert.deepEqual(user, { vai_tro: "CHU_TRO", ma_tai_khoan: "owner" });
    assert.equal(type, "contract");
    assert.equal(id, "contract");
    assert.equal(options.transaction, transaction);
    sequence.push("scope");
  });
  t.mock.method(ViPhamHopDong, "create", async (_values, options) => {
    assert.equal(options.transaction, transaction);
    sequence.push("write");
    return { ma_vi_pham: "violation" };
  });
  t.mock.method(AuditLog, "create", async (_values, options) => {
    assert.equal(options.transaction, transaction);
    sequence.push("audit");
  });
  await violations.create("contract", { content: "Inspection record", clause: "5" }, "owner");
  assert.deepEqual(sequence, ["lock", "scope", "write", "audit"]);
});
