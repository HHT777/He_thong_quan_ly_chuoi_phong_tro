const { ThongBao } = require("../models");

class TenantController {
  async listNotifications(req, res, next) {
    try {
      const data = await ThongBao.findAll({
        where: { ma_tai_khoan: req.user.ma_tai_khoan },
        order: [["thoi_diem_tao", "DESC"]],
      });
      res.json({ success: true, data, message: "Lấy thông báo thành công" });
    } catch (error) {
      next(error);
    }
  }

  async createIssue(req, res, next) {
    try {
      const allowed = ["contractId", "loai_su_co", "muc_do_uu_tien", "noi_dung"];
      if (Object.keys(req.body || {}).some(key => !allowed.includes(key))) throw Object.assign(new Error("Không nhận phạm vi, trạng thái, chi phí hoặc URL ảnh tùy ý"), { status: 400, code: "INCIDENT_FIELDS_FORBIDDEN" });
      const result = await require("../services/tenantIncident.service").mutate(req.user, { contractId: req.body.contractId, type: req.body.loai_su_co, priority: req.body.muc_do_uu_tien, description: req.body.noi_dung });
      return res.status(result.duplicate ? 200 : 201).json({ success: true, data: result.incident });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new TenantController();
