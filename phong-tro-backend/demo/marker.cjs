const mysql = require("mysql2/promise");
const { demoTarget, marker } = require("./target.cjs");

(async () => {
  const db = await mysql.createConnection(demoTarget());
  try {
    const value = await marker(db);
    if (!value) throw new Error("DEMO_MARKER_MISSING");
    console.log(JSON.stringify(value));
  } finally { await db.end(); }
})().catch(() => {
  console.error("Không đọc được marker hoàn tất của database demo.");
  process.exitCode = 1;
});
