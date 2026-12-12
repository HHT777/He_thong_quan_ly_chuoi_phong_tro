const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID, createHash } = require("node:crypto");
const bcrypt = require("bcryptjs");
const db = require("../src/config/database");
const models = require("../src/models");
const { getUploadContext } = require("../src/config/uploadFilesystem");
const { integration, request, headers, login, createFreshRental } = require("./helpers/integration-api");

async function secondLandlord() {
  const username = randomUUID().replaceAll("-", "").slice(0, 15);
  const password = randomUUID();
  const account = await models.TaiKhoan.create({
    ten_dang_nhap: username,
    mat_khau: await bcrypt.hash(password, 10),
    vai_tro: "CHU_TRO",
    trang_thai: "HOAT_DONG",
    bat_buoc_doi_mat_khau: false,
  });
  const profile = await models.ChuTro.create({
    ho_ten: "Second landlord", so_dien_thoai: "0987234567", ma_tai_khoan: account.ma_tai_khoan,
  });
  return { token: await login({ username, password }), profile };
}

function api(token, method, url, body) {
  return request(url, { method, headers: headers(token), ...(body && { body: JSON.stringify(body) }) });
}

async function unchangedSnapshot() {
  const tables = {};
  for (const model of Object.values(db.models)) {
    const rows = await model.findAll({ raw: true });
    tables[model.name] = createHash("sha256").update(JSON.stringify(rows.map((row) => JSON.stringify(row)).sort())).digest("hex");
  }
  const root = getUploadContext().root;
  const files = fs.readdirSync(root, { withFileTypes: true, recursive: true })
    .filter((file) => file.isFile())
    .map((file) => {
      const filename = path.join(file.parentPath, file.name);
      return [path.relative(root, filename), createHash("sha256").update(fs.readFileSync(filename)).digest("hex")];
    }).sort();
  return { tables, files };
}

function sameNotFound(denied, missing) {
  assert.equal(denied.response.status, 404);
  assert.equal(missing.response.status, 404);
  assert.equal(denied.body.error?.code || denied.body.code, "RESOURCE_NOT_FOUND");
  assert.deepEqual(Object.keys(denied.body).sort(), Object.keys(missing.body).sort());
  const { correlationId: _deniedTrace, ...deniedPayload } = denied.body;
  const { correlationId: _missingTrace, ...missingPayload } = missing.body;
  assert.deepEqual(deniedPayload, missingPayload);
}

test("D63 violations are scoped, write audit atomically and retain existing DTO", async () => {
  const owner = await login(integration.landlord);
  const other = await secondLandlord();
  const rental = await createFreshRental(owner, "d63-violation");
  const endpoint = `/api/v1/contracts/${rental.contract.ma_hop_dong}/violations`;
  const missing = `/api/v1/contracts/${randomUUID()}/violations`;
  const violation = { content: "Recorded inspection", clause: "Clause 5", fine: 10000 };
  const snapshot = await unchangedSnapshot();

  sameNotFound(await api(other.token, "POST", endpoint, violation), await api(other.token, "POST", missing, violation));
  sameNotFound(await api(other.token, "GET", endpoint), await api(other.token, "GET", missing));
  assert.equal((await api(rental.tenantToken, "POST", endpoint, violation)).response.status, 403);
  assert.deepEqual(await unchangedSnapshot(), snapshot);

  const [allowed, denied] = await Promise.all([
    api(owner, "POST", endpoint, violation),
    api(other.token, "POST", endpoint, violation),
  ]);
  assert.equal(allowed.response.status, 201);
  assert.equal(denied.response.status, 404);
  assert.equal(allowed.body.data.noi_dung, violation.content);
  const listed = await api(owner, "GET", endpoint);
  assert.equal(listed.response.status, 200);
  assert.equal(listed.body.data.length, 1);
  const stored = allowed.body.data;
  assert.deepEqual(Object.keys(listed.body.data[0]).sort(), Object.keys(stored).sort());
  assert.equal(listed.body.data[0].ma_vi_pham, stored.ma_vi_pham);
  const mine = await api(rental.tenantToken, "GET", endpoint);
  assert.equal(mine.response.status, 200);
  assert.deepEqual(mine.body.data, listed.body.data);
  assert.equal(await models.AuditLog.count({
    where: { action: "CONTRACT_VIOLATION_RECORDED", entity_id: stored.ma_vi_pham },
  }), 1);
});
