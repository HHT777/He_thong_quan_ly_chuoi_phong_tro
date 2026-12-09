SET @replacement_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.columns WHERE TABLE_SCHEMA=DATABASE()
    AND TABLE_NAME='GiaoDichThanhToan' AND COLUMN_NAME='maGiaoDichGoc'
), 'ALTER TABLE `GiaoDichThanhToan` DROP FOREIGN KEY `fk_GiaoDichThanhToan_goc`,
  DROP INDEX `uq_GiaoDichThanhToan_goc`, DROP COLUMN `maGiaoDichGoc`', 'SELECT 1');
PREPARE replacement_stmt FROM @replacement_sql;
EXECUTE replacement_stmt;
DEALLOCATE PREPARE replacement_stmt;
