# FIX-06 · Thanh toán phía Khách thuê

**IMPLEMENTED – PARTIALLY VERIFIED** · 02/12/2026 · `merge/tenant-overlay`

Checkpoint FIX-05 `d7cd864865a9f89f44b844fff263d41d88ffdacd` gồm các file/hunk thanh toán, báo cáo và quyền liên quan. Manifest checkpoint có 142 route; bản làm việc hiện có thêm 5 route thuộc thay đổi có sẵn. Trạng thái nghiệm thu FIX-05 vẫn là **IMPLEMENTED – PARTIALLY VERIFIED**.

## Xác minh các ca TC-05

| Test ID | Hiện tượng | Trạng thái xác minh | Root Cause | File đã sửa | Kết quả test | Việc còn lại |
| --- | --- | --- | --- | --- | --- | --- |
| TC-05-01 / TEN-PAY-01/02 | Phiếu trả một phần hiện “Trạng thái khác” | CONFIRMED BUG | Tái hiện ở cả danh sách và Chi tiết. Từ điển dùng chung thiếu `THANH_TOAN_MOT_PHAN` và `CHUA_THANH_TOAN`. | `status-labels.mjs`, `tenant-billing.model.mjs` | Đúng ba trạng thái và cờ quá hạn riêng, qua unit và trình duyệt mô phỏng | Đối chiếu DTO MySQL |
| TC-05-02 / TEN-PAY-13 | Đọc phiếu Nháp qua danh sách và URL | ALREADY FIXED trong luồng đọc; kiểm chứng DB BLOCKED | Backend đã lọc phiếu Nháp trước phân trang và trả 404 ở Chi tiết. Upload mới dùng guard của FIX-05 | Thêm ca trong `payment-evidence.integration.test.js` | Unit scope/eligibility đạt; luồng nghe HTTP thật chờ MySQL | Chạy fixture Nháp/đã gửi |
| TC-05-03 / TEN-PAY-14/16 | Đổi ID hoặc mã căn | ALREADY FIXED ở guard hiện có; MySQL BLOCKED | Backend lọc theo JWT, kiểm quyền phiếu/giao dịch và đọc ảnh qua ID | Bổ sung ca trong `payment-evidence.integration.test.js` | Unit scope đạt, MySQL hai khách chưa chạy | Kiểm tra 404 đồng dạng và danh sách rỗng trên hai tài khoản |
| TC-05-04 / TEN-PAY-09–11/16 | Lịch sử giữ đủ trạng thái; thiếu thao tác xem ảnh | ALREADY FIXED cho ba trạng thái; CONFIRMED BUG cho thiếu xem ảnh và thiếu tên căn ở Chi tiết | Renderer chưa gắn ảnh với endpoint. Truy vấn phiếu khách chưa nạp tên căn | `tenant-finance.tab.js`, `tenant-billing.model.mjs`, `khoanPhaiThu.service.js` | Chrome/JSDOM thấy giao dịch chờ, xác nhận, hủy; PNG tải và giải mã; 404 tệp mất hiện rõ. Unit DTO giới hạn hai trường căn | Backend thực tế và ảnh demo |
| TC-05-05 / TEN-PAY-15 | Test cũ dừng ở bộ chọn tháng | ALREADY FIXED ở cấp frontend; lỗi cũ không tái hiện | Bộ lọc và cơ chế bỏ qua phản hồi kỳ cũ đã có | Bổ sung ca hồi quy | Thử 09/2026, 10/2026, tất cả kỳ, lỗi mạng, phản hồi đến sai thứ tự bằng unit/JSDOM/Chrome mock | Chạy với nhiều hợp đồng trên DB riêng |
| TC-05-06 / TEN-PAY-12 | Cập nhật số liệu bỏ qua Chi tiết đang mở | CONFIRMED BUG | Handler chỉ tải tổng quan và danh sách, thiếu tải phiếu và lịch sử đang mở | `tenant-finance.tab.js`, `tenant-billing.model.mjs` | Chrome/JSDOM thấy số dư 600.000 → 300.000 → 600.000 và kỳ đã chọn giữ nguyên | Đối soát trên MySQL |
| TC-05-07/08 / TEN-PAY-03–08 | Thiếu form nộp minh chứng và xử lý lỗi | CONFIRMED BUG | UI cũ chỉ đọc dữ liệu, chưa tích hợp multipart/khóa retry của FIX-05 | `tenant-payment-evidence.js`, `tenant-finance.tab.js`, `tenant-finance.css` | Chrome/JSDOM kiểm tra ảnh, gửi lặp, lỗi theo trường, giữ form và lịch sử chờ | Chạy thật từ trình duyệt tới Backend/MySQL |
| TEN-PAY-17/18, TC-04-06–12/14/18 | Chủ xem, xác nhận, xác nhận lại và hủy | BLOCKED trên MySQL | Không có DB test ở cổng được duyệt | `payment-evidence.integration.test.js` | Fixture hai vai trò đã thêm; mô phỏng Chrome và unit hồi quy đã chạy | Chạy transaction, chốt dư nợ và doanh thu thật trên MySQL riêng |

## Tích hợp hai vai trò

Kỳ vọng fixture **1.000.000 đ** đã thu **400.000 đ**. Chrome kiểm tra hiển thị theo phản hồi mô phỏng. Ca MySQL kiểm tra API và sổ tiền, đang chờ chạy.

| Thao tác | Đã thanh toán | Còn phải trả | Giao dịch 300.000 đ | Khoản thu/Doanh thu |
| --- | ---: | ---: | --- | --- |
| Khách gửi ảnh | 400.000 | 600.000 | Chờ xác nhận, duy nhất một dòng | Giữ nguyên |
| Chủ xem và xác nhận | 700.000 | 300.000 | Đã xác nhận | Tăng 300.000 một lần |
| Xác nhận lại | 700.000 | 300.000 | Giữ đã xác nhận | Giữ nguyên |
| Khách cập nhật | 700.000 | 300.000 | Lịch sử hiển thị đã xác nhận | Giữ nguyên |
| Chủ hủy, Khách cập nhật | 400.000 | 600.000 | Đã hủy; lần thu đầu vẫn hiệu lực | Giảm 300.000 một lần |

Phiếu giữ trạng thái Thanh toán một phần và cờ quá hạn theo kỳ. Dư nợ đang theo dõi đọc từ phiếu kỳ gốc. Các mốc mặc định ngày 06 và 11 giữ theo BR-19. Lý do, người hủy và ghi chú nội bộ thuộc quyền Chủ trọ theo contract; Khách thuê thấy ngày hủy.

## Thay đổi và kiểm thử

- Backend sửa `src/services/khoanPhaiThu.service.js` để nạp hai trường căn của phòng trên phiếu thuộc khách. Bổ sung coverage tại `tests/kt05-tenant-billing.test.js` và `tests/payment-evidence.integration.test.js`.
- Frontend sửa `src/modules/tenant/{tenant-billing.model.mjs,tenant-finance.tab.js,tenant-finance.css}`, thêm `tenant-payment-evidence.js`, bổ sung nhãn trong `src/shared/components/status-labels.mjs`. Test frontend gồm `kt05-tenant-billing.test.mjs`, `kt06-debt-reconciliation.test.mjs`, `content-card-padding.test.mjs`, `fix06-tenant-evidence.test.mjs`, `fix06-tenant-evidence.browser.cjs`.
- [API Contract](PAYMENT_API_CONTRACT.md) dùng nguyên endpoint của FIX-05, bổ sung tên căn trên DTO đọc phiếu. Frontend dùng SHA-256 theo nội dung ảnh và khóa gửi lặp lưu qua cơ chế session hiện hành. HTTPS hoặc localhost cần thiết để tạo khóa trên trình duyệt. Khi đổi tiền hoặc bytes ảnh, lần gửi mới có khóa riêng.
- Cập nhật `SRS.md`, `usecase.md`, `TEST_CASES.md`. UC-12 làm rõ FR-081–086 và BR-25/33/46. UC-11 và UC-23 dùng quy tắc FIX-05. Không cần migration, Class Diagram hoặc ERD.
- Kiểm tra dependency không thấy decoder ảnh tổng quát đang có trong backend. Trình duyệt kiểm JPEG/PNG theo bytes và kích thước rồi gọi decode trước gửi. Chrome thử JPEG/PNG hợp lệ, JPEG bị cắt, PNG có header nhưng thiếu dữ liệu và PDF giả JPG; JSDOM thử tệp quá dung lượng. Backend FIX-05 vẫn có giới hạn phát hiện lỗi sâu trong dữ liệu nén JPEG.

| Mức kiểm thử | Lệnh | Kết quả |
| --- | --- | --- |
| Backend unit | `npm.cmd run test:unit` | 299 đạt, 0 lỗi. Mở rộng một test sẵn có |
| Frontend mục tiêu | `node --test tests/kt05-tenant-billing.test.mjs tests/kt06-debt-reconciliation.test.mjs tests/fix06-tenant-evidence.test.mjs` | 15 đạt |
| Frontend regression | `node --test --test-concurrency=1 tests/*.test.mjs` | 193 đạt, 1 skip, 0 lỗi. Thêm 4 ca frontend |
| Build | `npm.cmd run build` | Vite đạt |
| Chrome headless với API mô phỏng | `node tests/fix06-tenant-evidence.browser.cjs` | `TENANT_CHROME_MOCK_PASS` |
| Git | `git diff --check` | Đạt |
| MySQL integration | `npm.cmd run test:integration` | BLOCKED, `Missing required integration-test variable: TEST_DB_NAME`. Kiểm tra TCP một lần trả `ECONNREFUSED 127.0.0.1:3307` |
| E2E Backend + MySQL | Upload, xác nhận, hủy, đổi tài khoản và cập nhật | BLOCKED vì DB test |

Phép thử phủ định trên bundle Chrome trong bộ nhớ thay khóa lưu bằng khóa mới ở mỗi lần thử. Ca kiểm thử báo `Retry changed key`; bundle nguyên bản trả `TENANT_CHROME_MOCK_PASS`.

## Trước FINAL QA

- Khởi động MySQL 8 test giới hạn ở `127.0.0.1:3307`, nạp `TEST_DB_*` và fixture theo [hướng dẫn MySQL](MYSQL_TEST_SETUP.md). Chạy verifier, integration và E2E với DB test được duyệt. Xác minh thiếu ảnh, hai tài khoản, nhiều hợp đồng, thu đồng thời và rollback. Đối soát số dư và doanh thu giữa Chủ trọ và Khách thuê.
- Activity Diagram cần cập nhật luồng UC-12 chọn kỳ, nộp, xem và làm mới; nối UC-11 phần duyệt/hủy và UC-23 phần đọc số dư. Sequence Diagram cần cập nhật preview, multipart, retry cùng khóa, tải Blob có JWT, xác nhận/hủy và các lần đọc lại.
- Màn hình cần chụp trên DB test gồm danh sách hai kỳ, Chi tiết phiếu trả một phần quá hạn, form có preview và lỗi tại trường, lịch sử chờ/xác nhận/hủy và ảnh mở từ giao dịch. Ảnh chụp dùng fixture kiểm thử.
