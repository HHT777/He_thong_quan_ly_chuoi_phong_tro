const jwt = require("jsonwebtoken");
const crypto = require("node:crypto");
const { TaiKhoan, KhachThue, ChuTro } = require("../models");
const sequelize = require("../config/database");
const { writeAuditLog } = require("./auditLog.service");

const invalidPassword = (message, code) => Object.assign(new Error(message), { status: 422, code });

class AuthService {
  passwordFingerprint(passwordHash) {
    return crypto.createHmac("sha256", process.env.JWT_SECRET).update(passwordHash).digest("hex").slice(0, 16);
  }

  issueSession(account, { mustChangePassword = false, tenantId = null } = {}) {
    const claims = {
      ma_tai_khoan: account.ma_tai_khoan,
      ten_dang_nhap: account.ten_dang_nhap,
      vai_tro: account.vai_tro,
      ma_khach_thue: tenantId,
      bat_buoc_doi_mat_khau: account.bat_buoc_doi_mat_khau,
      mustChangePassword: account.vai_tro === "KHACH_THUE" && mustChangePassword,
      passwordFingerprint: this.passwordFingerprint(account.mat_khau),
    };
    return {
      token: jwt.sign(claims, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE }),
      user: {
        ma_tai_khoan: claims.ma_tai_khoan,
        ten_dang_nhap: claims.ten_dang_nhap,
        vai_tro: claims.vai_tro,
        ma_khach_thue: claims.ma_khach_thue,
        bat_buoc_doi_mat_khau: claims.bat_buoc_doi_mat_khau,
        mustChangePassword: claims.mustChangePassword,
      },
    };
  }

  async login(ten_dang_nhap, mat_khau) {
    // Find account
    const taiKhoan = await TaiKhoan.findOne({
      where: { ten_dang_nhap },
      include: [
        {
          model: KhachThue,
          as: "khachThue",
          required: false,
        },
      ],
    });

    if (!taiKhoan) {
      throw {
        status: 401,
        message: "Tên đăng nhập hoặc mật khẩu không chính xác",
      };
    }

    // Check password
    const isValidPassword = await taiKhoan.checkPassword(mat_khau);
    if (!isValidPassword) {
      throw {
        status: 401,
        message: "Tên đăng nhập hoặc mật khẩu không chính xác",
      };
    }

    // Check account status
    if (taiKhoan.trang_thai === "DA_KHOA") {
      throw {
        status: 403,
        message: "Tài khoản của bạn đã bị khóa",
      };
    }

    return this.issueSession(taiKhoan, {
      mustChangePassword: mat_khau === "1",
      tenantId: taiKhoan.khachThue?.ma_khach_thue || null,
    });
  }

  async changePassword(accountId, currentPassword, newPassword) {
    if (typeof currentPassword !== "string" || !currentPassword) {
      throw invalidPassword("Cần nhập mật khẩu hiện tại", "CURRENT_PASSWORD_REQUIRED");
    }
    if (typeof newPassword !== "string" || !/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(newPassword) || newPassword === "1") {
      throw invalidPassword("Mật khẩu mới phải có ít nhất 8 ký tự gồm chữ và số", "INVALID_NEW_PASSWORD");
    }
    return sequelize.transaction(async (transaction) => {
      const account = await TaiKhoan.findByPk(accountId, { transaction, lock: transaction.LOCK.UPDATE });
      if (!account || !await account.checkPassword(currentPassword)) {
        throw invalidPassword("Mật khẩu hiện tại không đúng", "CURRENT_PASSWORD_INCORRECT");
      }
      const tenant = account.vai_tro === "KHACH_THUE"
        ? await KhachThue.findOne({ where: { ma_tai_khoan: accountId }, attributes: ["ma_khach_thue"], transaction })
        : null;
      if (account.vai_tro === "KHACH_THUE" && !tenant) {
        throw invalidPassword("Tài khoản khách thuê không hợp lệ", "TENANT_PROFILE_MISSING");
      }
      const wasRequired = account.bat_buoc_doi_mat_khau;
      await account.update({ mat_khau: newPassword, bat_buoc_doi_mat_khau: false }, { transaction });
      await writeAuditLog({
        transaction, actorId: accountId, action: "PASSWORD_CHANGED", entityType: "TaiKhoan", entityId: accountId,
        before: { bat_buoc_doi_mat_khau: wasRequired }, after: { bat_buoc_doi_mat_khau: false },
      });
      return { changed: true, ...this.issueSession(account, { tenantId: tenant?.ma_khach_thue ?? null }) };
    });
  }

  async registerKhachThue(data) {
    // Check if username exists
    const existingAccount = await TaiKhoan.findOne({
      where: { ten_dang_nhap: data.ten_dang_nhap },
    });

    if (existingAccount) {
      throw {
        status: 400,
        message: "Tên đăng nhập này đã được sử dụng",
      };
    }

    const { taiKhoan, khachThue } = await sequelize.transaction(async (transaction) => {
      // data2.md đặt FK trên KhachThue.maTaiKhoan, vì vậy tài khoản phải tạo trước.
      const account = await TaiKhoan.create({
        ten_dang_nhap: data.ten_dang_nhap,
        mat_khau: data.mat_khau,
        vai_tro: "KHACH_THUE",
        trang_thai: "HOAT_DONG",
        bat_buoc_doi_mat_khau: true,
      }, { transaction });
      const tenant = await KhachThue.create({
        ho_ten: data.ho_ten,
        so_dien_thoai: data.so_dien_thoai,
        cccd_giay_to: data.cccd_giay_to,
        ma_tai_khoan: account.ma_tai_khoan,
      }, { transaction });
      return { taiKhoan: account, khachThue: tenant };
    });

    return {
      ma_tai_khoan: taiKhoan.ma_tai_khoan,
      ten_dang_nhap: taiKhoan.ten_dang_nhap,
      vai_tro: taiKhoan.vai_tro,
      khachThue: khachThue,
    };
  }

  async getProfile(maTaiKhoan) {
    const taiKhoan = await TaiKhoan.findByPk(maTaiKhoan, {
      attributes: ["ma_tai_khoan", "ten_dang_nhap", "vai_tro", "trang_thai", "bat_buoc_doi_mat_khau"],
      include: [
        {
          model: KhachThue,
          as: "khachThue",
          attributes: ["ma_khach_thue", "ho_ten", "so_dien_thoai"],
          required: false,
        },
        {
          model: ChuTro,
          as: "chuTro",
          attributes: ["ma_chu_tro", "ho_ten", "so_dien_thoai"],
          required: false,
        },
      ],
    });

    if (!taiKhoan) {
      throw {
        status: 404,
        message: "Không tìm thấy tài khoản",
      };
    }

    return taiKhoan;
  }
}

module.exports = new AuthService();
