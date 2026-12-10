SET @exists = EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='DeNghiHuyTraPhong');
SET @used = 0;
SET @sql = IF(@exists, 'SELECT COUNT(*) INTO @used FROM `DeNghiHuyTraPhong`', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
SET @sql = CASE WHEN @used > 0 THEN 'SELECT ''Rollback blocked: move-out cancellation history exists'' AS migration_status'
  WHEN @exists THEN 'DROP TABLE `DeNghiHuyTraPhong`' ELSE 'SELECT 1' END;
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
