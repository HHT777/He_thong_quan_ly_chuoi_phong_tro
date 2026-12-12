const { readFileSync } = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");
const { demoTarget, marker, completeMarker } = require("./target.cjs");

function schemaSql(source) {
  const end = source.search(/^start transaction;\s*$/im);
  const afterSeed = source.search(/^commit;\s*$/im);
  const verify = source.indexOf("-- 3.");
  if (end < 0 || afterSeed <= end || verify <= afterSeed) throw new Error("DEMO_SCHEMA_BOUNDARY_MISSING");
  const laterDdl = source.slice(afterSeed, verify)
    .match(/^(?:create\s+(?:table|unique index)|alter\s+table)\s+[\s\S]*?;/gim) || [];
  return (source.slice(0, end) + "\n" + laterDdl.join("\n"))
    .replace(/^create database[^;]+;[^\S\r\n]*$/gim, "")
    .replace(/^use\s+`[^`]+`;[^\S\r\n]*$/gim, "");
}

async function initialize({ failAt } = {}) {
  const connection = await mysql.createConnection({ ...demoTarget(), multipleStatements: true });
  try {
    const [[{ acquired }]] = await connection.query("SELECT GET_LOCK('qlpt_demo_bootstrap_v1', 30) AS acquired");
    if (acquired !== 1) throw new Error("DEMO_BOOTSTRAP_LOCK_UNAVAILABLE");
    const [[{ tables }]] = await connection.query(
      "SELECT COUNT(*) AS tables FROM information_schema.tables WHERE table_schema=DATABASE()",
    );
    if (Number(tables) === 0) {
      await connection.query(schemaSql(readFileSync(path.join(__dirname, "../seed/data2.md"), "utf8")));
    }
    const existing = await marker(connection);
    if (existing?.marker === completeMarker) return;
    if (existing) throw new Error("DEMO_MARKER_INVALID");
    const seed = require("./scenarios.cjs");
    await seed.run({ failAt });
  } finally { await connection.end(); }
}

if (require.main === module) {
  initialize().then(() => require("../src/index")).catch((error) => {
    const phase = /^[A-Z0-9_]+$/.test(error.demoStage || "") ? error.demoStage : "BOOTSTRAP";
    const reason = /^[A-Za-z0-9_]+$/.test(error.code || error.name || "") ? (error.code || error.name) : "ERROR";
    const location = error.location?.filter((item) => /^\/app\/(?:demo|src)\/[\w./-]+:\d+:\d+$/.test(item)) || [];
    console.error(`[Demo] Khởi tạo thất bại tại ${phase} (${reason}). ${location.join(" ")}`.trim());
    process.exitCode = 1;
    require("../src/config/database").close().catch(() => {});
  });
}

module.exports = { initialize, schemaSql };
