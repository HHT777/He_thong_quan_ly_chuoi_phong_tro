# KT-12 — migration019: trạng thái hủy sự cố

Chỉ mở CHECK `ck_SuCo_1` thêm `DA_HUY`. Không thêm bảng, cột hoặc index; nguồn schema vẫn39 bảng. `daXoa` tiếp tục dành cho soft-delete của Chủ trọ; khách hủy giữ `daXoa=false`, trạng thái `DA_HUY` và audit.

## Trạng thái kiểm chứng và quyền áp dụng

Migration/rollback đã có kiểm tĩnh trong `schema-contract.test.js`; integration KT-12 có ca áp2 lần, rollback khi chưa có hủy, áp lại, CHECK từ chối giá trị ngoài miền và rollback bị chặn khi còn `DA_HUY`.

**Chưa kiểm động trên DB:** lần chạy qua runner bị từ chối ngay bước mở kết nối guard với `ER_HOST_NOT_PRIVILEGED: Host 'localhost' is not allowed to connect to this MariaDB server`. Không tạo/xóa DB, không áp migration. Không tự chạy lại hoặc đổi quyền tài khoản.

**Không chạy migration lên DB dev/thật trong lượt này.** Việc áp dev chờ chủ dự án duyệt riêng sau khi có kết quả test và Export dự phòng. Không dùng hướng dẫn này như bằng chứng đã áp trên bất kỳ DB nào. Không dùng lệnh promote/seed/sync để thay migration.

## Kiểm tra trước — người dùng tự chạy sau khi được duyệt

Dừng backend, Export toàn DB và kiểm đúng tên DB trong phpMyAdmin. Các câu dưới đây chỉ đọc:

```sql
SELECT DATABASE() AS selected_database, VERSION() AS engine_version;
SELECT COUNT(*) AS base_tables
FROM information_schema.tables
WHERE table_schema=DATABASE() AND table_type='BASE TABLE';
SELECT constraint_name, check_clause
FROM information_schema.check_constraints
WHERE constraint_schema=DATABASE() AND constraint_name='ck_SuCo_1';
SELECT trangThai, COUNT(*) AS records
FROM SuCo GROUP BY trangThai;
```

Đối chiếu39 bảng và chỉ các trạng thái hợp lệ. Không tiếp tục nếu chọn nhầm DB, thiếu CHECK, có trạng thái bất thường hoặc chưa có backup. Nguồn model mới cần đi cùng migration; nếu chưa áp CHECK, thao tác hủy sẽ bị DB từ chối, không được bật nghiệm thu hủy trên dev.

## Áp dụng — lệnh đề xuất, CHƯA CHẠY

Trong phpMyAdmin của **đúng DB được người dùng duyệt**, import `phong-tro-backend/migrations/019_incident_cancel_status.sql`.

Hoặc PowerShell từ repo root, thay hai placeholder trước khi chạy; mật khẩu được hỏi tương tác, không ghi trong lệnh/log:

```powershell
$kt12Database = 'TEN_DB_DEV_DA_DUOC_DUYET'
$kt12User = 'TAI_KHOAN_DA_DUOC_DUYET'
mysql.exe --host=127.0.0.1 --port=3306 "--user=$kt12User" --password "--database=$kt12Database" "--execute=SOURCE C:/projects/He_thong_quan_ly_chuoi_phong_tro/phong-tro-backend/migrations/019_incident_cancel_status.sql"
```

Script kiểm INFORMATION_SCHEMA và bỏ qua nếu CHECK đã có `DA_HUY`; khi cần, thay CHECK trong một ALTER, phân biệt cú pháp DROP CONSTRAINT/DROP CHECK theo engine. Không thay bản ghi nghiệp vụ. Sau áp chạy lại các SELECT trước; CHECK phải có đủ bốn trạng thái, số bảng và số bản ghi từng trạng thái không đổi. Khởi động backend phù hợp phiên bản mã và kiểm luồng bằng tài khoản test, không tạo dữ liệu thật chỉ để thử constraint.

## Hoàn tác — không được mất lịch sử hủy

Kiểm tra chỉ đọc trước, kết quả bắt buộc0:

```sql
SELECT COUNT(*) AS cancelled_records FROM SuCo WHERE trangThai='DA_HUY';
```

Nếu còn bất kỳ dòng `DA_HUY`: **DỪNG**. Không tự đổi trạng thái, không xóa, không dùng `daXoa` để lách CHECK. Giữ phiên bản mới hoặc trình chủ dự án một kế hoạch chuyển đổi lịch sử riêng.

Nếu không còn `DA_HUY`, dừng backend/Export rồi import `migrations/rollback/019_incident_cancel_status.sql`, hoặc dùng lệnh SOURCE ở trên với đường dẫn `/migrations/rollback/019_incident_cancel_status.sql`. Script thay CHECK cũ trong một ALTER có kiểm dữ liệu; dữ liệu hủy còn lại phải khiến ALTER lỗi. Hành vi này vẫn cần kiểm integration trước khi sử dụng trên dev. Không coi lỗi rollback là cho phép bỏ CHECK hoặc tắt kiểm ràng buộc. Sau hoàn tác đọc lại CHECK và bảng trạng thái; dùng mã tương thích trước migration.

## Tái kiểm tự động

Chỉ dùng runner hiện có với DB disposable `ql_phong_tro_tmp_kt01_ci`, host127.0.0.1/cổng3306, allowlist/cờ disposable chính xác, DB chưa tồn tại; runner tự tạo/dọn. Test: `kt12-tenant-incidents.integration.test.js`. Không trỏ runner vào DB dev, `ql_phong_tro_test`, `phong_tro` hoặc `phong_tro_copy_ci`. Mọi upload test ở OS-temp; canary uploads thật trước/sau phải đúng2 file và SHA-256 `25311f4d7139c52dc9d5480ed7416eb98afeac414a3f095a86afc15d41cb8864`.
