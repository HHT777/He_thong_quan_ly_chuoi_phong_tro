SET @has_column = EXISTS(SELECT 1 FROM information_schema.columns
  WHERE table_schema=DATABASE() AND table_name='KhachThue' AND column_name='maChuTroTao');
SET @used = 0;
SET @sql = IF(@has_column, 'SELECT COUNT(*) INTO @used FROM `KhachThue` WHERE `maChuTroTao` IS NOT NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = CASE WHEN @used > 0 THEN 'SELECT ''Rollback blocked: customer draft owners exist'' AS migration_status'
  WHEN @has_column THEN CONCAT('ALTER TABLE `KhachThue` ',
    IF(EXISTS(SELECT 1 FROM information_schema.referential_constraints WHERE constraint_schema=DATABASE()
      AND table_name='KhachThue' AND constraint_name='fk_KhachThue_maChuTroTao'),
      'DROP FOREIGN KEY `fk_KhachThue_maChuTroTao`, ', ''),
    IF(EXISTS(SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE()
      AND table_name='KhachThue' AND index_name='ix_KhachThue_maChuTroTao'),
      'DROP INDEX `ix_KhachThue_maChuTroTao`, ', ''),
    'DROP COLUMN `maChuTroTao`')
  ELSE 'SELECT 1' END;
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
