const crypto = require("node:crypto");
const fs = require("node:fs");
const Joi = require("joi");
const sequelize = require("../config/database");
const { ThanhToan, GiaoDichThanhToan, HopDong, CanTro, ChuTro } = require("../models");
const AuditLog = require("../models/AuditLog");
const { getUploadContext } = require("../config/uploadFilesystem");
const { assertOwned, notFoundError } = require("./ownership.service");
const { writeAuditLog } = require("./auditLog.service");
const { deterministicUuid } = require("./paymentLifecycle.service");
const { getPersistedSystemConfig } = require("./systemConfig.service");
const { paymentView, isVisible, tenantScope } = require("./tenantBilling.service");
const notifications = require("./notification.service");
const { imageMime, MAX_BYTES } = require("../utils/paymentEvidenceImage");

const fail = (status, code, message) => Object.assign(new Error(message), { status, code });
const uuid = Joi.string().guid({ separator: "-" }).lowercase().required();
const submission = Joi.object({
  amount: Joi.string().pattern(/^[1-9][0-9]{0,15}$/).required(),
}).required();
const action = "PAYMENT_EVIDENCE_SUBMITTED";

function validateSubmission(billId, body, file, key, maxBytes = MAX_BYTES) {
  if (typeof key !== "string" || !/^[\x21-\x7e]{1,128}$/.test(key)) {
    throw fail(400, "INVALID_IDEMPOTENCY_KEY", "Idempotency-Key phải có từ 1 đến 128 ký tự không chứa khoảng trắng");
  }
  const id = uuid.validate(billId);
  if (id.error) throw notFoundError();
  const input = submission.validate(body);
  const amount = Number(input.value?.amount);
  if (input.error || !Number.isSafeInteger(amount)) {
    throw fail(422, "INVALID_PAYMENT_AMOUNT", "Số tiền minh chứng phải là số nguyên dương theo đơn vị đồng");
  }
  if (!file) throw fail(422, "PAYMENT_EVIDENCE_REQUIRED", "Vui lòng đính kèm ảnh minh chứng");
  if (file.size > maxBytes || file.buffer?.length > maxBytes) throw fail(413, "FILE_TOO_LARGE", "Ảnh vượt dung lượng cho phép");
  const mime = imageMime(file.buffer);
  if (!mime || mime !== file.mimetype) throw fail(415, "INVALID_PAYMENT_EVIDENCE", "Ảnh JPEG hoặc PNG không hợp lệ");
  const digest = crypto.createHash("sha256").update(JSON.stringify([id.value, amount])).update(file.buffer).digest("hex");
  return { billId: id.value, amount, digest };
}

async function replay(payment, user, digest, transaction) {
  const audit = await AuditLog.findOne({
    where: { actor_id: user.ma_tai_khoan, action, entity_type: "GiaoDichThanhToan", entity_id: payment.ma_giao_dich },
    transaction,
  });
  const payload = typeof audit?.after_json === "string" ? JSON.parse(audit.after_json) : audit?.after_json;
  if (payload?.requestDigest !== digest) {
    throw fail(409, "IDEMPOTENCY_CONFLICT", "Idempotency-Key đã được dùng cho minh chứng khác");
  }
  return { payment: paymentView(payment), replayed: true };
}

async function submit(user, billId, body, file, key) {
  tenantScope(user);
  const input = validateSubmission(billId, body, file, key);
  const { maxFileSizeBytes } = await getPersistedSystemConfig();
  const paymentId = deterministicUuid(`payment-evidence:${user.ma_tai_khoan}:${key}`);
  let uploads, target, fileWritten, readyToCommit;
  try {
    return await sequelize.transaction(async (transaction) => {
      const bill = await ThanhToan.findByPk(input.billId, { transaction, lock: transaction.LOCK.UPDATE });
      const owned = await assertOwned(user, "bill", input.billId, { transaction });
      const postSettlement = bill.loai_thanh_toan === "SAU_THANH_LY"
        && (await HopDong.findByPk(bill.ma_hop_dong, { transaction, attributes: ["trang_thai"] }))?.trang_thai === "DA_THANH_LY";
      if (!postSettlement && (user.settledReadOnly || bill.loai_thanh_toan !== "DINH_KY" || !bill.da_gui)) {
        throw fail(409, "BILL_NOT_SENT", "Chỉ nộp minh chứng cho phiếu định kỳ đã gửi hoặc nợ sau thanh lý");
      }
      const existing = await GiaoDichThanhToan.findByPk(paymentId, { transaction });
      if (existing) return replay(existing, user, input.digest, transaction);
      if (file.buffer.length > maxFileSizeBytes) {
        throw fail(413, "FILE_TOO_LARGE", "Ảnh vượt dung lượng cho phép");
      }
      if (!["CHUA_THANH_TOAN", "THANH_TOAN_MOT_PHAN"].includes(bill.trang_thai) || Number(bill.so_tien_con_no) <= 0) {
        throw fail(409, "BILL_NOT_PAYABLE", "Phiếu không còn số tiền phải thanh toán");
      }
      const filename = `${paymentId}-${input.digest}`;
      const payment = await GiaoDichThanhToan.create({
        ma_giao_dich: paymentId, ma_thanh_toan: input.billId, so_tien: input.amount,
        thoi_diem_ghi_nhan: new Date(), trang_thai_xac_nhan: "CHO_XAC_NHAN", nguon_thanh_toan: "THU_TIEN",
        minh_chung_url: `payment-evidence/${filename}`,
      }, { transaction });
      await writeAuditLog({
        transaction, actorId: user.ma_tai_khoan, action, entityType: "GiaoDichThanhToan", entityId: paymentId,
        after: { billId: input.billId, amount: input.amount, requestDigest: input.digest },
      });
      const building = await CanTro.findByPk(owned.hopDong.phongTro.ma_can, {
        include: [{ model: ChuTro, as: "chuTro", attributes: ["ma_tai_khoan"] }], transaction,
      });
      if (building?.chuTro?.ma_tai_khoan) {
        await notifications.createIdempotent({
          ma_tai_khoan: building.chuTro.ma_tai_khoan, loai_thong_bao: "THANH_TOAN",
          noi_dung: "Có minh chứng thanh toán mới chờ xác nhận", thoi_diem_tao: new Date(), da_doc: false,
          khoa_su_kien: `THANH_TOAN_MINH_CHUNG:${paymentId}`,
        }, { transaction });
      }
      uploads = getUploadContext();
      uploads.mkdir(uploads.resolve("payment-evidence"));
      target = uploads.resolve("payment-evidence", filename);
      try {
        uploads.writeFile(target, file.buffer);
        fileWritten = true;
      } catch (error) {
        if (error.code !== "EEXIST") {
          if (uploads.exists(target)) uploads.unlink(target);
          throw error;
        }
        // A disconnected COMMIT can leave this exact image on disk. The insert
        // above owns the primary key, and the filename includes the payload digest.
        if (uploads.stat(target).size !== file.buffer.length ||
            !fs.readFileSync(uploads.check(target)).equals(file.buffer)) throw error;
      }
      const result = { payment: paymentView(payment), replayed: false };
      readyToCommit = true;
      return result;
    });
  } catch (error) {
    if (fileWritten && !readyToCommit) uploads.unlink(target);
    if (error.name === "SequelizeUniqueConstraintError") {
      const existing = await GiaoDichThanhToan.findByPk(paymentId);
      if (existing) return replay(existing, user, input.digest);
    }
    throw error;
  }
}

const missing = () => fail(404, "PAYMENT_EVIDENCE_NOT_FOUND", "Không tìm thấy tệp minh chứng");
async function readImage(user, paymentId) {
  const id = uuid.validate(paymentId);
  if (id.error) throw notFoundError();
  await assertOwned(user, "payment", id.value);
  const payment = await GiaoDichThanhToan.findByPk(id.value, { include: [{ model: ThanhToan, as: "thanhToan" }] });
  if (!payment || (user.vai_tro === "KHACH_THUE" && !isVisible(payment.thanhToan))) throw notFoundError();
  const reference = payment.getDataValue("minh_chung_url");
  if (!reference) throw missing();
  const prefix = `payment-evidence/${id.value}-`;
  // Historical strings were free-form. An operator can recover an authenticated
  // original under the payment UUID without interpreting that string as a path.
  const filename = reference.startsWith(prefix) && /^[0-9a-f]{64}$/.test(reference.slice(prefix.length))
    ? reference.slice("payment-evidence/".length) : id.value;
  const uploads = getUploadContext();
  try {
    const target = uploads.resolve("payment-evidence", filename);
    const stat = uploads.stat(target);
    if (!stat.isFile() || stat.size > MAX_BYTES) throw missing();
    const body = await fs.promises.readFile(uploads.check(target));
    const contentType = imageMime(body);
    if (!contentType) throw missing();
    return { body, contentType };
  } catch (error) {
    if (["ENOENT", "ENOTDIR", "UPLOAD_FS_UNSAFE_PATH"].includes(error.code)) throw missing();
    throw error;
  }
}

module.exports = { submit, readImage, validateSubmission };
