-- Report duplicate references before attempting any index change.
SELECT `maGiaoDichThanhToan`, COUNT(*) AS duplicate_count
FROM `KhoanThu`
WHERE `maGiaoDichThanhToan` IS NOT NULL
GROUP BY `maGiaoDichThanhToan`
HAVING COUNT(*) > 1;

-- An existing single-column unique index already satisfies the invariant.
SET @receipt_unique_exists = EXISTS (
  SELECT 1
  FROM information_schema.statistics
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'KhoanThu' AND NON_UNIQUE = 0
  GROUP BY INDEX_NAME
  HAVING COUNT(*) = 1
    AND MAX(COLUMN_NAME) = 'maGiaoDichThanhToan'
    AND COUNT(SUB_PART) = 0
);

-- MySQL rejects the ALTER if duplicate data exists. Leave all rows intact.
SET @receipt_unique_sql = IF(@receipt_unique_exists,
  'SELECT ''KhoanThu already has a unique transaction index'' AS migration_status',
  'ALTER TABLE `KhoanThu` ADD UNIQUE INDEX `uq_KhoanThu_payment_phase1` (`maGiaoDichThanhToan`)');
PREPARE receipt_unique_stmt FROM @receipt_unique_sql;
EXECUTE receipt_unique_stmt;
DEALLOCATE PREPARE receipt_unique_stmt;
