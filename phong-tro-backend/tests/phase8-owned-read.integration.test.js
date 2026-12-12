const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { integration, request, headers, login, createFreshRental } = require("./helpers/integration-api");

test("D66 retains the public shape of authorized building and customer reads", async () => {
  const token = await login(integration.landlord);
  const own = await createFreshRental(token, "d66-own");
  const get = async (url) => {
    const result = await request(url, { headers: headers(token) });
    assert.equal(result.response.status, 200);
    assert.equal(result.body.success, true);
    return result.body.data;
  };
  const keys = (object, omit = []) => Object.keys(object).filter((key) => !omit.includes(key)).sort();
  const snapshot = {};
  for (const mount of ["/api/management", "/api"]) {
    const building = await get(`${mount}/can-tro/${own.building.ma_can}`);
    const buildings = await get(`${mount}/can-tro`);
    const customer = await get(`${mount}/khach-thue/${own.tenant.ma_khach_thue}`);
    const customers = await get(`${mount}/khach-thue?q=${own.unique.phone}`);
    const listedCustomer = customers.find((item) => item.ma_khach_thue === own.tenant.ma_khach_thue);
    assert.equal(building.ma_can, own.building.ma_can);
    assert.equal(customer.ma_khach_thue, own.tenant.ma_khach_thue);
    assert.equal(customer.hopDongs[0].ma_hop_dong, own.contract.ma_hop_dong);
    assert.ok(listedCustomer);
    snapshot[mount] = {
      building: keys(building),
      listedBuilding: keys(buildings.find((item) => item.ma_can === own.building.ma_can)),
      rooms: keys(building.phongs[0]),
      customer: keys(customer),
      listedCustomer: keys(listedCustomer),
      contract: keys(customer.hopDongs[0]),
      account: keys(customer.taiKhoan, ["mat_khau", "phien_hop_le_tu"]),
    };
  }
  assert.deepEqual(snapshot["/api"], snapshot["/api/management"]);
  console.log("[D66 authorized DTO shape]", createHash("sha256").update(JSON.stringify(snapshot)).digest("hex"));
});
