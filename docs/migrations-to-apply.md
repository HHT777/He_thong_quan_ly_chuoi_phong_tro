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

## 030 — Mốc thu hồi phiên khách thuê

- Up: phong-tro-backend/migrations/030_tenant_session_cutoff.sql.
- Down: phong-tro-backend/migrations/rollback/030_tenant_session_cutoff.sql.
- Thêm TaiKhoan.phienHopLeTu kiểu DATETIME(3) NULL. Down giữ nguyên cột nếu có mốc thu hồi đã lưu.

Chạy từ thư mục gốc bằng PowerShell 5. Dùng đường dẫn rollback cho `$sql` nếu cần chạy down. Kiểm tra thông báo kết quả khi chạy down vì cột có mốc thu hồi được giữ lại.

```powershell
$sql = 'phong-tro-backend/migrations/030_tenant_session_cutoff.sql'
$tempScript = Join-Path ([System.IO.Path]::GetTempPath()) 'qlpt-migration-030.sh'
$script = @'
#!/bin/sh
set -eu
export MYSQL_PWD="$MYSQL_PASSWORD"
exec mysql -u "$MYSQL_USER" "$MYSQL_DATABASE" < /tmp/qlpt-migration-030.sql
'@
[System.IO.File]::WriteAllText($tempScript, ($script -replace "`r`n", "`n") + "`n", (New-Object System.Text.UTF8Encoding($false)))
docker compose cp $sql mysql:/tmp/qlpt-migration-030.sql
if ($LASTEXITCODE -ne 0) { throw 'Không chép được migration' }
docker compose cp $tempScript mysql:/tmp/qlpt-migration-030.sh
if ($LASTEXITCODE -ne 0) { throw 'Không chép được script' }
docker compose exec -T mysql sh /tmp/qlpt-migration-030.sh
if ($LASTEXITCODE -ne 0) { throw 'Migration thất bại' }
```

## 031 — Lịch sử đề nghị hủy trả phòng

Up: `phong-tro-backend/migrations/031_move_out_cancellation.sql`. Down: `phong-tro-backend/migrations/rollback/031_move_out_cancellation.sql`. Down giữ bảng nếu đã có đề nghị. D32 và D33 tiếp tục dùng cột của migration 030.

Chạy từ thư mục gốc bằng PowerShell 5. Chọn đường dẫn rollback cho `$sql` khi chạy down và đọc trạng thái trả về.

```powershell
$sql = 'phong-tro-backend/migrations/031_move_out_cancellation.sql'
$tempScript = Join-Path ([System.IO.Path]::GetTempPath()) 'qlpt-migration-031.sh'
$script = @'
#!/bin/sh
set -eu
export MYSQL_PWD="$MYSQL_PASSWORD"
exec mysql -u "$MYSQL_USER" "$MYSQL_DATABASE" < /tmp/qlpt-migration-031.sql
'@
[System.IO.File]::WriteAllText($tempScript, ($script -replace "`r`n", "`n") + "`n", (New-Object System.Text.UTF8Encoding($false)))
docker compose cp $sql mysql:/tmp/qlpt-migration-031.sql
if ($LASTEXITCODE -ne 0) { throw 'Không chép được migration' }
docker compose cp $tempScript mysql:/tmp/qlpt-migration-031.sh
if ($LASTEXITCODE -ne 0) { throw 'Không chép được script' }
docker compose exec -T mysql sh /tmp/qlpt-migration-031.sh
if ($LASTEXITCODE -ne 0) { throw 'Migration thất bại' }
```

## 032 — Phiên thanh toán MOCKPAY và nhật ký webhook

Up dùng `phong-tro-backend/migrations/032_payment_simulator.sql`. Down dùng `phong-tro-backend/migrations/rollback/032_payment_simulator.sql`. Down giữ schema nếu đã có phiên, sự kiện hoặc giao dịch trực tuyến. Nhật ký chấp nhận mã phiên chưa tồn tại để lưu kết quả từ chối webhook đã ký. Danh sách chủ trọ chỉ hiển thị sự kiện nối được với phiên trong phạm vi sở hữu.

Khi chạy down, tắt MOCKPAY và chờ các yêu cầu đang xử lý kết thúc trước khi kiểm tra dữ liệu và đổi schema.
Chạy từ thư mục gốc bằng PowerShell 5. Chọn đường dẫn rollback cho `$sql` khi chạy down và đọc trạng thái trả về.

```powershell
$sql = 'phong-tro-backend/migrations/032_payment_simulator.sql'
$tempScript = Join-Path ([System.IO.Path]::GetTempPath()) 'qlpt-migration-032.sh'
$script = @'
#!/bin/sh
set -eu
export MYSQL_PWD="$MYSQL_PASSWORD"
exec mysql -u "$MYSQL_USER" "$MYSQL_DATABASE" < /tmp/qlpt-migration-032.sql
'@
[System.IO.File]::WriteAllText($tempScript, ($script -replace "`r`n", "`n") + "`n", (New-Object System.Text.UTF8Encoding($false)))
docker compose cp $sql mysql:/tmp/qlpt-migration-032.sql
if ($LASTEXITCODE -ne 0) { throw 'Không chép được migration' }
docker compose cp $tempScript mysql:/tmp/qlpt-migration-032.sh
if ($LASTEXITCODE -ne 0) { throw 'Không chép được script' }
docker compose exec -T mysql sh /tmp/qlpt-migration-032.sh
if ($LASTEXITCODE -ne 0) { throw 'Migration thất bại' }
```
