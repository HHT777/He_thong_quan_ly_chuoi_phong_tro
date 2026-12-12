const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const file = path.resolve(__dirname, "../src/services/tenantAccount.service.js");

for (const [method, args, resource] of [
  ["updateStatus", ["account", "DA_KHOA", "owner"], "account"],
  ["resetPassword", ["customer", "owner"], "tenant"],
]) {
  test(`D64 ${method} requires a creator match for account actions on an uncontracted profile`, async () => {
    const transaction = {};
    const checked = new Error("Required draft policy reached");
    const dependencies = {
      sequelize: require("sequelize"),
      "../config/database": { transaction: async (options, run) => (run || options)(transaction) },
      "../models": {},
      "./ownership.service": {
        assertOwned: async (_user, scope, id, options) => {
          assert.equal(scope, resource);
          assert.equal(id, args[0]);
          assert.equal(options.transaction, transaction);
          assert.equal(options.requireDraftOwner, true);
          throw checked;
        },
      },
      "./auditLog.service": {},
      "./accountLockTask.service": {},
    };
    const module = { exports: {} };
    vm.runInNewContext(fs.readFileSync(file, "utf8"), {
      module,
      require(name) {
        assert.ok(name in dependencies, name);
        return dependencies[name];
      },
    }, { filename: file });
    await assert.rejects(module.exports[method](...args), (error) => error === checked);
  });
}
