-- Refuse to remove the surplus ledger when it contains business records.
SET @surplus_exists = EXISTS (
  SELECT 1 FROM information_schema.tables WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='TienThuaThanhToan'
);
SET @surplus_count = 0;
SET @count_surplus_sql = IF(@surplus_exists, 'SELECT COUNT(*) INTO @surplus_count FROM `TienThuaThanhToan`', 'SELECT 1');
PREPARE count_surplus_stmt FROM @count_surplus_sql;
EXECUTE count_surplus_stmt;
DEALLOCATE PREPARE count_surplus_stmt;
SELECT @surplus_count AS surplus_records_to_preserve;

SET @zero_rollback_sql = CASE
  WHEN @surplus_count > 0 THEN 'SELECT ''Rollback blocked: surplus records exist'' AS migration_status'
  WHEN EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE CONSTRAINT_SCHEMA=DATABASE()
    AND TABLE_NAME='GiaoDichThanhToan' AND CONSTRAINT_NAME='ck_GiaoDichThanhToan_applied') THEN
    'ALTER TABLE `GiaoDichThanhToan` DROP CHECK `ck_GiaoDichThanhToan_applied`,
      ADD CONSTRAINT `ck_GiaoDichThanhToan_3` CHECK (`trangThaiXacNhan` NOT IN (''DA_XAC_NHAN'',''DA_HUY'') OR
        (`soTien` IS NOT NULL AND `soTien` > 0 AND `thoiDiemXacNhan` IS NOT NULL))'
  ELSE 'SELECT 1'
END;
PREPARE zero_rollback_stmt FROM @zero_rollback_sql;
EXECUTE zero_rollback_stmt;
DEALLOCATE PREPARE zero_rollback_stmt;
SET @drop_surplus_sql = IF(@surplus_exists AND @surplus_count = 0, 'DROP TABLE `TienThuaThanhToan`', 'SELECT 1');
PREPARE drop_surplus_stmt FROM @drop_surplus_sql;
EXECUTE drop_surplus_stmt;
DEALLOCATE PREPARE drop_surplus_stmt;
