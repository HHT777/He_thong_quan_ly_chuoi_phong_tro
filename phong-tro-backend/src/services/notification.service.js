const { ThongBao } = require("../models");
const sequelize = require("../config/database");

const { Op } = require("sequelize");
const { assertOwned, notFoundError } = require("./ownership.service");
const { writeAuditLog } = require("./auditLog.service");

const fields = ["ma_thong_bao", "loai_thong_bao", "noi_dung", "thoi_diem_tao", "da_doc", "ma_su_co", "khoa_su_kien"];
const invalid = () => Object.assign(new Error("Tham số thông báo không hợp lệ"), { status: 400, code: "INVALID_NOTIFICATION_QUERY" });
function principal(user) {
  if (!user?.ma_tai_khoan || !["KHACH_THUE", "CHU_TRO"].includes(user.vai_tro)) throw Object.assign(new Error("Quyền truy cập bị từ chối"), { status: 403, code: "FORBIDDEN" });
  return user.ma_tai_khoan;
}
function emptyInput(query = {}, body = {}) { if (Object.keys(query).length || Object.keys(body).length) throw invalid(); }
function queryOptions(query = {}, body = {}) {
  if (Object.keys(body).length || Object.keys(query).some(k => !["page", "limit", "status", "q"].includes(k))) throw invalid();
  const number = (value, fallback, max) => { if (value == null) return fallback; if (typeof value !== "string" || !/^\d+$/.test(value) || Number(value) < 1 || Number(value) > max) throw invalid(); return Number(value); };
  const page = number(query.page, 1, 1_000_000), limit = number(query.limit, 25, 100);
  if (query.status != null && !["ALL", "UNREAD", "READ"].includes(query.status)) throw invalid();
  if (query.q != null && (typeof query.q !== "string" || query.q.length > 100)) throw invalid();
  return { page, limit, status: query.status || "ALL", q: query.q?.trim() || "" };
}
// Redact labelled private identity/contact fields in legacy free-form notices.
// Producer values, request details and transaction boundaries are unchanged.
function safeContent(value) {
  return String(value || "").slice(0, 1000)
    .replace(/\b(?:CCCD|CMND|passport|identity|birthDate|address|phone)\s*[:=][^;\n]+/giu, "[Thông tin riêng tư đã ẩn]")
    .replace(/(?:ngày sinh|địa chỉ|số điện thoại|SĐT|giấy tờ)\s*[:=][^;\n]+/giu, "[Thông tin riêng tư đã ẩn]")
    .replace(/(?:\+84|\b0)[\d .-]{8,15}\d\b/g, "[Liên hệ đã ẩn]");
}
async function items(user, rows) {
  const targets = await require("./notificationTarget.service").targets(user, rows);
  return rows.map((row, index) => {
    const { target, targetReason, targetFallback, redact } = targets[index];
    return {
      ma_thong_bao: row.ma_thong_bao, loai_thong_bao: row.loai_thong_bao,
      noi_dung: redact ? targetReason : safeContent(row.noi_dung), thoi_diem_tao: row.thoi_diem_tao,
      da_doc: Boolean(row.da_doc), target,
      ...(targetReason ? { targetReason } : {}), ...(targetFallback ? { targetFallback } : {}),
    };
  });
}
async function detail(user, id, query = {}, body = {}) {
  const accountId = principal(user); emptyInput(query, body);
  const row = await ThongBao.findOne({ where: { ma_thong_bao: id, ma_tai_khoan: accountId, da_an: false }, attributes: fields });
  if (!row) throw notFoundError();
  return (await items(user, [row]))[0];
}
async function list(user, query = {}, body = {}) {
  const id = principal(user), options = queryOptions(query, body);
  const where = { ma_tai_khoan: id, da_an: false };
  if (options.status !== "ALL") where.da_doc = options.status === "READ";
  if (options.q) where.noi_dung = { [Op.like]: `%${options.q}%` };
  const result = await ThongBao.findAndCountAll({ where, attributes: fields, order: [["thoi_diem_tao", "DESC"], ["ma_thong_bao", "DESC"]], offset: (options.page - 1) * options.limit, limit: options.limit });
  return { data: await items(user, result.rows), pagination: { page: options.page, limit: options.limit, total: result.count, hasNext: options.page * options.limit < result.count } };
}
async function unreadCount(user, query = {}, body = {}) {
  const id = principal(user); emptyInput(query, body);
  return { unreadCount: await ThongBao.count({ where: { ma_tai_khoan: id, da_doc: false, da_an: false } }) };
}
async function markRead(user, id, query = {}, body = {}) {
  const accountId = principal(user); emptyInput(query, body);
  await assertOwned(user, "notification", id);
  // Recipient predicate is repeated on the mutation, including concurrent reads.
  await ThongBao.update({ da_doc: true }, { where: { ma_thong_bao: id, ma_tai_khoan: accountId, da_doc: false, da_an: false } });
  return detail(user, id);
}
async function markAllRead(user, query = {}, body = {}) {
  const id = principal(user); emptyInput(query, body);
  const [changed] = await ThongBao.update({ da_doc: true }, { where: { ma_tai_khoan: id, da_doc: false, da_an: false } });
  return { changed, ...(await unreadCount(user)) };
}
async function hide(user, id, query = {}, body = {}) {
  const accountId = principal(user); emptyInput(query, body);
  if (user.vai_tro !== "CHU_TRO") throw Object.assign(new Error("Chỉ Chủ trọ được xóa thông báo"), { status: 403, code: "FORBIDDEN" });
  return sequelize.transaction(async transaction => {
    await assertOwned(user, "notification", id, { transaction });
    const [changed] = await ThongBao.update({ da_an: true }, { where: { ma_thong_bao: id, ma_tai_khoan: accountId, da_an: false }, transaction });
    if (changed) await writeAuditLog({ transaction, actorId: accountId, action: "NOTIFICATION_HIDDEN", entityType: "ThongBao", entityId: id, after: { hidden: true } });
    return { hidden: true };
  });
}

function isDuplicate(error) {
  return error?.original?.code === "ER_DUP_ENTRY" || error?.parent?.code === "ER_DUP_ENTRY" || error?.code === "ER_DUP_ENTRY";
}

async function createIdempotent(values, { transaction } = {}) {
  try {
    return { created: true, row: await ThongBao.create(values, transaction ? { transaction } : undefined) };
  } catch (error) {
    if (values.khoa_su_kien && isDuplicate(error)) return { created: false, row: null };
    throw error;
  }
}

module.exports = { createIdempotent, isDuplicate, list, unreadCount, markRead, markAllRead, hide, safeContent, queryOptions, detail };
