CREATE TABLE IF NOT EXISTS `TienThuaThanhToan` (
  `maTienThua` varchar(36) NOT NULL PRIMARY KEY,
  `maGiaoDichNguon` varchar(36) NOT NULL,
  `soTien` decimal(18,2) NOT NULL,
  `trangThai` varchar(20) NOT NULL DEFAULT 'CHO_DOI_SOAT',
  `maGiaoDichBu` varchar(36) NULL,
  `lyDo` varchar(1000) NULL,
  `nguoiXuLyId` varchar(36) NULL,
  `thoiDiemXuLy` timestamp NULL DEFAULT NULL,
  UNIQUE KEY `uq_TienThuaThanhToan_nguon` (`maGiaoDichNguon`),
  UNIQUE KEY `uq_TienThuaThanhToan_bu` (`maGiaoDichBu`),
  CONSTRAINT `fk_TienThuaThanhToan_nguon` FOREIGN KEY (`maGiaoDichNguon`) REFERENCES `GiaoDichThanhToan` (`maGiaoDich`),
  CONSTRAINT `fk_TienThuaThanhToan_bu` FOREIGN KEY (`maGiaoDichBu`) REFERENCES `GiaoDichThanhToan` (`maGiaoDich`),
  CONSTRAINT `fk_TienThuaThanhToan_nguoiXuLy` FOREIGN KEY (`nguoiXuLyId`) REFERENCES `TaiKhoan` (`maTaiKhoan`),
  CONSTRAINT `ck_TienThuaThanhToan_amount` CHECK (`soTien` > 0),
  CONSTRAINT `ck_TienThuaThanhToan_status` CHECK (`trangThai` IN ('CHO_DOI_SOAT','DA_BU','DA_HOAN','TU_CHOI')),
  CONSTRAINT `ck_TienThuaThanhToan_application` CHECK ((`trangThai` = 'DA_BU') = (`maGiaoDichBu` IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A confirmed bank receipt may apply zero to its bill when the full amount is surplus.
SET @zero_payment_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.table_constraints WHERE CONSTRAINT_SCHEMA=DATABASE()
    AND TABLE_NAME='GiaoDichThanhToan' AND CONSTRAINT_NAME='ck_GiaoDichThanhToan_3'
), 'ALTER TABLE `GiaoDichThanhToan` DROP CHECK `ck_GiaoDichThanhToan_3`,
  ADD CONSTRAINT `ck_GiaoDichThanhToan_applied` CHECK (`trangThaiXacNhan` NOT IN (''DA_XAC_NHAN'',''DA_HUY'') OR
    (`soTien` IS NOT NULL AND (`soTien` > 0 OR (`soTien` = 0 AND `nguonThanhToan` = ''THU_TIEN'')) AND `thoiDiemXacNhan` IS NOT NULL))', 'SELECT 1');
PREPARE zero_payment_stmt FROM @zero_payment_sql;
EXECUTE zero_payment_stmt;
DEALLOCATE PREPARE zero_payment_stmt;
