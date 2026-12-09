SET @replacement_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.columns WHERE TABLE_SCHEMA=DATABASE()
    AND TABLE_NAME='GiaoDichThanhToan' AND COLUMN_NAME='maGiaoDichGoc'
), 'SELECT 1', 'ALTER TABLE `GiaoDichThanhToan`
  ADD COLUMN `maGiaoDichGoc` varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
  ADD UNIQUE INDEX `uq_GiaoDichThanhToan_goc` (`maGiaoDichGoc`),
  ADD CONSTRAINT `fk_GiaoDichThanhToan_goc` FOREIGN KEY (`maGiaoDichGoc`) REFERENCES `GiaoDichThanhToan` (`maGiaoDich`)');
PREPARE replacement_stmt FROM @replacement_sql;
EXECUTE replacement_stmt;
DEALLOCATE PREPARE replacement_stmt;
