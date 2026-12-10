CREATE TABLE IF NOT EXISTS `ChiPhiNhaCungCap` (
  `maChiPhi` varchar(36) NOT NULL PRIMARY KEY,
  `maCan` varchar(36) NOT NULL,
  `ky` char(7) NOT NULL,
  `loai` varchar(10) NOT NULL,
  `nguon` varchar(20) NOT NULL,
  `luong` decimal(18,3) NULL,
  `donVi` varchar(5) NOT NULL,
  `donGia` decimal(18,2) NULL,
  `soTien` decimal(18,2) NOT NULL,
  `soHoaDon` varchar(100) NULL,
  `ngayHoaDon` date NULL,
  `trangThaiTra` varchar(10) NOT NULL,
  `ngayTra` date NULL,
  `ghiChu` varchar(1000) NULL,
  `trangThai` varchar(20) NOT NULL,
  `phienBan` int NOT NULL,
  `banHienHanh` tinyint NULL,
  `nguoiTaoId` varchar(36) NOT NULL,
  `thoiDiemTao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_NCC_current` (`maCan`, `ky`, `loai`, `banHienHanh`),
  UNIQUE KEY `uq_NCC_version` (`maCan`, `ky`, `loai`, `phienBan`),
  CONSTRAINT `fk_NCC_can` FOREIGN KEY (`maCan`) REFERENCES `CanTro`(`maCan`),
  CONSTRAINT `fk_NCC_actor` FOREIGN KEY (`nguoiTaoId`) REFERENCES `TaiKhoan`(`maTaiKhoan`),
  CONSTRAINT `ck_NCC_money` CHECK (`soTien` >= 0 AND (`luong` IS NULL OR `luong` > 0) AND (`donGia` IS NULL OR `donGia` >= 0)),
  CONSTRAINT `ck_NCC_period` CHECK (`ky` REGEXP '^[1-9][0-9]{3}-(0[1-9]|1[0-2])$'),
  CONSTRAINT `ck_NCC_type` CHECK ((`loai` = 'DIEN' AND `donVi` = 'kWh') OR (`loai` = 'NUOC' AND `donVi` = 'm3')),
  CONSTRAINT `ck_NCC_source` CHECK (`nguon` IN ('HOA_DON_NCC','DONG_HO_TONG','UOC_TINH') AND (`nguon` <> 'DONG_HO_TONG' OR (`luong` IS NOT NULL AND `donGia` IS NOT NULL)) AND (`nguon` <> 'UOC_TINH' OR (`ghiChu` IS NOT NULL AND CHAR_LENGTH(TRIM(`ghiChu`)) >= 10))),
  CONSTRAINT `ck_NCC_payment` CHECK ((`trangThaiTra` = 'DA_TRA' AND `ngayTra` IS NOT NULL) OR (`trangThaiTra` = 'CHUA_TRA' AND `ngayTra` IS NULL)),
  CONSTRAINT `ck_NCC_state` CHECK (`trangThai` IN ('DA_XAC_NHAN','DA_HUY','DE_XUAT') AND (`banHienHanh` IS NULL OR (`banHienHanh` = 1 AND `trangThai` = 'DA_XAC_NHAN')) AND `phienBan` >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `KhoaKy` (
  `maKhoaKy` varchar(36) NOT NULL PRIMARY KEY,
  `maCan` varchar(36) NOT NULL,
  `ky` char(7) NOT NULL,
  `trangThai` varchar(12) NOT NULL,
  `nguoiKhoaId` varchar(36) NOT NULL,
  `thoiDiemKhoa` datetime NOT NULL,
  `nguoiMoId` varchar(36) NULL,
  `thoiDiemMo` datetime NULL,
  `lyDoMo` varchar(1000) NULL,
  UNIQUE KEY `uq_KhoaKy_period` (`maCan`, `ky`),
  CONSTRAINT `fk_KhoaKy_can` FOREIGN KEY (`maCan`) REFERENCES `CanTro`(`maCan`),
  CONSTRAINT `fk_KhoaKy_lock` FOREIGN KEY (`nguoiKhoaId`) REFERENCES `TaiKhoan`(`maTaiKhoan`),
  CONSTRAINT `fk_KhoaKy_unlock` FOREIGN KEY (`nguoiMoId`) REFERENCES `TaiKhoan`(`maTaiKhoan`),
  CONSTRAINT `ck_KhoaKy_period` CHECK (`ky` REGEXP '^[1-9][0-9]{3}-(0[1-9]|1[0-2])$'),
  CONSTRAINT `ck_KhoaKy_state` CHECK (`trangThai` IN ('DA_KHOA','DA_MO'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @sql = IF(NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='KhoanChi' AND column_name='thayTheBoi'), 'ALTER TABLE `KhoanChi` ADD COLUMN `thayTheBoi` varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL, ADD CONSTRAINT `fk_KhoanChi_NCC` FOREIGN KEY (`thayTheBoi`) REFERENCES `ChiPhiNhaCungCap`(`maChiPhi`)', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
