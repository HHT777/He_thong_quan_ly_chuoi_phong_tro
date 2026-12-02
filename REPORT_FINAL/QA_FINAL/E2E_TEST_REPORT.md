# Kịch bản E2E FINAL QA

E2E thực dùng trình duyệt, Backend và MySQL riêng. Cả 12 kịch bản dừng trước fixture do MySQL. Chrome dùng API mô phỏng đạt cho các tương tác thanh toán Khách thuê được ghi riêng trong [regression](REGRESSION_TEST_REPORT.md).

| ID | Kịch bản | Bằng chứng tự động hiện có | Kết quả E2E | Đối chiếu khi DB hoạt động |
| --- | --- | --- | --- | --- |
| E2E-01 | Căn → phòng → khách → hợp đồng → cọc | KT-03/04, authz | BLOCKED | Trạng thái phòng, cọc, cùng hợp đồng ở hai vai trò |
| E2E-02 | Gửi ảnh sự cố, trùng, tiếp nhận, hoàn tất | FIX-01/02, KT-12 | BLOCKED | Chủ/khách, audit trước sau, thông báo đúng một lần, process đồng thời |
| E2E-03 | Hoàn tất phí Chủ trọ 30.000 | FIX-03 | BLOCKED | Khoản chi duy nhất, chi căn/chuỗi, lợi nhuận, từ chối sửa/hủy khoản liên kết |
| E2E-04 | Phí Khách 65.000 và thanh lý | FIX-03, move-out settlement | BLOCKED | Phiếu và cọc chưa đổi trước thanh lý, khấu trừ một lần, cọc không đủ |
| E2E-05 | Điện/OCR → Nháp → gửi | KT-07, billing lifecycle | BLOCKED | Chỉ số, đơn giá, tiền nước theo người, nháp ẩn với khách |
| E2E-06 | Nộp và xác nhận minh chứng | FIX-05/06, Chrome mock | BLOCKED | Đối chiếu sổ 400.000 → 700.000, retry và cạnh tranh số dư |
| E2E-07 | Hủy một lần thu | FIX-05/06, Chrome mock | BLOCKED | Trở về 400.000, giữ lần thu cũ, hủy lặp giữ số dư |
| E2E-08 | Thu hàng loạt | Fixture PAY-22/23 | BLOCKED | Hai phiếu, phiếu thứ ba, thử lại và lỗi cục bộ |
| E2E-09 | Gia hạn, trả phòng, quyết toán | KT-09/10, settlement | BLOCKED | Lý do, ngày hiệu lực, trạng thái phòng, tài khoản, hợp đồng, cọc |
| E2E-10 | Báo cáo tháng/quý/năm | Report UI, cashflow export | BLOCKED | Căn/chuỗi, kỳ trống, lỗ, chi chung, hủy thu/chi, Excel |
| E2E-11 | Quyền hai chủ/hai khách | Authz unit, DTO whitelist, FINAL QA scope | BLOCKED | Căn/phòng, phiếu, ảnh, tài sản, giữ phòng, công nợ, báo cáo và audit |
| E2E-12 | Thông báo | KT-13, notification-ownership | BLOCKED | Người nhận, gửi lặp, đọc tất cả, phân trang, đích, lỗi mạng |

Không có bộ ảnh OCR đã gán nhãn trong phạm vi bằng chứng lần này. Chưa có kết quả accuracy.

## Chốt E2E sau checkpoint UI/UX

| FIX | Test Case | Kết quả Mock trước đó | Kết quả E2E thực tế | Minh chứng | Trạng thái cuối |
| --- | --- | --- | --- | --- | --- |
| 01–02 | E2E-02, sự cố, tiếp nhận, gửi lặp và quyền | Thao tác UI với fixture | Chưa có DB test cho hai vai trò | [UI/UX](UI_UX_REGRESSION_REPORT.md) | BLOCKED |
| 03 | E2E-03/04, ba nhánh phí và quyết toán | Kiểm các trạng thái biểu mẫu | Chưa hoàn tất hoặc quyết toán qua Backend thật | [Đối soát](FINANCIAL_RECONCILIATION_REPORT.md) | BLOCKED |
| 04 | TC-03-01/02/18, UUID v5 và phạm vi khoản chi | Gửi đúng mã và chuyển phạm vi trên fixture | Chưa xác nhận bản ghi và tổng chi trên MySQL | [Test Case](TEST_CASES_UPDATED.md) | BLOCKED |
| 05–06 | E2E-06/07, 15 bước nộp ảnh, đóng ảnh, xác nhận, làm mới và hủy | Ảnh, thao tác, số dư DTO và lịch sử đã kiểm một phần | Chưa chạy hai phiên Chrome với Backend/MySQL thật | [Thiết lập](MYSQL_TEST_SETUP.md) | BLOCKED |

Các kịch bản ngoài FIX-01–06 trong bảng lịch sử FINAL QA giữ nguyên.
