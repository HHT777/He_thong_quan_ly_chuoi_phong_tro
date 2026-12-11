const hopDongService = require("../services/hopDong.service");
const hopDongValidation = require("../validations/hopDong.validation");
const paginationService = require("../utils/pagination.util");
const contractPrintService = require("../services/contractPrint.service");
const { getPersistedSystemConfig } = require("../services/systemConfig.service");

class HopDongController {
  async printContract(req, res, next) {
    try {
      const html = await contractPrintService.getPrintableContract(req.params.id, req.user);
      res.set("Cache-Control", "private, no-store")
        .set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'")
        .set("X-Content-Type-Options", "nosniff")
        .type("html").send(html);
    } catch (error) {
      next(error);
    }
  }

  async createHopDong(req, res, next) {
    try {
      const { error, value } = hopDongValidation.createHopDong.validate(
        req.body,
      );
      if (error) {
        error.isJoi = true;
        return next(error);
      }

      const hopDong = await hopDongService.createHopDong(value, req.user.ma_tai_khoan);

      res.status(201).json({
        success: true,
        data: hopDong,
        message: "Tạo hợp đồng thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async getHopDongList(req, res, next) {
    try {
      require("../utils/queryValidation").validateQuery(req.query, { strings: ["ma_khach_thue", "ma_phong", "trang_thai"], positiveIntegers: ["page", "limit"] });
      const filters = { ...req.query };
      if (req.user.vai_tro === "KHACH_THUE")
        filters.ma_khach_thue = req.user.ma_khach_thue;
      const pagination = paginationService.paginate(req);
      const { count, data } = await hopDongService.getHopDongList(
        filters,
        pagination,
        req.user,
      );

      const response = paginationService.buildResponse(
        data,
        count,
        pagination.page,
        pagination.limit,
      );

      res.json({
        success: true,
        data: response.data,
        pagination: response.pagination,
        message: "Lấy danh sách hợp đồng thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async getHopDongById(req, res, next) {
    try {
      const hopDong = await hopDongService.getHopDongById(req.params.id, req.user);

      res.json({
        success: true,
        data: hopDong,
        message: "Lấy thông tin hợp đồng thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async updateHopDong(req, res, next) {
    try {
      const { error, value } = hopDongValidation.updateHopDong.validate(
        req.body,
      );
      if (error) {
        error.isJoi = true;
        return next(error);
      }

      const hopDong = await hopDongService.updateHopDong(req.params.id, value, req.user.ma_tai_khoan);

      res.json({
        success: true,
        data: hopDong,
        message: "Cập nhật hợp đồng thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async getHistory(req, res, next) {
    try {
      res.json({ success: true, data: await hopDongService.getHistory(req.params.id, req.user), message: "Lấy lịch sử hợp đồng thành công" });
    } catch (error) { next(error); }
  }

  async transferRoom(req, res, next) {
    try {
      const result = await require("../services/roomTransfer.service").transfer(req.params.id, req.body, req.user.ma_tai_khoan);
      res.status(201).json({ success: true, data: result, message: "Chuyển phòng thành công" });
    } catch (error) {
      if (error.code === "LOCKED_PERIOD_CONFIRMATION_REQUIRED") {
        return res.status(error.status).json({ success: false, code: error.code, message: error.message, details: error.details });
      }
      next(error);
    }
  }

  async renewHopDong(req, res, next) {
    try {
      const { error, value } = hopDongValidation.renewHopDong.validate(
        req.body,
      );
      if (error) {
        error.isJoi = true;
        return next(error);
      }

      const hopDong = await hopDongService.renewHopDong(
        req.params.id,
        value.ngay_bat_dau_moi,
        value.ngay_ket_thuc_moi,
        value.gia_thue_moi,
      );

      res.json({
        success: true,
        data: hopDong,
        message: "Gia hạn hợp đồng thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async getExpiringContracts(req, res, next) {
    try {
      const { contractWarningDays } = await getPersistedSystemConfig();
      const expiring = await hopDongService.getExpiringContracts(contractWarningDays, req.user);

      res.json({
        success: true,
        data: expiring,
        warningDays: contractWarningDays,
        message: "Lấy danh sách hợp đồng sắp hết hạn thành công",
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new HopDongController();
