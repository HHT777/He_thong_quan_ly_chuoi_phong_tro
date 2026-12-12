const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const mysql = require("mysql2/promise");
const { approvedTestTarget } = require("../src/config/testDatabaseSafety");

test("033 up and down are idempotent and preserve populated creator ownership", async () => {
  const target = approvedTestTarget(process.env, process.env.DB_NAME);
  const connection = await mysql.createConnection({
    ...target, user: process.env.DB_USER, password: process.env.DB_PASSWORD, multipleStatements: true,
  });
  const sql = (file) => fs.readFileSync(path.join(__dirname, "../migrations", file), "utf8");
  const name = "033_customer_draft_owner.sql";
  const up = sql(name);
  const down = sql(`rollback/${name}`);
  async function schema() {
    const [columns] = await connection.query("SELECT COLUMN_TYPE, IS_NULLABLE, COLLATION_NAME FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='KhachThue' AND column_name='maChuTroTao'");
    const [indexes] = await connection.query("SELECT COLUMN_NAME FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='KhachThue' AND index_name='ix_KhachThue_maChuTroTao'");
    const [keys] = await connection.query("SELECT COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME FROM information_schema.key_column_usage WHERE table_schema=DATABASE() AND table_name='KhachThue' AND constraint_name='fk_KhachThue_maChuTroTao'");
    return { columns, indexes, keys };
  }
  async function seedCounts() {
    const [[result]] = await connection.query(`SELECT COUNT(*) AS n,
      SUM(k.maChuTroTao IS NOT NULL) AS assigned,
      SUM(k.maChuTroTao IS NULL AND NOT EXISTS
        (SELECT 1 FROM HopDong h WHERE h.maKhachThue=k.maKhachThue)) AS unassignedDrafts
      FROM KhachThue k`);
    return { total: Number(result.n), assigned: Number(result.assigned), unassignedDrafts: Number(result.unassignedDrafts) };
  }
  try {
    const seed = await seedCounts();
    assert.equal(seed.assigned, 0);
    await connection.query(down); // Start from the pre-033 schema for the measured cycle.
    const absent = { columns: [], indexes: [], keys: [] };
    assert.deepEqual(await schema(), absent);
    const expected = {
      columns: [{ COLUMN_TYPE: "varchar(36)", IS_NULLABLE: "YES", COLLATION_NAME: "utf8mb4_unicode_ci" }],
      indexes: [{ COLUMN_NAME: "maChuTroTao" }],
      keys: [{ COLUMN_NAME: "maChuTroTao", REFERENCED_TABLE_NAME: "ChuTro", REFERENCED_COLUMN_NAME: "maChuTro" }],
    };
    for (const [migration, result] of [[up, expected], [up, expected], [down, absent], [down, absent], [up, expected]]) {
      await connection.query(migration);
      assert.deepEqual(await schema(), result);
    }
    assert.deepEqual(await seedCounts(), seed);
    console.log("[033 canonical demo/test seed]", JSON.stringify(seed));

    const [[owner]] = await connection.query("SELECT maChuTro FROM ChuTro LIMIT 1");
    const id = randomUUID();
    await connection.execute("INSERT INTO KhachThue (maKhachThue,hoTen,soDienThoai,soGiayTo,maChuTroTao) VALUES (?,?,?,?,?)", [id, "033 draft", "0900123456", "033-draft-fixture", owner.maChuTro]);
    const [rollback] = await connection.query(down);
    assert.match(JSON.stringify(rollback), /Rollback blocked: customer draft owners exist/);
    assert.deepEqual(await schema(), expected);
    const [[draft]] = await connection.execute("SELECT maChuTroTao FROM KhachThue WHERE maKhachThue=?", [id]);
    assert.equal(draft.maChuTroTao, owner.maChuTro);
  } finally {
    await connection.end();
  }
});
