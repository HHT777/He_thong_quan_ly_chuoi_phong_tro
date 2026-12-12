const { isDemo } = require("../src/config/paymentSimulator");

const markerKey = "DEMO_MARKER";
const completeMarker = "QLPT_DEMO_V1_COMPLETE";

function demoTarget(env = process.env) {
  if (!isDemo(env) || env.DB_HOST !== "demo-mysql" || env.DB_PORT !== "3306"
    || env.DB_NAME !== "phongtro_demo" || env.DB_USER !== "phongtro_demo") {
    throw new Error("DEMO_DB_TARGET_REFUSED");
  }
  return { host: env.DB_HOST, port: Number(env.DB_PORT), database: env.DB_NAME,
    user: env.DB_USER, password: env.DB_PASSWORD, charset: "utf8mb4" };
}

async function marker(connection) {
  const [[row]] = await connection.query(
    "SELECT DATABASE() AS db, JSON_UNQUOTE(giaTri) AS marker FROM CauHinhHeThong WHERE khoa = ?", [markerKey],
  );
  return row ? { database: row.db, marker: row.marker } : null;
}

module.exports = { demoTarget, marker, markerKey, completeMarker };
