# Thiết lập MySQL cho FINAL QA

Kiểm tra một lần ngày 02/12/2026 cho thấy TCP 3306 phản hồi và TCP 3307 trả `ECONNREFUSED`. Không có biến `TEST_DB_*` trong shell, không thấy Windows service MySQL test được đăng ký hoặc Compose trong repo. Runner trả `Missing required integration-test variable: TEST_DB_NAME` trước kết nối. Verifier và fixture xem [hướng dẫn MySQL của FIX-05](../MYSQL_TEST_SETUP.md).

Trên máy có Docker, khởi động container test riêng `docker start qlpt-mysql8` nếu container test đã được tạo. Kiểm tra port mapping và kết nối TCP loopback 3307. Nếu cần tạo mới, cài MySQL 8 riêng theo hướng dẫn gốc và cấu hình schema test trống, tài khoản test có quyền tạo/xóa đúng schema. Cổng 3306 là môi trường phát triển theo bàn giao. Chỉ dùng đích được duyệt `qlpt_authz_test` trên 3307. Không dùng file `.env` của DB phát triển để suy ra đích ghi.

```powershell
cd phong-tro-backend
$env:TEST_DB_HOST = '127.0.0.1'
$env:TEST_DB_PORT = '3307'
$env:TEST_DB_NAME = 'qlpt_authz_test'
$env:TEST_DB_ALLOWED_NAME = $env:TEST_DB_NAME
$env:MIGRATION_TEST_DB_NAME = $env:TEST_DB_NAME
Test-NetConnection $env:TEST_DB_HOST -Port $env:TEST_DB_PORT
```

Nạp thông tin đăng nhập test qua biến môi trường riêng. Các tên cần thiết gồm `TEST_DB_USER`, `TEST_DB_PASSWORD`, `TEST_LANDLORD_USERNAME`, `TEST_LANDLORD_PASSWORD`, `TEST_TENANT_USERNAME`, `TEST_TENANT_PASSWORD`, `TEST_OTHER_TENANT_USERNAME`, `TEST_OTHER_TENANT_PASSWORD`, `TEST_NEW_ACCOUNT_PASSWORD`. Tùy chọn `TEST_PORT`, `TEST_BASE_URL` chỉ trỏ vào API test cục bộ. Dùng MySQL client xác nhận phiên bản, port và phạm vi cấp quyền trước khi chạy verifier hoặc runner. Cả hai tự dùng schema test và có thao tác DROP/CREATE; chạy tuần tự.

```powershell
npm run verify:mysql8
$env:TEST_CHECK_SEED_INVARIANTS = 'true'
npm run test:integration
```

Runner import DDL và fixture từ `data2.md`, kiểm tra readiness của API, chạy suite và mặc định dọn DB test của phiên.

## Chốt lại sau checkpoint UI/UX

**Cập nhật lượt final release.** Docker Desktop và các tiến trình backend đã xuất hiện. Cổng 3307 trả handshake MySQL 8.0.46. Bắt đầu từ bước 2 nếu xác nhận container hiện tại dành riêng cho test. Cần cấp biến `TEST_DB_*` và xác minh tên schema, tài khoản và phạm vi quyền trước migration hoặc fixture. Runner vẫn dừng với `Missing required integration-test variable: TEST_DB_NAME`.

Windows có Docker Desktop và Docker CLI cài theo người dùng. Không thấy tiến trình Docker Desktop hoặc pipe Engine trong phiên kiểm tra. Không thấy MySQL test service trên Windows. Tiến trình DB thấy được là `C:\xampp\mysql\bin\mysqld.exe` (MariaDB 10.4.32); TCP 3306 mở, TCP 3307 từ chối kết nối. Cả hai runner dừng do thiếu biến trước khi kết nối. Trạng thái, tên và port mapping của container chưa xác minh được. Các cổng test HTTP 3101 và 4180 đang trống ở thời điểm kiểm tra.

### 1. Khởi động instance MySQL test từ PowerShell ngoài sandbox

Mở Docker Desktop từ Start Menu và đợi Engine chạy. Nếu `qlpt-mysql8` đã tồn tại, xem mapping bằng lệnh dưới đây và chỉ khởi động container khi xác nhận đó là instance dành riêng cho test. Dùng tài khoản test đã cấp của container đó.

```powershell
docker info --format '{{.ServerVersion}}'
docker ps -a --filter 'name=^/qlpt-mysql8$' --format '{{.Names}} {{.Image}} {{.Status}} {{.Ports}}'
docker inspect qlpt-mysql8 --format '{{json .HostConfig.PortBindings}}'
docker start qlpt-mysql8
docker port qlpt-mysql8 3306/tcp
```

Nếu chưa có container, có thể tạo riêng MySQL 8 mới bằng khối dưới đây. Chỉ chạy khối này khi tên container và port còn trống. Docker khởi tạo schema và cấp quyền trong phạm vi schema test. Nhập mật khẩu riêng qua prompt và lưu trong trình quản lý mật khẩu của bạn.

```powershell
$env:MYSQL_DATABASE = 'qlpt_authz_test'
$env:MYSQL_USER = 'qlpt_qa'
$env:MYSQL_PASSWORD = [pscredential]::new('test', (Read-Host 'Mật khẩu tài khoản MySQL test mới' -AsSecureString)).GetNetworkCredential().Password
$env:MYSQL_ROOT_PASSWORD = [pscredential]::new('test', (Read-Host 'Mật khẩu root của container test mới' -AsSecureString)).GetNetworkCredential().Password
docker run -d --name qlpt-mysql8 -p 127.0.0.1:3307:3306 --env MYSQL_DATABASE --env MYSQL_USER --env MYSQL_PASSWORD --env MYSQL_ROOT_PASSWORD mysql:8.0.46
if ($LASTEXITCODE -ne 0) { throw 'Tạo container test chưa thành công' }
$env:TEST_DB_USER = $env:MYSQL_USER
$env:TEST_DB_PASSWORD = $env:MYSQL_PASSWORD
Remove-Item Env:MYSQL_PASSWORD,Env:MYSQL_ROOT_PASSWORD
docker port qlpt-mysql8 3306/tcp
```

### 2. Nạp biến và xác minh kết nối thật

Chạy từ `phong-tro-backend`. `test.env.template` liệt kê biến test, còn `.env.example` dành cho cấu hình chạy ứng dụng. Dùng biến PowerShell trong phiên kiểm thử; giữ `.env` của ứng dụng hiện dùng nguyên trạng. Nếu dùng container cũ, nhập `TEST_DB_USER` và `TEST_DB_PASSWORD` từ thông tin test đã cấp (dùng `Read-Host -AsSecureString` như trên).

```powershell
$env:TEST_DB_HOST = '127.0.0.1'
$env:TEST_DB_PORT = '3307'
$env:TEST_DB_NAME = 'qlpt_authz_test'
$env:TEST_DB_ALLOWED_NAME = $env:TEST_DB_NAME
$env:MIGRATION_TEST_DB_NAME = $env:TEST_DB_NAME
$env:TEST_PORT = '3101'
$env:TEST_BASE_URL = 'http://127.0.0.1:3101'
$env:TEST_LANDLORD_USERNAME = 'qa_landlord'
$env:TEST_TENANT_USERNAME = 'qa_tenant_a'
$env:TEST_OTHER_TENANT_USERNAME = 'qa_tenant_b'
foreach ($name in 'TEST_LANDLORD_PASSWORD','TEST_TENANT_PASSWORD','TEST_OTHER_TENANT_PASSWORD','TEST_NEW_ACCOUNT_PASSWORD') {
  $entry = [pscredential]::new('test', (Read-Host $name -AsSecureString))
  Set-Item "Env:$name" $entry.GetNetworkCredential().Password
}
Test-NetConnection 127.0.0.1 -Port 3307
@'
const mysql = require("mysql2/promise");
const { approvedTestTarget } = require("./src/config/testDatabaseSafety");
(async () => {
  const target = approvedTestTarget(process.env, process.env.TEST_DB_NAME);
  const c = await mysql.createConnection({ ...target, user: process.env.TEST_DB_USER, password: process.env.TEST_DB_PASSWORD });
  try {
    const [[identity]] = await c.query("SELECT VERSION() AS version, DATABASE() AS name, @@port AS serverPort");
    if (!/^8\./.test(identity.version) || identity.name !== target.database) throw new Error("Unexpected database or engine");
    console.log(identity);
  } finally { await c.end(); }
})().catch(e => { console.error(e.code || e.message); process.exitCode = 1; });
'@ | node -
```

TCP phải báo thành công và Node phải báo MySQL 8, schema `qlpt_authz_test`. Với Docker, `serverPort` có thể là 3306 bên trong, trong khi host vẫn kết nối cổng 3307. Nếu schema chưa tồn tại trong container test cũ, tạo schema test và cấp phạm vi `qlpt_authz_test.*` bằng tài khoản quản trị **trong container test đó**, rồi chạy lại lệnh xác minh.

```powershell
docker exec -it qlpt-mysql8 mysql -u root -p
```

```sql
CREATE DATABASE IF NOT EXISTS qlpt_authz_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
SELECT User, Host FROM mysql.user WHERE User = 'qlpt_qa';
-- Chỉ chạy GRANT nếu tài khoản test đã tồn tại với đúng Host '%'.
GRANT ALL PRIVILEGES ON qlpt_authz_test.* TO 'qlpt_qa'@'%';
SHOW GRANTS FOR 'qlpt_qa'@'%';
```

Nếu container cũ dùng tài khoản test khác, thay tên và host trong GRANT bằng mục hiện có của tài khoản test. Nếu chưa có tài khoản test riêng, nhờ người quản trị container tạo trước khi chạy runner.

### 3. Migration, fixture và API integration

Verifier và integration đều có DROP/CREATE. Chạy tuần tự trên schema test riêng đã xác minh và sau khi dừng mọi Backend đang dùng schema đó. Lệnh đầu kiểm migration **004–016** theo bộ lọc của verifier. Integration dựng lại schema hiện hành cùng fixture từ `data2.md`; kết quả verifier không chứng minh migration 017–024 đã chạy. Nếu kiểm nâng cấp từ schema cũ, cần bản sao test và lượt kiểm riêng cho các migration sau 016. Không import nguyên `data2.md` thủ công vì file có lệnh `CREATE DATABASE` và `USE` cho schema demo.

```powershell
npm.cmd run verify:mysql8
$env:TEST_CHECK_SEED_INVARIANTS = 'true'
npm.cmd run test:integration -- schema-readiness
npm.cmd run test:integration -- incident-link
npm.cmd run test:integration -- fix02-incident-duplicate
npm.cmd run test:integration -- fix03-incident-finance
npm.cmd run test:integration -- fix04-expenses
npm.cmd run test:integration -- payment-evidence
$env:TEST_KEEP_DATABASE = 'true'
npm.cmd run test:integration -- schema-readiness
Remove-Item Env:TEST_KEEP_DATABASE
```

Kiểm tra exit code từng lệnh trước khi chạy lệnh kế. Lệnh cuối nạp lại fixture, chạy smoke đọc schema rồi giữ DB cho trình duyệt. Runner vẫn tắt Backend tạm và dọn thư mục ảnh tạm. Ảnh minh chứng cho phiên Chrome sẽ được tải mới vào thư mục riêng dưới đây.

### 4. Khởi động Backend và Frontend riêng cho trình duyệt

Trong terminal Backend đang có các biến `TEST_*`, ánh xạ đích DB rõ ràng rồi tắt sync schema và dùng thư mục upload test. Không chạy đồng thời runner integration trong phiên trình duyệt.

```powershell
$env:NODE_ENV = 'test'
$env:DB_HOST = $env:TEST_DB_HOST
$env:DB_PORT = $env:TEST_DB_PORT
$env:DB_NAME = $env:TEST_DB_NAME
$env:DB_USER = $env:TEST_DB_USER
$env:DB_PASSWORD = $env:TEST_DB_PASSWORD
$env:DB_SYNC = 'false'
$env:DB_SYNC_ALTER = 'false'
$env:DB_SYNC_FORCE = 'false'
$env:PORT = '3101'
$env:JWT_SECRET = (node -p "require('node:crypto').randomBytes(48).toString('hex')")
$env:JWT_EXPIRE = '1h'
$env:UPLOAD_TEST_SESSION_ROOT = (New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ('qlpt-ui-e2e-' + [guid]::NewGuid()))).FullName
$env:UPLOAD_DIR = Join-Path $env:UPLOAD_TEST_SESSION_ROOT 'uploads'
node src/index.js
```

Ở terminal Frontend, từ thư mục `phong-tro-frontend`, dùng cấu hình Vite tạm để trỏ đúng Backend 3101. Proxy mặc định của repo đi 3001. Đoạn dưới ghi cấu hình trong thư mục tạm của Windows, không chỉnh `vite.config.js` của dự án.

```powershell
$qaViteConfig = Join-Path ([IO.Path]::GetTempPath()) ('qlpt-vite-' + [guid]::NewGuid() + '.mjs')
'export default { server: { proxy: { "/api":"http://127.0.0.1:3101", "/health":"http://127.0.0.1:3101" } } };' | Set-Content -LiteralPath $qaViteConfig -Encoding UTF8
npm.cmd run dev -- --config $qaViteConfig --host 127.0.0.1 --port 4180 --strictPort
```

Xác minh từ PowerShell khác.

```powershell
(Invoke-RestMethod http://127.0.0.1:3101/ready).checks.database
(Invoke-RestMethod http://127.0.0.1:4180/health).success
```

Sau khi nhận `up` và `True`, mở `http://127.0.0.1:4180` trong hai hồ sơ Chrome độc lập, dùng username fixture ở trên và mật khẩu đã nhập. Nếu đăng nhập báo `DB_SCHEMA_OUTDATED`, quay lại bước smoke schema. Tạo hoặc chọn phiếu fixture đã gửi có tổng 1.000.000 đ, ghi nhận lần thu 400.000 đ và tải ảnh test mới cho lần 300.000 đ trước khi chạy checklist hai vai trò. Giữ nguyên phiên DB test cho đến khi lưu xong kết quả đối soát.
