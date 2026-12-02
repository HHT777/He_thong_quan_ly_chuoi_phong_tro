const Joi = require("joi");

const id = Joi.string().guid({ version: ["uuidv4"] });
const buildingFields = {
  ten_can: Joi.string().trim().max(100), dia_chi: Joi.string().trim().max(255), mo_ta: Joi.string().allow(null, "").max(1000),
  quy_dinh_chung: Joi.string().allow(null, "").max(2000), hinh_anh_tong_quan_url: Joi.string().allow(null, "").max(500),
  trang_thai: Joi.string().valid("HOAT_DONG", "NGUNG_HOAT_DONG"),
};
const tenantFields = { ho_ten: Joi.string().trim().max(100), so_dien_thoai: Joi.string().trim().pattern(/^\d{9,15}$/), cccd_giay_to: Joi.string().trim().max(20) };
const expenseFields = {
  loai_khoan_chi: Joi.string().trim().max(50),
  so_tien: Joi.number().integer().positive().strict().messages({
    "number.base": "Số tiền phải là số nguyên dương.", "number.integer": "Số tiền phải là số nguyên dương.",
    "number.positive": "Số tiền phải là số nguyên dương.", "number.unsafe": "Số tiền vượt giới hạn hỗ trợ.",
    "any.required": "Vui lòng nhập số tiền.",
  }),
  ngay_phat_sinh: Joi.string().pattern(/^[1-9]\d{3}-\d{2}-\d{2}$/).custom((value, helpers) => {
    const timestamp = Date.parse(value);
    return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value
      ? value : helpers.error("any.invalid");
  }).messages({
    "string.base": "Ngày phát sinh không hợp lệ.", "string.pattern.base": "Ngày phát sinh không hợp lệ.",
    "string.empty": "Vui lòng chọn ngày phát sinh.", "any.invalid": "Ngày phát sinh không hợp lệ.",
    "any.required": "Vui lòng chọn ngày phát sinh.",
  }),
  pham_vi: Joi.string().valid("CAN_TRO", "TOAN_CHUOI"),
  ghi_chu: Joi.string().allow(null, "").max(1000),
  ma_can: Joi.string().guid().allow(null).messages({
    "string.guid": "Mã căn trọ không hợp lệ.", "string.empty": "Vui lòng chọn căn trọ.", "string.base": "Mã căn trọ không hợp lệ.",
  }),
};

module.exports = {
  createBuilding: Joi.object({ ...buildingFields, ten_can: buildingFields.ten_can.required(), dia_chi: buildingFields.dia_chi.required() }).unknown(false),
  updateBuilding: Joi.object(buildingFields).min(1).unknown(false),
  createTenant: Joi.object({ ...tenantFields, ho_ten: tenantFields.ho_ten.required(), so_dien_thoai: tenantFields.so_dien_thoai.required(), cccd_giay_to: tenantFields.cccd_giay_to.required() }).unknown(false),
  updateTenant: Joi.object(tenantFields).min(1).unknown(false),
  createExpense: Joi.object({ ...expenseFields, loai_khoan_chi: expenseFields.loai_khoan_chi.required(), so_tien: expenseFields.so_tien.required(), ngay_phat_sinh: expenseFields.ngay_phat_sinh.required(), pham_vi: expenseFields.pham_vi.required() }).unknown(false),
  updateExpense: Joi.object(expenseFields).min(1).unknown(false),
};
