const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash, randomUUID } = require("node:crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { TaiKhoan, ChuTro, CanTro, PhongTro, AuditLog } = require("../src/models");
const { getUploadContext } = require("../src/config/uploadFilesystem");
const { integration, request, headers, login } = require("./helpers/integration-api");

test("FR-024/026 owner sees only owned rooms and opaque 404 for foreign building or room", async () => {
  const ownerA = await login(integration.landlord);
  const tenant = await login(integration.tenant);
  const accountB = await TaiKhoan.create({
    ten_dang_nhap: `room${Date.now()}`.slice(0, 15), mat_khau: await bcrypt.hash("room-owner-fixture", 10),
    vai_tro: "CHU_TRO", trang_thai: "HOAT_DONG", bat_buoc_doi_mat_khau: false,
  });
  const profileB = await ChuTro.create({ ma_tai_khoan: accountB.ma_tai_khoan, ho_ten: "Room owner B", so_dien_thoai: "0987654321" });
  const ownerB = jwt.sign({ ma_tai_khoan: accountB.ma_tai_khoan, ten_dang_nhap: accountB.ten_dang_nhap, vai_tro: "CHU_TRO" }, process.env.JWT_SECRET, { expiresIn: "1h" });
  const buildingB = await CanTro.create({ ma_chu_tro: profileB.ma_chu_tro, ten_can: "Other owner rooms", dia_chi: "Test" });
  const roomB = await PhongTro.create({ ma_can: buildingB.ma_can, so_phong: "SAME-101", dien_tich: 20, gia_thue: 2000000, so_nguoi_toi_da: 2, trang_thai: "TRONG" });
  try {
    const foreignBuilding = await request(`/api/phong?ma_can=${buildingB.ma_can}`, { headers: headers(ownerA) });
    assert.equal(foreignBuilding.response.status, 404, JSON.stringify(foreignBuilding.body));
    const accountA = await TaiKhoan.findOne({ where: { ten_dang_nhap: integration.landlord.username } });
    const profileA = await ChuTro.findOne({ where: { ma_tai_khoan: accountA.ma_tai_khoan } });
    const ownedA = await CanTro.findAll({ where: { ma_chu_tro: profileA.ma_chu_tro }, attributes: ["ma_can"], raw: true });
    const roomCountA = await PhongTro.count({ where: { ma_can: ownedA.map((row) => row.ma_can) } });
    const listA = await request("/api/phong?limit=1", { headers: headers(ownerA) });
    const listB = await request("/api/phong?limit=1", { headers: headers(ownerB) });
    assert.equal(listA.response.status, 200, JSON.stringify(listA.body));
    assert.equal(listB.response.status, 200, JSON.stringify(listB.body));
    assert.equal(listA.body.pagination.total, roomCountA);
    assert.equal(listB.body.pagination.total, 1);
    assert.ok(listA.body.data.every((row) => row.ma_can !== buildingB.ma_can));
    assert.deepEqual(listB.body.data.map((row) => row.ma_phong), [roomB.ma_phong]);

    const missingBuilding = await request("/api/phong?ma_can=00000000-0000-4000-8000-000000000001", { headers: headers(ownerA) });
    const foreignRoom = await request(`/api/phong/${roomB.ma_phong}`, { headers: headers(ownerA) });
    const missingRoom = await request("/api/phong/00000000-0000-4000-8000-000000000001", { headers: headers(ownerA) });
    for (const result of [foreignBuilding, missingBuilding, foreignRoom, missingRoom]) {
      assert.equal(result.response.status, 404, JSON.stringify(result.body));
      assert.equal(result.body.code, "RESOURCE_NOT_FOUND");
    }
    const ownRoom = await request(`/api/phong/${roomB.ma_phong}`, { headers: headers(ownerB) });
    assert.equal(ownRoom.response.status, 200, JSON.stringify(ownRoom.body));
    assert.equal(ownRoom.body.data.ma_phong, roomB.ma_phong);
    const tenantList = await request("/api/phong", { headers: headers(tenant) });
    assert.equal(tenantList.response.status, 403);
    const anonymousList = await request("/api/phong");
    assert.equal(anonymousList.response.status, 401);
  } finally {
    await roomB.destroy();
    await buildingB.destroy();
    await profileB.destroy();
    await accountB.destroy();
  }
});

test("D56 legacy room writes preserve owner boundaries and the existing room DTO", async () => {
  const owner = await login(integration.landlord);
  const tenant = await login(integration.tenant);
  const account = await TaiKhoan.create({
    ten_dang_nhap: `d56${Date.now()}`.slice(0, 15), mat_khau: await bcrypt.hash("room-owner-fixture", 10),
    vai_tro: "CHU_TRO", trang_thai: "HOAT_DONG", bat_buoc_doi_mat_khau: false,
  });
  const profile = await ChuTro.create({ ma_tai_khoan: account.ma_tai_khoan, ho_ten: "Owner D56", so_dien_thoai: "0987654321" });
  const other = jwt.sign({ ma_tai_khoan: account.ma_tai_khoan, ten_dang_nhap: account.ten_dang_nhap, vai_tro: "CHU_TRO" }, process.env.JWT_SECRET, { expiresIn: "1h" });
  const foreignBuilding = await CanTro.create({ ma_chu_tro: profile.ma_chu_tro, ten_can: "D56 other building", dia_chi: "Test" });
  const ownedBuilding = await request("/api/management/can-tro", {
    method: "POST", headers: headers(owner), body: JSON.stringify({ ten_can: "D56 owned building", dia_chi: "Test" }),
  });
  assert.equal(ownedBuilding.response.status, 201);
  const ownedId = ownedBuilding.body.data.ma_can;
  const roomData = { so_phong: "D56-01", dien_tich: 20, gia_thue: 2000000, so_nguoi_toi_da: 2 };
  const write = (token, method, url, body) => request(url, {
    method, headers: headers(token), ...(body && { body: JSON.stringify(body) }),
  });
  const create = await write(owner, "POST", "/api/phong", { ...roomData, ma_can: ownedId });
  assert.equal(create.response.status, 201);
  assert.equal(create.body.data.ma_can, ownedId);
  const room = create.body.data.ma_phong;
  const root = getUploadContext().root;
  const snapshot = async () => ({
    buildings: await CanTro.findAll({ order: [["ma_can", "ASC"]], raw: true }),
    rooms: await PhongTro.findAll({ order: [["ma_phong", "ASC"]], raw: true }),
    audits: await AuditLog.count(),
    uploads: fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter((file) => file.isFile()).map((file) => {
      const name = path.join(file.parentPath, file.name);
      return [name, createHash("sha256").update(fs.readFileSync(name)).digest("hex")];
    }).sort(),
  });
  const initial = await snapshot();
  const missing = randomUUID();
  const rejectedPairs = [
    ["POST", "/api/phong", "/api/phong", { ...roomData, ma_can: ownedId }, { ...roomData, ma_can: missing }],
    ["PUT", `/api/phong/${room}`, `/api/phong/${missing}`, { gia_thue: 2100000 }, { gia_thue: 2100000 }],
    ["DELETE", `/api/phong/${room}`, `/api/phong/${missing}`],
    ["PUT", `/api/management/can-tro/${ownedId}`, `/api/management/can-tro/${missing}`, { ten_can: "D56 write" }, { ten_can: "D56 write" }],
    ["DELETE", `/api/can-tro/${ownedId}`, `/api/can-tro/${missing}`],
  ];
  for (const [method, existing, absent, existingBody, absentBody] of rejectedPairs) {
    const denied = await write(other, method, existing, existingBody);
    const unknown = await write(other, method, absent, absentBody);
    assert.equal(denied.response.status, 404, `${method} ${existing}`);
    assert.equal(unknown.response.status, 404, `${method} ${absent}`);
    assert.equal(denied.body.code, "RESOURCE_NOT_FOUND");
    assert.deepEqual(denied.body, unknown.body);
  }
  const move = await write(owner, "PUT", `/api/phong/${room}`, { ma_can: foreignBuilding.ma_can });
  assert.equal(move.response.status, 400);
  const tenantWrite = await write(tenant, "PUT", `/api/phong/${room}`, { gia_thue: 2200000 });
  assert.equal(tenantWrite.response.status, 403);
  assert.deepEqual(await snapshot(), initial);

  const [updated, denied] = await Promise.all([
    write(owner, "PUT", `/api/phong/${room}`, { gia_thue: 2250000 }),
    write(other, "PUT", `/api/phong/${room}`, { gia_thue: 2300000 }),
  ]);
  assert.equal(updated.response.status, 200);
  assert.equal(denied.response.status, 404);
  const saved = await PhongTro.findByPk(room);
  assert.equal(Number(saved.gia_thue), 2250000);
  assert.equal(saved.ma_can, ownedId);
  assert.equal(await AuditLog.count(), initial.audits + 1);
  assert.equal((await write(owner, "DELETE", `/api/phong/${room}`)).response.status, 200);
  assert.equal(await PhongTro.findByPk(room), null);
  assert.equal((await write(owner, "PUT", `/api/management/can-tro/${ownedId}`, { ten_can: "D56 renamed" })).response.status, 200);
  assert.equal((await write(owner, "DELETE", `/api/management/can-tro/${ownedId}`)).response.status, 200);
});
