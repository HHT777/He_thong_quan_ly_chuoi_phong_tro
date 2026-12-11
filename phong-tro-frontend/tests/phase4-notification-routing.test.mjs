import test from "node:test";
import assert from "node:assert/strict";
import { inboxTarget, openInboxItem } from "../src/modules/notifications/notification-target.mjs";
import { historyMarkup } from "../src/modules/tenant/tenant-move-out.model.mjs";

const id = "11111111-1111-4111-8111-111111111111";
const owner = { vai_tro: "CHU_TRO" };
const tenant = { vai_tro: "KHACH_THUE" };
const allow = () => true;

test("Phase 4 marks the notice read and uses the newly verified target", async () => {
  const old = { ma_thong_bao: id, target: { verified: true, route: `/finance/bills?billId=${id}` } };
  const api = { async patch(path, body) {
    assert.equal(path, `/v1/notifications/${id}/read`);
    assert.deepEqual(body, {});
    return { data: { ma_thong_bao: id, target: null, targetReason: "Bạn không còn quyền xem" } };
  } };
  assert.deepEqual(await openInboxItem(api, old, owner, allow), { route: null, reason: "Bạn không còn quyền xem" });
  assert.equal(inboxTarget(old, tenant, allow), null);
  assert.equal(inboxTarget({ targetFallback: "/finance/bills" }, owner, allow), "/finance/bills");
  assert.equal(inboxTarget({ target: { route: `//example.invalid/finance/bills?billId=${id}`, verified: true } }, owner, allow), null);
});

test("Phase 4 tenant history distinguishes withdrawal, cancellation request and approved cancellation", () => {
  const row = { ma_yeu_cau: id, loai_yeu_cau: "TRA_PHONG" };
  assert.match(historyMarkup([{ ...row, trang_thai: "CHO_XU_LY", canWithdraw: true }]), /data-cancel-action="withdraw"/);
  assert.match(historyMarkup([{ ...row, trang_thai: "DA_PHE_DUYET", canProposeCancellation: true }]), /data-cancel-action="propose"/);
  const cancelled = historyMarkup([{ ...row, trang_thai: "DA_RUT", cancellation: { id, status: "DA_PHE_DUYET", reason: "<script>" } }]);
  assert.match(cancelled, /Đã hủy sau duyệt/);
  assert.match(cancelled, /&lt;script&gt;/);
  assert.doesNotMatch(cancelled, /data-cancel-action/);
});
