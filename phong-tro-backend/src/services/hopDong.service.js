const {
  HopDong,
  KhachThue,
  CanTro,
  PhongTro,
  TienCoc,
  DatGiuPhong,
  ChiSoDien,
  ThongBao,
  TaiKhoan,
} = require("../models");
const { Op } = require("sequelize");
const sequelize = require("../config/database");
const lifecycle = require("./contractLifecycle.service");
const { assertOwned, getOwnedBuildingIds } = require("./ownership.service");
const { businessDate, addBusinessDays } = require("../utils/businessDate.util");
const ownerUser = (actorId) => ({ vai_tro: "CHU_TRO", ma_tai_khoan: actorId });

class HopDongService {
  async createHopDong(data, actorId) {
    return sequelize.transaction(async (transaction) => {
    // Verify room exists
    const phong = await PhongTro.findByPk(data.ma_phong, { transaction, lock: transaction.LOCK.UPDATE });
    await assertOwned(ownerUser(actorId), "room", data.ma_phong, { transaction });
    if (!phong) {
      throw {
        status: 404,
        message: "Phòng trọ không tồn tại",
      };
    }
    let khachThue;
    if (data.khachThue) {
      const tenantData = { ...data.khachThue, so_dien_thoai: data.khachThue.so_dien_thoai.trim(), cccd_giay_to: data.khachThue.cccd_giay_to.trim() };
      const duplicate = await KhachThue.findOne({ where: { [Op.or]: [{ so_dien_thoai: tenantData.so_dien_thoai }, { cccd_giay_to: tenantData.cccd_giay_to }] }, transaction });
      if (duplicate) throw { status: 409, code: duplicate.so_dien_thoai === tenantData.so_dien_thoai ? "TENANT_PHONE_EXISTS" : "TENANT_IDENTITY_EXISTS", message: "Khách này đã có hồ sơ — dùng hồ sơ có sẵn?" };
      try { khachThue = await KhachThue.create(tenantData, { transaction }); }
      catch (error) { if (error.name === "SequelizeUniqueConstraintError") throw { status: 409, code: "TENANT_IDENTITY_EXISTS", message: "Giấy tờ đã có hồ sơ — dùng hồ sơ có sẵn?" }; throw error; }
    } else {
      khachThue = await KhachThue.findByPk(data.ma_khach_thue, { transaction, lock: transaction.LOCK.UPDATE });
      if (!khachThue) throw { status: 404, message: "Khách thuê không tồn tại" };
      await assertOwned(ownerUser(actorId), "tenant", data.ma_khach_thue, { transaction });
    }

    // Check if there's a valid active contract on this room
    const existingContract = await HopDong.findOne({
      where: {
        ma_phong: data.ma_phong,
        trang_thai: { [Op.in]: ["DANG_HIEU_LUC", "SAP_HET_HAN"] },
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (existingContract) {
      throw {
        status: 400,
        message: "Phòng này đã có hợp đồng còn hiệu lực",
      };
    }

    let reservation = null;
    if (data.ma_dat_giu) {
      reservation = await DatGiuPhong.findByPk(data.ma_dat_giu, { transaction, lock: transaction.LOCK.UPDATE });
      if (!reservation || reservation.trang_thai !== "DANG_GIU" || reservation.ma_phong !== data.ma_phong) throw { status: 409, code: "RESERVATION_NOT_CONVERTIBLE", message: "Giữ phòng không còn hiệu lực hoặc không khớp phòng" };
      if (String(reservation.so_dien_thoai) !== String(khachThue.so_dien_thoai)) throw { status: 409, code: "RESERVATION_HOLDER_MISMATCH", message: "Người ký hợp đồng không đúng người giữ phòng" };
      if (businessDate(data.ngay_bat_dau) > String(reservation.han_giu)) throw { status: 409, code: "RESERVATION_EXPIRED", message: "Giữ phòng đã quá hạn" };
    }

    // Create contract
    const { khachThue: _newTenant, tien_coc: tienCoc, ngay_nhan_coc: ngayNhanCoc, chi_so_dien_ban_dau: initialElectricityReading, ...contractData } = data;
    const hopDong = await HopDong.create({ ...contractData, ma_khach_thue: khachThue.ma_khach_thue, trang_thai: "DANG_HIEU_LUC" }, { transaction });
    const lockTasks = require("./accountLockTask.service");
    if (khachThue.ma_tai_khoan && await lockTasks.hasActiveContract(khachThue.ma_khach_thue, transaction)) {
      await lockTasks.close(khachThue.ma_tai_khoan, "DA_HUY", transaction);
    }
    const start = new Date(`${hopDong.ngay_bat_dau}T00:00:00Z`);
    await ChiSoDien.create({
      ma_phong: hopDong.ma_phong,
      nam: start.getUTCFullYear(),
      thang: start.getUTCMonth() + 1,
      loai_chi_so: "DAU_HOP_DONG",
      khoa_nghiep_vu: hopDong.ma_hop_dong,
      chi_so_moi: initialElectricityReading,
      don_gia_ap_dung: hopDong.don_gia_dien,
      trang_thai_xac_nhan: "DA_XAC_NHAN",
      ngay_ghi_nhan: start,
      nguoi_ghi_nhan_id: actorId,
      nguoi_xac_nhan_id: actorId,
      ngay_xac_nhan: new Date(),
      da_xoa: false,
    }, { transaction });
    await TienCoc.create({
      ma_hop_dong: hopDong.ma_hop_dong,
      so_tien_coc: tienCoc,
      ngay_nhan_coc: ngayNhanCoc || null,
      trang_thai: ngayNhanCoc ? "DA_NHAN" : "CHUA_NHAN",
      so_tien_da_hoan: 0,
      so_tien_da_khau_tru: 0,
    }, { transaction });

    // Update room status to DA_GIU
    await phong.update({ trang_thai: "DANG_THUE" }, { transaction });
    if (reservation) {
      const hold = Number(reservation.so_tien_giu); const deposit = Number(tienCoc);
      const excess = Math.max(0, hold - deposit);
      await reservation.update({ trang_thai: "DA_CHUYEN_THANH_HOP_DONG", so_tien_hoan: excess, ghi_chu: `${reservation.ghi_chu || ""}${reservation.ghi_chu ? " | " : ""}Đã chuyển vào hợp đồng ${hopDong.ma_hop_dong}; khấu trừ tiền giữ ${Math.min(hold, deposit)}` }, { transaction });
    }

    // Send notification to customer
    const taiKhoanKhach = khachThue.ma_tai_khoan
      ? await TaiKhoan.findByPk(khachThue.ma_tai_khoan, { transaction })
      : null;

    if (taiKhoanKhach) {
      await require("./notification.service").createIdempotent({
        ma_tai_khoan: taiKhoanKhach.ma_tai_khoan,
        loai_thong_bao: "HOP_DONG",
        noi_dung: "Hợp đồng thuê phòng của bạn đã được tạo",
        thoi_diem_tao: new Date(),
        khoa_su_kien: `HOP_DONG_TAO:${hopDong.ma_hop_dong}`,
      }, { transaction });
    }

    await lifecycle.recordChange({
      contract: hopDong, before: null, after: hopDong, reason: "Tạo hợp đồng điện tử",
      actorId, transaction, action: "CREATED",
    });

    return hopDong;
    });
  }

  async getHopDongList(filters, pagination, requester) {
    const where = {};

    if (filters.ma_khach_thue) {
      where.ma_khach_thue = filters.ma_khach_thue;
    }

    if (filters.ma_phong) {
      where.ma_phong = filters.ma_phong;
    }

    if (filters.trang_thai) {
      where.trang_thai = filters.trang_thai;
    }

    const ownedBuildings = requester?.vai_tro === "CHU_TRO" ? await getOwnedBuildingIds(requester) : null;
    const { count, rows } = await HopDong.findAndCountAll({
      where,
      include: [
        {
          model: KhachThue,
          as: "khachThue",
          attributes: ["ho_ten", "so_dien_thoai"],
        },
        {
          model: PhongTro,
          as: "phongTro",
          attributes: ["ma_phong", "ma_can", "so_phong", "gia_thue"],
          include: [{ model: CanTro, as: "canTro", attributes: ["ma_can", "ten_can"] }],
          ...(ownedBuildings ? { required: true, where: { ma_can: { [Op.in]: ownedBuildings } } } : {}),
        },
      ],
      limit: pagination.limit,
      offset: pagination.offset,
      order: [["ngay_bat_dau", "DESC"]],
    });

    return { count, total: count, data: rows };
  }

  async getHopDongById(maHopDong, requester) {
    if (requester) await assertOwned(requester, "contract", maHopDong);
    const hopDong = await HopDong.findByPk(maHopDong, {
      include: [
        {
          model: KhachThue,
          as: "khachThue",
        },
        {
          model: PhongTro,
          as: "phongTro",
        },
      ],
    });

    if (!hopDong) {
      throw {
        status: 404,
        message: "Hợp đồng không tồn tại",
      };
    }

    return hopDong;
  }

  async updateHopDong(maHopDong, data, actorId) {
    const { reason, ...patch } = data;
    return sequelize.transaction(async (transaction) => {
      const hopDong = await HopDong.findByPk(maHopDong, { transaction, lock: transaction.LOCK.UPDATE });
      await assertOwned(ownerUser(actorId), "contract", maHopDong, { transaction });
      if (!hopDong) throw { status: 404, message: "Hợp đồng không tồn tại" };
      for (const field of ["don_gia_dien", "don_gia_nuoc"]) {
        if (patch[field] === undefined) continue;
        if (Number(patch[field]) !== Number(hopDong[field])) {
          throw { status: 422, code: "USE_UTILITY_RATE_UPDATE", message: "Dùng chức năng Cập nhật đơn giá điện nước để chọn phạm vi và lưu mốc áp dụng." };
        }
        delete patch[field];
      }
      const before = hopDong.get({ plain: true });
      await hopDong.update(patch, { transaction });
      await lifecycle.recordChange({ contract: hopDong, before, after: hopDong, reason, actorId, transaction, action: patch.trang_thai === "DA_THANH_LY" ? "LIQUIDATED" : "UPDATED" });
      return hopDong;
    });
  }

  async getHistory(maHopDong, requester) {
    await assertOwned(requester, "contract", maHopDong);
    const hopDong = await HopDong.findByPk(maHopDong);
    if (!hopDong) throw { status: 404, message: "Hợp đồng không tồn tại" };
    return lifecycle.getHistory(maHopDong);
  }

  async renewHopDong(maHopDong, ngayBatDauMoi, ngayKetThucMoi, giaThueMoi) {
    /**
     * BR-02: Cảnh báo hết hạn hợp đồng
     * BR-09: Nên hỗ trợ gia hạn hợp đồng
     */
    const hopDong = await this.getHopDongById(maHopDong);

    await hopDong.update({
      ngay_bat_dau: ngayBatDauMoi,
      ngay_ket_thuc: ngayKetThucMoi,
      gia_thue: giaThueMoi || hopDong.gia_thue,
    });

    return hopDong;
  }

  async getExpiringContracts(daysBeforeExpiry = 30, requester, { now = new Date() } = {}) {
    /**
     * BR-02: Cảnh báo ít nhất 1 tháng trước khi hết hạn
     */
    const today = businessDate(now);
    const expiryDate = addBusinessDays(today, daysBeforeExpiry);
    const ownedBuildings = requester?.vai_tro === "CHU_TRO" ? await getOwnedBuildingIds(requester) : null;

    return await HopDong.findAll({
      where: {
        [Op.or]: [
          { trang_thai: "DANG_HIEU_LUC", ngay_ket_thuc: { [Op.between]: [today, expiryDate] } },
          // Cron may already have promoted this contract under a wider former threshold.
          { trang_thai: "SAP_HET_HAN", ngay_ket_thuc: { [Op.gte]: today } },
        ],
      },
      order: [["ngay_ket_thuc", "ASC"]],
      include: [
        {
          model: KhachThue,
          as: "khachThue",
        },
        {
          model: PhongTro,
          as: "phongTro",
          ...(ownedBuildings ? { required: true, where: { ma_can: { [Op.in]: ownedBuildings } } } : {}),
        },
      ],
    });
  }

  async getContractByRoom(maPhong) {
    return await HopDong.findOne({
      where: {
        ma_phong: maPhong,
        trang_thai: "DANG_HIEU_LUC",
      },
    });
  }

  async settleContract(maHopDong) {
    const hopDong = await this.getHopDongById(maHopDong);

    await hopDong.update({
      trang_thai: "DA_THANH_LY",
      ngay_thanh_ly: new Date(),
    });

    // Update room status to TRONG
    await PhongTro.update(
      { trang_thai: "TRONG" },
      { where: { ma_phong: hopDong.ma_phong } },
    );

    return hopDong;
  }
}

module.exports = new HopDongService();
