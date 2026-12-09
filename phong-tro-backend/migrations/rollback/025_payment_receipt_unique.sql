-- Preserve seed and legacy indexes. Drop only the index introduced by 025.
-- An independent index keeps the foreign key valid on schemas where 025 added the unique index.
SET @receipt_phase1_exists = EXISTS (
  SELECT 1 FROM information_schema.statistics
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'KhoanThu'
    AND INDEX_NAME = 'uq_KhoanThu_payment_phase1'
);
SET @receipt_support_exists = EXISTS (
  SELECT 1 FROM information_schema.statistics
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'KhoanThu'
    AND INDEX_NAME <> 'uq_KhoanThu_payment_phase1'
    AND SEQ_IN_INDEX = 1 AND COLUMN_NAME = 'maGiaoDichThanhToan' AND SUB_PART IS NULL
);
SET @receipt_reference_fk_exists = EXISTS (
  SELECT 1 FROM information_schema.key_column_usage
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'KhoanThu'
    AND COLUMN_NAME = 'maGiaoDichThanhToan' AND REFERENCED_TABLE_NAME IS NOT NULL
);
SET @receipt_rollback_sql = CASE
  WHEN NOT @receipt_phase1_exists THEN 'SELECT 1'
  WHEN @receipt_support_exists OR NOT @receipt_reference_fk_exists THEN 'ALTER TABLE `KhoanThu` DROP INDEX `uq_KhoanThu_payment_phase1`'
  ELSE 'ALTER TABLE `KhoanThu` ADD INDEX `ix_KhoanThu_payment_reference` (`maGiaoDichThanhToan`), DROP INDEX `uq_KhoanThu_payment_phase1`'
END;
PREPARE receipt_rollback_stmt FROM @receipt_rollback_sql;
EXECUTE receipt_rollback_stmt;
DEALLOCATE PREPARE receipt_rollback_stmt;
