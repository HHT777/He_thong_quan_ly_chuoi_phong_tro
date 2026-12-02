# Hồi quy FINAL QA

Ngày 02/12/2026. Windows, PowerShell, Node.js 24.19.0, npm 11.17.0 và Vite 5.4.21. Nền commit **7434660ffc341423244c5c4af9cac13d07585f6a**. Hai đối tượng kiểm tra gồm working tree có các thay đổi nhóm và bản xuất sạch từ SHA. Kết quả 302/193 thuộc working tree; không gán các số này cho bản SHA sạch.

| Kiểm thử | Lệnh | Kết quả |
| --- | --- | --- |
| Backend Unit | `npm.cmd run test:unit` trong Backend | 302 đạt, 0 lỗi, 0 skip. Ban đầu 299. Thêm 3 ca mô phỏng gồm giữ phòng, tài sản và job công nợ theo căn. Hash canary upload trước/sau giống nhau. |
| Frontend | `node --test --test-concurrency=1 tests/*.test.mjs` | 193 đạt, 0 lỗi, 1 skip. Mốc giữ nguyên. Ca skip là đối chiếu dashboard với API và SQL của MySQL test. |
| API/schema contract | `node --test --test-isolation=none tests/frontend-api-contract.test.js tests/authz-route-manifest.test.js tests/schema-contract.test.js` | 6 đạt. Bao gồm manifest, API DTO, collation và model so với DDL; ca đã nằm trong unit. |
| Build working tree | `npm.cmd run build` trong Frontend | PASS, 115 module. |
| Browser mock | `node tests/fix06-tenant-evidence.browser.cjs` | `TENANT_CHROME_MOCK_PASS`. Chrome giải mã JPEG/PNG, kiểm tệp hỏng, retry, lọc kỳ, số dư và lịch sử theo DTO mô phỏng. |
| Node syntax working tree | `node --check` trên 111 tệp JS/MJS/CJS thay đổi từ FIX-05, gồm ca QA mới | PASS. |
| Git | `git -c core.safecrlf=false diff --check` | PASS. Không có conflict chưa xử lý. |
| MySQL integration | `npm.cmd run test:integration` | BLOCKED. `Missing required integration-test variable: TEST_DB_NAME`. Dừng trước tạo schema. |
| Migration verifier | `npm.cmd run verify:mysql8` | BLOCKED. `MIGRATION_TEST_DB_NAME must end in _test or _ci` khi biến chưa đặt. |
| E2E với Backend + MySQL | 12 kịch bản nghiệp vụ | BLOCKED vì DB, xem [kịch bản](E2E_TEST_REPORT.md). |

## Cài đặt sạch và cách phân biệt kết quả

1. Xuất mã từ Git SHA vào thư mục tạm, chạy `npm ci --offline --no-audit --no-fund` độc lập cho Backend và Frontend. Cả hai đạt với lockfile versioned. Có cảnh báo phụ thuộc deprecated và chính sách script esbuild.
2. Authz manifest sạch đạt **1/1** với số route của checkpoint. `npm run build` sạch **FAIL**, lỗi parse `buildCompletionPayload` trong `incident-form.mjs:105`. Soát cú pháp Backend sạch tìm thêm lỗi `tenantIncident.service.js:106` trong `detail`.
3. Trích riêng hai thân hàm đã sửa từ working tree sang bản xuất sạch. Cả hai qua `node --check` và Vite build lại **PASS**, 115 module. Smoke HTTP localhost trên bản đã sửa trả `/health` 200 và cổng chặn schema API 503 đúng dự kiến. Smoke không khởi động `src/index.js`, không truy vấn DB.
4. Bản sạch không chứa Backend `.env.example` dù workspace có. Chưa chạy startup đầy đủ, migration, seed, OCR và đăng nhập hai vai trò từ bản clean. Các bước DB ở [hướng dẫn](MYSQL_TEST_SETUP.md).

Thay đổi FINAL QA giữ trong working tree gồm scope giữ phòng, tài sản, job công nợ và ma trận quyền tương ứng. Chỉ bổ sung 3 ca unit, giữ runner hiện hành. Cặp hunk phục hồi cú pháp vốn đã có ở working tree và được kiểm tra độc lập để đưa vào đợt đóng gói.

## Kiểm tra sau checkpoint UI/UX

| FIX | Test Case | Kết quả Mock trước đó | Kết quả E2E thực tế | Minh chứng | Trạng thái cuối |
| --- | --- | --- | --- | --- | --- |
| 01–06 | Hồi quy UI và integration | 9/11 nhóm đã thao tác Chrome, 3 sửa và kiểm lại, 6 xác minh một phần | Runner integration và verifier dừng trước kết nối, chưa chạy E2E | 3307 ECONNREFUSED; thiếu TEST_DB_NAME và MIGRATION_TEST_DB_NAME. [Thiết lập](MYSQL_TEST_SETUP.md) | BLOCKED |

Checkpoint `6a1e2c7b83db6fc5e8f61930be812435c74c1dc7` có cú pháp JavaScript của các tệp stage và Git diff check đạt. Kết quả unit, Build và Chrome ở các phần trên thuộc các lượt trước.
