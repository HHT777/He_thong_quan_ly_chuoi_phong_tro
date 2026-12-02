# Chạy hệ thống bằng Docker sau khi clone

Các lệnh dưới đây chạy từ thư mục gốc của repo, nơi có `docker-compose.yml`. Bản mặc định gồm MySQL, backend và frontend. Chỉ làm bước 7 nếu cần đọc ảnh công tơ bằng OCR.

## 1. Chuẩn bị máy

Cài Git và Docker Desktop, hoặc Docker Engine có Compose v2.17 trở lên. Mở Docker Desktop và chờ Docker khởi động. Lần build đầu cần Internet. Bạn không cần cài riêng Node.js, MySQL hoặc Python trên máy.

```powershell
git --version
docker compose version
docker info --format '{{.ServerVersion}}'
```

Nếu lệnh cuối báo không kết nối được Docker Engine, mở hoặc khởi động lại Docker rồi thử lại.

## 2. Clone repo và mở thư mục gốc

```powershell
git clone https://github.com/HHT777/He_thong_quan_ly_chuoi_phong_tro.git
cd He_thong_quan_ly_chuoi_phong_tro
```

Nếu đang thử trước khi PR Docker được merge, chuyển sang nhánh có bộ Docker:

```powershell
git switch --track origin/chore/docker-setup
```

Nếu đã clone repo từ trước, chạy `git fetch origin` trước khi chuyển nhánh. Kiểm tra thư mục hiện tại có `docker-compose.yml` và `.env.docker.example` rồi tiếp tục.

## 3. Tạo file cấu hình local

Nếu thư mục gốc chưa có `.env`, sao chép từ mẫu. Đây là `.env` ở gốc repo, dùng cho Docker Compose.

**Windows PowerShell**

```powershell
Copy-Item .env.docker.example .env
```

**macOS hoặc Linux**

```bash
cp .env.docker.example .env
```

Mở `.env` và điền `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD` và `JWT_SECRET` trước khi chạy Compose. Ba giá trị này để trống trong mẫu. Chọn hai mật khẩu riêng cho MySQL local và một chuỗi bí mật ngẫu nhiên dài cho JWT. Nếu đã có `.env`, chỉ bổ sung các biến còn thiếu. Giữ `.env` ngoài Git.

| Biến | Dùng để làm gì |
| --- | --- |
| `MYSQL_ROOT_PASSWORD` | Mật khẩu quản trị MySQL của Compose |
| `MYSQL_PASSWORD` | Mật khẩu tài khoản MySQL `phongtro` mà backend sử dụng |
| `JWT_SECRET`, `JWT_EXPIRE` | Khóa ký và thời hạn phiên đăng nhập |
| `MYSQL_HOST_PORT` | Cổng MySQL trên máy, mặc định `3318` |
| `BACKEND_HOST_PORT`, `FRONTEND_HOST_PORT`, `OCR_HOST_PORT` | Cổng mở trên máy, mặc định lần lượt `3001`, `4180`, `8000` |

Backend dùng schema `phongtro_dev` trong service Compose `mysql`. Đừng dùng cổng `3307` của DB dự án hoặc `3317` của DB test cho bản demo này.

## 4. Kiểm tra cấu hình và khởi động

```powershell
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
```

`config --quiet` không in gì khi cấu hình hợp lệ. Lần đầu, Compose tải image, build ứng dụng và chờ MySQL sẵn sàng. Backend nạp schema và dữ liệu demo từ `data2.md` nếu schema trống, sau đó bổ sung ảnh minh chứng mẫu. Khi giữ volume và khởi động lại, backend bỏ qua SQL seed. Khi cả ba service là `healthy`, chuyển sang bước 5.

## 5. Kiểm tra các địa chỉ

Mở các địa chỉ sau trên máy đang chạy Docker:

| Địa chỉ mặc định | Kết quả mong đợi |
| --- | --- |
| [Frontend](http://localhost:4180/) | Hiện trang đăng nhập |
| [Backend health](http://localhost:3001/health) | HTTP 200 |
| [Backend ready](http://localhost:3001/ready) | HTTP 200 và trạng thái database `up` |
| MySQL `127.0.0.1:3318` | Schema `phongtro_dev`, user `phongtro`, mật khẩu lấy từ `MYSQL_PASSWORD` nếu cần mở bằng MySQL client |

Nếu đã đổi cổng host trong `.env`, thay cổng tương ứng trong các địa chỉ trên.

## 6. Đăng nhập và dùng dữ liệu demo

Mở [frontend](http://localhost:4180/), nhập tên đăng nhập trong bảng và mật khẩu demo do người phụ trách dự án cung cấp riêng, rồi bấm **Đăng nhập**. Tên tài khoản lấy từ `data2.md`. Mật khẩu đăng nhập này khác với mật khẩu MySQL ở bước 3.

| Vai trò | Tên đăng nhập |
| --- | --- |
| Chủ trọ | `chutro` |
| Khách thuê | `0912000001` đến `0912000020` |

Để xem ảnh minh chứng mẫu, đăng nhập Chủ trọ, vào **Thanh toán**, mở một giao dịch có minh chứng và bấm **Xem ảnh minh chứng**. Ảnh có nhãn “DEMO / TEST ONLY”.

## 7. Bật OCR khi cần

```powershell
docker compose --profile ocr up -d --build
docker compose --profile ocr ps
docker compose --profile ocr logs -f ocr
```

OCR có image riêng và cần tải thêm thư viện ở lần build đầu. Sau khi service khởi động, mở [OCR health](http://localhost:8000/health). Dùng `Ctrl+C` để thoát màn hình theo dõi log. Nếu chỉ muốn tắt OCR, chạy `docker compose --profile ocr stop ocr`.

## 8. Dừng và mở lại, giữ dữ liệu

Dừng các service của project `phongtro`, kể cả OCR nếu đã bật:

```powershell
docker compose --profile ocr down
```

Mở lại ba service mặc định:

```powershell
docker compose up -d --wait
```

Thêm `--build` khi đã cập nhật mã và muốn build lại. Dùng lại bước 7 nếu cần mở OCR.

## 9. Đặt lại dữ liệu demo khi muốn bắt đầu từ đầu

Chỉ dùng khi có thể bỏ toàn bộ dữ liệu MySQL và ảnh upload của project **`phongtro`**. Kiểm tra project bằng `docker compose ls` trước. Lệnh `down -v` xóa hai volume của project này.

```powershell
docker compose --profile ocr down -v
docker compose up -d --build --wait
```

Lần chạy sau đó sẽ nạp bộ dữ liệu demo ban đầu.

## 10. Xử lý lỗi thường gặp

| Hiện tượng | Cách kiểm tra |
| --- | --- |
| Không tìm thấy cấu hình Compose | Quay về thư mục có `docker-compose.yml`. Nếu file chưa có, kiểm tra nhánh ở bước 2. |
| Compose báo thiếu biến | Kiểm tra tên file `.env` ở gốc và đối chiếu với mẫu ở bước 3. |
| Cổng bị chiếm | Đổi biến cổng host tương ứng trong `.env`, chạy lại bước 4 và dùng URL với cổng mới. |
| MySQL hoặc backend chưa healthy | Chạy `docker compose ps` và `docker compose logs --tail 100 mysql backend`. Nếu vừa sửa mật khẩu MySQL trong `.env`, volume cũ vẫn dùng mật khẩu đã tạo lần đầu. Dùng lại giá trị đúng hoặc đặt lại volume demo nếu dữ liệu có thể bỏ. |
| Seed dừng giữa chừng hoặc API báo `DB_SCHEMA_OUTDATED` | Đọc log backend. MySQL có thể đã tạo một phần schema nên backend sẽ bỏ qua seed ở lần sau. Nếu đây là volume demo có thể bỏ, làm bước 9. |
| OCR chưa phản hồi | Kiểm tra đã bật profile và xem log bằng `docker compose --profile ocr logs --tail 100 ocr`. |
| Script shell báo lỗi CRLF | Nếu có chỉnh file `.sh` trên Windows, lưu bằng LF theo `.gitattributes`. |
