# FIX-04 – Quản lý khoản chi

Nhánh `merge/tenant-overlay`. Checkpoint FIX-03 `ddb2d8779270986886a308a2e188cb3abc63be96`. Trạng thái FIX-03 và FIX-04 là **IMPLEMENTED – PARTIALLY VERIFIED**. FIX-03 giữ kết quả đã duyệt và trạng thái Blocked cho MySQL, rollback, concurrency và quyết toán. FIX-04 chưa commit.

## Nguyên nhân và payload

Dropdown Thu chi dùng `CanTro.ma_can` làm value, gửi JSON `ma_can`. Trong `data2.md`, căn An Bình mẫu có ID `c5c294c5-65c3-508e-ae56-3a4f28755fb9` là UUID v5. Schema Joi cũ cho khoản chi chỉ nhận UUID v4. Chạy trực tiếp validator cũ với hai payload dưới cho cùng kết quả `ma_can: string.guid`. Khi chỉ đổi `pham_vi` sang `TOAN_CHUOI` và `ma_can` sang `null`, cả hai payload được validator cũ nhận. Vì vậy lỗi được tái hiện tại lớp validation backend, trước kiểm quyền và FK. Không có kết quả chạy Web/MySQL để khẳng định thêm về dữ liệu tại máy thành viên.

| Ca | Payload cũ tái hiện | Payload sau sửa |
| --- | --- | --- |
| TC-03-01 | `{"loai_khoan_chi":"VE_SINH","so_tien":100000,"ngay_phat_sinh":"2026-12-01","pham_vi":"CAN_TRO","ma_can":"c5c294c5-65c3-508e-ae56-3a4f28755fb9","ghi_chu":"Thuê vệ sinh hành lang"}` | JSON giữ nguyên. Web thêm header `Idempotency-Key` cho thao tác tạo mới. |
| TC-03-02 | `{"loai_khoan_chi":"BAO_TRI","so_tien":200000,"ngay_phat_sinh":"2026-11-01","pham_vi":"CAN_TRO","ma_can":"c5c294c5-65c3-508e-ae56-3a4f28755fb9"}` | JSON giữ nguyên. Ghi chú tùy chọn, Web có thể gửi chuỗi rỗng. |
| Toàn chuỗi | `pham_vi: "TOAN_CHUOI", ma_can: null` | Khi tạo, mã căn lưu `null`. PUT `{"pham_vi":"TOAN_CHUOI"}` chuẩn hóa mã căn cũ thành `null`. Chiều ngược lại cần `ma_can` hợp lệ. |

ID và nội dung trên lấy từ fixture và ca kiểm thử, không phải dữ liệu tài chính thật. Validator mới nhận UUID hợp lệ, bao gồm v4/v5. Kiểm căn tồn tại, sở hữu và FK vẫn giữ. Số tiền phải là số nguyên dương dạng JSON number trong miền an toàn. Ngày phải là ngày lịch chuẩn `YYYY-MM-DD`, giữ nguyên chuỗi qua cột DATE. SRS cho ghi nhận quá khứ và không đặt giới hạn ngày tương lai riêng cho khoản chi, vì vậy không thêm chặn theo ngày hiện tại.

## Kết quả xác minh

Không có bản TC-03-01 đến TC-03-19 đầy đủ trong repo. Giữ nguyên Actual lịch sử ở nguồn thành viên. Các ID chỉ được gán theo mô tả đã cung cấp. Các ca EXP trong prompt dùng để kiểm bao phủ kỹ thuật.

| Test ID | Hiện tượng | Trạng thái xác minh | Root Cause | File đã sửa | Kết quả kiểm thử | Việc còn lại |
| --- | --- | --- | --- | --- | --- | --- |
| TC-03-01 / EXP-01 | Vệ sinh An Bình 100.000 bị từ chối | CONFIRMED BUG | `ma_can` v5 bị schema v4 từ chối | Validation, controller, form | Repro cũ đỏ, unit mới và DOM đạt | Lưu trên MySQL và xem trên trình duyệt |
| TC-03-02 / EXP-01 | Bảo trì An Bình 200.000 bị từ chối | CONFIRMED BUG | Cùng lỗi `ma_can`; loại và ngày qua validator cũ | Validation, unit | Repro cũ đỏ, unit mới xanh | Lưu trên MySQL và xem trên trình duyệt |
| EXP-02/03/04 | Tạo chung, thiếu mã căn, căn ngoài quyền | CONFIRMED BUG một phần | Backend cũ kiểm căn tồn tại nhưng thiếu kiểm sở hữu khi tạo | Controller, validation, form | Unit thiếu căn và khác chủ đạt. Integration đã chuẩn bị | MySQL |
| EXP-05/06/07/08 | 0, âm, thập phân, ngày sai | CONFIRMED BUG một phần | Cũ chặn 0/âm nhưng backend nhận số lẻ và ngày có thể bị ép kiểu | Schema, form | Unit đạt, gồm 30/02 và ngày nhuận | HTTP/MySQL |
| TC-03-18 / EXP-09/10/17 | Chuyển phạm vi và đối chiếu tổng | BLOCKED | Chưa có kết quả thực thi API và báo cáo trên DB test | Controller, form, fixture | Mô phỏng `summarizeCashflow` xác nhận chuyển đúng 100.000 giữa căn và chung, tổng chi, doanh thu và lợi nhuận giữ nguyên. Fixture kiểm cập nhật cùng ID và chiều ngược lại | Chạy MySQL fixture một Chủ trọ |
| EXP-11/12/13/14 | Hủy, thiếu lý do, hủy lặp, sửa sau hủy | ALREADY IMPLEMENTED một phần | Có xóa mềm và guard hủy, trước đây ép kiểu lý do | Controller và integration | Guard giữ nguyên, thêm kiểu/độ dài lý do, fixture đã chuẩn bị | MySQL |
| TC-03-15 / EXP-15/16 | Sửa/hủy hoặc bỏ liên kết khoản chi sự cố | ALREADY FIXED ở checkpoint FIX-03 | Cả hai API dùng guard khoản chi sự cố, schema cấm trường nguồn tùy ý | Controller, regression cũ | Test FIX-03 chạy lại đạt. Unit FIX-04 từ chối `ma_su_co` | MySQL |
| EXP-18 | POST đồng thời hoặc thử lại tạo trùng | CONFIRMED GAP | API cũ tạo ID mới ở mỗi POST | Controller, form và test | Unit replay cùng khóa, audit fingerprint và conflict đạt. DOM giữ khóa khi thất bại | MySQL concurrency |
| TC-03 còn lại | Thực thi từng TC theo bước của thành viên | BLOCKED | Chưa có văn bản TC đầy đủ và thiếu DB test | — | Regression tự động không thay cho các ca gốc | Đối chiếu bộ TC gốc và chạy trên DB test |

Chưa xác định ca OUTDATED khác. TC-02-06 tiếp tục là **OUTDATED TEST CASE**. FIX-04 không đổi khoản `CHO_KHAU_TRU`, luồng quyết toán cọc hoặc công thức tài chính.

## Đối chiếu tài chính và hợp đồng API

- Trong cấu hình một Chủ trọ, khi chuyển 100.000 đồng từ An Bình sang Toàn chuỗi, kỳ vọng An Bình giảm 100.000 và chi phí chung tăng 100.000. Tổng chi và lợi nhuận toàn chuỗi giữ nguyên, doanh thu giữ nguyên. Tổng hợp hiện hành chỉ lấy khoản `HIEU_LUC`. Phép tính mô phỏng đạt. Dữ liệu sau PUT/DELETE và tổng HTTP chưa được xác minh trên MySQL.
- Quy tắc hiện hành cho nhiều Chủ trọ vẫn báo riêng khoản chung chưa xác định chủ. Schema khoản Toàn chuỗi không có chủ riêng, nên Thu chi chỉ cho phép tạo/sửa/hủy Toàn chuỗi trong cấu hình một Chủ trọ. Khi có nhiều Chủ trọ, trả 409 `EXPENSE_CHAIN_SCOPE_UNAVAILABLE` và không ghi hoặc chuyển quyền ngầm. Không đổi chính sách báo cáo.
- `GET /api/management/thu-chi` lọc theo căn sở hữu, trả thêm `chainScopeAvailable`. Dropdown gọi `GET /api/management/can-tro?scope=owned`. Lời gọi không có tham số vẫn theo contract hiện hành. POST/PUT khoản chi dùng số JSON nguyên, ngày chuỗi và ID căn tồn tại. Đầu vào dạng chuỗi số hoặc timestamp được yêu cầu đổi sang contract này. Joi trả lỗi theo trường, modal giữ trường nhập khi thất bại. Quyền căn ngoài phạm vi dùng 404 theo quy tắc sở hữu.
- Header POST `Idempotency-Key` là tùy chọn để giữ tương thích client cũ. Web cấp một khóa cho mỗi payload trong modal và dùng lại khi retry. Cùng khóa/cùng người/cùng nội dung trả lại row (200), khóa dùng với dữ liệu khác trả 409. PK và audit trong cùng transaction hỗ trợ nhiều process. Client gửi hai thao tác riêng hoặc bỏ khóa vẫn có thể tạo hai khoản hợp lệ cùng nội dung.
- PUT/DELETE khoản chi thực hiện dưới khóa dòng và ghi audit trong cùng transaction. Mã căn cũ bị xóa khi chuyển sang Toàn chuỗi. Hủy mềm ghi lý do, người và thời điểm. **Không có migration** hay chỉnh schema. Không thay đổi cách tính báo cáo hoặc phân bổ tiền.

## File và sơ đồ

- Backend `src/validations/management.validation.js`, `src/controllers/management.controller.js`. Test `tests/fix04-expense-validation.test.js`, `tests/00-fix04-expenses.integration.test.js`, `tests/01-cashflow-unassigned.integration.test.js`.
- Frontend `src/modules/finance/cashflow.model.mjs`, `src/modules/finance/cashflow.tab.js`, `src/shared/components/view.js`, `tests/cashflow-expenses.test.mjs`.
- Tài liệu `SRS.md`, `usecase.md`, `docs/AUTHZ_MATRIX.md`, `REPORT_FINAL/TEST_CASES.md`. Activity UC19 cần nhánh Một căn/Toàn chuỗi, lỗi theo trường, chuyển phạm vi và hủy mềm. Sequence UC19 cần chỉ ra kiểm quyền căn, PK/audit khi POST lặp và cập nhật cùng ID. Class/ERD không đổi.

## Kiểm thử thật và rủi ro

| Lệnh | Kết quả |
| --- | --- |
| Backend `npm.cmd run test:unit` | 296/296 đạt. Tăng 3 ca về validator, quyền/replay và đối chiếu tổng. Canary upload trước/sau giống nhau, bộ quét `innerHTML` 0 vi phạm. |
| Frontend `node --test --test-concurrency=1 tests/*.test.mjs` | 188 đạt, 1 live DB bỏ qua, 0 lỗi. Tăng 1 ca DOM khoản chi. |
| Frontend `npm.cmd run build` | Đạt, 114 module. |
| `node --check` hai file integration và `git diff --check` | Đạt. |
| Backend `node scripts/run-test-suite.js integration 00-fix04-expenses` | Blocked trước ghi DB. `Missing required integration-test variable: TEST_DB_NAME`. Kiểm tra TCP trả `connect ECONNREFUSED 127.0.0.1:3307`. |
| Browser/E2E | Blocked do chưa có backend nối DB test riêng. DOM test dùng fixture API. |

Phép thử phủ định tạm bỏ kiểm sở hữu căn làm ca quyền đỏ. Khôi phục thì 3/3 test mục tiêu xanh. Rủi ro trước tích hợp là điều phối concurrent POST trên MySQL, tổng tiền thực khi chuyển phạm vi, tương thích client gọi trực tiếp schema cũ và các TC chưa được cung cấp. Dữ liệu tài chính thật không được dùng.
