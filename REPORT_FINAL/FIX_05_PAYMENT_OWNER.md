# FIX-05 · Thanh toán, minh chứng và công nợ

**IMPLEMENTED – PARTIALLY VERIFIED** · 02/12/2026 · Nhánh `merge/tenant-overlay`.

Checkpoint FIX-04 là `aa3fee9f15e2d8f11b61c6f86674ec3997499674`, trạng thái **IMPLEMENTED – PARTIALLY VERIFIED**. Git index trống sau checkpoint.

| Test ID | Hiện tượng | Trạng thái xác minh | Root Cause | File đã sửa | Kết quả kiểm thử | Việc còn lại |
| --- | --- | --- | --- | --- | --- | --- |
| TC-04-06–09, TC-05-07–08 / PAY-01–09 | Nộp, gửi lại và xác nhận minh chứng | CONFIRMED BUG cho phần nộp thiếu API. REQUIREMENT CHANGE cho contract upload và số tiền | Backend chưa có lối nộp minh chứng khách có validation và khóa durable | `paymentEvidence.service.js`, `paymentEvidenceImage.js`, `mvp.routes.js`, `paymentConfirmation.service.js` | Unit xác thực v5, số tiền, ảnh, khóa và mã hóa DTO đạt. Ca MySQL đã viết | Chạy API với MySQL và thử hai process cùng kho ảnh |
| TC-04-10–12 / PAY-18–21 | Lịch sử hủy và lý do | CONFIRMED BUG ở UI. Hủy lần thu cụ thể đã có | Giao diện dùng ghi chú thu làm ưu tiên, nên lý do hủy bị che. Service ép giá trị ngoài kiểu chuỗi thành lý do | `payments.tab.js`, `paymentLifecycle.service.js` | JSDOM xác nhận hai trường hiển thị độc lập. Integration có fixture hai lần thu | Chạy đối chiếu số dư và doanh thu MySQL |
| TC-04-14 / PAY-13–17 | Xác nhận/thu đồng thời và rollback | CONFIRMED BUG ở thứ tự đọc/khóa theo rà soát mã, tái hiện MySQL BLOCKED | Xác nhận, hủy có thể tạo snapshot đọc trước khóa phiếu. Thu tay tìm replay trước transaction và bỏ lỡ ghi vừa commit | `paymentConfirmation.service.js`, `paymentLifecycle.service.js`, `thanhToan.service.js` | Unit regression đạt. Integration có đủ fixture xác nhận kép, hai minh chứng cạnh tranh số dư, vượt số dư và lỗi ghi khoản thu | Chạy đua request và phép thử phủ định trên MySQL |
| TC-04-15 / PAY-22 | Thu hai phiếu đã chọn với một phiếu ngoài danh sách | BLOCKED ở MySQL và trình duyệt | Luồng tab Công nợ gửi riêng từng phiếu, dừng khi lỗi. Endpoint theo căn/kỳ là một transaction riêng | `payment-evidence.integration.test.js` | Thêm fixture thu hai phiếu, lần thu vượt dư nợ, retry, phiếu thứ ba và tổng thu | Chạy integration và xác minh thao tác chọn dòng trên trình duyệt |
| TC-04-18 / PAY-10–12 | Giao dịch có tham chiếu nhưng màn hình chỉ hiện văn bản | CONFIRMED BUG ở code. Demo chưa đối chiếu | Drawer in chuỗi cố định, thiếu API ảnh thanh toán. Seed có tham chiếu `/demo/images/` và repository không có ảnh mẫu tương ứng | `schema.js`, `tenantBilling.service.js`, `paymentEvidence.service.js`, `payments.tab.js`, `payments.css` | JSDOM đạt luồng ảnh và lỗi tệp mất. Unit xác nhận URL API thay cho path lưu | Kiểm tra năm giao dịch trên demo và xác minh quyền qua HTTP thật |
| PAY-23–25 | Công nợ, doanh thu, mốc ngày và hồi quy FIX-01–04 | PARTIALLY VERIFIED | Chốt công nợ là snapshot định thời. Dư nợ dùng số dư hiện hành; doanh thu dùng khoản thu hiệu lực | `payment-evidence.integration.test.js`, `SRS.md`, `usecase.md` | Unit, frontend regression và build đạt. Ca lịch MySQL hiện có giữ nguyên | Chạy `billing-lifecycle.integration.test.js` và toàn bộ integration |

## Đối chiếu tài chính cần chạy trên MySQL

Các giá trị dưới đây là **kỳ vọng của fixture** VND theo phiếu kỳ gốc 1.000.000. Cột công nợ trình bày dư nợ theo dõi khi đã đủ mốc ghi công nợ; snapshot tại thời điểm chốt giữ nguyên.

| Thao tác | Tổng phải thu | Đã thanh toán | Còn phải thanh toán | Công nợ | Doanh thu của fixture | Trạng thái giao dịch |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Trước khi nộp | 1.000.000 | 0 | 1.000.000 | 1.000.000 | 0 | Chưa có |
| Nộp A 400.000 và gửi lại | 1.000.000 | 0 | 1.000.000 | 1.000.000 | 0 | Một giao dịch chờ |
| Xác nhận A | 1.000.000 | 400.000 | 600.000 | 600.000 | 400.000 | A xác nhận |
| Xác nhận B 300.000 | 1.000.000 | 700.000 | 300.000 | 300.000 | 700.000 | A và B xác nhận |
| Xác nhận giao dịch vượt 300.000 | 1.000.000 | 700.000 | 300.000 | 300.000 | 700.000 | Vẫn chờ |
| Hủy A, giữ B | 1.000.000 | 300.000 | 700.000 | 700.000 | 300.000 | A đã hủy, B đã xác nhận |

Từ ngày 06 mới bật quá hạn theo cấu hình mặc định. Từ ngày 11 mới ghi snapshot số còn thiếu. Xem ảnh, upload, replay, lỗi validation và xác nhận thất bại không làm đổi tiền chỉ vì có minh chứng.

## Thay đổi và tương thích

- Backend thêm `src/services/paymentEvidence.service.js`, `src/utils/paymentEvidenceImage.js`. Sửa `src/routes/mvp.routes.js`, `src/models/schema.js`, `src/services/{tenantBilling,paymentConfirmation,paymentLifecycle,thanhToan}.service.js`, `src/validations/khoanPhaiThu.validation.js`.
- Frontend sửa `src/core/api.js` và `src/modules/finance/payments.{tab.js,model.mjs,css}`.
- Test thêm `tests/payment-evidence.test.js` và `tests/payment-evidence.integration.test.js`; cập nhật `tests/authz-route-manifest.test.js` Backend và `tests/payments-screen.test.mjs` Frontend.
- Cập nhật `SRS.md`, `usecase.md`, `docs/AUTHZ_MATRIX.md`, `REPORT_FINAL/TEST_CASES.md` và ba tài liệu kèm theo. BR-25, SM-09 và FR-086 mô tả xác nhận giao dịch đích. BR-19/34/46 tiếp tục chi phối dư nợ và thời điểm.
- Hai endpoint mới, URL ảnh có xác thực thay thế giá trị nội bộ ở phản hồi Chủ trọ. DTO Khách thuê thêm `evidenceUrl`. Lỗi xác nhận vượt số dư là 409 `PAYMENT_EXCEEDS_OUTSTANDING`. Tạo lần thu thủ công chỉ chấp nhận giá trị rỗng cho trường URL ảnh cũ. Xem [API Contract](PAYMENT_API_CONTRACT.md).
- Không có migration. TODO Activity UC-11 nộp/xem/xác nhận/hủy và UC-12 retry. TODO Sequence UC-11/12 khóa phiếu, kiểm quyền, rollback, lưu ảnh và thông báo; UC-23 đối chiếu dòng thu và snapshot. Class/ERD giữ cấu trúc hiện hành.

## Lệnh và kết quả

| Mức kiểm tra | Lệnh | Kết quả |
| --- | --- | --- |
| Backend unit chính thức | `npm.cmd run test:unit` | 299 đạt, 0 lỗi. Thêm 3 ca FIX-05 từ mốc 296 |
| Frontend và regression | `node --test --test-concurrency=1 tests/*.test.mjs` | 189 đạt, 1 bỏ qua, 0 lỗi. Thêm 1 ca JSDOM từ mốc 188 |
| JSDOM mục tiêu | `node --test tests/payments-screen.test.mjs` | 5 đạt |
| Chrome headless, API mô phỏng | Chrome DevTools chạy module giao diện đã bundle | `BROWSER_SMOKE_PASS`: menu đóng/mở, thông báo mất tệp, giải mã PNG, hiển thị lý do hủy |
| Kiểm tra parser JPEG cục bộ | PowerShell `System.Drawing` tạo fixture trong bộ nhớ, Node gọi `imageMime` | JPEG hợp lệ được nhận, bản bị cắt mất marker cuối bị từ chối |
| Build | `npm.cmd run build` | Vite đạt |
| Kiểm tra diff | `git diff --check` | Đạt |
| MySQL integration | `npm.cmd run test:integration` | BLOCKED với `Missing required integration-test variable: TEST_DB_NAME`. Kết nối TCP test thất bại |
| Browser/E2E | Luồng với backend và DB test | BLOCKED; smoke test Chrome và JSDOM dùng API mô phỏng |

## Rủi ro trước merge và bàn giao FIX-06

- Chạy MySQL để xác minh SQL lock, sổ thu sau rollback/hủy, đối chiếu doanh thu và công nợ, cùng phép thử phủ định cho các guard. Ảnh qua nhiều process cần cùng `UPLOAD_DIR` trên storage dùng chung. Nếu kết nối mất khi COMMIT, tệp có thể còn lại; retry cùng nội dung tái dùng tệp đó khi DB chưa lưu.
- PNG được kiểm CRC và giải nén có giới hạn. JPEG kiểm cấu trúc marker, kích thước và các bảng bắt buộc. Xác minh phát hiện lỗi trong dữ liệu nén JPEG vẫn còn hạn chế. Cần kiểm tra thực tế với ảnh bộ demo. Với ảnh lịch sử có bản gốc được xác minh, đích phục hồi là `UPLOAD_DIR/payment-evidence/<UUID giao dịch>`.
- FIX-06 tích hợp `postForm` và giữ khóa theo cùng phiếu, số tiền, ảnh qua retry. Đọc lại giao dịch và số dư sau phản hồi. Dùng `getBlob` với route được mô tả, hiện lỗi tệp mất và tách trạng thái chờ khỏi số tiền đã trả. Khách chỉ hiển thị thời điểm hủy và trạng thái, theo whitelist hiện hành.
- [Thiết lập MySQL test](MYSQL_TEST_SETUP.md) và [rà soát UUID](UUID_VALIDATION_AUDIT.md) ghi rõ các phần còn mở.
