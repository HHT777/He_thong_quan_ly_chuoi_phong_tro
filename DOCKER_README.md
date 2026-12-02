# Chạy bản demo bằng Docker Compose

## Yêu cầu

Cài Git, Docker Desktop hoặc Docker Engine với Compose v2.17 trở lên, và bật Docker. Lần build đầu cần mạng để tải image và thư viện.

```powershell
git clone https://github.com/HHT777/He_thong_quan_ly_chuoi_phong_tro.git
cd He_thong_quan_ly_chuoi_phong_tro
Copy-Item .env.docker.example .env
docker compose config --quiet
docker compose up -d --build --wait
```

Trên macOS/Linux, dùng `cp .env.docker.example .env`. Nếu đã có `.env` ở gốc, giữ file đó và điền các biến theo mẫu. Mật khẩu trong mẫu chỉ dùng local. Chọn mật khẩu riêng và JWT secret ngẫu nhiên trong `.env` nếu chia sẻ môi trường. Giữ file này ngoài Git.

| Dịch vụ | Địa chỉ mặc định |
| --- | --- |
| Frontend | http://localhost:4180 |
| Backend | http://localhost:3001/health và http://localhost:3001/ready |
| MySQL | `127.0.0.1:3318`, schema `phongtro_dev` |
| OCR, nếu bật | http://localhost:8000/health |

Frontend chuyển tiếp `/api` tới backend qua mạng Compose. Khi không bật OCR, các chức năng khác vẫn chạy. Để thêm OCR:

```powershell
docker compose --profile ocr up -d --build
```

## Đăng nhập demo

Theo `data2.md`, tài khoản Chủ trọ là `chutro`. Tài khoản Khách thuê là `0912000001` đến `0912000020`. Mật khẩu demo của cả hai vai trò là `Demo@123`.

Backend nạp schema và dữ liệu từ `data2.md` khi MySQL của Compose trống. Khi khởi động lại với volume hiện có, backend bỏ qua SQL seed. Ảnh minh chứng demo có nhãn “DEMO / TEST ONLY” và được bổ sung vào kho upload nếu thiếu.

## Dừng hoặc đặt lại

```powershell
docker compose --profile ocr down
```

Lệnh trên giữ dữ liệu. Khi chủ động muốn xóa dữ liệu demo và ảnh upload của **project `phongtro`** để chạy lại từ đầu, dùng `docker compose --profile ocr down -v`. Kiểm tra project trước khi chạy vì thao tác này xóa volume.

## Xử lý lỗi

- **Cổng bị chiếm.** Đổi cổng host qua `MYSQL_HOST_PORT`, `BACKEND_HOST_PORT`, `FRONTEND_HOST_PORT` hoặc `OCR_HOST_PORT` trong `.env`. Dành riêng cổng 3307 và 3317 cho DB dự án và DB test.
- **MySQL chưa healthy.** Xem `docker compose ps` và `docker compose logs mysql backend`. Nếu đã tạo volume, thay mật khẩu trong `.env` không đổi mật khẩu bên trong MySQL. Dùng lại thông tin đúng hoặc chủ động đặt lại volume demo.
- **Seed bị gián đoạn.** DDL MySQL có thể để lại schema một phần. Backend không nạp đè schema đã có. Với volume demo có thể bỏ, đặt lại như hướng dẫn trên.
- **CRLF/LF.** Các file `.sh` dùng LF theo `.gitattributes`. Nếu chỉnh script shell trên Windows, lưu bằng LF.

Compose này chỉ dành cho bản demo local. Backend dùng host nội bộ `mysql` và schema `phongtro_dev`. Không trỏ nó vào DB dự án hoặc DB test đang dùng.
