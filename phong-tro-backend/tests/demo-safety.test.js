const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { demoTarget } = require("../demo/target.cjs");
const { schemaSql } = require("../demo/start.cjs");
const { requiredSchema } = require("../src/services/schemaReadiness.service");

const root = path.resolve(__dirname, "../..");
const read = (name) => readFileSync(path.join(root, name), "utf8").replace(/\r\n/g, "\n");

test("regular Compose matches the Phase 5A blob and has no demo profile or reset toggle", () => {
  const dev = read("docker-compose.yml");
  assert.equal(createHash("sha1").update(`blob ${Buffer.byteLength(dev)}\0`).update(dev).digest("hex"),
    "661b10d4b0e34027408347f0cf7b67f250abfd99");
  assert.doesNotMatch(dev, /DEMO_RESET_ON_START|APP_PROFILE|phongtro_demo/);
});

test("standalone demo has separate project resources and loopback-only host ports", () => {
  const demo = read("docker-compose.demo.yml");
  assert.match(demo, /^name: phongtro-demo$/m);
  const keys = (text, section) => {
    const block = text.split(`\n${section}:\n`)[1]?.split(/^\S/m)[0] || "";
    return [...block.matchAll(/^  ([-\w]+):/gm)].map(([, key]) => key);
  };
  const dev = read("docker-compose.yml");
  for (const section of ["services", "volumes", "networks"]) {
    const current = keys(demo, section);
    assert.ok(current.length > 0, section);
    assert.ok(current.every((name) => !keys(dev, section).includes(name)), section);
  }
  const ports = (compose) => [...compose.matchAll(/"127\.0\.0\.1:\$\{[A-Z0-9_]+:-(\d+)\}:/g)].map(([, port]) => Number(port));
  assert.deepEqual(ports(demo), [3319, 3002, 4181]);
  assert.ok(ports(demo).every((port) => !ports(dev).includes(port)));
  assert.doesNotMatch(demo, /^\s*(?:container_name|extends):/m);
});

test("demo bootstrap accepts only its isolated service, profile and database", () => {
  const expected = { APP_PROFILE: "demo", DB_HOST: "demo-mysql", DB_PORT: "3306", DB_NAME: "phongtro_demo", DB_USER: "phongtro_demo" };
  assert.equal(demoTarget(expected).database, "phongtro_demo");
  for (const entry of [{ APP_PROFILE: "" }, { DB_HOST: "mysql" }, { DB_PORT: "3318" }, { DB_NAME: "phongtro_dev" }, { DB_USER: "root" }]) {
    assert.throws(() => demoTarget({ ...expected, ...entry }), /DEMO_DB_TARGET_REFUSED/);
  }
});

test("demo bootstrap extracts all canonical tables and indexes without old seed rows", () => {
  const schema = schemaSql(read("data2.md"));
  assert.doesNotMatch(schema, /^\s*(?:insert|update|delete|drop|truncate|use|create database)\s/im);
  assert.match(schema, /create unique index `uq_ChiSoDien_nghiepVu`/i);
  const names = [...schema.matchAll(/^create table `([^\x60]+)`/gim)].map(([, name]) => name);
  assert.deepEqual(names.sort(), [...requiredSchema().keys()].sort());
});
