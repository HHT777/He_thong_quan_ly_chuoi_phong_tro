const jwt = require("jsonwebtoken");
const { TaiKhoan, KhachThue } = require("../models");
const authService = require("../services/auth.service");

const unauthorized = (res) => res.status(401).json({
  success: false,
  message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn",
});

const authMiddleware = async (req, res, next) => {
  let decoded;
  try {
    const authorization = req.headers.authorization;
    if (!/^Bearer [^\s]+$/i.test(authorization || "")) return unauthorized(res);
    decoded = jwt.verify(authorization.slice(7), process.env.JWT_SECRET);
  } catch (error) {
    return unauthorized(res);
  }

  try {
    if (!decoded.ma_tai_khoan || !["CHU_TRO", "KHACH_THUE"].includes(decoded.vai_tro)) return unauthorized(res);
    const account = await TaiKhoan.findByPk(decoded.ma_tai_khoan, {
      attributes: ["ma_tai_khoan", "ten_dang_nhap", "vai_tro", "trang_thai", "bat_buoc_doi_mat_khau", "mat_khau"],
      include: [{ model: KhachThue, as: "khachThue", attributes: ["ma_khach_thue"], required: false }],
    });
    const tenantId = account?.khachThue?.ma_khach_thue ?? null;
    if (!account || account.trang_thai !== "HOAT_DONG" || account.vai_tro !== decoded.vai_tro
      || (decoded.vai_tro === "KHACH_THUE" && (!tenantId || String(tenantId) !== String(decoded.ma_khach_thue)))) {
      return unauthorized(res);
    }
    if (!decoded.passwordFingerprint || decoded.passwordFingerprint !== authService.passwordFingerprint(account.mat_khau)) {
      return unauthorized(res);
    }
    req.user = {
      ...decoded,
      ten_dang_nhap: account.ten_dang_nhap,
      bat_buoc_doi_mat_khau: account.bat_buoc_doi_mat_khau,
      ma_khach_thue: tenantId,
    };
    delete req.user.passwordFingerprint;
    if (decoded.vai_tro === "KHACH_THUE" && decoded.mustChangePassword === true) {
      const route = `${req.baseUrl || ""}${req.path || ""}`;
      if (!((req.method === "GET" && route === "/api/auth/profile")
        || (req.method === "PATCH" && route === "/api/v1/account/password"))) {
        return res.status(403).json({
          success: false,
          code: "PASSWORD_CHANGE_REQUIRED",
          message: "Cần đổi mật khẩu trước khi tiếp tục",
        });
      }
    }
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = authMiddleware;
