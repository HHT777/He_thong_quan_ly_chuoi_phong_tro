CREATE TABLE IF NOT EXISTS `DeNghiHuyTraPhong` (
  `maDeNghi` varchar(36) NOT NULL,
  `maYeuCau` varchar(36) NOT NULL,
  `trangThai` varchar(30) NOT NULL DEFAULT 'CHO_XU_LY',
  `dangMo` tinyint NULL DEFAULT 1,
  `lyDoDeNghi` varchar(1000) NOT NULL,
  `lyDoXuLy` varchar(1000) NULL,
  `ngayTao` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `ngayXuLy` datetime(3) NULL,
  `nguoiXuLyId` varchar(36) NULL,
  PRIMARY KEY (`maDeNghi`),
  UNIQUE KEY `uq_DeNghiHuyTraPhong_open` (`maYeuCau`, `dangMo`),
  CONSTRAINT `fk_DeNghiHuyTraPhong_request` FOREIGN KEY (`maYeuCau`) REFERENCES `YeuCauTraPhong` (`maYeuCau`),
  CONSTRAINT `fk_DeNghiHuyTraPhong_actor` FOREIGN KEY (`nguoiXuLyId`) REFERENCES `TaiKhoan` (`maTaiKhoan`),
  CONSTRAINT `ck_DeNghiHuyTraPhong_state` CHECK ((`trangThai` = 'CHO_XU_LY' AND `dangMo` IS NOT NULL AND `dangMo` = 1 AND `ngayXuLy` IS NULL)
    OR (`trangThai` IN ('DA_PHE_DUYET', 'TU_CHOI', 'HET_HIEU_LUC') AND `dangMo` IS NULL AND `ngayXuLy` IS NOT NULL)),
  CONSTRAINT `ck_DeNghiHuyTraPhong_reason` CHECK (CHAR_LENGTH(TRIM(`lyDoDeNghi`)) >= 10 AND
    (`trangThai` <> 'TU_CHOI' OR (`lyDoXuLy` IS NOT NULL AND CHAR_LENGTH(TRIM(`lyDoXuLy`)) > 0)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
