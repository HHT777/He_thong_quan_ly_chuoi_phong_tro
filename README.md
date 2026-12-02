# Quản lý chuỗi phòng trọ ISK19

Ứng dụng gồm frontend Vite trong [`phong-tro-frontend/`](phong-tro-frontend/), API Express/MySQL trong [`phong-tro-backend/`](phong-tro-backend/) và dịch vụ OCR FastAPI cùng hai model trong [`phong-tro-ocr/`](phong-tro-ocr/). Lệnh `npm start` của backend tự chuẩn bị môi trường Python và khởi động OCR; xem [`docs/OCR_SETUP.md`](docs/OCR_SETUP.md).

## Chạy lần đầu sau khi clone

Muốn chạy bản demo bằng Docker Compose, xem [hướng dẫn Docker](DOCKER_README.md).
Docker tự nạp dữ liệu demo vào MySQL local riêng; OCR được bật khi cần.
Phần bên dưới dùng cho cài đặt trực tiếp trên máy.

### 1. Chuẩn bị

- Cài Git, Node.js 20+, MySQL 8.0.16+ và Python 3. Lần chạy đầu cần Internet để `npm ci` và backend cài thư viện OCR.
- Lấy **bản export database tương thích với phiên bản mã này** và tài khoản đăng nhập thử từ người quản lý dự án. Repo không kèm database đang sử dụng; chỉ clone mã nguồn thì chưa có dữ liệu để đăng nhập. Tạo database **trên máy của bạn** và import bản export đó bằng công cụ MySQL/phpMyAdmin. Kiểm tra tên database trong bản export (nếu có lệnh `CREATE DATABASE` hoặc `USE`) để `.env` trỏ đúng tên. Không import đè database đang có dữ liệu.
- [`data2.md`](data2.md) là schema/dữ liệu demo gốc, không thay thế bản export database hiện hành; backend còn cần các thay đổi trong `phong-tro-backend/migrations/`. Không chạy seed, migration hoặc đồng bộ schema lên database dùng chung chỉ để thử ứng dụng.

### 2. Clone và cấu hình backend

```powershell
git clone https://github.com/HHT777/He_thong_quan_ly_chuoi_phong_tro.git
cd He_thong_quan_ly_chuoi_phong_tro
cd phong-tro-backend
Copy-Item .env.example .env
npm ci
```

Mở `phong-tro-backend/.env`, điền `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` theo database vừa import và thay `JWT_SECRET` bằng một chuỗi ngẫu nhiên dài của riêng bạn. Không commit `.env` hoặc chia sẻ mật khẩu. `PORT=3001` và `OCR_BASE_URL=http://127.0.0.1:8000` là giá trị mặc định phù hợp với cấu hình frontend. Nếu đổi cổng API, cần cập nhật proxy trong `phong-tro-frontend/vite.config.js`.

Trên macOS/Linux, thay lệnh sao chép bằng `cp .env.example .env`.

### 3. Khởi động và kiểm tra

Giữ terminal backend mở:

```powershell
npm start
```

Backend chạy tại `http://localhost:3001`. Lệnh này tự khởi động OCR tại cổng 8000 và tạo môi trường Python trong `phong-tro-ocr/.venv` nếu cần; lần đầu có thể mất vài phút. Mở `http://localhost:3001/health` để kiểm tra API và `http://localhost:3001/ready` để kiểm tra kết nối database. Nếu giao diện báo `DB_SCHEMA_OUTDATED`, database import chưa khớp phiên bản mã; xem [`docs/DB_SETUP.md`](docs/DB_SETUP.md), không tự sửa database dùng chung.

Mở **terminal thứ hai** tại thư mục gốc repo:

```powershell
cd phong-tro-frontend
npm ci
npm run dev
```

Mở `http://localhost:4173` và đăng nhập bằng tài khoản có trong database đã import. Tài khoản Chủ trọ và Khách thuê sẽ thấy các màn hình theo quyền của mình. Frontend gửi `/api` qua proxy đến backend cổng 3001; cần giữ cả hai terminal mở khi sử dụng. Dùng `Ctrl+C` trong từng terminal để dừng.

### Kiểm tra khi không vào được ứng dụng

| Hiện tượng | Kiểm tra |
| --- | --- |
| `npm start` báo không kết nối MySQL | MySQL đang chạy; `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` trong `.env` đúng với database trên máy. |
| API trả `DB_SCHEMA_OUTDATED` | Bản export chưa có đủ bảng/cột cho phiên bản mã; lấy bản tương thích từ nhóm. |
| Frontend mở được nhưng không tải dữ liệu | Backend còn chạy ở cổng 3001; kiểm tra `/health`, `/ready` và proxy trong `vite.config.js`. |
| OCR không khởi động | Kiểm tra Python 3, kết nối Internet lần đầu và hướng dẫn tại [`docs/OCR_SETUP.md`](docs/OCR_SETUP.md). |

## Tài liệu thêm

- Cấu trúc và dữ liệu demo gốc: [`data2.md`](data2.md). Quyền truy cập route: [`docs/AUTHZ_MATRIX.md`](docs/AUTHZ_MATRIX.md).
- Chi tiết cách chạy frontend: [`phong-tro-frontend/README.md`](phong-tro-frontend/README.md). Backend và kiểm thử: [`phong-tro-backend/README.md`](phong-tro-backend/README.md).
- Báo cáo cuối kỳ: [`REPORT_FINAL/`](REPORT_FINAL/).

Frontend đang dùng `index.html` và `src/main.js` với router SPA; bộ trang tĩnh `pages/`, `assets/`, `components/` của nguyên mẫu đã được bỏ. URL cũ dạng `/pages/*.html` cần chuyển sang route `/#/...` tương ứng.

Các báo cáo triển khai và tài liệu nguyên mẫu đã cũ vẫn xem được trong lịch sử Git. Bản tổng kết 7 giai đoạn được giữ ở [`docs/archive/audit_1_7.md`](docs/archive/audit_1_7.md) để truy vết, không dùng làm trạng thái hiện tại.
