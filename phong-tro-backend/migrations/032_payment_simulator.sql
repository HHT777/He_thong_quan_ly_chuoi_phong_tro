create table if not exists `PhienThanhToan` (
  `maPhien` varchar(36) NOT NULL PRIMARY KEY,
  `maThanhToan` varchar(36) NOT NULL,
  `maHopDong` varchar(36) NOT NULL,
  `maKhachThue` varchar(36) NOT NULL,
  `soTien` decimal(18,2) NOT NULL,
  `trangThai` varchar(12) NOT NULL,
  `dangCho` tinyint NULL,
  `hetHanLuc` datetime(3) NOT NULL,
  `maThamChieu` varchar(36) NOT NULL,
  `denTre` tinyint NOT NULL DEFAULT 0,
  `taoLuc` datetime(3) NOT NULL,
  `capNhatLuc` datetime(3) NOT NULL,
  `maGiaoDich` varchar(36) NULL,
  UNIQUE KEY `uq_PhienThanhToan_pending` (`maThanhToan`, `dangCho`),
  UNIQUE KEY `uq_PhienThanhToan_reference` (`maThamChieu`),
  UNIQUE KEY `uq_PhienThanhToan_payment` (`maGiaoDich`),
  KEY `ix_PhienThanhToan_expiry` (`trangThai`, `hetHanLuc`),
  FOREIGN KEY (`maThanhToan`) REFERENCES `ThanhToan` (`maThanhToan`),
  FOREIGN KEY (`maHopDong`) REFERENCES `HopDong` (`maHopDong`),
  FOREIGN KEY (`maKhachThue`) REFERENCES `KhachThue` (`maKhachThue`),
  FOREIGN KEY (`maGiaoDich`) REFERENCES `GiaoDichThanhToan` (`maGiaoDich`),
  CHECK (`soTien` > 0),
  CHECK ((`trangThai`='PENDING' AND `dangCho` IS NOT NULL AND `dangCho`=1 AND `maGiaoDich` IS NULL)
    OR (`trangThai` IN ('FAILED','EXPIRED') AND `dangCho` IS NULL AND `maGiaoDich` IS NULL)
    OR (`trangThai`='SUCCESS' AND `dangCho` IS NULL AND `maGiaoDich` IS NOT NULL))
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

create table if not exists `SuKienWebhook` (
  `maSuKien` varchar(36) NOT NULL PRIMARY KEY,
  `provider` varchar(30) NOT NULL,
  `eventId` varchar(100) COLLATE utf8mb4_bin NOT NULL,
  `loai` varchar(12) NOT NULL,
  `maPhien` varchar(36) NOT NULL,
  `maThanhToanBao` varchar(36) NOT NULL,
  `soTien` decimal(18,2) NOT NULL,
  `ketQua` varchar(30) NOT NULL,
  `nhanLuc` datetime(3) NOT NULL,
  `lyDo` varchar(255) NULL,
  `bodyDigest` char(64) NOT NULL,
  `daDoiSoat` tinyint NOT NULL DEFAULT 0,
  UNIQUE KEY `uq_SuKienWebhook_event` (`provider`, `eventId`),
  KEY `ix_SuKienWebhook_review` (`ketQua`, `daDoiSoat`, `nhanLuc`),
  KEY `ix_SuKienWebhook_session` (`maPhien`, `nhanLuc`),
  CHECK (`soTien` > 0),
  CHECK (`loai` IN ('SUCCESS','FAILED','EXPIRED')),
  CHECK (`ketQua` IN ('DA_GHI_THU','BO_QUA_DA_XU_LY','CAN_XEM_LAI','TU_CHOI','DA_CAP_NHAT'))
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_unicode_ci;

SET @sql = IF(NOT EXISTS(SELECT 1 FROM information_schema.table_constraints WHERE table_schema=DATABASE() AND table_name='GiaoDichThanhToan' AND constraint_name='ck_GiaoDichThanhToan_032_applied'), 'ALTER TABLE `GiaoDichThanhToan` ADD CONSTRAINT `ck_GiaoDichThanhToan_032_applied` CHECK (`trangThaiXacNhan` not in (''DA_XAC_NHAN'',''DA_HUY'') or (`soTien` is not null and (`soTien` > 0 or (`soTien` = 0 and `nguonThanhToan` in (''THU_TIEN'',''CONG_THANH_TOAN''))) and `thoiDiemXacNhan` is not null))', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.table_constraints WHERE table_schema=DATABASE() AND table_name='GiaoDichThanhToan' AND constraint_name='ck_GiaoDichThanhToan_applied'), 'ALTER TABLE `GiaoDichThanhToan` DROP CHECK `ck_GiaoDichThanhToan_applied`', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
