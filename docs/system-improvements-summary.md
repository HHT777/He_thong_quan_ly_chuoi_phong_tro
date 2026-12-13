# Tổng kết cải tiến hệ thống quản lý chuỗi phòng trọ

Bảng dùng thứ tự của tài liệu phạm vi `confirm.md` ở thư mục gốc. Cột bằng chứng dẫn tới mã nguồn hoặc tài liệu có test tương ứng. Mã ở cột cuối được giải thích trong [bộ kịch bản demo](demo-scenarios.md).

| # | Nội dung | Trạng thái | Phase | Bằng chứng | Demo |
|---|---|---|---|---|---|
| 1 | Thanh toán, phiếu thu, công nợ | Hoàn thành | 1, 5A, 9 | [Vòng đời đối soát](payment-lifecycle.md), [service ghi thu](../phong-tro-backend/src/services/paymentLifecycle.service.js), migration 025–027 và [kiểm trạng thái cọc legacy](deposit-lifecycle.md) | CN-01 đến CN-04, MC-01 |
| 2 | Chi phí điện, nước và lợi nhuận | Một phần | 3A, 3B | [Kiểm thử báo cáo](../phong-tro-backend/tests/phase3a-supplier-costs.integration.test.js), [gợi ý lượng điện](../phong-tro-backend/tests/phase3b-electricity.integration.test.js), migration 029. Điện có gợi ý theo chỉ số, nước nhập theo nguồn đã chọn. | DN-1 đến DN-3, DN-METER, DN-MISSING |
| 3 | Rút yêu cầu đã gửi | Hoàn thành | 4 | [Kiểm thử rút và đề nghị hủy](../phong-tro-backend/tests/phase4-move-out-cancel.integration.test.js), [route sự cố](../phong-tro-backend/src/routes/mvp.routes.js), migration 031 | TP-03 đến TP-05 |
| 4 | Xử lý trả phòng ngay và trạng thái hợp đồng | Hoàn thành | 2, 4, 7 | [Kiểm thử trả phòng và khóa tài khoản](../phong-tro-backend/tests/phase2-moveout-account.integration.test.js), [quyết toán và tiền nước hồi tố](../phong-tro-backend/tests/move-out-settlement.integration.test.js) | TP-01, TP-02 |
| 5 | Chủ trọ xác nhận khóa tài khoản sau thanh lý | Hoàn thành | 2, 3B, 4 | [Tác vụ khóa](../phong-tro-backend/src/services/accountLockTask.service.js), [quyền chỉ xem](../phong-tro-backend/src/middleware/settledTenantAccess.js), migration 028 và 030 | TK-01, TK-02 |
| 6 | Điều hướng thông báo đến đối tượng | Một phần | 4, 5A | [Ma trận](notification-matrix.md), [kiểm thử đích thông báo](../phong-tro-backend/tests/phase4-notification-target.integration.test.js). Đích chính xác từng sự kiện MOCKPAY chờ D44. | TB-01 |
| 7 | Cổng thanh toán và PostgreSQL | Một phần | 5A, 5B, 6A, 7 | [MOCKPAY](payment-simulator.md), [kiểm thử webhook](../phong-tro-backend/tests/phase5a-payment.integration.test.js), migration 032, [quyết định D60 giữ MySQL](postgres-assessment.md#quyết-định). Tích hợp nhà cung cấp thật chưa xác minh. | MP-01 đến MP-06 |
| 8 | Demo reset qua Docker | Hoàn thành | 5B | [Hướng dẫn demo](demo-mode.md), [guard PowerShell](../scripts/demo/reset-plan.test.ps1), [selftest](../scripts/demo/selftest.ps1) | Toàn bộ bộ seed |
| 9 | Các mock bổ sung và tái lập dữ liệu | Một phần | 5A, 5B | [Seed kịch bản](../phong-tro-backend/demo/scenarios.cjs), [kiểm chứng API](../phong-tro-backend/demo/verify.cjs). Đồng hồ toàn cục và dữ liệu lệch đối soát chưa có. | DN-METER, MP-04, TB-01, MC-01 |
| 10 | File xác nhận ở thư mục gốc | Hoàn thành | 0, 5C | Bảng trong `confirm.md` là đầu vào phạm vi, [lịch sử thực thi](../PROGRESS.md) là kết quả kiểm chứng. | Ngoài phạm vi demo |

## Quyết định nghiệp vụ

Danh sách dưới đây dùng tên ngắn từ [CODEX_TASK.md](../CODEX_TASK.md#1-các-quyết-định-đã-chốt).

- D1 Cách tính lợi nhuận
- D2 Nguồn chi phí nước
- D3 Rút yêu cầu trả phòng
- D4 Quyền khách sau thanh lý
- D5 Trả phòng ngay
- D6 PostgreSQL
- D7 Reset demo
- D8 Bổ sung
- D9 Minh chứng chờ quá lâu
- D10 Giao dịch thay thế
- D11 Tiền thừa
- D12 Quyền sau thanh lý
- D13 Xác nhận khóa
- D14 Lịch nhắc khóa
- D15 Xử lý trả ngay
- D16 Tài khoản khóa từ trước
- D17 Người đứng tên
- D18 Xuất chứng từ
- D19 Người ở cùng
- D20 Kỳ và ngày trả NCC
- D21 Chi phí NCC
- D22 Khoản chi cùng kỳ
- D23 Ước tính
- D24 Khóa kỳ
- D25 Báo cáo
- D26 Phiên khách sau khóa
- D27 Bất biến kỳ đã khóa
- D28 Gợi ý lượng điện
- D29 Xác nhận chi phí
- D30 Báo cáo kỳ khóa
- D31 Thao tác ảnh hưởng kỳ khóa
- D32 Phiên khi mở khóa
- D33 Phiên khi đổi mật khẩu
- D34 Rút và đề nghị hủy
- D35 Đích thông báo
- D36 Báo cáo hỗn hợp
- D37 Căn gốc của phiếu
- D38 Kiểm thử frontend
- D39 Cổng MOCKPAY
- D40 Phiên chờ duy nhất
- D41 SUCCESS đến trễ
- D42 Đối soát webhook
- D43 Đối soát lệch mã phiếu
- D44 Liên kết sự kiện
- D45 Cô lập demo
- D46 MOCKPAY trong demo
- D47 Reset có bảo vệ
- D48 Thời gian demo
- D49 Kịch bản demo
- D50 Dữ liệu demo
- D51 Phản hồi 404 đồng nhất
- D52 Đánh giá PostgreSQL
- D53 File mẫu môi trường
- D54 Báo cáo tổng kết
- D55 Tiền nước thanh lý hồi tố
- D56 Quyền ghi phòng legacy
- D57 Tạo sự cố legacy
- D58 Rà quyền ghi
- D59 Giữ nguyên các lỗi test còn lại trong Phase 7
- D60 Giữ MySQL
- D61 Chủ sở hữu khách nháp
- D62 Quyền ghi khách có hợp đồng
- D63 Phạm vi vi phạm hợp đồng
- D64 Tài khoản khách chưa có hợp đồng
- D65 Đo đồng thời cọc legacy, xử lý theo D68
- D66 Phạm vi đọc legacy
- D67 Phạm vi route ghi trong manifest
- D68 Trạng thái và khóa cọc legacy
- D69 Đối soát cọc cũ chỉ đọc
- D70 Rà các đường ghi tiền legacy khác
- D71 Đóng băng bản phát hành
- D72 Hướng dẫn bảo vệ đồ án

## Migration

| Mã | Mục đích |
|---|---|
| 025 | Chặn hai biên nhận cùng trỏ một giao dịch và báo dữ liệu trùng trước khi thêm unique. |
| 026 | Liên kết giao dịch thay thế tới giao dịch gốc đã hủy. |
| 027 | Ghi sổ tiền thừa, trạng thái đối soát và liên kết giao dịch bù. |
| 028 | Tạo tác vụ xác nhận khóa tài khoản sau thanh lý. |
| 029 | Lưu hóa đơn nhà cung cấp theo phiên bản, khóa kỳ và liên kết khoản chi được thay thế. |
| 030 | Lưu mốc thu hồi phiên đăng nhập tới mili giây. |
| 031 | Lưu lịch sử đề nghị hủy lịch trả phòng và ràng buộc một đề nghị mở. |
| 032 | Lưu phiên MOCKPAY, nhật ký webhook và ràng buộc chống trùng. |
| 033 | Ghi chủ tạo hồ sơ khách mới, giữ NULL cho hồ sơ cũ. |

Đường dẫn up/down và cách áp dụng nằm trong [bảng migration](migrations-to-apply.md).

## Hạn chế đã biết

[Các lỗi đã biết](known-issues.md) ghi baseline còn lỗi và hai phát hiện D70. [Rà quyền ghi](authz-sweep.md) ghi các bản sửa phân quyền Phase 8, giới hạn kiểm chứng và hồ sơ cũ giữ NULL theo D61. [Backlog](backlog.md) ghi các mục D19, D36, D37, D44, D48, chia tiền thừa qua nhiều phiếu, KT03 và hoàn tiền tự động. Ảnh hưởng trên dữ liệu DEV chưa xác minh. [Ghi chú phát hành](release-notes.md) · [Checklist nâng cấp](upgrade-checklist.md) · [Hướng dẫn bảo vệ](defense-guide.md)

## Cách chạy lại kiểm chứng

- Backend unit. Từ `phong-tro-backend`, chạy `npm run test:unit` với [preload chặn MySQL](../phong-tro-backend/scripts/unit-test-isolation.js).
- Integration. Từ `phong-tro-backend`, cấu hình `TEST_DB_*` cho MySQL cô lập theo [mẫu test](../phong-tro-backend/test.env.template), rồi chạy `npm run test:integration`. [Runner](../phong-tro-backend/scripts/run-test-suite.js) tạo lại schema test đã được guard cho từng file. Các giá trị test phải xác nhận đúng MySQL cô lập trước khi chạy.
- Frontend. Từ `phong-tro-frontend`, chạy `npm test` và `npm run build`. [Cấu hình runner](../phong-tro-frontend/package.json).
- Demo. Từ thư mục gốc, gọi `scripts/demo/start-demo.ps1`, dùng tài khoản trong [bảng kịch bản](demo-scenarios.md), rồi kiểm từng màn hình và số liệu. [Hướng dẫn PowerShell 5](demo-mode.md).
- Tự kiểm demo. Từ thư mục gốc, gọi `scripts/demo/selftest.ps1` để dựng project riêng, chèn lỗi seed, kiểm API, reset, so sánh hai lần seed và dọn project. [Kết quả mẫu](../PROGRESS.md).
