const phongService = require("../services/phong.service");
const phongValidation = require("../validations/phong.validation");
const paginationService = require("../utils/pagination.util");

class PhongController {
  async createPhong(req, res, next) {
    try {
      const { error, value } = phongValidation.createPhong.validate(req.body);
      if (error) {
        error.isJoi = true;
        return next(error);
      }

      const phong = await phongService.createPhong(value, req.user);

      res.status(201).json({
        success: true,
        data: phong,
        message: "Tạo phòng trọ thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async getPhongList(req, res, next) {
    try {
      require("../utils/queryValidation").validateQuery(req.query, { strings: ["ma_can", "trang_thai"], positiveIntegers: ["page", "limit"] });
      const pagination = paginationService.paginate(req);
      const { total, data } = await phongService.getPhongList(
        req.query,
        pagination,
        req.user,
      );

      const response = paginationService.buildResponse(
        data,
        total,
        pagination.page,
        pagination.limit,
      );

      res.json({
        success: true,
        data: response.data,
        pagination: response.pagination,
        message: "Lấy danh sách phòng thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async getPhongById(req, res, next) {
    try {
      const phong = await phongService.getPhongById(req.params.id, req.user);

      res.json({
        success: true,
        data: phong,
        message: "Lấy thông tin phòng thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async updatePhong(req, res, next) {
    try {
      const { error, value } = phongValidation.updatePhong.validate(req.body);
      if (error) {
        error.isJoi = true;
        return next(error);
      }

      const phong = await phongService.updatePhong(req.params.id, value, req.user);

      res.json({
        success: true,
        data: phong,
        message: "Cập nhật phòng thành công",
      });
    } catch (error) {
      next(error);
    }
  }

  async deletePhong(req, res, next) {
    try {
      const result = await phongService.deletePhong(req.params.id, req.user);

      res.json({
        success: true,
        data: result,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new PhongController();
