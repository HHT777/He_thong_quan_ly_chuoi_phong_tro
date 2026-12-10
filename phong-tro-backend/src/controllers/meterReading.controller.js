const fs = require("fs");
const path = require("path");
const { Op } = require("sequelize");
const sequelize = require("../config/database");
const { ChiSoDien, HopDong, LichSuChinhSuaChiSoDien, ThayDongHoDien, PhongTro, TaiKhoan, ThanhToan } = require("../models");
const { writeAuditLog } = require("../services/auditLog.service");
const service = require("../services/meterReading.service");
const { assertOwned, getOwnedBuildingIds } = require("../services/ownership.service");
const replacementService = require("../services/meterReplacement.service");
const periodLocks = require("../services/periodLock.service");

function header(req, name) {
  const value = req.get(name);
  if (!value) throw { status: 400, code: `MISSING_${name.toUpperCase().replace("-", "_")}`, message: `Thiếu header ${name}` };
  return value;
}
function landlord(req) { if (req.user.vai_tro !== "CHU_TRO") throw { status: 403, code: "FORBIDDEN", message: "Chỉ Chủ trọ được thực hiện thao tác này" }; }
function readingValue(req) {
  if (req.body.readingValue === undefined || req.body.readingValue === null || String(req.body.readingValue).trim() === "") throw { status: 422, code: "INVALID_READING", message: "Vui lòng nhập chỉ số điện" };
  const value = Number(req.body.readingValue);
  if (!Number.isSafeInteger(value) || value < 0) throw { status: 422, code: "INVALID_READING", message: "readingValue phải là số nguyên không âm" };
  return value;
}
async function canRead(req, row) {
  if (req.user.vai_tro === "CHU_TRO") { await assertOwned(req.user, "meterReading", row.ma_chi_so); return; }
  const contract = await HopDong.findOne({ where: { ma_phong: row.ma_phong, ma_khach_thue: req.user.ma_khach_thue } });
  if (!contract) throw { status: 404, code: "RESOURCE_NOT_FOUND", message: "Không tìm thấy tài nguyên" };
}

function tenantInput(req, bodyFields = [], queryFields = []) {
  if (req.user.vai_tro !== "KHACH_THUE") throw { status: 403, code: "FORBIDDEN", message: "Chỉ Khách thuê được dùng API này" };
  if (Object.keys(req.body || {}).some((key) => !bodyFields.includes(key)) || Object.keys(req.query || {}).some((key) => !queryFields.includes(key))
    || ["tenantid", "khachthueid", "roomid", "x-tenant-id", "x-room-id"].some((key) => req.headers?.[key] != null)) {
    throw { status: 400, code: "TENANT_SCOPE_OVERRIDE_FORBIDDEN", message: "Không được tự chọn tài khoản hoặc phòng" };
  }
}

class MeterReadingController {
  async context(req, res, next) { try { tenantInput(req, [], ["period"]); res.apiSuccess(await service.getContext(req.user.ma_khach_thue, req.query.period)); } catch (e) { next(e); } }
  async preview(req, res, next) { try { tenantInput(req, ["period"]); if (!req.file) return res.apiError(400, "FILE_REQUIRED", "Vui lòng tải ảnh công tơ."); res.apiSuccess(await service.createPreview(req.user.ma_khach_thue, req.body.period, req.file, undefined, req.user.ma_tai_khoan, req.uploadContext)); } catch (e) { next(e); } }
  async landlordPreview(req, res, next) { try { landlord(req); if (!req.file) return res.apiError(400, "FILE_REQUIRED", "Vui lòng tải ảnh công tơ."); res.apiSuccess(await service.createPreview(null, req.body.period, req.file, req.body.roomId, req.user.ma_tai_khoan, req.uploadContext)); } catch (e) { next(e); } }
  async submit(req, res, next) {
    try {
      tenantInput(req, ["period", "uploadToken", "readingValue"]);
      header(req, "Idempotency-Key");
      res.apiSuccess(await service.submit(req.user.ma_khach_thue, req.body, req.user.ma_tai_khoan, req.uploadContext), null, 201);
    } catch (e) { next(e); }
  }
  async landlordSubmit(req, res, next) { try { landlord(req); header(req, "Idempotency-Key"); res.apiSuccess(await service.submitForLandlord({ period: req.body.period, readingValue: req.body.readingValue, uploadToken: req.body.uploadToken }, req.user.ma_tai_khoan, req.uploadContext), null, 201); } catch (e) { next(e); } }
  async list(req, res, next) {
    try {
      require("../utils/queryValidation").validateQuery(req.query, { periods: ["period"], strings: ["status", "buildingId", "roomId"], positiveIntegers: ["page", "pageSize"] });
      const page = Math.max(1, Number(req.query.page || 1)); const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 20)));
      const where = { da_xoa: false }; if (req.query.period) Object.assign(where, service.parsePeriod(req.query.period)); if (req.query.status) where.trang_thai_xac_nhan = req.query.status;
      let include = service.include.map((item) => item.as === "phongTro" && req.query.buildingId ? { ...item, required: true, where: { ma_can: req.query.buildingId } } : item);
      if (req.user.vai_tro === "CHU_TRO") {
        const buildingIds = await getOwnedBuildingIds(req.user);
        if (req.query.buildingId) await assertOwned(req.user, "building", req.query.buildingId);
        if (req.query.roomId) { await assertOwned(req.user, "room", req.query.roomId); where.ma_phong = req.query.roomId; }
        include = service.include.map((item) => item.as === "phongTro" ? { ...item, required: true, where: { ma_can: { [Op.in]: req.query.buildingId ? [req.query.buildingId] : buildingIds } } } : item);
      }
      if (req.user.vai_tro === "KHACH_THUE") {
        const rooms = await HopDong.findAll({ where: { ma_khach_thue: req.user.ma_khach_thue }, attributes: ["ma_phong"], raw: true });
        where.ma_phong = { [Op.in]: rooms.map((item) => item.ma_phong) };
      }
      const { count, rows } = await ChiSoDien.findAndCountAll({ where, include, order: [["nam", "DESC"], ["thang", "DESC"]], limit: pageSize, offset: (page - 1) * pageSize });
      const data = await Promise.all(rows.map(async (row) => {
        const item = service.toDto(row);
        if (req.user.vai_tro !== "CHU_TRO") return item;
        try {
          item.previousReading = await service.periodBaseline(row.ma_phong, item.period, undefined,
            { includeOpening: item.readingType === "DINH_KY" });
        }
        catch (error) { if (error.code !== "INITIAL_READING_REQUIRED") throw error; }
        return item;
      }));
      res.apiSuccess(data, { page, pageSize, totalItems: count, totalPages: Math.ceil(count / pageSize) });
    } catch (e) { next(e); }
  }
  async detail(req, res, next) { try { if (req.user.vai_tro === "CHU_TRO") await assertOwned(req.user, "meterReading", String(req.params.readingId).replace(/^mr_/, "")); const row = await service.findReading(req.params.readingId); await canRead(req, row); res.apiSuccess(service.toDto(row)); } catch (e) { if (req.user.vai_tro === "KHACH_THUE" && e.status === 404) return next({ status: 404, code: "RESOURCE_NOT_FOUND", message: "Không tìm thấy tài nguyên" }); next(e); } }
  async history(req, res, next) {
    try {
      landlord(req);
      const id = String(req.params.readingId).replace(/^mr_/, "");
      await assertOwned(req.user, "meterReading", id);
      const rows = await LichSuChinhSuaChiSoDien.findAll({ where: { ma_chi_so: id }, order: [["thoi_diem_sua", "DESC"]] });
      const data = await Promise.all(rows.map(async (row) => {
        const actor = await TaiKhoan.findByPk(row.nguoi_sua_id, { attributes: ["ten_dang_nhap"] });
        return { previousValue: Number(row.chi_so_cu), newValue: Number(row.chi_so_moi), reason: row.ly_do, changedAt: row.thoi_diem_sua, changedBy: actor?.ten_dang_nhap || row.nguoi_sua_id };
      }));
      res.apiSuccess(data);
    } catch (error) { next(error); }
  }
  async water(req, res, next) {
    try {
      landlord(req);
      const id = String(req.params.readingId).replace(/^mr_/, "");
      await assertOwned(req.user, "meterReading", id);
      const row = await service.findReading(id);
      const nextMonth = new Date(Date.UTC(Number(row.nam), Number(row.thang), 1));
      const nam = nextMonth.getUTCFullYear();
      const thang = nextMonth.getUTCMonth() + 1;
      const period = nextMonth.toISOString().slice(0, 7);
      const { daysInMonth } = require("../utils/billingPeriod.util");
      const bill = await ThanhToan.findOne({ where: { nam, thang, loai_thanh_toan: "DINH_KY" },
        include: [
          { model: HopDong, as: "hopDong", required: true, where: { ma_phong: row.ma_phong } },
          { model: require("../models").ChiTietThanhToan, as: "chiTiets", where: { loai_khoan: "TIEN_NUOC" }, required: false },
        ], order: [["ngay_lap", "DESC"], ["ma_thanh_toan", "DESC"]] });
      const contract = bill?.hopDong || await HopDong.findOne({ where: {
        ma_phong: row.ma_phong,
        ngay_bat_dau: { [Op.lte]: `${period}-${daysInMonth(nam, thang)}` },
        ngay_ket_thuc: { [Op.gte]: `${period}-01` },
      }, order: [["ngay_bat_dau", "DESC"]] });
      if (!contract) return res.apiSuccess(null);
      const breakdown = await require("../services/occupancy.service").waterBreakdown(contract, period);
      res.apiSuccess({ ...breakdown, period, billedTotal: bill ? Number(bill.chiTiets[0]?.so_tien ?? 0) : null });
    } catch (error) { next(error); }
  }
  async updateUtilityRates(req, res, next) {
    try {
      landlord(req);
      res.apiSuccess(await require("../services/utilityRates.service").update(req.user, req.body));
    } catch (error) { next(error); }
  }
  async update(req, res, next) {
    try {
      landlord(req); header(req, "If-Match"); const reason = String(req.body.reason || "").trim(); if (!reason) return res.apiError(422, "REASON_REQUIRED", "Lý do chỉnh sửa là bắt buộc.");
      const readingId = String(req.params.readingId).replace(/^mr_/, "");
      const value = readingValue(req);
      const result = await sequelize.transaction(async (transaction) => {
        const owned = await assertOwned(req.user, "meterReading", readingId, { transaction });
        const locked = await ChiSoDien.findByPk(readingId, { transaction, lock: transaction.LOCK.UPDATE });
        if (!locked || locked.da_xoa) throw { status: 404, code: "RESOURCE_NOT_FOUND", message: "Không tìm thấy tài nguyên" };
        if (!["CHO_XAC_NHAN", "DA_XAC_NHAN"].includes(locked.trang_thai_xac_nhan)) throw { status: 409, code: "READING_NOT_EDITABLE", message: "Không thể sửa chỉ số ở trạng thái này." };
        const period = `${locked.nam}-${String(locked.thang).padStart(2, "0")}`;
        await periodLocks.assertPeriodOpen(owned.phongTro?.ma_can, periodLocks.readingPeriod(locked), transaction);
        const previous = await service.editingMinimum(locked.ma_phong, period, transaction);
        if (value < previous) throw { status: 422, code: "READING_BELOW_PREVIOUS", message: "Chỉ số không được nhỏ hơn kỳ trước." };
        const previousValue = locked.chi_so_moi; await LichSuChinhSuaChiSoDien.create({ ma_chi_so: locked.ma_chi_so, chi_so_cu: previousValue, chi_so_moi: value, ly_do: reason, nguoi_sua_id: req.user.ma_tai_khoan }, { transaction });
        await locked.update({ chi_so_moi: value }, { transaction });
        await writeAuditLog({ transaction, actorId: req.user.ma_tai_khoan, action: "METER_READING_UPDATED", entityType: "ChiSoDien", entityId: locked.ma_chi_so, before: { value: previousValue }, after: { value }, reason });
        return locked;
      }); res.apiSuccess(service.toDto(await service.findReading(result.ma_chi_so)));
    } catch (e) { next(e); }
  }
  async confirm(req, res, next) {
    try {
      landlord(req); header(req, "Idempotency-Key");
      const version = header(req, "If-Match").replace(/^"|"$/g, "");
      const result = await sequelize.transaction(async (transaction) => {
        const readingId = String(req.params.readingId).replace(/^mr_/, "");
        const owned = await assertOwned(req.user, "meterReading", readingId, { transaction });
        const row = await ChiSoDien.findByPk(readingId, { transaction, lock: transaction.LOCK.UPDATE });
        if (!row || row.da_xoa) throw { status: 404, code: "RESOURCE_NOT_FOUND", message: "Không tìm thấy tài nguyên" };
        if (row.trang_thai_xac_nhan === "DA_XAC_NHAN") return row;
        await periodLocks.assertPeriodOpen(owned.phongTro?.ma_can, periodLocks.readingPeriod(row), transaction);
        if (version.startsWith("meter-") && version !== service.reviewVersion(row)) {
          throw { status: 412, code: "METER_REVIEW_CHANGED", message: "Chỉ số hoặc ảnh đã thay đổi. Vui lòng mở lại để đối chiếu." };
        }
        const minimum = await service.submissionMinimum(row.ma_phong, `${row.nam}-${String(row.thang).padStart(2, "0")}`, transaction);
        if (Number(row.chi_so_moi) < minimum) throw { status: 422, code: "READING_BELOW_PREVIOUS", message: "Chỉ số thấp hơn chỉ số đầu đồng hồ mới hoặc kỳ trước" };
        const before = { status: row.trang_thai_xac_nhan }; await row.update({ trang_thai_xac_nhan: "DA_XAC_NHAN", nguoi_xac_nhan_id: req.user.ma_tai_khoan, ngay_xac_nhan: new Date() }, { transaction }); await writeAuditLog({ transaction, actorId: req.user.ma_tai_khoan, action: "METER_READING_CONFIRMED", entityType: "ChiSoDien", entityId: row.ma_chi_so, before, after: { status: row.trang_thai_xac_nhan } }); return row;
      });
      res.apiSuccess(service.toDto(await service.findReading(result.ma_chi_so)));
    } catch (e) { next(e); }
  }
  async correction(req, res, next) {
    try {
      landlord(req);
      await assertOwned(req.user, "meterReading", String(req.params.readingId).replace(/^mr_/, ""));
      return res.apiError(409, "SCHEMA_DOES_NOT_SUPPORT_CORRECTION_FLAG", "Schema data2.md không có cột lưu yêu cầu chụp lại; hãy sửa bản chờ xác nhận hoặc khách gửi lại ảnh.");
    } catch (error) { next(error); }
  }
  async remove(req, res, next) {
    try {
      landlord(req); const reason = String(req.body.reason || "").trim(); if (!reason) return res.apiError(422, "REASON_REQUIRED", "Lý do xóa là bắt buộc.");
      const row = await sequelize.transaction(async (transaction) => {
        const readingId = String(req.params.readingId).replace(/^mr_/, "");
        const owned = await assertOwned(req.user, "meterReading", readingId, { transaction });
        const locked = await ChiSoDien.findByPk(readingId, { transaction, lock: transaction.LOCK.UPDATE });
        if (!locked || locked.da_xoa) throw { status: 404, code: "RESOURCE_NOT_FOUND", message: "Không tìm thấy tài nguyên" };
        await periodLocks.assertPeriodOpen(owned.phongTro?.ma_can, periodLocks.readingPeriod(locked), transaction);
        if (locked.trang_thai_xac_nhan !== "CHO_XAC_NHAN") {
          if (locked.trang_thai_xac_nhan !== "DA_XAC_NHAN" || locked.loai_chi_so !== "DINH_KY") {
            throw { status: 409, code: "CONFIRMED_READING_CANNOT_BE_DELETED", message: "Không thể xóa chỉ số ở trạng thái hoặc loại này." };
          }
          const bill = await ThanhToan.findOne({
            where: { loai_thanh_toan: "DINH_KY", [Op.or]: [
              { nam: { [Op.gt]: locked.nam } },
              { nam: locked.nam, thang: { [Op.gt]: locked.thang } },
            ] },
            include: [{ model: HopDong, as: "hopDong", required: true, where: { ma_phong: locked.ma_phong } }],
            transaction,
          });
          if (bill) throw { status: 409, code: "METER_READING_USED_BY_BILL", message: "Phòng đã có phiếu thu kỳ sau. Không thể xóa chỉ số này." };
        }
        await locked.update({ da_xoa: true, ly_do_xoa: reason, ngay_xoa: new Date(), nguoi_xoa_id: req.user.ma_tai_khoan }, { transaction });
        await writeAuditLog({ transaction, actorId: req.user.ma_tai_khoan, action: "METER_READING_SOFT_DELETED", entityType: "ChiSoDien", entityId: locked.ma_chi_so, reason }); return locked;
      }); res.apiSuccess({ id: row.ma_chi_so, deleted: true });
    } catch (e) { next(e); }
  }
  async manual(req, res, next) {
    try {
      landlord(req); header(req, "Idempotency-Key"); const value = readingValue(req);
      const parsed = service.parsePeriod(req.body.period);
      const selectedRoomId = req.body.roomId || (req.body.tenantId ? (await service.tenantContract(req.body.tenantId)).ma_phong : null);
      if (!selectedRoomId) return res.apiError(422, "ROOM_REQUIRED", "Vui lòng chọn phòng.");
      await assertOwned(req.user, "room", selectedRoomId);
      const row = await sequelize.transaction(async (transaction) => {
        await PhongTro.findByPk(selectedRoomId, { transaction, lock: transaction.LOCK.UPDATE });
        const owned = await assertOwned(req.user, "room", selectedRoomId, { transaction });
        await periodLocks.assertPeriodOpen(owned.ma_can, req.body.period, transaction);
        const contract = await HopDong.findOne({ where: { ma_phong: selectedRoomId, trang_thai: { [Op.in]: ["DANG_HIEU_LUC", "SAP_HET_HAN"] } }, order: [["ngay_bat_dau", "DESC"]], transaction, lock: transaction.LOCK.UPDATE });
        if (!contract || (req.body.tenantId && contract.ma_khach_thue !== req.body.tenantId)) throw { status: 404, code: "ACTIVE_CONTRACT_NOT_FOUND", message: "Phòng chưa có hợp đồng hiệu lực" };
        const existing = await ChiSoDien.findOne({ where: { ma_phong: selectedRoomId, ...parsed, loai_chi_so: "DINH_KY" }, transaction, lock: transaction.LOCK.UPDATE });
        if (existing && !existing.da_xoa) throw { status: 409, code: "PENDING_READING_EXISTS", message: "Kỳ này đã có chỉ số." };
        const previous = await service.editingMinimum(selectedRoomId, req.body.period, transaction);
        if (value < previous) throw { status: 422, code: "READING_BELOW_PREVIOUS", message: "Chỉ số không được nhỏ hơn kỳ trước.", details: { previousReading: previous } };
        const rates = await require("../services/utilityRates.service").forPeriod(contract, req.body.period, transaction);
        const values = { ...parsed, ma_phong: selectedRoomId, loai_chi_so: "DINH_KY", khoa_nghiep_vu: `DINH_KY:${req.body.period}`, chi_so_moi: value, don_gia_ap_dung: rates.don_gia_dien, trang_thai_xac_nhan: "DA_XAC_NHAN", nguoi_ghi_nhan_id: req.user.ma_tai_khoan, nguoi_xac_nhan_id: req.user.ma_tai_khoan, ngay_xac_nhan: new Date(), ngay_ghi_nhan: new Date(), anh_cong_to_url: null, da_xoa: false, ly_do_xoa: null, ngay_xoa: null, nguoi_xoa_id: null };
        const created = existing ? await existing.update(values, { transaction }) : await ChiSoDien.create(values, { transaction });
        await writeAuditLog({ transaction, actorId: req.user.ma_tai_khoan, action: "METER_READING_MANUAL_CREATED", entityType: "ChiSoDien", entityId: created.ma_chi_so, after: { value, period: req.body.period, source: "LANDLORD_MANUAL" } });
        return created;
      });
      res.apiSuccess(service.toDto(await service.findReading(row.ma_chi_so)), null, 201);
    } catch (e) {
      if (e.name === "SequelizeUniqueConstraintError" || e.original?.code === "ER_DUP_ENTRY") return res.apiError(409, "PENDING_READING_EXISTS", "Kỳ này đã có chỉ số.");
      next(e);
    }
  }
  async privateFile(req, res, next) {
    try { if (req.user.vai_tro === "CHU_TRO") await assertOwned(req.user, "meterReading", req.params.id); const row = await service.findReading(req.params.id); await canRead(req, row); if (!row.anh_cong_to_url || !fs.existsSync(row.anh_cong_to_url)) return res.apiError(404, "FILE_NOT_FOUND", "Không tìm thấy minh chứng."); res.sendFile(path.resolve(row.anh_cong_to_url)); } catch (e) { next(e); }
  }
  async createReplacement(req, res, next) {
    try { landlord(req); res.apiSuccess(await replacementService.create(req.body, req.files, req.user), null, 201); }
    catch (e) { next(e); }
  }
  async listReplacements(req, res, next) {
    try {
      landlord(req);
      const { buildingId, period } = req.query;
      replacementService.periodParts(period);
      await assertOwned(req.user, "building", buildingId);
      const rows = await ThayDongHoDien.findAll({ where: replacementService.periodParts(period),
        include: [{ model: PhongTro, as: "phongTro", required: true, where: { ma_can: buildingId } }] });
      res.apiSuccess(await Promise.all(rows.map(async (row) => replacementService.toDto(row,
        await service.periodBaseline(row.ma_phong, period)))));
    } catch (e) { next(e); }
  }
  async replacementImage(req, res, next) {
    try {
      landlord(req);
      const row = await ThayDongHoDien.findByPk(req.params.id);
      if (!row) throw { status: 404, code: "RESOURCE_NOT_FOUND", message: "Không tìm thấy tài nguyên" };
      await assertOwned(req.user, "room", row.ma_phong);
      const filePath = req.params.kind === "old" ? row.anh_dong_ho_cu_url : req.params.kind === "new" ? row.anh_dong_ho_moi_url : null;
      const directory = path.resolve(process.env.UPLOAD_DIR || "./uploads", "meter-replacements");
      if (!filePath || !path.resolve(filePath).startsWith(`${directory}${path.sep}`) || !fs.existsSync(filePath))
        return res.apiError(404, "FILE_NOT_FOUND", "Không tìm thấy ảnh đồng hồ");
      res.sendFile(path.resolve(filePath));
    } catch (e) { next(e); }
  }
}
module.exports = new MeterReadingController();
