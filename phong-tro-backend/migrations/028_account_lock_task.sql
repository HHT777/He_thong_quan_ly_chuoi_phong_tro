CREATE TABLE IF NOT EXISTS `TacVuKhoaTaiKhoan` (
  `maTaiKhoan` varchar(36) NOT NULL PRIMARY KEY,
  `maBienBan` varchar(36) NOT NULL,
  `trangThai` varchar(20) NOT NULL,
  `lanNhac` int NOT NULL DEFAULT 0,
  `ngayNhacTiep` datetime NULL,
  CONSTRAINT `fk_TacVuKhoaTaiKhoan_account` FOREIGN KEY (`maTaiKhoan`) REFERENCES `TaiKhoan` (`maTaiKhoan`),
  CONSTRAINT `fk_TacVuKhoaTaiKhoan_report` FOREIGN KEY (`maBienBan`) REFERENCES `BienBanTraPhong` (`maBienBan`),
  CONSTRAINT `ck_TacVuKhoaTaiKhoan_status` CHECK (`trangThai` IN ('CHO_XAC_NHAN','DA_KHOA','DA_HUY')),
  INDEX `ix_TacVuKhoaTaiKhoan_due` (`trangThai`, `ngayNhacTiep`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
