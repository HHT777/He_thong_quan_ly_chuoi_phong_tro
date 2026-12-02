# MySQL test cho FIX-01–05

**BLOCKED.** Runner trả `Missing required integration-test variable: TEST_DB_NAME`. Kiểm tra TCP ban đầu tới `127.0.0.1:3307` trả `ECONNREFUSED`, đợt thử lại 5 lần cách nhau 10 giây hết thời gian chờ. Cổng 3306 phản hồi TCP, được mô tả là MariaDB của môi trường phát triển trong AGENTS. Kiểm tra không thấy MySQL test service đang chạy hoặc file Docker Compose trong repository. `.env.example` dùng để chạy ứng dụng; cấu hình fixture nằm ở `phong-tro-backend/test.env.template`.

## Cấu hình trên máy thành viên

Nếu máy có container MySQL 8.0.46 của dự án, chạy `docker start qlpt-mysql8` từ máy chủ Docker và xác nhận cổng công bố là TCP 3307 trên loopback. Với cài mới, dùng instance MySQL 8 chỉ cho test và cấp người dùng test quyền trên đúng database test đã được duyệt. Runner tự tạo, import phần schema và fixture trong `data2.md`, thay mật khẩu fixture từ môi trường, chạy kiểm tra bất biến rồi dọn database test. Chỉ chạy khi quyền reset dành riêng cho đích đó đã được xác nhận.

```powershell
cd phong-tro-backend
$env:TEST_DB_HOST = '127.0.0.1'
$env:TEST_DB_PORT = '3307'
$env:TEST_DB_NAME = 'qlpt_authz_test'
$env:TEST_DB_ALLOWED_NAME = $env:TEST_DB_NAME
Test-NetConnection $env:TEST_DB_HOST -Port $env:TEST_DB_PORT
```

Nạp `TEST_DB_USER`, `TEST_DB_PASSWORD`, `TEST_LANDLORD_USERNAME`, `TEST_LANDLORD_PASSWORD`, `TEST_TENANT_USERNAME`, `TEST_TENANT_PASSWORD`, `TEST_OTHER_TENANT_USERNAME`, `TEST_OTHER_TENANT_PASSWORD` và `TEST_NEW_ACCOUNT_PASSWORD` từ cấu hình kiểm thử cục bộ theo `test.env.template`. Các username fixture phải khác nhau. `TEST_PORT` đặt cổng HTTP test nếu cần. Để kiểm tra migrations trên cùng đích test được duyệt, chạy verifier riêng, tuần tự với suite integration.

```powershell
$env:MIGRATION_TEST_DB_NAME = $env:TEST_DB_NAME
npm run verify:mysql8
npm run test:integration
```

FIX-05 dùng schema sẵn có. Sau khi MySQL integration đạt, chạy ứng dụng với dữ liệu test riêng và dùng trình duyệt kiểm tra upload, mở ảnh, lỗi tệp mất, nhiều menu, xác nhận và hủy. Dữ liệu demo đang dùng cần được kiểm chứng riêng bởi người quản trị môi trường demo.
