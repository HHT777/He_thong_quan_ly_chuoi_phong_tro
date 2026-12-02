# Bản chạy lại Test Case

Ngày kiểm thử **02/12/2026**. SHA nền **7434660ffc341423244c5c4af9cac13d07585f6a** kèm working tree ghi trong [regression](REGRESSION_TEST_REPORT.md). Các dòng nhóm trùng nghiệp vụ dùng một kết luận theo tầng. PASS chỉ áp dụng cho ca hoặc phạm vi mô phỏng ghi rõ. Hồ sơ gốc giữ ở [TEST_CASES.md](../TEST_CASES.md).

| Test ID | Expected Result | Actual Result | Kết quả | Commit SHA | Ngày kiểm thử | Minh chứng |
| --- | --- | --- | --- | --- | --- | --- |
| TC-01/UC-01, TC-02/UC-02 | Yêu cầu đặt lại và quản lý tài khoản theo quyền | Unit auth/session qua, luồng hai tài khoản thật chưa chạy | PARTIAL | 7434660 + tree | 02/12/2026 | KT-02, authz |
| TC-01-03 và 03B, TC-01-04/05/13/14 | Retry kỹ thuật duy nhất, khác loại/ưu tiên vẫn cảnh báo nếu trùng nghiệp vụ, chỉ cảnh báo sự cố mở | Test và code FIX-02 hiện có; cạnh tranh nhiều process MySQL chưa chạy | PARTIAL | 7434660 + tree | 02/12/2026 | FIX-02, KT-12 |
| TC-02-03 | Đổi ưu tiên khi tiếp nhận và giữ dữ liệu gốc | Unit và mô phỏng modal đạt; lần ghi DB chưa chạy | PARTIAL | 7434660 + tree | 02/12/2026 | FIX-01 |
| TC-02-11 | Đúng căn/phòng theo dữ liệu quan hệ, thứ tự trước phân trang và lịch sử phân loại | Regression kiểm tra thứ tự và lọc; minh chứng cặp căn/phòng bị lệch chưa có fixture tái hiện | PARTIAL | 7434660 + tree | 02/12/2026 | FIX-01; cần đối chiếu fixture và mô tả gốc |
| TC-02-06 cũ | Khoản 65.000 cộng phiếu tháng | SRS BR-48 yêu cầu CHO_KHAU_TRU và xử lý lúc quyết toán | OUTDATED | 7434660 + tree | 02/12/2026 | SRS, FIX-03 |
| TC-02-04/05/06 mới/07/08/09/10, TC-03-15 | Ba nhánh chi phí, rollback, khóa khoản chi liên kết | Unit nhánh transaction đạt; dữ liệu trước/sau MySQL chưa chạy | PARTIAL | 7434660 + tree | 02/12/2026 | fix03-incident-finance |
| TC-03-01/02 | UUID v4/v5 hợp lệ với căn tồn tại và có quyền | Unit validation/serialize đạt; ghi DB riêng chưa chạy | PARTIAL | 7434660 + tree | 02/12/2026 | fix04-expense-validation |
| TC-03-18 | Có khoản 100.000 đã ghi, đổi phạm vi trên cùng ID và giữ tổng chuỗi | Mô phỏng tổng chi đạt; đối chiếu SQL bị chặn | PARTIAL | 7434660 + tree | 02/12/2026 | FIX-04 |
| TC-03/UC-06, TC-04/UC-09, TC-05/UC-10 | Hợp đồng hợp lệ, OCR và xác nhận số đúng quyền | Unit/fixture đạt. Chưa chạy ảnh OCR thực và vòng đời DB | PARTIAL | 7434660 + tree | 02/12/2026 | contract, KT-07, OCR unit |
| TC-06/UC-11, TC-07/08/09, TC-13/14/15 | Ghi nhận, trả phòng, quyết toán, duyệt, gửi phiếu, công nợ, giữ phòng | Bộ hồi quy unit đạt; kịch bản DB chưa chạy | PARTIAL | 7434660 + tree | 02/12/2026 | Có danh sách E2E tương ứng |
| TC-10/11/12 theo UC-17/19 | Chuỗi sự cố, khoản chi, báo cáo và hủy | Unit và UI mô phỏng; đối chiếu DB bị chặn | PARTIAL | 7434660 + tree | 02/12/2026 | FIX-01/03/04 |
| TC-04-06–09 | Nộp/chờ/xác nhận, không ghi thu lúc chờ | Validation/Chrome mock đạt, số liệu MySQL chưa có | PARTIAL | 7434660 + tree | 02/12/2026 | PAY-01–17 |
| TC-04-10–12 | Hủy riêng A, giữ B, lý do và lịch sử | UI regression chạy; fixture tài chính chờ DB | PARTIAL | 7434660 + tree | 02/12/2026 | PAY-18–21 |
| TC-04-14/15 | Xác nhận cạnh tranh và thu hàng loạt đúng phạm vi | Runner dừng ở cấu hình, fixture chưa chạy | BLOCKED | 7434660 + tree | 02/12/2026 | PAY-15/22 |
| TC-04-18 | Xem ảnh có quyền, báo riêng tệp mất | Kiểm tra DOM và API contract đạt; chưa đối chiếu ảnh demo | PARTIAL | 7434660 + tree | 02/12/2026 | PAY-10–12 |
| TC-05-01 | Trạng thái phiếu đúng, quá hạn riêng | Frontend và Chrome mock đạt | PASS | 7434660 + tree | 02/12/2026 | TEN-PAY-01/02, phạm vi UI |
| TC-05-02/03 | Nháp và tài nguyên người khác bị giới hạn | Unit kiểm tra scope/DTO. HTTP tích hợp hai khách chưa chạy | PARTIAL | 7434660 + tree | 02/12/2026 | TEN-PAY-13/14 |
| TC-05-04/06 | Lịch sử và số dư làm mới cùng Chi tiết, giữ giao dịch hủy | Chrome mock đạt, cặp tài khoản thực chưa chạy | PARTIAL | 7434660 + tree | 02/12/2026 | TEN-PAY-09–12 |
| TC-05-05 | Lọc 09/2026, 10/2026 và tất cả kỳ | Chrome mock và unit race đạt trong phạm vi UI | PASS | 7434660 + tree | 02/12/2026 | TEN-PAY-15 |
| TC-05-07/08 | Nộp ảnh, báo lỗi đúng trường, retry | Chrome mock đạt; backend validation unit đạt; MySQL chờ | PARTIAL | 7434660 + tree | 02/12/2026 | TEN-PAY-03–08 |
| TC-06-01 | Tách tổng phải thu và doanh thu thực nhận | SRS/contract đã đối chiếu; không có bản ghi Actual gốc hoặc dữ liệu run | BLOCKED | 7434660 + tree | 02/12/2026 | Báo cáo đối soát |
| TC-06-05 | Kỳ trong input và Expected giống nhau | Không có bảng gốc để chọn kỳ đúng | NOT RUN | 7434660 + tree | 02/12/2026 | Cần bản ca của nhóm |
| TC-06-11 | Dữ liệu tiền điều kiện khớp Actual | Không có bảng gốc để kiểm tra chênh lệch từng dòng | NOT RUN | 7434660 + tree | 02/12/2026 | Cần bản ca của nhóm |
| TC-06-12 | Lợi nhuận khớp thực nhận trừ chi hiệu lực | Kiểm tra mô hình báo cáo; chưa có số sổ trong MySQL | BLOCKED | 7434660 + tree | 02/12/2026 | cashflow, báo cáo đối soát |
| TC-06-13 | Kỳ tiền điều kiện khớp kỳ kiểm tra | Không có bảng gốc để kết luận Expected | NOT RUN | 7434660 + tree | 02/12/2026 | Cần bản ca của nhóm |

Thống kê theo **25 dòng kết luận** ở trên, gồm PASS 2, FAIL 0, PARTIAL 16, BLOCKED 3, NOT RUN 3 và OUTDATED 1. Phạm vi TC-06 ưu tiên lấy từ yêu cầu FINAL QA vì workspace có bảng truy vết và báo cáo FIX, chưa thấy bảng ghi kết quả từng bước thuộc nhóm TC-06.

## Theo dõi nghiệm thu thật

| FIX | Test Case | Kết quả Mock trước đó | Kết quả E2E thực tế | Minh chứng | Trạng thái cuối |
| --- | --- | --- | --- | --- | --- |
| 01–02 | TC-02-03/11 và TC-01-03/03B/04/05/13/14 | Đã thao tác một phần trên UI, giữ khóa khi retry | Chưa kiểm dữ liệu, quyền và concurrency | [E2E](E2E_TEST_REPORT.md) | BLOCKED |
| 03 | TC-02-04/05/06 mới/07/08/09/10 | Kiểm cách hiển thị các nhánh phí | Chưa chạy quyết toán hoặc đối chiếu phiếu tháng | [Đối soát](FINANCIAL_RECONCILIATION_REPORT.md) | BLOCKED |
| 04 | TC-03-01/02/18 | Giữ form và mô phỏng chuyển phạm vi | Chưa tạo khoản chi trên DB test | [Đối soát](FINANCIAL_RECONCILIATION_REPORT.md) | BLOCKED |
| 05 | TC-04-06–15/18 | Đóng ảnh và menu đã kiểm lại; xác nhận/hủy trên fixture | Chưa chạy thanh toán và thu nhiều phiếu thật | [UI/UX](UI_UX_REGRESSION_REPORT.md) | BLOCKED |
| 06 | TC-05-01–08 | Chrome kiểm upload, retry và DTO mô phỏng | Chưa đăng nhập hai phiên trên Backend/MySQL test | [E2E](E2E_TEST_REPORT.md) | BLOCKED |

Giữ số đếm 25 dòng của FINAL QA và kết quả lịch sử.
