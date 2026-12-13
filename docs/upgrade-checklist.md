# Checklist nâng cấp và quay lui · Phiên bản Phase 9

Checklist dành cho người vận hành thực hiện trong cửa sổ đã duyệt. Lệnh bên dưới dùng **PowerShell 5** từ thư mục gốc của bản phát hành. Project nâng cấp và project demo có vòng đời, volume và cấu hình riêng. [Cấu hình ứng dụng](../docker-compose.yml) · [Chế độ demo](demo-mode.md)

## Chuẩn bị và sao lưu

- [ ] Ghi commit/image đang phục vụ, phiên bản đích, file Compose được dùng, port API, tên project và DB đích. Kiểm tra dịch vụ `mysql`, `backend`, `frontend` thuộc đúng project đã xác nhận. Nếu có file Compose tùy chỉnh, dùng cùng tập file trong tất cả lệnh.
- [ ] Xác nhận downtime, tạm dừng ghi của ứng dụng và tác vụ nền trước khi chụp snapshot. Giữ MySQL hoạt động để tạo backup nhất quán.
- [ ] Sao lưu MySQL bằng `mysqldump --single-transaction --no-tablespaces` với database đã xác nhận. Sao lưu volume upload của project, có thể dùng `docker compose -p $Project cp backend:/app/uploads $BackupDirectory` trước khi dừng container backend. Giữ bản cấu hình cục bộ bằng cơ chế lưu bí mật của đội vận hành.
- [ ] Kiểm file SQL và upload đầy đủ, ghi checksum bằng `Get-FileHash -Algorithm SHA256`, xác nhận khả năng phục hồi trên đích cô lập. Dùng công cụ ghi SQL nguyên byte, hoặc ghi bên trong MySQL container rồi dùng Compose `cp`. Chuyển hướng của PowerShell 5 có thể đổi mã hóa file SQL.
- [ ] Đối chiếu migration đã áp dụng và ghi nhận bằng chứng. Kiểm cấu hình cần thiết trong mẫu backend, Docker và demo tương ứng. Giữ chế độ mô phỏng tắt ở môi trường phục vụ người dùng thật. [Ghi chú cấu hình](release-notes.md#việc-chủ-hệ-thống-thực-hiện)

```powershell
$Project = Read-Host 'Tên project Compose đã xác nhận'
if ($Project -cnotmatch '^[a-z0-9][a-z0-9_-]*$' -or $Project -eq 'phongtro-demo') {
    throw 'Chọn project nâng cấp đã xác nhận.'
}
docker compose -p $Project ps
if ($LASTEXITCODE -ne 0) { throw 'Không đọc được project.' }
```

## Áp dụng và kiểm tra

- [ ] Nạp định nghĩa `Apply-Migration` từ [hướng dẫn migration](migrations-to-apply.md#hàm-chung-cho-powershell-5). Chạy từng migration còn thiếu theo thứ tự trong bảng bên dưới. Dừng ở SQL lỗi, cảnh báo trùng hoặc kết quả khác dự kiến. Kiểm lại unique/FK/CHECK sau mỗi bước. Chuỗi này chốt tại 033.

| Thứ tự | Tham số `-Rel` của `Apply-Migration -Project $Project` |
|---|---|
| 025 | `025_payment_receipt_unique.sql` |
| 026 | `026_payment_replacement.sql` |
| 027 | `027_payment_surplus.sql` |
| 028 | `028_account_lock_task.sql` |
| 029 | `029_supplier_costs_and_period_locks.sql` |
| 030 | `030_tenant_session_cutoff.sql` |
| 031 | `031_move_out_cancellation.sql` |
| 032 | `032_payment_simulator.sql` |
| 033 | `033_customer_draft_owner.sql` |

- [ ] Build và khởi động lại hai service ứng dụng trong project đã chọn, sau khi DB đã sẵn sàng. Dùng port API của project, mặc định 3001 theo Compose mẫu. Kiểm HTTP 200 và `success=true` tại `/ready`, rồi kiểm log khởi động qua project tường minh. [Endpoint readiness](../phong-tro-backend/src/app.js)

```powershell
docker compose -p $Project up -d --build --no-deps backend frontend
if ($LASTEXITCODE -ne 0) { throw 'Build hoặc khởi động thất bại.' }
$BackendPort = [int](Read-Host 'Cổng API host đã xác nhận')
$ready = Invoke-RestMethod -Uri "http://127.0.0.1:$BackendPort/ready"
if ($ready.success -ne $true) { throw 'API chưa sẵn sàng.' }
```

- [ ] **1 · Đăng nhập và phạm vi.** Chủ trọ nhìn thấy căn/phòng đã xác nhận thuộc quyền và không xem được mã của chủ khác trong bộ fixture. Khách chỉ thấy trang theo vai trò. [Ma trận quyền](AUTHZ_MATRIX.md)
- [ ] **2 · Phiếu, thu và nợ.** Trên một phiếu fixture đã gửi, ghi một khoản thu, thấy đúng một biên nhận và kiểm đẳng thức đối soát. [Vòng đời thanh toán](payment-lifecycle.md)
- [ ] **3 · Cọc và quyết toán.** Dùng cọc fixture chờ nhận, xác nhận rồi hoàn. Xác nhận lại trả 409 và giữ số hoàn. Thử một ca quyết toán có khấu trừ/hoàn đúng theo biên bản. [Kiểm cọc](deposit-lifecycle.md) · [Quyết toán](moveout-lifecycle.md)
- [ ] **4 · Báo cáo.** So báo cáo dòng tiền, phải trả NCC và biên điện/nước theo một căn/kỳ có số chuẩn. [Bảng demo 3A](demo-scenarios.md#số-đối-chiếu-căn-demo--điện-nước-3a)
- [ ] **5 · Trả phòng và thông báo.** Mở một ca đã duyệt, kiểm quyền thao tác khi phòng sẵn sàng và mở thông báo liên quan. Nếu dùng fixture đã thanh lý, kiểm tác vụ khóa tài khoản. [Các mã TP, TK và TB](demo-scenarios.md)
- [ ] Ghi kết quả, đối chiếu audit và lỗi còn lại, rồi mở lại ghi. Dùng staging cho kiểm tra thử có ghi dữ liệu hoặc có tiền fixture.

## Quay lui

- [ ] Nếu bước nâng cấp lỗi, chặn tiếp nhận ghi mới, lưu log và xác định ứng dụng mới đã nhận dữ liệu nào. Lưu snapshot sau sự cố để đối chiếu.
- [ ] Chuẩn bị commit/image cũ đã ghi, kiểm khả năng đọc schema hiện tại. Nếu dùng script down, chạy theo thứ tự đảo và đọc thông báo. Các script có thể giữ schema khi đã có dữ liệu, ví dụ 033 giữ cột chủ tạo. Không coi exit 0 là xác nhận đã quay lui schema.
- [ ] Khôi phục backup MySQL và upload trên đích đã xác nhận khi cần quay về đúng trạng thái trước nâng cấp. Khi đã nhận ghi mới, xác định cách bảo toàn và đối soát dữ liệu phát sinh trước khi cho phép phục hồi đè hoặc mở lại ghi.
- [ ] Khởi động ứng dụng cũ với đúng project, kiểm `/ready`, quyền đăng nhập và các đối soát trước khi mở phục vụ. Lưu checksum backup, mốc phục hồi và kết quả vào nhật ký vận hành.
