export function expensePayload(raw, categories) {
  const input = String(raw.so_tien ?? "").trim();
  const amount = Number(input);
  if (!/^\d+$/.test(input) || !Number.isSafeInteger(amount) || amount <= 0) throw new Error("Số tiền phải là số nguyên dương.");
  const date = raw.ngay_phat_sinh;
  const timestamp = Date.parse(date);
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== date) {
    throw new Error("Ngày phát sinh không hợp lệ.");
  }
  if (!categories.includes(raw.loai_khoan_chi)) throw new Error("Loại khoản chi không hợp lệ.");
  if (!["CAN_TRO", "TOAN_CHUOI"].includes(raw.pham_vi)) throw new Error("Phạm vi khoản chi không hợp lệ.");
  if (raw.pham_vi === "CAN_TRO" && !raw.ma_can) throw new Error("Vui lòng chọn căn trọ.");
  return { loai_khoan_chi: raw.loai_khoan_chi, so_tien: amount, ngay_phat_sinh: raw.ngay_phat_sinh,
    pham_vi: raw.pham_vi, ma_can: raw.pham_vi === "CAN_TRO" ? raw.ma_can : null, ghi_chu: String(raw.ghi_chu || "").trim() };
}

export function expenseCreateKey() {
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function expenseFormErrors(error) {
  if (Array.isArray(error.details) && error.details.length) {
    const fields = new Set(["loai_khoan_chi", "so_tien", "ngay_phat_sinh", "pham_vi", "ma_can", "ghi_chu"]);
    return Object.fromEntries(error.details.filter((detail) => detail.message).map((detail) => [fields.has(detail.field) ? detail.field : "form", detail.message]));
  }
  if (["EXPENSE_BUILDING_REQUIRED", "EXPENSE_BUILDING_INVALID"].includes(error.code)) return { ma_can: error.message };
  return { form: error.message || "Không lưu được khoản chi." };
}

export function filterExpenses(rows, { buildingId = "", fromDate = "", toDate = "" } = {}) {
  return rows.filter((row) => (!buildingId || row.ma_can === buildingId)
    && (!fromDate || String(row.ngay_phat_sinh).slice(0, 10) >= fromDate)
    && (!toDate || String(row.ngay_phat_sinh).slice(0, 10) <= toDate));
}
