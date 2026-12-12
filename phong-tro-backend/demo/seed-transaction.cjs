const { AsyncLocalStorage } = require("node:async_hooks");
const { createHash } = require("node:crypto");
const sequelize = require("../src/config/database");

function id(label) {
  const hex = createHash("sha256").update(`qlpt-demo-v1:${label}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

async function seedTransaction(work) {
  const context = new AsyncLocalStorage();
  const transaction = sequelize.transaction;
  const query = sequelize.query;
  const sequences = new Map();
  const explicitIds = new Set();
  const stable = (row) => {
    if (!row.isNewRecord) return;
    const { name, primaryKeyAttribute: key } = row.constructor;
    const value = row.getDataValue(key);
    if (typeof value === "string" && !explicitIds.has(value) && /^[a-f0-9-]{14}4[a-f0-9-]{21}$/i.test(value)) {
      const ordinal = (sequences.get(name) || 0) + 1;
      sequences.set(name, ordinal);
      row.setDataValue(key, id(`${name}:${ordinal}`));
    }
    if (name === "PhienThanhToan") row.setDataValue("ma_tham_chieu", id(`reference:${row.ma_phien}`));
  };
  sequelize.addHook("beforeValidate", "demo-id", stable);
  sequelize.addHook("beforeCreate", "demo-id", stable);
  sequelize.addHook("beforeBulkCreate", "demo-id", (rows) => rows.forEach(stable));
  // This process runs the seed before opening an API listener. The adapter keeps
  // nested service transactions as savepoints under the demo bootstrap transaction.
  sequelize.transaction = function (options, callback) {
    if (typeof options === "function") { callback = options; options = {}; }
    if (typeof callback !== "function") throw new Error("DEMO_MANAGED_TRANSACTION_REQUIRED");
    const parent = context.getStore();
    return transaction.call(this, { ...options, ...(parent ? { transaction: parent } : {}) },
      (current) => context.run(current, () => callback(current)));
  };
  sequelize.query = function (sql, options) {
    return query.call(this, sql, { ...options, transaction: options?.transaction ?? context.getStore() });
  };
  try {
    return await sequelize.transaction((root) => work(root, (value) => explicitIds.add(value)));
  } finally {
    sequelize.transaction = transaction;
    sequelize.query = query;
    for (const hook of ["beforeValidate", "beforeCreate", "beforeBulkCreate"]) sequelize.removeHook(hook, "demo-id");
  }
}

module.exports = { id, seedTransaction };
