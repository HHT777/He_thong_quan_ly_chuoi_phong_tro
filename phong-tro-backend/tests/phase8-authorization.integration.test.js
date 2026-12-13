const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID, createHash, randomInt } = require("node:crypto");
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

function customerData() {
  return {
    ho_ten: "Customer draft",
    so_dien_thoai: `09${randomInt(10000000, 100000000)}`,
    cccd_giay_to: String(randomInt(100000000000, 1000000000000)),
  };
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

test("D61 both management mounts enforce draft creation, storage and mutation rights", async () => {
  const owner = await login(integration.landlord);
  const other = await secondLandlord();
  const legacy = await models.KhachThue.create(customerData());
  for (const base of ["/api/khach-thue", "/api/management/khach-thue"]) {
    const customer = customerData();
    const created = await api(owner, "POST", base, customer);
    assert.equal(created.response.status, 201);
    assert.ok(!Object.hasOwn(created.body.data, "ma_chu_tro_tao"));
    const id = created.body.data.ma_khach_thue;
    const stored = await models.KhachThue.unscoped().findByPk(id);
    assert.ok(stored.ma_chu_tro_tao);
    assert.notEqual(stored.ma_chu_tro_tao, other.profile.ma_chu_tro);

    const before = await unchangedSnapshot();
    const payload = { ...customerData(), ho_ten: "Updated name" };
    for (const method of ["PUT", "DELETE"]) {
      const body = method === "PUT" ? payload : undefined;
      const absent = await api(other.token, method, `${base}/${randomUUID()}`, body);
      sameNotFound(await api(other.token, method, `${base}/${id}`, body), absent);
      sameNotFound(await api(owner, method, `${base}/${legacy.ma_khach_thue}`, body), absent);
    }
    assert.deepEqual(await unchangedSnapshot(), before);
    const updated = await api(owner, "PUT", `${base}/${id}`, payload);
    assert.equal(updated.response.status, 200);
    assert.equal(updated.body.data.ho_ten, payload.ho_ten);
    assert.ok(!Object.hasOwn(updated.body.data, "ma_chu_tro_tao"));
    assert.equal((await api(owner, "DELETE", `${base}/${id}`)).response.status, 200);
    assert.equal(await models.KhachThue.findByPk(id), null);
  }
});

test("D62 contracted profile writes require ownership of all contracts and retain history", async () => {
  const owner = await login(integration.landlord);
  const other = await secondLandlord();
  const original = await createFreshRental(owner, "d62-original", { createAccount: false });
  const tenantId = original.tenant.ma_khach_thue;
  const details = customerData();
  for (const base of ["/api/khach-thue", "/api/management/khach-thue"]) {
    const endpoint = `${base}/${tenantId}`;
    const missing = `${base}/${randomUUID()}`;
    const before = await unchangedSnapshot();
    sameNotFound(await api(other.token, "PUT", endpoint, details), await api(other.token, "PUT", missing, details));
    sameNotFound(await api(other.token, "DELETE", endpoint), await api(other.token, "DELETE", missing));
    assert.deepEqual(await unchangedSnapshot(), before);
    assert.equal((await api(owner, "PUT", endpoint, details)).response.status, 200);
    assert.equal((await api(owner, "DELETE", endpoint)).response.status, 409);
  }

  const shared = await createFreshRental(other.token, "d62-second-contract", { createAccount: false });
  await models.HopDong.update({ ma_khach_thue: tenantId }, { where: { ma_hop_dong: shared.contract.ma_hop_dong } });
  const before = await unchangedSnapshot();
  for (const [token, base] of [[owner, "/api/khach-thue"], [other.token, "/api/management/khach-thue"]]) {
    for (const method of ["PUT", "DELETE"]) {
      const result = await api(token, method, `${base}/${tenantId}`, method === "PUT" ? details : undefined);
      assert.equal(result.response.status, 409);
      assert.equal(result.body.code, "CUSTOMER_SHARED");
      assert.ok(!JSON.stringify(result.body).includes(other.profile.ma_chu_tro));
    }
  }
  assert.deepEqual(await unchangedSnapshot(), before);
});

test("D66 both legacy mounts filter building and customer reads and related contracts", async () => {
  const owner = await login(integration.landlord);
  const other = await secondLandlord();
  const mine = await createFreshRental(owner, "d66-mine");
  const theirs = await createFreshRental(other.token, "d66-theirs", { createAccount: false });
  const draftResult = await api(owner, "POST", "/api/management/khach-thue", customerData());
  assert.equal(draftResult.response.status, 201);
  const draftId = draftResult.body.data.ma_khach_thue;

  for (const base of ["/api/management", "/api"]) {
    const buildings = await api(other.token, "GET", `${base}/can-tro`);
    assert.equal(buildings.response.status, 200);
    assert.ok(buildings.body.data.some((row) => row.ma_can === theirs.building.ma_can));
    assert.ok(!buildings.body.data.some((row) => row.ma_can === mine.building.ma_can));
    sameNotFound(await api(other.token, "GET", `${base}/can-tro/${mine.building.ma_can}`),
      await api(other.token, "GET", `${base}/can-tro/${randomUUID()}`));
    assert.equal((await api(owner, "GET", `${base}/can-tro/${mine.building.ma_can}`)).response.status, 200);

    const customers = await api(other.token, "GET", `${base}/khach-thue?q=${mine.unique.phone}`);
    assert.equal(customers.response.status, 200);
    assert.deepEqual(customers.body.data, []);
    const missing = await api(other.token, "GET", `${base}/khach-thue/${randomUUID()}`);
    sameNotFound(await api(other.token, "GET", `${base}/khach-thue/${mine.tenant.ma_khach_thue}`), missing);
    sameNotFound(await api(other.token, "GET", `${base}/khach-thue/${draftId}`), missing);
    assert.equal((await api(owner, "GET", `${base}/khach-thue/${draftId}`)).response.status, 200);
    const myCustomers = await api(owner, "GET", `${base}/khach-thue`);
    assert.ok(myCustomers.body.data.some((row) => row.ma_khach_thue === draftId));
    const detail = await api(owner, "GET", `${base}/khach-thue/${mine.tenant.ma_khach_thue}`);
    assert.equal(detail.response.status, 200);
    assert.ok(!Object.hasOwn(detail.body.data.taiKhoan, "mat_khau"));
    assert.ok(!Object.hasOwn(detail.body.data.taiKhoan, "phien_hop_le_tu"));
  }
  await models.HopDong.update({ ma_khach_thue: mine.tenant.ma_khach_thue }, { where: { ma_hop_dong: theirs.contract.ma_hop_dong } });
  const shared = await api(other.token, "GET", `/api/khach-thue/${mine.tenant.ma_khach_thue}`);
  assert.equal(shared.response.status, 200);
  assert.deepEqual(shared.body.data.hopDongs.map((contract) => contract.ma_hop_dong), [theirs.contract.ma_hop_dong]);
  const sharedList = await api(other.token, "GET", `/api/khach-thue?q=${mine.unique.phone}`);
  assert.equal(sharedList.body.data.length, 1);
  assert.deepEqual(sharedList.body.data[0].hopDongs.map((contract) => contract.ma_hop_dong), [theirs.contract.ma_hop_dong]);
});

test("D64 draft account lock and reset are limited to the creator without changing contracted access", async () => {
  const owner = await login(integration.landlord);
  const other = await secondLandlord();
  const draftResult = await api(owner, "POST", "/api/khach-thue", customerData());
  assert.equal(draftResult.response.status, 201);
  const draft = await models.KhachThue.findByPk(draftResult.body.data.ma_khach_thue);
  const legacy = await models.KhachThue.create(customerData());
  async function linkAccount(profile) {
    const account = await models.TaiKhoan.create({
      ten_dang_nhap: randomUUID().replaceAll("-", "").slice(0, 15),
      mat_khau: await bcrypt.hash(randomUUID(), 4),
      vai_tro: "KHACH_THUE", trang_thai: "HOAT_DONG", bat_buoc_doi_mat_khau: false,
    });
    await profile.update({ ma_tai_khoan: account.ma_tai_khoan });
    return account;
  }
  const draftAccount = await linkAccount(draft);
  const legacyAccount = await linkAccount(legacy);
  const reset = (token, tenantId) => api(token, "POST", "/api/v1/accounts/reset-password", { tenantId });
  const setLock = (token, accountId) => api(token, "PATCH", `/api/v1/accounts/${accountId}/status`, { status: "DA_KHOA" });
  const preview = (token, accountId) => api(token, "GET", `/api/v1/accounts/${accountId}/lock-preview`);
  const before = await unchangedSnapshot();
  for (const [token, profile, account] of [[owner, legacy, legacyAccount], [other.token, draft, draftAccount]]) {
    sameNotFound(await reset(token, profile.ma_khach_thue), await reset(token, randomUUID()));
    sameNotFound(await setLock(token, account.ma_tai_khoan), await setLock(token, randomUUID()));
    sameNotFound(await preview(token, account.ma_tai_khoan), await preview(token, randomUUID()));
  }
  assert.deepEqual(await unchangedSnapshot(), before);
  assert.equal((await preview(owner, draftAccount.ma_tai_khoan)).response.status, 200);
  assert.equal((await reset(owner, draft.ma_khach_thue)).response.status, 200);
  assert.equal((await setLock(owner, draftAccount.ma_tai_khoan)).response.status, 200);
  await draftAccount.reload();
  assert.equal(draftAccount.trang_thai, "DA_KHOA");
  assert.equal(draftAccount.bat_buoc_doi_mat_khau, true);

  const rental = await createFreshRental(owner, "d64-contracted");
  assert.equal((await reset(other.token, rental.tenant.ma_khach_thue)).response.status, 404);
  const unchangedLock = await setLock(owner, rental.account.ma_tai_khoan);
  assert.equal(unchangedLock.response.status, 409);
  assert.equal(unchangedLock.body.error.code, "ACCOUNT_HAS_ACTIVE_CONTRACT");
  assert.equal((await reset(owner, rental.tenant.ma_khach_thue)).response.status, 200);
});
