SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.columns
  WHERE table_schema=DATABASE() AND table_name='KhachThue' AND column_name='maChuTroTao'),
  'SELECT 1', 'ALTER TABLE `KhachThue` ADD COLUMN `maChuTroTao` VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.statistics
  WHERE table_schema=DATABASE() AND table_name='KhachThue' AND index_name='ix_KhachThue_maChuTroTao'),
  'SELECT 1', 'ALTER TABLE `KhachThue` ADD INDEX `ix_KhachThue_maChuTroTao` (`maChuTroTao`)');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.referential_constraints
  WHERE constraint_schema=DATABASE() AND table_name='KhachThue' AND constraint_name='fk_KhachThue_maChuTroTao'),
  'SELECT 1', 'ALTER TABLE `KhachThue` ADD CONSTRAINT `fk_KhachThue_maChuTroTao` FOREIGN KEY (`maChuTroTao`) REFERENCES `ChuTro` (`maChuTro`)');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
