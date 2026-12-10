const jwt = require("jsonwebtoken");
const { TaiKhoan, KhachThue } = require("../models");
const authService = require("../services/auth.service");
const { limitedTenant } = require("../services/accountLockTask.service");
const settledAccess = require("./settledTenantAccess");

function sessionRevoked(account, decoded) {
  const cutoff = account.phien_hop_le_tu?.getTime();
  const issuedAt = Math.round(decoded.iat * 1000);
  return cutoff != null && (!Number.isFinite(issuedAt) || issuedAt < cutoff
    || (issuedAt === cutoff && decoded.tenantSessionCutoff !== cutoff));
}

const authMiddleware = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Token không được cung cấp",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.vai_tro === "KHACH_THUE") {
      const account = await TaiKhoan.findByPk(decoded.ma_tai_khoan, {
        attributes: ["ma_tai_khoan", "ten_dang_nhap", "vai_tro", "trang_thai", "bat_buoc_doi_mat_khau", "mat_khau", "phien_hop_le_tu"],
        include: [{ model: KhachThue, as: "khachThue", attributes: ["ma_khach_thue"], required: false }],
      });
      const tenantId = account?.khachThue?.ma_khach_thue;
      if (!account || account.trang_thai !== "HOAT_DONG" || account.vai_tro !== "KHACH_THUE"
        || !tenantId || String(tenantId) !== String(decoded.ma_khach_thue)
        || !decoded.passwordFingerprint || decoded.passwordFingerprint !== authService.passwordFingerprint(account.mat_khau)
        || sessionRevoked(account, decoded)) {
        return res.status(401).json({ success: false, message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn" });
      }
      const settledReadOnly = await limitedTenant(tenantId);
      const mustChangePassword = decoded.mustChangePassword === true
        && await authService.mustChangeTenantPassword(account);
      req.user = { ...decoded, ten_dang_nhap: account.ten_dang_nhap,
        bat_buoc_doi_mat_khau: mustChangePassword, mustChangePassword, ma_khach_thue: tenantId, settledReadOnly };
      delete req.user.passwordFingerprint;
      const route = `${req.baseUrl || ""}${req.path || ""}`;
      const passwordChange = req.method === "PATCH" && (req.originalUrl?.split("?")[0] || route) === "/api/v1/account/password";
      if (mustChangePassword) {
        if (!((req.method === "GET" && route === "/api/auth/profile") || passwordChange)) {
          return res.status(403).json({ success: false, code: "PASSWORD_CHANGE_REQUIRED", message: "Cần đổi mật khẩu trước khi tiếp tục" });
        }
      }
      if (settledReadOnly && !(mustChangePassword && passwordChange) && !await settledAccess.allowed(req, tenantId)) {
        return res.status(403).json({ success: false, code: "SETTLED_TENANT_READ_ONLY", message: "Tài khoản đã thanh lý chỉ có quyền truy cập hồ sơ thanh lý và thông báo" });
      }
    } else {
      const account = await TaiKhoan.findByPk(decoded.ma_tai_khoan, {
        attributes: ["vai_tro", "trang_thai", "phien_hop_le_tu"],
      });
      if (!account || account.trang_thai !== "HOAT_DONG" || account.vai_tro !== decoded.vai_tro || sessionRevoked(account, decoded)) {
        return res.status(401).json({ success: false, message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn" });
      }
      req.user = decoded;
    }
    delete req.user.tenantSessionCutoff;
    next();
  } catch (error) {
    if (!["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(error.name)) return next(error);
    return res.status(401).json({
      success: false,
      message: "Token không hợp lệ hoặc đã hết hạn",
    });
  }
};

module.exports = authMiddleware;
