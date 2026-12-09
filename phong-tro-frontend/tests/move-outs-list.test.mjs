import test from "node:test";
import assert from "node:assert/strict";
import { approvedMoveOutRequests, moveOutStatus } from "../src/modules/operations/move-outs.model.mjs";

test("approved requests for contracts awaiting settlement remain listed", () => {
  const requests = [
    { ma_yeu_cau: "104", ma_hop_dong: "contract-104", trang_thai: "DA_PHE_DUYET", trang_thai_hop_dong: "DA_THANH_LY" },
    { ma_yeu_cau: "206", ma_hop_dong: "contract-206", trang_thai: "DA_PHE_DUYET", trang_thai_hop_dong: "DA_THANH_LY" },
    { ma_yeu_cau: "107", ma_hop_dong: "contract-107", trang_thai: "DA_PHE_DUYET", trang_thai_hop_dong: "DA_THANH_LY" },
    { ma_yeu_cau: "open", ma_hop_dong: "contract-open", trang_thai: "DA_PHE_DUYET", trang_thai_hop_dong: "DANG_HIEU_LUC", ngay_tra_da_duyet: "2026-11-01" },
    { ma_yeu_cau: "no-date", ma_hop_dong: "contract-no-date", trang_thai: "DA_PHE_DUYET", trang_thai_hop_dong: "DANG_HIEU_LUC", ngay_tra_da_duyet: null },
    { ma_yeu_cau: "no-status", ma_hop_dong: "contract-no-status", trang_thai: "DA_PHE_DUYET", ngay_tra_da_duyet: "2026-11-01" },
    { ma_yeu_cau: "pending", ma_hop_dong: "contract-pending", trang_thai: "CHO_XU_LY", trang_thai_hop_dong: "DANG_HIEU_LUC", ngay_tra_da_duyet: "2026-11-01" },
  ];

  assert.deepEqual(approvedMoveOutRequests(requests).map((row) => row.ma_yeu_cau), ["open", "no-date"]);
  assert.equal(requests.length, 7);
  assert.deepEqual(approvedMoveOutRequests(requests.slice(0, 3)), []);
});

test("approved move-out stays visible before its date and only ready rooms allow settlement", () => {
  const scheduled = { ma_yeu_cau: "scheduled", ma_hop_dong: "contract-scheduled", trang_thai: "DA_PHE_DUYET", trang_thai_hop_dong: "DANG_HIEU_LUC", ngay_tra_da_duyet: "2026-12-20", tinh_trang_xu_ly: "CHO_NGAY_TRA", co_the_quyet_toan: false };
  const preparing = { ...scheduled, ma_yeu_cau: "preparing", tinh_trang_xu_ly: "CHO_XU_LY_TRA_PHONG" };
  const ready = { ...scheduled, ma_yeu_cau: "ready", tinh_trang_xu_ly: "SAN_SANG_QUYET_TOAN", co_the_quyet_toan: true };
  assert.deepEqual(approvedMoveOutRequests([scheduled, preparing, ready]).map((row) => row.ma_yeu_cau), ["scheduled", "preparing", "ready"]);
  assert.equal(moveOutStatus(scheduled).action, false);
  assert.equal(moveOutStatus(preparing).action, false);
  assert.equal(moveOutStatus(ready).action, true);
});
