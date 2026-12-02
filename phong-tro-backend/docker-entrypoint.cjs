const fs = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");
const { getUploadContext } = require("./src/config/uploadFilesystem");

function seedSql() {
  const schema = fs.readFileSync(path.join(__dirname, "seed/data2.md"), "utf8");
  const end = schema.indexOf("-- 3.");
  if (end === -1) throw new Error("Missing end-of-seed marker in data2.md");
  return schema.slice(0, end)
    .replace(/^create database[^;]+;[^\S\r\n]*$/gim, "")
    .replace(/^use\s+`[^`]+`;[^\S\r\n]*$/gim, "");
}

async function syncDemoImages(connection, sql) {
  const uploads = getUploadContext();
  const image = fs.readFileSync(path.join(__dirname, "seed/demo-seed-image.jpg"));
  const references = new Set(sql.match(/\/demo\/images\/[\w-]+\.jpg\b/g) || []);
  uploads.mkdir(uploads.resolve("demo", "images"));
  uploads.mkdir(uploads.resolve("payment-evidence"));
  const createIfMissing = (target) => {
    try {
      uploads.writeFile(target, image);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  };
  for (const reference of references) {
    createIfMissing(uploads.resolve("demo", "images", path.basename(reference)));
  }
  const [payments] = await connection.query(
    "SELECT maGiaoDich, minhChungUrl FROM GiaoDichThanhToan WHERE minhChungUrl LIKE '/demo/images/%'"
  );
  for (const { maGiaoDich, minhChungUrl } of payments) {
    if (references.has(minhChungUrl) && /^[0-9a-f-]{36}$/i.test(maGiaoDich)) {
      createIfMissing(uploads.resolve("payment-evidence", maGiaoDich));
    }
  }
}

async function start() {
  const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = process.env;
  if (DB_HOST !== "mysql" || DB_PORT !== "3306" || DB_NAME !== "phongtro_dev" || DB_USER !== "phongtro") {
    throw new Error("Docker seed requires mysql:3306/phongtro_dev as phongtro");
  }
  const sql = seedSql();
  const connection = await mysql.createConnection({
    host: DB_HOST, port: Number(DB_PORT), database: DB_NAME, user: DB_USER, password: DB_PASSWORD,
    charset: "utf8mb4", multipleStatements: true,
  });
  try {
    const [[{ locked }]] = await connection.query("SELECT GET_LOCK('phongtro_dev_docker_seed', 30) AS locked");
    if (locked !== 1) throw new Error("Could not lock Docker demo seed");
    try {
      const [[{ count }]] = await connection.query(
        "SELECT COUNT(*) AS count FROM information_schema.tables WHERE table_schema = DATABASE()"
      );
      if (Number(count) === 0) {
        await connection.query(sql);
        console.log("[Docker seed] Initialized empty phongtro_dev from data2.md");
      } else {
        console.log("[Docker seed] Existing schema detected; skipped SQL seed");
      }
      await syncDemoImages(connection, sql);
    } finally {
      await connection.query("SELECT RELEASE_LOCK('phongtro_dev_docker_seed')");
    }
  } finally {
    await connection.end();
  }
  require("./src/index");
}

start().catch((error) => {
  console.error("[Docker startup]", error.code || error.message);
  process.exitCode = 1;
});
