SET @exists = EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='TaiKhoan' AND column_name='phienHopLeTu');
SET @used = 0;
SET @sql = IF(@exists, 'SELECT COUNT(*) INTO @used FROM `TaiKhoan` WHERE `phienHopLeTu` IS NOT NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
SET @sql = CASE WHEN @used > 0 THEN 'SELECT ''Rollback blocked: account session cutoffs exist'' AS migration_status'
  WHEN @exists THEN 'ALTER TABLE `TaiKhoan` DROP COLUMN `phienHopLeTu`' ELSE 'SELECT 1' END;
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
