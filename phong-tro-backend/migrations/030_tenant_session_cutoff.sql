SET @sql = IF(EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='TaiKhoan' AND column_name='phienHopLeTu'),
  'SELECT 1', 'ALTER TABLE `TaiKhoan` ADD COLUMN `phienHopLeTu` DATETIME(3) NULL');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
