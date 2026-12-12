# Migration cần áp dụng

| Mã | Up trong `phong-tro-backend/migrations` | Down trong `phong-tro-backend/migrations/rollback` | Bảng, cột hoặc ràng buộc | Đã áp dụng trên DEV |
|---|---|---|---|---|
| 025 | `025_payment_receipt_unique.sql` | `025_payment_receipt_unique.sql` | Unique `KhoanThu.maGiaoDichThanhToan` | |
| 026 | `026_payment_replacement.sql` | `026_payment_replacement.sql` | `GiaoDichThanhToan.maGiaoDichGoc`, unique và FK tự tham chiếu | |
| 027 | `027_payment_surplus.sql` | `027_payment_surplus.sql` | `TienThuaThanhToan`, kiểm tra số tiền áp dụng ở `GiaoDichThanhToan` | |
| 028 | `028_account_lock_task.sql` | `028_account_lock_task.sql` | `TacVuKhoaTaiKhoan` và FK đến tài khoản, biên bản | |
| 029 | `029_supplier_costs_and_period_locks.sql` | `029_supplier_costs_and_period_locks.sql` | `ChiPhiNhaCungCap`, `KhoaKy`, `KhoanChi.thayTheBoi` | |
| 030 | `030_tenant_session_cutoff.sql` | `030_tenant_session_cutoff.sql` | `TaiKhoan.phienHopLeTu` | |
| 031 | `031_move_out_cancellation.sql` | `031_move_out_cancellation.sql` | `DeNghiHuyTraPhong` và unique đề nghị mở | |
| 032 | `032_payment_simulator.sql` | `032_payment_simulator.sql` | `PhienThanhToan`, `SuKienWebhook`, CHECK số tiền và thời điểm xác nhận trên `GiaoDichThanhToan` | |
| 033 | `033_customer_draft_owner.sql` | `033_customer_draft_owner.sql` | `KhachThue.maChuTroTao` nullable, chỉ mục và FK đến `ChuTro.maChuTro` | |

## Hàm chung cho PowerShell 5

Chạy từ thư mục gốc với tên project MySQL đã xác nhận. `Rel` là tên file trong hai thư mục trên, thêm `rollback/` khi cần down. Dùng mô tả từng lần down ở các mục bên dưới để đọc trạng thái giữ schema.

```powershell
function Apply-Migration {
    param(
        [Parameter(Mandatory = $true)][string] $Rel,
        [Parameter(Mandatory = $true)][string] $Project
    )
    if ($Rel -cnotmatch '^(rollback/)?0(?:2[5-9]|3[0-3])_[a-z0-9_]+\.sql$' -or
        $Project -cnotmatch '^[a-z0-9][a-z0-9_-]*$') {
        throw 'Chọn tên migration 025–033 và project MySQL tường minh.'
    }
    $sql = (Resolve-Path -LiteralPath (Join-Path 'phong-tro-backend/migrations' $Rel)).Path
    $stem = 'qlpt-migration-' + [Guid]::NewGuid().ToString('N')
    $local = Join-Path ([IO.Path]::GetTempPath()) ($stem + '.sh')
    $script = @'
#!/bin/sh
set -eu
export MYSQL_PWD="$MYSQL_PASSWORD"
exec mysql -u "$MYSQL_USER" "$MYSQL_DATABASE" < "$1"
'@
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    [IO.File]::WriteAllText($local, ($script -replace [char]13, '') + [char]10, $utf8)
    try {
        docker compose -p $Project cp $sql "mysql:/tmp/$stem.sql"
        if ($LASTEXITCODE -ne 0) { throw 'Không chép được migration.' }
        docker compose -p $Project cp $local "mysql:/tmp/$stem.sh"
        if ($LASTEXITCODE -ne 0) { throw 'Không chép được script.' }
        docker compose -p $Project exec -T mysql sh "/tmp/$stem.sh" "/tmp/$stem.sql"
        if ($LASTEXITCODE -ne 0) { throw 'Migration thất bại.' }
    } finally {
        Remove-Item -LiteralPath $local -ErrorAction SilentlyContinue
    }
}
```

## 033 — Chủ trọ tạo hồ sơ khách

- Up thêm cột nullable, chỉ mục và FK. Hồ sơ có sẵn giữ NULL.
- Down lùi cả cột, chỉ mục và FK khi mọi giá trị chủ tạo đều NULL. Khi có dữ liệu chủ tạo, giữ schema và trả trạng thái chặn rollback.
- Sau backup và khi bạn quyết định áp dụng, dùng hàm PowerShell 5 ở trên từ repo gốc. Truyền đúng tên project bạn đã xác nhận.

```powershell
Apply-Migration -Project $project -Rel '033_customer_draft_owner.sql'
# Dùng đường dẫn sau khi cần rollback và đã kiểm dữ liệu chủ tạo.
# Apply-Migration -Project $project -Rel 'rollback/033_customer_draft_owner.sql'
```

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
