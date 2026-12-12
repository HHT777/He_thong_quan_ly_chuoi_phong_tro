const { test } = require("node:test");
const assert = require("node:assert/strict");
const { canCancel, phaseStarted } = require("../src/services/moveOutCancellation.service");
const { fallback, tenantActive } = require("../src/services/notificationTarget.service");

test("Phase 4 move-out actions follow the state table", () => {
  const states = ["CHO_XU_LY", "DA_PHE_DUYET", "TU_CHOI", "DA_RUT"];
  assert.deepEqual(states.map((state) => canCancel("withdraw", state)), [true, false, false, false]);
  assert.deepEqual(states.map((state) => canCancel("propose", state)), [false, true, false, false]);
  for (const state of states) {
    assert.deepEqual(states.map((proposal) => canCancel("decide", state, proposal)), state === "DA_PHE_DUYET"
      ? [true, false, false, false] : [false, false, false, false]);
  }
});

test("Phase 4 cancellation stops on room handoff, completed contract or opened report", () => {
  assert.equal(phaseStarted("DANG_THUE", "DANG_HIEU_LUC", false), false);
  assert.equal(phaseStarted("DANG_XU_LY_TRA_PHONG", "DANG_HIEU_LUC", false), true);
  assert.equal(phaseStarted("TRONG", "DA_THANH_LY", false), true);
  assert.equal(phaseStarted("DANG_THUE", "DANG_HIEU_LUC", true), true);
});

test("Phase 4 notification fallback respects type, role and read-only state", () => {
  const row = (loai_thong_bao) => ({ loai_thong_bao });
  assert.equal(fallback(row("THANH_TOAN"), true, false), "/finance/reconciliation");
  assert.equal(fallback(row("CONG_NO"), false, false), "/tenant/finance");
  assert.equal(fallback(row("CONG_NO"), false, true), null);
  assert.equal(fallback(row("THONG_BAO_CHU_TRO"), false, false), null);
  assert.equal(tenantActive({ trang_thai: "HET_HAN", ngay_ket_thuc: "2026-12-20" }, "2026-12-12"), false);
  assert.equal(tenantActive({ trang_thai: "SAP_HET_HAN", ngay_ket_thuc: "2026-12-12" }, "2026-12-12"), true);
});
