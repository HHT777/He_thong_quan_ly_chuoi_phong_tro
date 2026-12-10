const path = require("node:path");
const net = require("node:net");

for (const name of Object.keys(process.env)) {
  if (/^DB_/i.test(name)) delete process.env[name];
}
process.env.NODE_ENV = "test";

// Most entry points load dotenv directly, including modules imported by unit tests
// and Node subprocesses. Skip all dotenv loading in this isolated process.
require("dotenv").config = () => ({ parsed: {} });

function blockMySql() {
  throw Object.assign(new Error("Unit tests must mock MySQL connections"), { code: "UNIT_TEST_MYSQL_FORBIDDEN" });
}
for (const driver of [require("mysql2"), require("mysql2/promise")]) {
  for (const method of ["createConnection", "createPool", "createPoolCluster"]) driver[method] = blockMySql;
}

const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const input = Array.isArray(args[0]) ? args[0][0] : args[0];
  const port = Number(typeof input === "object" ? input?.port : input);
  if ([3306, 3307, 3318].includes(port)) blockMySql();
  return connect.apply(this, args);
};

const preload = __filename.split(path.sep).join("/");
const option = `--require "${preload}"`;
if (!(process.env.NODE_OPTIONS || "").includes(option)) {
  process.env.NODE_OPTIONS = [process.env.NODE_OPTIONS, option].filter(Boolean).join(" ");
}
