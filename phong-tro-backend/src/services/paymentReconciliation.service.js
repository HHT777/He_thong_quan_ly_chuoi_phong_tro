const { QueryTypes } = require("sequelize");
const sequelize = require("../config/database");
const { assertOwned, getOwnedBuildingIds } = require("./ownership.service");
const { createIdempotent } = require("./notification.service");

const identifier = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const filters = {
  ALL: "1 = 1",
  MISMATCH: "b.tongPhaiTra <> COALESCE(s.cash, 0) + COALESCE(s.deposit, 0) + b.soTienConNo",
  STALE: "p.trangThaiXacNhan = 'CHO_XAC_NHAN' AND p.thoiDiemGhiNhan <= :cutoff",
  CANCELLED: "p.trangThaiXacNhan = 'DA_HUY'",
  SURPLUS: "e.trangThai = 'CHO_DOI_SOAT'",
};

function overdueCutoff(now = new Date()) {
  const hours = Number(process.env.PAYMENT_PENDING_REMINDER_HOURS || 72);
  return new Date(now.getTime() - (Number.isSafeInteger(hours) && hours > 0 && hours <= 8760 ? hours : 72) * 3600000);
}

async function list(user, query) {
  const { billId = "", paymentId = "", status = "ALL", page = "1" } = query;
  if (!Object.hasOwn(filters, status) || !/^\d{1,4}$/.test(page) || Number(page) < 1
    || [billId, paymentId].some((id) => id !== "" && (typeof id !== "string" || !identifier.test(id)))) {
    throw Object.assign(new Error("Bộ lọc đối soát không hợp lệ"), { status: 422, code: "INVALID_RECONCILIATION_FILTER" });
  }
  if (billId) await assertOwned(user, "bill", billId);
  if (paymentId) await assertOwned(user, "payment", paymentId);
  const buildings = await getOwnedBuildingIds(user);
  if (!buildings.length) return { rows: [], hasNext: false };
  const rows = await sequelize.query(`
    SELECT b.maThanhToan AS billId, b.nam AS year, b.thang AS month, b.loaiThanhToan AS billType,
      b.tongPhaiTra AS billed, b.soTienConNo AS remaining, COALESCE(s.cash,0) AS confirmedCash,
      COALESCE(s.deposit,0) AS depositOffset, r.soPhong AS roomName,
      p.maGiaoDich AS paymentId, p.maGiaoDichGoc AS replacesPaymentId, p.soTien AS paymentAmount,
      p.trangThaiXacNhan AS paymentStatus, p.nguonThanhToan AS paymentSource,
      k.maKhoanThu AS receiptId, k.trangThaiGhiNhan AS receiptStatus,
      e.trangThai AS surplusStatus, e.soTien AS surplusAmount,
      (${filters.MISMATCH}) AS mismatch, (${filters.STALE}) AS stale
    FROM ThanhToan b
    JOIN HopDong h ON h.maHopDong = b.maHopDong
    JOIN PhongTro r ON r.maPhong = h.maPhong
    LEFT JOIN GiaoDichThanhToan p ON p.maThanhToan = b.maThanhToan
    LEFT JOIN KhoanThu k ON k.maGiaoDichThanhToan = p.maGiaoDich
    LEFT JOIN TienThuaThanhToan e ON e.maGiaoDichNguon = p.maGiaoDich
    LEFT JOIN (
      SELECT maThanhToan,
        SUM(CASE WHEN nguonThanhToan IN ('THU_TIEN','CONG_THANH_TOAN') THEN soTien ELSE 0 END) AS cash,
        SUM(CASE WHEN nguonThanhToan='KHAU_TRU_COC' THEN soTien ELSE 0 END) AS deposit
      FROM GiaoDichThanhToan WHERE trangThaiXacNhan='DA_XAC_NHAN' GROUP BY maThanhToan
    ) s ON s.maThanhToan = b.maThanhToan
    WHERE r.maCan IN (:buildings) AND (:billId = '' OR b.maThanhToan = :billId)
      AND (:paymentId = '' OR p.maGiaoDich = :paymentId) AND (${filters[status]})
    ORDER BY b.nam DESC, b.thang DESC, b.maThanhToan, p.thoiDiemGhiNhan DESC, p.maGiaoDich
    LIMIT 101 OFFSET :offset`, { type: QueryTypes.SELECT, replacements: { buildings, billId, paymentId, cutoff: overdueCutoff(), offset: (Number(page) - 1) * 100 } });
  return { rows: rows.slice(0, 100), hasNext: rows.length > 100 };
}

async function remindStalePayments(now = new Date()) {
  const pending = await sequelize.query(`
    SELECT p.maGiaoDich AS paymentId, o.maTaiKhoan AS accountId
    FROM GiaoDichThanhToan p JOIN ThanhToan b ON b.maThanhToan=p.maThanhToan
    JOIN HopDong h ON h.maHopDong=b.maHopDong JOIN PhongTro r ON r.maPhong=h.maPhong
    JOIN CanTro c ON c.maCan=r.maCan JOIN ChuTro o ON o.maChuTro=c.maChuTro
    LEFT JOIN ThongBao n ON n.maTaiKhoan=o.maTaiKhoan AND n.khoaSuKien=CONCAT('PAYMENT_PENDING_LONG:',p.maGiaoDich)
    WHERE p.trangThaiXacNhan='CHO_XAC_NHAN' AND p.thoiDiemGhiNhan <= :cutoff AND n.maThongBao IS NULL
    ORDER BY p.thoiDiemGhiNhan LIMIT 100`, { type: QueryTypes.SELECT, replacements: { cutoff: overdueCutoff(now) } });
  for (const { paymentId, accountId } of pending) {
    await createIdempotent({ ma_tai_khoan: accountId, loai_thong_bao: "THANH_TOAN",
      noi_dung: "Có minh chứng thanh toán chờ quá lâu. Mở Đối soát để kiểm tra.",
      khoa_su_kien: `PAYMENT_PENDING_LONG:${paymentId}`, thoi_diem_tao: now });
  }
}

module.exports = { list, remindStalePayments };
