const { createHash } = require("node:crypto");
const { CanTro, PhongTro, KhachThue, HopDong, ThanhVienPhong, KhoanChi, ChuTro, TaiKhoan } = require("../models");
const AuditLog = require("../models/AuditLog");
const sequelize = require("../config/database");
const schemas = require("../validations/management.validation");
const { writeAuditLog } = require("../services/auditLog.service");
const { getOwnedBuildingIds, assertOwned, lockOwnedBuilding } = require("../services/ownership.service");
const { Op } = require("sequelize");
const { isDuplicate } = require("../services/notification.service");
const { assertPeriodOpen } = require("../services/periodLock.service");

function notFound(message) {
  return { status: 404, message };
}
function validated(schema, payload) { const { error, value } = schema.validate(payload, { abortEarly: false, stripUnknown: false }); if (error) { error.isJoi = true; throw error; } return value; }
const expenseError = (status, code, message) => Object.assign(new Error(message), { status, code });

async function requireSingleOwnerChain(user, transaction) {
  if (await ChuTro.count({ transaction }) !== 1) {
    throw expenseError(409, "EXPENSE_CHAIN_SCOPE_UNAVAILABLE", "Chưa thể xác định quyền với khoản chi Toàn chuỗi khi có nhiều Chủ trọ.");
  }
  await getOwnedBuildingIds(user, transaction);
}

async function validateExpenseScope(value, user, transaction) {
  if (value.pham_vi === "TOAN_CHUOI") {
    await requireSingleOwnerChain(user, transaction);
    return { ...value, ma_can: null };
  }
  if (!value.ma_can) throw expenseError(422, "EXPENSE_BUILDING_REQUIRED", "Vui lòng chọn căn trọ.");
  const building = await CanTro.findByPk(value.ma_can, { attributes: ["ma_can"], transaction });
  if (!building) throw expenseError(422, "EXPENSE_BUILDING_INVALID", "Căn trọ không hợp lệ.");
  await assertOwned(user, "building", building.ma_can, { transaction });
  return { ...value, ma_can: building.ma_can };
}

async function assertExpenseAccess(user, row, transaction) {
  if (row.ma_can || row.ma_su_co) await assertOwned(user, "expense", row.ma_khoan_chi, { transaction });
  else await requireSingleOwnerChain(user, transaction);
}

async function assertExpensePeriodsOpen(user, entries, transaction) {
  const checks = [];
  for (const row of entries) {
    const buildingIds = row.ma_can ? [row.ma_can] : await getOwnedBuildingIds(user, transaction);
    for (const buildingId of buildingIds) checks.push([buildingId, row.ngay_phat_sinh]);
  }
  checks.sort(([a], [b]) => a.localeCompare(b));
  for (const [buildingId, date] of checks) await assertPeriodOpen(buildingId, date, transaction);
}

function expenseRequestId(actorId, key) {
  const hex = createHash("sha256").update(JSON.stringify(["manual-expense", actorId, key])).digest("hex");
  const variant = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

async function replayExpense(id, user, digest) {
  const [row, audit] = await Promise.all([
    KhoanChi.findByPk(id),
    AuditLog.findOne({ where: { entity_type: "KhoanChi", entity_id: id, actor_id: user.ma_tai_khoan, action: "EXPENSE_CREATED" } }),
  ]);
  if (!row || !audit || audit.after_json?.requestDigest !== digest) {
    throw expenseError(409, "IDEMPOTENCY_CONFLICT", "Khóa lưu khoản chi đã được dùng cho dữ liệu khác.");
  }
  await assertExpenseAccess(user, row);
  return row;
}

async function lockManualExpense(req, transaction) {
  const row = await KhoanChi.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
  if (!row) throw notFound("Khoản chi không tồn tại");
  await assertExpenseAccess(req.user, row, transaction);
  if (row.ma_su_co) throw Object.assign(new Error("Khoản chi phát sinh từ sự cố đã chốt"), { status: 409, code: "INCIDENT_EXPENSE_LOCKED" });
  if (row.trang_thai === "DA_HUY") throw Object.assign(new Error("Khoản chi đã hủy"), { status: 409 });
  return row;
}

class ManagementController {
  async listCanTro(req, res, next) {
    try {
      const owned = req.query?.scope === "owned" ? await getOwnedBuildingIds(req.user) : null;
      const data = await CanTro.findAll({
        ...(owned ? { where: { ma_can: { [Op.in]: owned } } } : {}),
        include: [{ model: PhongTro, as: "phongs" }],
        order: [["ma_can", "ASC"]],
      });
      res.json({
        success: true,
        data,
        message: "Lấy danh sách căn trọ thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async createCanTro(req, res, next) {
    try {
      const value = validated(schemas.createBuilding, req.body);
      const owner = await ChuTro.findOne({ where: { ma_tai_khoan: req.user.ma_tai_khoan } });
      if (!owner) throw notFound("Không tìm thấy hồ sơ Chủ trọ");
      const created = await sequelize.transaction(async (transaction) => { const row = await CanTro.create({ ...value, ma_chu_tro: owner.ma_chu_tro, trang_thai: value.trang_thai || "HOAT_DONG" }, { transaction }); await writeAuditLog({ transaction, actorId: req.user.ma_tai_khoan, action: "BUILDING_CREATED", entityType: "CanTro", entityId: row.ma_can, after: row }); return row; });
      res
        .status(201)
        .json({
          success: true,
          data: created,
          message: "Tạo căn trọ thành công",
        });
    } catch (error) {
      next(error);
    }
  }
  async getCanTro(req, res, next) { try { const item = await CanTro.findByPk(req.params.id, { include: [{ model: PhongTro, as: "phongs" }] }); if (!item) throw notFound("Căn trọ không tồn tại"); res.json({ success: true, data: item }); } catch (error) { next(error); } }

  async updateCanTro(req, res, next) {
    try {
      const patch = validated(schemas.updateBuilding, req.body);
      const item = await sequelize.transaction(async (transaction) => {
        const row = await lockOwnedBuilding(req.user, req.params.id, transaction, transaction.LOCK.UPDATE);
        const before = row.get({ plain: true });
        if (patch.trang_thai === "NGUNG_HOAT_DONG") {
          const occupied = await PhongTro.count({ where: { ma_can: row.ma_can, trang_thai: ["DANG_THUE", "DA_GIU", "DANG_XU_LY_TRA_PHONG"] }, transaction });
          if (occupied) throw { status: 409, message: "Không thể ngừng hoạt động căn còn phòng đang thuê/giữ/xử lý trả" };
        }
        await row.update(patch, { transaction });
        await writeAuditLog({ transaction, actorId: req.user.ma_tai_khoan, action: "BUILDING_UPDATED", entityType: "CanTro", entityId: row.ma_can, before, after: row });
        return row;
      });
      res.json({
        success: true,
        data: item,
        message: "Cập nhật căn trọ thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async deleteCanTro(req, res, next) {
    try {
      await sequelize.transaction(async (transaction) => {
        const item = await lockOwnedBuilding(req.user, req.params.id, transaction, transaction.LOCK.UPDATE);
        const roomCount = await PhongTro.count({ where: { ma_can: item.ma_can }, transaction });
        if (roomCount > 0) throw { status: 409, message: "Không thể xóa căn đã có phòng; hãy chuyển sang Ngừng hoạt động" };
        await item.destroy({ transaction });
      });
      res.json({
        success: true,
        data: null,
        message: "Xóa căn trọ thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async listKhachThue(req, res, next) {
    try {
      require("../utils/queryValidation").validateQuery(req.query, { strings: ["q"] });
      const where = {};
      if (req.query.q) { const escaped = String(req.query.q).replace(/[\\%_]/g, (char) => `\\${char}`); where[Op.or] = [{ ho_ten: { [Op.like]: `%${escaped}%` } }, { so_dien_thoai: { [Op.like]: `%${escaped}%` } }, { cccd_giay_to: { [Op.like]: `%${escaped}%` } }]; }
      let ownedRoomIds = null;
      if (req.user?.vai_tro === "CHU_TRO") {
        const buildingIds = await getOwnedBuildingIds(req.user);
        const rooms = buildingIds.length ? await PhongTro.findAll({ where: { ma_can: { [Op.in]: buildingIds } }, attributes: ["ma_phong"], raw: true }) : [];
        ownedRoomIds = rooms.map((room) => room.ma_phong);
        const contracts = ownedRoomIds.length ? await HopDong.findAll({ where: { ma_phong: { [Op.in]: ownedRoomIds } }, attributes: ["ma_khach_thue"], raw: true }) : [];
        const tenantIds = [...new Set(contracts.map((contract) => contract.ma_khach_thue))];
        const ownershipFilter = { ma_khach_thue: { [Op.in]: tenantIds } };
        if (where[Op.or]) where[Op.and] = [ownershipFilter, { [Op.or]: where[Op.or] }];
        else Object.assign(where, ownershipFilter);
        delete where[Op.or];
      }
      const data = await KhachThue.findAll({ where,
        include: [
          { model: HopDong, as: "hopDongs", ...(ownedRoomIds ? { where: { ma_phong: { [Op.in]: ownedRoomIds } }, required: false } : {}), include: [
            { model: PhongTro, as: "phongTro", attributes: ["ma_phong", "ma_can", "so_phong"], include: [{ model: CanTro, as: "canTro", attributes: ["ma_can", "ten_can"] }] },
            { model: ThanhVienPhong, as: "thanhVienPhongs", attributes: ["ma_thanh_vien_phong", "ho_ten", "so_dien_thoai", "cccd_giay_to", "trang_thai_cu_tru", "ma_phong", "ma_hop_dong"] },
          ] },
          { model: TaiKhoan, as: "taiKhoan", attributes: ["ma_tai_khoan", "ten_dang_nhap", "vai_tro", "trang_thai", "bat_buoc_doi_mat_khau"] },
        ],
        order: [["ma_khach_thue", "ASC"]],
      });
      res.json({
        success: true,
        data,
        message: "Lấy danh sách khách thuê thành công",
      });
    } catch (error) {
      next(error);
    }
  }
  async getKhachThue(req, res, next) { try { const item = await KhachThue.findByPk(req.params.id, { include: [{ model: HopDong, as: "hopDongs" }, { model: TaiKhoan, as: "taiKhoan" }] }); if (!item) throw notFound("Khách thuê không tồn tại"); res.json({ success: true, data: item }); } catch (error) { next(error); } }

  async createKhachThue(req, res, next) {
    try {
      const value = validated(schemas.createTenant, req.body);
      res
        .status(201)
        .json({
          success: true,
          data: await KhachThue.create(value),
          message: "Tạo khách thuê thành công",
        });
    } catch (error) {
      next(error);
    }
  }

  async updateKhachThue(req, res, next) {
    try {
      const item = await KhachThue.findByPk(req.params.id); const value = validated(schemas.updateTenant, req.body);
      if (!item) throw notFound("Khách thuê không tồn tại");
      await item.update(value);
      res.json({
        success: true,
        data: item,
        message: "Cập nhật khách thuê thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async deleteKhachThue(req, res, next) {
    try {
      const item = await KhachThue.findByPk(req.params.id);
      if (!item) throw notFound("Khách thuê không tồn tại");
      const contractCount = await HopDong.count({ where: { ma_khach_thue: item.ma_khach_thue } });
      if (contractCount > 0) throw { status: 409, message: "Không thể xóa khách thuê đã có lịch sử hợp đồng" };
      await item.destroy();
      res.json({
        success: true,
        data: null,
        message: "Xóa khách thuê thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async listChiPhi(req, res, next) {
    try {
      const [owned, ownerCount] = await Promise.all([getOwnedBuildingIds(req.user), ChuTro.count()]);
      const buildingWhere = { ma_can: { [Op.in]: owned } };
      const where = ownerCount === 1 ? { [Op.or]: [buildingWhere, { ma_can: null, pham_vi: "TOAN_CHUOI" }] } : buildingWhere;
      const data = await KhoanChi.findAll({ where, order: [["ngay_phat_sinh", "DESC"]] });
      res.json({
        success: true,
        data,
        chainScopeAvailable: ownerCount === 1,
        message: "Lấy danh sách chi phí thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async createChiPhi(req, res, next) {
    try {
      const value = validated(schemas.createExpense, req.body);
      const key = req.get("Idempotency-Key");
      if (key != null && !/^[A-Za-z0-9_-]{8,128}$/.test(key)) {
        throw expenseError(400, "INVALID_IDEMPOTENCY_KEY", "Khóa lưu khoản chi không hợp lệ.");
      }
      const id = key ? expenseRequestId(req.user.ma_tai_khoan, key) : null;
      const digest = id && createHash("sha256").update(JSON.stringify([
        value.loai_khoan_chi, value.so_tien, value.ngay_phat_sinh, value.pham_vi,
        value.pham_vi === "CAN_TRO" ? (value.ma_can ?? null) : null, value.ghi_chu ?? null,
      ])).digest("hex");
      let created, replayed = false;
      try {
        created = await sequelize.transaction(async (transaction) => {
          const scoped = await validateExpenseScope(value, req.user, transaction);
          await assertExpensePeriodsOpen(req.user, [scoped], transaction);
          const row = await KhoanChi.create({ ...scoped, ...(id ? { ma_khoan_chi: id } : {}), trang_thai: "HIEU_LUC" }, { transaction });
          await writeAuditLog({
            transaction, actorId: req.user.ma_tai_khoan, action: "EXPENSE_CREATED", entityType: "KhoanChi",
            entityId: row.ma_khoan_chi, after: { ...row.get({ plain: true }), ...(digest ? { requestDigest: digest } : {}) },
          });
          return row;
        });
      } catch (error) {
        if (!id || !isDuplicate(error)) throw error;
        created = await replayExpense(id, req.user, digest);
        replayed = true;
      }
      res
        .status(replayed ? 200 : 201)
        .json({
          success: true,
          data: created,
          message: "Tạo khoản chi thành công",
        });
    } catch (error) {
      next(error);
    }
  }

  async updateChiPhi(req, res, next) {
    try {
      const patch = validated(schemas.updateExpense, req.body);
      const item = await sequelize.transaction(async (transaction) => {
        const row = await lockManualExpense(req, transaction);
        const before = row.get({ plain: true });
        const merged = await validateExpenseScope({ ...before, ...patch }, req.user, transaction);
        await assertExpensePeriodsOpen(req.user, [before, merged], transaction);
        await row.update({ ...patch, ma_can: merged.ma_can }, { transaction });
        await writeAuditLog({ transaction, actorId: req.user.ma_tai_khoan, action: "EXPENSE_UPDATED", entityType: "KhoanChi", entityId: row.ma_khoan_chi, before, after: row });
        return row;
      });
      res.json({
        success: true,
        data: item,
        message: "Cập nhật khoản chi thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async deleteChiPhi(req, res, next) {
    try {
      const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
      if (!reason || reason.length > 1000) throw expenseError(422, "EXPENSE_CANCEL_REASON_REQUIRED", "Vui lòng nhập lý do hủy từ 1 đến 1000 ký tự.");
      await sequelize.transaction(async (transaction) => {
        const item = await lockManualExpense(req, transaction);
        const before = item.get({ plain: true });
        await assertExpensePeriodsOpen(req.user, [before], transaction);
        await item.update({ trang_thai: "DA_HUY", ly_do_huy: reason, ngay_huy: new Date(), nguoi_huy_id: req.user.ma_tai_khoan }, { transaction });
        await writeAuditLog({ transaction, actorId: req.user.ma_tai_khoan, action: "EXPENSE_CANCELLED", entityType: "KhoanChi", entityId: item.ma_khoan_chi, before, after: item, reason });
      });
      res.json({
        success: true,
        data: null,
        message: "Xóa khoản chi thành công",
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ManagementController();
