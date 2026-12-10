# Migration cần áp dụng

## 029 — Chi phí nhà cung cấp và khóa kỳ

- Up `phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql`.
- Down `phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql`. Giữ schema nếu đã có chi phí NCC hoặc trạng thái khóa kỳ.
- Tạo `ChiPhiNhaCungCap`, `KhoaKy` và thêm `KhoanChi.thayTheBoi` cùng khóa ngoại.

Chạy từ thư mục gốc bằng PowerShell 5. Dùng đường dẫn rollback cho `$sql` nếu cần chạy down. Kiểm tra thông báo kết quả khi chạy down vì bảng có dữ liệu được giữ lại.

```powershell
$sql = 'phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql'
$tempScript = Join-Path ([System.IO.Path]::GetTempPath()) 'qlpt-migration-029.sh'
$script = @'
#!/bin/sh
set -eu
export MYSQL_PWD="$MYSQL_PASSWORD"
exec mysql -u "$MYSQL_USER" "$MYSQL_DATABASE" < /tmp/qlpt-migration-029.sql
'@
[System.IO.File]::WriteAllText($tempScript, ($script -replace "`r`n", "`n") + "`n", (New-Object System.Text.UTF8Encoding($false)))
docker compose cp $sql mysql:/tmp/qlpt-migration-029.sql
if ($LASTEXITCODE -ne 0) { throw 'Không chép được migration' }
docker compose cp $tempScript mysql:/tmp/qlpt-migration-029.sh
if ($LASTEXITCODE -ne 0) { throw 'Không chép được script' }
docker compose exec -T mysql sh /tmp/qlpt-migration-029.sh
if ($LASTEXITCODE -ne 0) { throw 'Migration thất bại' }
```
