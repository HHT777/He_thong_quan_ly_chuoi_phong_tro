const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");
const { KT01_DISPOSABLE_DATABASE } = require("../src/config/testDatabaseSafety");
const { testFiles, safeDatabaseName, assertAuthorizedDatabaseTarget, createDisposableDatabase } = require("../scripts/run-test-suite");

const targetKeys = ["TEST_DB_NAME", "TEST_DB_ALLOWED_NAME", "TEST_DB_HOST", "TEST_DB_PORT", "TEST_DB_DISPOSABLE", "TEST_DB_USER", "DB_NAME"];
async function withDisposableTarget(callback) {
  const prior = Object.fromEntries(targetKeys.map((key) => [key, process.env[key]]));
  try {
    Object.assign(process.env, {
      DB_NAME: "ql_phong_tro_test",
      TEST_DB_NAME: KT01_DISPOSABLE_DATABASE,
      TEST_DB_ALLOWED_NAME: KT01_DISPOSABLE_DATABASE,
      TEST_DB_HOST: "127.0.0.1",
      TEST_DB_PORT: "3306",
      TEST_DB_DISPOSABLE: "true",
      TEST_DB_USER: "test-user",
    });
    return await callback();
  } finally {
    for (const [key, value] of Object.entries(prior)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
}

test("authz runner rejects a zero-match filter before resetting any database", () => {
  assert.throws(() => testFiles(true, "__no_such_authz_test__"), /No integration test files match filter/);
  assert.throws(() => testFiles(false, "__no_such_authz_test__"), /No unit test files match filter/);
  assert.ok(testFiles(true, "co-tenant-detail").length > 0);
  const baseline = testFiles(true, "!authz-phase1");
  assert.ok(baseline.length > 0);
  assert.ok(baseline.every((file) => !file.includes("authz-phase1")));
  const source = fs.readFileSync(path.resolve(__dirname, "../scripts/run-test-suite.js"), "utf8");
  assert.ok(source.indexOf("const selectedTests = testFiles(true)") < source.indexOf("await resetAndSeed(databaseName)"));
});

test("authz runner keeps strict test database name guard", async () => {
  await withDisposableTarget(() => {
    assert.equal(safeDatabaseName(), KT01_DISPOSABLE_DATABASE);
    for (const unsafe of ["qlpt", "qlpt_dev", "qlpt_test_extra", "../qlpt_test", "qlpt-test"]) {
      process.env.TEST_DB_NAME = unsafe;
      assert.throws(() => safeDatabaseName());
    }
    process.env.DB_NAME = KT01_DISPOSABLE_DATABASE;
    process.env.TEST_DB_NAME = KT01_DISPOSABLE_DATABASE;
    assert.throws(() => safeDatabaseName(), /must differ from DB_NAME/);
  });
});

test("authz runner refuses any destructive target outside approved MariaDB TCP database", async () => {
  await withDisposableTarget(() => {
    assert.doesNotThrow(() => assertAuthorizedDatabaseTarget(KT01_DISPOSABLE_DATABASE, "DROP"));
    for (const name of ["qlpt", "qlpt_test", "qlpt_migration_ci", "ql_phong_tro_test", "phong_tro", "phong_tro_copy_ci"]) {
      assert.throws(() => assertAuthorizedDatabaseTarget(name, "DROP"), /outside approved scope/);
    }
    process.env.TEST_DB_DISPOSABLE = "";
    assert.throws(() => assertAuthorizedDatabaseTarget(KT01_DISPOSABLE_DATABASE, "DROP"), /outside approved scope/);
    process.env.TEST_DB_DISPOSABLE = "true";
    process.env.TEST_DB_PORT = "3307";
    assert.throws(() => assertAuthorizedDatabaseTarget(KT01_DISPOSABLE_DATABASE, "DROP"), /outside approved scope/);
    process.env.TEST_DB_PORT = "3306";
    process.env.TEST_DB_HOST = "localhost";
    assert.throws(() => assertAuthorizedDatabaseTarget(KT01_DISPOSABLE_DATABASE, "DROP"), /outside approved scope/);
  });
});

test("authz runner refuses a pre-existing disposable database before CREATE", async () => {
  await withDisposableTarget(async () => {
    const original = mysql.createConnection;
    const queries = [];
    let ended = false;
    mysql.createConnection = async () => ({
      async query(sql, params) {
        queries.push([sql, params]);
        return [[{ SCHEMA_NAME: KT01_DISPOSABLE_DATABASE }]];
      },
      async end() { ended = true; },
    });
    try {
      await assert.rejects(createDisposableDatabase(KT01_DISPOSABLE_DATABASE), /already exists/);
      assert.equal(queries.length, 1);
      assert.match(queries[0][0], /INFORMATION_SCHEMA\.SCHEMATA/);
      assert.deepEqual(queries[0][1], [KT01_DISPOSABLE_DATABASE]);
      assert.equal(ended, true);
    } finally {
      mysql.createConnection = original;
    }
  });
});
