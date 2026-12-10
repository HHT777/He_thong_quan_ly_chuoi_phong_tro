-- D16. Báo cáo chỉ đọc, mỗi tài khoản khách bị khóa được đếm một lần mỗi nhóm.
WITH locked_settlements AS (
  SELECT a.maTaiKhoan,
         (b.maBienBan IS NULL OR b.ngayQuyetToan IS NULL) AS incomplete_record,
         (COALESCE(b.soTienCocDuocHoan, 0) > COALESCE(c.soTienDaHoan, 0)) AS pending_refund,
         EXISTS (
           SELECT 1 FROM ThanhToan t
           WHERE t.maHopDong = h.maHopDong AND t.loaiThanhToan = 'SAU_THANH_LY'
             AND t.soTienConNo > 0
         ) AS pending_debt
  FROM TaiKhoan a
  JOIN KhachThue k ON k.maTaiKhoan = a.maTaiKhoan
  JOIN HopDong h ON h.maKhachThue = k.maKhachThue AND h.trangThai = 'DA_THANH_LY'
  LEFT JOIN BienBanTraPhong b ON b.maHopDong = h.maHopDong
  LEFT JOIN TienCoc c ON c.maHopDong = h.maHopDong
  WHERE a.vaiTro = 'KHACH_THUE' AND a.trangThai = 'DA_KHOA'
)
SELECT COUNT(DISTINCT CASE WHEN incomplete_record OR pending_refund OR pending_debt THEN maTaiKhoan END) AS affected_accounts,
       COUNT(DISTINCT CASE WHEN incomplete_record THEN maTaiKhoan END) AS incomplete_records,
       COUNT(DISTINCT CASE WHEN pending_refund THEN maTaiKhoan END) AS pending_refunds,
       COUNT(DISTINCT CASE WHEN pending_debt THEN maTaiKhoan END) AS pending_debts
FROM locked_settlements;
