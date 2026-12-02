const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { ownerIncidentChange } = require("../src/services/incident.service");

test("FIX-01 receive and complete require the exact current state", () => {
  assert.deepEqual(ownerIncidentChange("CHO_TIEP_NHAN", { status: "DANG_XU_LY", type: "NUOC", priority: "CAO" }), { receiving: true, completing: false });
  assert.deepEqual(ownerIncidentChange("DANG_XU_LY", { status: "DA_XU_LY", note: "Đã sửa", cost: 0, responsible: "CHU_TRO" }), { receiving: false, completing: true });
  for (const [current, status] of [["DANG_XU_LY", "DANG_XU_LY"], ["DA_XU_LY", "DA_XU_LY"], ["DA_HUY", "DANG_XU_LY"], ["CHO_TIEP_NHAN", "DA_XU_LY"]]) {
    assert.throws(() => ownerIncidentChange(current, { status }), { status: 409, code: "INVALID_INCIDENT_TRANSITION" });
  }
});

test("FIX-01 owner API cannot replace tenant submitted fields", () => {
  for (const field of ["description", "imageUrl", "senderId", "roomId", "buildingId", "mo_ta", "ma_phong"]) {
    assert.throws(() => ownerIncidentChange("CHO_TIEP_NHAN", { status: "DANG_XU_LY", [field]: "changed" }), { status: 400, code: "INCIDENT_FIELDS_FORBIDDEN" });
  }
  assert.throws(() => ownerIncidentChange("DANG_XU_LY", { status: "DA_XU_LY", type: "NUOC" }), { status: 400, code: "INCIDENT_FIELDS_FORBIDDEN" });
});

test("FIX-01 POST denies landlord and list orders before returning rows", () => {
  const route = fs.readFileSync(path.resolve(__dirname, "../src/routes/mvp.routes.js"), "utf8");
  const post = route.slice(route.indexOf('router.post("/incidents"'), route.indexOf('router.delete("/incidents/:id/previous"'));
  const list = route.slice(route.indexOf('router.get("/incidents",'), route.indexOf('router.patch("/incidents/:id"'));
  assert.match(post, /req\.user\.vai_tro !== "KHACH_THUE"/);
  assert.match(list, /CASE `SuCo`\.`mucDoUuTien`/);
  assert.match(list, /\["ngay_gui", "ASC"\]/);
  assert.match(list, /hinh_anh_url: _privateImagePath/);
  assert.match(list, /\/v1\/incidents\/\$\{encodeURIComponent\(row\.ma_su_co\)\}\/image/);
  assert.doesNotMatch(list, /limit:|offset:/);
});
