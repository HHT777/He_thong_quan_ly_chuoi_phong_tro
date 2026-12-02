export function validateSetting(row, raw) {
  if (row.type === "timezone") {
    if (!row.domain.options.includes(raw)) throw new Error("Múi giờ không hợp lệ.");
    return raw;
  }
  if (row.type === "boolean") {
    if (raw === true || raw === "true") return true;
    if (raw === false || raw === "false") return false;
    throw new Error("Vui lòng chọn Bật hoặc Tắt.");
  }
  if (row.type === "buildingIds") {
    if (!Array.isArray(raw) && typeof raw !== "string") throw new Error("Danh sách mã căn không hợp lệ.");
    const ids = Array.isArray(raw) ? raw : raw.trim().split(/[\s,]+/).filter(Boolean);
    if (ids.length > 1000 || ids.some((id) => typeof id !== "string" || !/^[a-f0-9-]{36}$/i.test(id)) || new Set(ids).size !== ids.length) {
      throw new Error("Danh sách mã căn phải hợp lệ và không trùng.");
    }
    return ids;
  }
  if (row.type !== "integer") throw new Error("Loại cấu hình không được hỗ trợ.");
  const text = String(raw).trim();
  if (!/^(0|[1-9]\d*)$/.test(text)) throw new Error("Vui lòng nhập số nguyên hợp lệ.");
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value < row.domain.min || value > row.domain.max) {
    throw new Error(`Giá trị phải từ ${row.domain.min} đến ${row.domain.max}.`);
  }
  return value;
}

export function validateDisplaySetting(row, raw) {
  if (row.key !== "maxFileSizeBytes") return validateSetting(row, raw);
  const text = String(raw).trim();
  if (!/^(0|[1-9]\d*)(\.\d+)?$/.test(text)) throw new Error("Vui lòng nhập dung lượng bằng MB.");
  const bytes = Math.round(Number(text) * 1048576);
  if (!Number.isSafeInteger(bytes) || bytes < row.domain.min || bytes > row.domain.max) {
    throw new Error(`Dung lượng phải từ ${row.domain.min / 1048576} đến ${row.domain.max / 1048576} MB.`);
  }
  return bytes;
}

export function groupSettings(rows) {
  const grouped = new Map();
  for (const row of rows) {
    if (!grouped.has(row.group)) grouped.set(row.group, []);
    grouped.get(row.group).push(row);
  }
  return grouped;
}
