# Chế độ demo

`docker-compose.demo.yml` là cấu hình độc lập. Project `phongtro-demo` có các service `demo-mysql`, `demo-api`, `demo-web` và mạng `demo-net`. Database `phongtro_demo`, volume `phongtro_demo_mysql-data` và `phongtro_demo_uploads` dành riêng cho project này. MySQL, API và web bind IP loopback, mặc định lần lượt ở 3319, 3002 và 4181.

| Nhóm | Biến |
|---|---|
| Chế độ | `APP_PROFILE`, `DEMO_RESET_ON_START` |
| Kết nối cơ sở dữ liệu | `DEMO_DB_NAME`, `DEMO_MYSQL_PASSWORD`, `DEMO_MYSQL_ROOT_PASSWORD` |
| Tài khoản | `DEMO_ACCOUNT_PASSWORD`, `DEMO_JWT_SECRET` |
| Mô phỏng | `PAYMENT_SIMULATOR_ENABLED`, `PAYMENT_WEBHOOK_SECRET`, `PAYMENT_WEBHOOK_TRUSTED_PROXY` |
| Cổng | `DEMO_MYSQL_PORT`, `DEMO_BACKEND_PORT`, `DEMO_FRONTEND_PORT` |
| Mạng | `DEMO_PROXY_SUBNET`, `DEMO_PROXY_DYNAMIC_RANGE`, `DEMO_PROXY_IP` |

```mermaid
flowchart TD
    A[Project là phongtro-demo] -->|Đạt| B[Database khớp cấu hình và có hậu tố _demo]
    B -->|Đạt| C[Database có DEMO_MARKER hoàn tất]
    C -->|Đạt| D[Kiểm danh sách trắng và nhãn volume]
    D -->|Đạt| E[Reset hai volume demo đã kiểm]
    A -->|Sai| F[Từ chối]
    B -->|Sai| F
    C -->|Sai| F
    D -->|Sai| F
```

Chạy từ thư mục gốc bằng PowerShell 5.

```powershell
& .\scripts\demo\start-demo.ps1
& .\scripts\demo\reset-demo.ps1 -WhatIf
& .\scripts\demo\reset-demo.ps1
docker compose --env-file .env.demo -p phongtro-demo -f docker-compose.demo.yml stop
```

Script khởi động tạo tệp `.env.demo` cục bộ nếu thiếu. Khi tạo dữ liệu mới, dùng mật khẩu tài khoản từ môi trường hoặc sinh một mật khẩu chung và hiện trong terminal của người vận hành. Các lần khởi động thường đọc lại dữ liệu đã seed. Để yêu cầu reset ngay khi gọi script khởi động, đặt `DEMO_RESET_ON_START=true` trong môi trường PowerShell. Cùng cổng kiểm tra project, database, marker và hai volume xử lý cả chế độ này.

Địa chỉ nginx nằm trong subnet demo và ngoài dải cấp phát động. Khi cần đổi subnet để tránh một mạng Docker có sẵn, cấu hình đồng thời cả ba biến mạng trong bảng.
