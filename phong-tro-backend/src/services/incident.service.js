const { Op } = require("sequelize");
const sequelize = require("../config/database");
const {
  SuCo,
  PhongTro,
  HopDong,
  KhachThue,
  ChiPhiSuCoKhachThue,
  KhoanChi,
  DanhMucSuCo,
} = require("../models");
const { writeAuditLog } = require("./auditLog.service");
const { businessDate } = require("../utils/businessDate.util");
const { assertOwned, notFoundError } = require("./ownership.service");

const fail = (status, message, code) => Object.assign(new Error(message), { status, code });
const dateOnly = businessDate;

function ownerIncidentChange(currentStatus, payload) {
  const receiving = currentStatus === "CHO_TIEP_NHAN" && payload.status === "DANG_XU_LY";
  const completing = currentStatus === "DANG_XU_LY" && payload.status === "DA_XU_LY";
  if (!receiving && !completing) throw fail(409, "Chuyển trạng thái sự cố không hợp lệ", "INVALID_INCIDENT_TRANSITION");
  const allowedFields = receiving
    ? ["status", "type", "priority"]
    : ["status", "responsible", "cost", "note", "replacement", "responsibleTenantId", "tenantId", "responsibilityBasis"];
  if (Object.keys(payload).some((field) => !allowedFields.includes(field))) {
    throw fail(400, "Không được sửa thông tin gốc của sự cố", "INCIDENT_FIELDS_FORBIDDEN");
  }
  return { receiving, completing };
}

async function validatePreviousIncident(previousId, roomId, newId, user, transaction) {
  if (!roomId) throw fail(422, "Không thể liên kết sự cố khu vực chung", "INCIDENT_COMMON_AREA_LINK_UNSUPPORTED");
  const seen = new Set([newId]);
  let currentId = previousId;
  let first = true;
  let depth = 0;
  while (currentId) {
    if (++depth > 64) throw fail(409, "Chuỗi sự cố quá dài hoặc có vòng", "INCIDENT_CHAIN_TOO_DEEP");
    if (seen.has(currentId)) throw fail(409, "Liên kết sự cố tạo thành vòng", "INCIDENT_LINK_CYCLE");
    seen.add(currentId);
    const current = await SuCo.findByPk(currentId, { transaction });
    if (!current || current.da_xoa) throw notFoundError();
    if (first) {
      await assertOwned(user, "incident", currentId, { transaction });
      if (!current.ma_phong || current.ma_phong !== roomId) {
        throw fail(422, "Sự cố trước phải cùng phòng", "INCIDENT_PREVIOUS_ROOM_MISMATCH");
      }
      if (current.trang_thai !== "DA_XU_LY") {
        throw fail(409, "Sự cố trước chưa xử lý xong", "INCIDENT_PREVIOUS_NOT_COMPLETED");
      }
    }
    currentId = current.ma_su_co_truoc;
    first = false;
  }
}

async function create(payload, user) {
  if (user.vai_tro !== "KHACH_THUE") throw fail(403, "Chỉ Khách thuê được gửi sự cố", "FORBIDDEN");
  const roomId = payload.roomId;
  const previousId = payload.previousIncidentId || null;
  const responsible = payload.responsible || null;
  if (previousId && !roomId) throw fail(422, "Không thể liên kết sự cố khu vực chung", "INCIDENT_COMMON_AREA_LINK_UNSUPPORTED");
  if (!roomId || !String(payload.description || "").trim()) {
    throw fail(422, "Thiếu thông tin sự cố", "INCIDENT_REQUIRED_FIELDS");
  }
  if (responsible && !["CHU_TRO", "KHACH_THUE"].includes(responsible)) {
    throw fail(422, "Người chịu phí không hợp lệ", "INVALID_COST_RESPONSIBILITY");
  }
  if (previousId && user.vai_tro !== "CHU_TRO") {
    throw fail(403, "Chỉ Chủ trọ được liên kết sự cố", "FORBIDDEN");
  }
  return sequelize.transaction(async (transaction) => {
    if (user.vai_tro === "CHU_TRO") await assertOwned(user, "room", roomId, { transaction });
    const incident = SuCo.build({
      ma_nguoi_gui: user.ma_tai_khoan,
      ma_phong: roomId,
      loai_su_co: payload.type || payload.title || "KHAC",
      muc_do_uu_tien: payload.priority || "TRUNG_BINH",
      mo_ta: payload.description,
      ...(user.vai_tro === "CHU_TRO" && responsible ? { doi_tuong_chiu_phi: responsible } : {}),
      hinh_anh_url: payload.imageUrl || null,
      trang_thai: user.vai_tro === "CHU_TRO" ? "DANG_XU_LY" : "CHO_TIEP_NHAN",
      ...(user.vai_tro === "CHU_TRO" ? { nguoi_tiep_nhan_id: user.ma_tai_khoan, ngay_tiep_nhan: new Date() } : {}),
    });
    if (previousId) {
      await validatePreviousIncident(previousId, roomId, incident.ma_su_co, user, transaction);
      incident.ma_su_co_truoc = previousId;
    }
    await incident.save({ transaction });
    await writeAuditLog({ transaction, actorId: user.ma_tai_khoan, action: "INCIDENT_CREATED", entityType: "SuCo", entityId: incident.ma_su_co, after: { roomId, hasPrevious: Boolean(previousId), responsible: incident.doi_tuong_chiu_phi || null } });
    return incident;
  });
}

async function unlinkPrevious(incidentId, user) {
  return sequelize.transaction(async (transaction) => {
    await assertOwned(user, "incident", incidentId, { transaction });
    const incident = await SuCo.findByPk(incidentId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!incident || incident.da_xoa) throw notFoundError();
    if (!incident.ma_su_co_truoc) throw fail(409, "Sự cố không có liên kết", "INCIDENT_PREVIOUS_NOT_SET");
    const links = await financialLinks(incidentId, transaction);
    if (incident.trang_thai === "DA_XU_LY" || links.expense || links.pendingTenantCharge) {
      throw fail(409, "Chi phí sự cố đã chốt", "INCIDENT_FINANCE_FINALIZED");
    }
    await incident.update({ ma_su_co_truoc: null, ngay_chinh_sua: new Date() }, { transaction });
    await writeAuditLog({ transaction, actorId: user.ma_tai_khoan, action: "INCIDENT_PREVIOUS_UNLINKED", entityType: "SuCo", entityId: incidentId, after: { hasPrevious: false } });
    return incident;
  });
}

async function financialLinks(incidentId, transaction) {
  const [expense, pendingTenantCharge] = await Promise.all([
    KhoanChi.findOne({ where: { ma_su_co: incidentId }, transaction, lock: transaction.LOCK.UPDATE }),
    ChiPhiSuCoKhachThue.findOne({ where: { ma_su_co: incidentId }, transaction, lock: transaction.LOCK.UPDATE }),
  ]);
  return { expense, pendingTenantCharge };
}

function validateCompletion({ cost: input, responsible, note, replacement, responsibleTenantId, tenantId, responsibilityBasis }) {
  const raw = typeof input === "number" || typeof input === "string" ? String(input).trim() : "";
  const match = /^(\d{1,16})(?:\.(\d{1,2}))?$/.exec(raw);
  if (!match) {
    throw fail(422, "Chi phí sửa chữa không hợp lệ", "INVALID_INCIDENT_COST");
  }
  const cost = `${BigInt(match[1])}.${(match[2] || "").padEnd(2, "0")}`;
  if (Number(cost) > Number.MAX_SAFE_INTEGER / 100 || Number(cost).toFixed(2) !== cost) {
    throw fail(422, "Chi phí sửa chữa vượt phạm vi hỗ trợ", "INVALID_INCIDENT_COST");
  }
  if (!["CHU_TRO", "KHACH_THUE"].includes(responsible)) {
    throw fail(422, "Đối tượng chịu phí không hợp lệ", "INVALID_COST_RESPONSIBILITY");
  }
  if (typeof note !== "string" || !note.trim()) throw fail(422, "Kết quả xử lý là bắt buộc", "INCIDENT_RESULT_REQUIRED");
  if (note.trim().length > 1000) throw fail(422, "Kết quả xử lý tối đa 1000 ký tự", "INVALID_INCIDENT_RESULT");
  if (replacement != null && (typeof replacement !== "string" || replacement.trim().length > 255)) {
    throw fail(422, "Thiết bị thay thế tối đa 255 ký tự", "INVALID_INCIDENT_REPLACEMENT");
  }
  const payerId = responsibleTenantId ?? tenantId;
  if (cost !== "0.00" && responsible === "KHACH_THUE" &&
    (typeof payerId !== "string" || !payerId.trim() || payerId.length > 36 ||
      typeof responsibilityBasis !== "string" || !responsibilityBasis.trim() || responsibilityBasis.trim().length > 1000)) {
    throw fail(422, "Phải xác định khách chịu phí và căn cứ trách nhiệm (tối đa 1000 ký tự)", "TENANT_RESPONSIBILITY_REQUIRED");
  }
  return { cost, responsible, note: note.trim(), replacement: replacement?.trim() || null, payerId, responsibilityBasis };
}

function chargeContractWhere(incident) {
  const incidentDate = dateOnly(incident.ngay_gui);
  return {
    ma_phong: incident.ma_phong,
    ngay_bat_dau: { [Op.lte]: incidentDate },
    ngay_ket_thuc: { [Op.gte]: incidentDate },
    trang_thai: { [Op.ne]: "DA_THANH_LY" },
  };
}

async function eligiblePayers(incident) {
  const contracts = await HopDong.findAll({
    where: chargeContractWhere(incident),
    attributes: ["ma_khach_thue"],
    include: [{ model: KhachThue, as: "khachThue", attributes: ["ho_ten"], required: true }],
  });
  return contracts.map((contract) => ({ id: contract.ma_khach_thue, name: contract.khachThue.ho_ten }));
}

async function createFinancialBranch(incident, payload, transaction) {
  const { cost } = payload;
  const links = await financialLinks(incident.ma_su_co, transaction);
  if (links.expense || links.pendingTenantCharge) {
    throw fail(409, "Sự cố đã có bản ghi tài chính", "INCIDENT_FINANCE_ALREADY_EXISTS");
  }
  if (cost === "0.00") return null;

  if (payload.responsible === "CHU_TRO") {
    const room = await PhongTro.findByPk(incident.ma_phong, { transaction, lock: transaction.LOCK.UPDATE });
    if (!room) throw fail(404, "Phòng của sự cố không tồn tại", "INCIDENT_ROOM_NOT_FOUND");
    const expenseDate = require("../utils/businessDate.util").businessDate();
    await require("./periodLock.service").assertPeriodOpen(room.ma_can, expenseDate, transaction);
    return KhoanChi.create({
      loai_khoan_chi: "SUA_CHUA",
      so_tien: cost,
      ngay_phat_sinh: expenseDate,
      pham_vi: "CAN_TRO",
      ghi_chu: payload.note,
      ma_can: room.ma_can,
      ma_su_co: incident.ma_su_co,
    }, { transaction });
  }

  const contract = await HopDong.findOne({
    where: { ...chargeContractWhere(incident), ma_khach_thue: payload.payerId },
    order: [["ngay_bat_dau", "DESC"]],
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!contract) throw fail(422, "Không có hợp đồng chưa thanh lý của khách tại phòng vào ngày báo sự cố", "RESPONSIBLE_CONTRACT_NOT_FOUND");

  return ChiPhiSuCoKhachThue.create({
    ma_su_co: incident.ma_su_co,
    ma_hop_dong: contract.ma_hop_dong,
    so_tien: cost,
    can_cu_trach_nhiem: payload.responsibilityBasis.trim(),
    trang_thai: "CHO_KHAU_TRU",
  }, { transaction });
}

async function update(incidentId, payload, user) {
  return sequelize.transaction(async (transaction) => {
    const owned = await assertOwned(user, "incident", incidentId, { transaction });
    if (Object.hasOwn(payload, "previousIncidentId") || Object.hasOwn(payload, "ma_su_co_truoc") || Object.hasOwn(payload, "maSuCoTruoc")) {
      throw fail(409, "Chỉ được liên kết khi tạo sự cố mới", "INCIDENT_LINK_CREATE_ONLY");
    }
    if (payload.status === "DANG_XU_LY") {
      // Match tenant edit/cancel order before the update takes a foreign-key lock on the room.
      await PhongTro.findByPk(owned.ma_phong, { transaction, lock: transaction.LOCK.SHARE });
    }
    const incident = await SuCo.findByPk(incidentId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!incident || incident.da_xoa) throw fail(404, "Sự cố không tồn tại", "INCIDENT_NOT_FOUND");
    if (incident.trang_thai === "DA_XU_LY") throw fail(409, "Sự cố đã xử lý không thể mở lại", "INCIDENT_ALREADY_COMPLETED");

    const { receiving, completing } = ownerIncidentChange(incident.trang_thai, payload);

    const originalClassification = { type: incident.loai_su_co, priority: incident.muc_do_uu_tien };
    const patch = {};
    if (receiving) {
      const type = String(payload.type || incident.loai_su_co).trim();
      const priority = String(payload.priority || incident.muc_do_uu_tien).trim();
      if (!["KHAN_CAP", "CAO", "TRUNG_BINH", "THAP"].includes(priority)) throw fail(400, "Mức ưu tiên không hợp lệ", "INVALID_INCIDENT_PRIORITY");
      const category = await DanhMucSuCo.findOne({ where: { ma: type }, transaction });
      if ((!category && !require("./tenantIncident.service").DEFAULT_CATEGORIES.some((item) => item.ma === type))
        || (category && !category.dang_hoat_dong && type !== incident.loai_su_co)) {
        throw fail(400, "Loại sự cố không hợp lệ", "INVALID_INCIDENT_CATEGORY");
      }
      Object.assign(patch, {
        trang_thai: "DANG_XU_LY",
        loai_su_co: type,
        muc_do_uu_tien: priority,
        nguoi_tiep_nhan_id: user.ma_tai_khoan,
        ngay_tiep_nhan: new Date(),
      });
    }
    if (completing) {
      const completion = validateCompletion(payload);
      await createFinancialBranch(incident, completion, transaction);
      Object.assign(patch, {
        trang_thai: "DA_XU_LY",
        doi_tuong_chiu_phi: completion.responsible,
        chi_phi_sua_chua: completion.cost,
        ket_qua_xu_ly: completion.note,
        thiet_bi_thay_the: completion.replacement,
        ngay_hoan_tat: new Date(),
      });
      await require("./notification.service").createIdempotent({
        loai_thong_bao: "KET_QUA_SU_CO",
        noi_dung: "Sự cố đã được xử lý. Xem kết quả trong chi tiết báo cáo.",
        thoi_diem_tao: new Date(),
        ma_su_co: incident.ma_su_co,
        ma_tai_khoan: incident.ma_nguoi_gui,
        khoa_su_kien: `KET_QUA_SU_CO:${incident.ma_su_co}`,
      }, { transaction });
    }
    await incident.update(patch, { transaction });
    await writeAuditLog({
      transaction, actorId: user.ma_tai_khoan, action: receiving ? "INCIDENT_RECEIVED" : "INCIDENT_COMPLETED", entityType: "SuCo", entityId: incident.ma_su_co,
      before: receiving ? originalClassification : { status: "DANG_XU_LY" },
      after: { status: incident.trang_thai, type: incident.loai_su_co, priority: incident.muc_do_uu_tien, cost: incident.chi_phi_sua_chua, responsible: incident.doi_tuong_chiu_phi, ...(completing ? { completedAt: incident.ngay_hoan_tat } : {}) },
    });
    return incident;
  });
}

async function softDelete(incidentId, reason, user) {
  const normalizedReason = typeof reason === "string" ? reason.trim() : "";

  return sequelize.transaction(async (transaction) => {
    await assertOwned(user, "incident", incidentId, { transaction });
    if (!normalizedReason) throw fail(422, "Lý do xóa sự cố là bắt buộc", "DELETE_REASON_REQUIRED");
    if (normalizedReason.length > 1000) throw fail(422, "Lý do xóa tối đa 1000 ký tự", "INVALID_DELETE_REASON");
    const incident = await SuCo.findByPk(incidentId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!incident || incident.da_xoa) throw fail(404, "Sự cố không tồn tại", "INCIDENT_NOT_FOUND");
    const links = await financialLinks(incident.ma_su_co, transaction);
    const hasProcessingData = incident.trang_thai !== "CHO_TIEP_NHAN"
      || incident.nguoi_tiep_nhan_id
      || incident.ket_qua_xu_ly
      || incident.chi_phi_sua_chua !== null;
    if (hasProcessingData || links.expense || links.pendingTenantCharge) {
      throw fail(409, "Chỉ được xóa báo cáo chờ tiếp nhận chưa có dữ liệu xử lý", "INCIDENT_CANNOT_BE_DELETED");
    }
    await incident.update({
      da_xoa: true,
      ly_do_xoa: normalizedReason,
      ngay_xoa: new Date(),
      nguoi_xoa_id: user.ma_tai_khoan,
    }, { transaction });
    await writeAuditLog({ transaction, actorId: user.ma_tai_khoan, action: "INCIDENT_SOFT_DELETED", entityType: "SuCo", entityId: incident.ma_su_co, reason: normalizedReason });
    return incident;
  });
}

module.exports = { create, unlinkPrevious, validatePreviousIncident, update, softDelete, ownerIncidentChange, validateCompletion, eligiblePayers };
