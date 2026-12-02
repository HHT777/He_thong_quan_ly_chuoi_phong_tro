# FINAL QA · Nghiệm thu hệ thống quản lý chuỗi phòng trọ

**RELEASE CANDIDATE – PENDING INTEGRATION VERIFICATION** · 02/12/2026 · `merge/tenant-overlay`.

Checkpoint FIX-06 **7434660ffc341423244c5c4af9cac13d07585f6a**. Giữ nguyên FIX-01 `50e575b`, FIX-02 `6b81add`, FIX-03 `ddb2d87`, FIX-04 `aa3fee9`, FIX-05 `d7cd864`. Regression toàn phần không cần DB chạy trên SHA nền này kèm working tree sau các sửa QA. Kiểm tra bản sạch được ghi riêng.

| Hạng mục | Trạng thái | Kết quả thực tế | Minh chứng | Việc còn lại |
| --- | --- | --- | --- | --- |
| FIX-01 – quản lý sự cố | IMPLEMENTED – PARTIALLY VERIFIED | UI và unit giữ mục đích modal, thứ tự và phân loại gốc | [Test chạy lại](TEST_CASES_UPDATED.md) | Đối chiếu audit, ảnh, tiếp nhận và căn/phòng trên DB |
| FIX-02 – chống trùng | IMPLEMENTED – PARTIALLY VERIFIED | Tách replay kỹ thuật, nghi trùng nghiệp vụ và quyền thông tin theo code/test | [FIX-02](../FIX_02_INCIDENT_DUPLICATE.md) | Đua request và hai process trên MySQL |
| FIX-03 – chi phí sự cố | IMPLEMENTED – PARTIALLY VERIFIED | Unit nhánh phí/chờ khấu trừ đạt. TC-02-06 cũ lỗi thời. Hai lỗi cú pháp của bản sạch được định vị và xác minh bản sửa | [Đối soát](FINANCIAL_RECONCILIATION_REPORT.md) | Đóng gói hai hunk, kiểm rollback, cọc không đủ và khấu trừ một lần |
| FIX-04 – khoản chi | IMPLEMENTED – PARTIALLY VERIFIED | UUID v4/v5 và chuyển phạm vi có unit/mô phỏng | [Test chạy lại](TEST_CASES_UPDATED.md) | TC-03-18, tiền trước/sau và giữ cùng ID trên DB |
| FIX-05 – Backend/Chủ trọ | IMPLEMENTED – PARTIALLY VERIFIED | API ảnh chung, validation và mô phỏng giao dịch qua hồi quy | [Contract](../PAYMENT_API_CONTRACT.md) | Khóa, quyền, hủy, thu batch và đối chiếu doanh thu trên MySQL |
| FIX-06 – Khách thuê | IMPLEMENTED – PARTIALLY VERIFIED | Hồi quy và Chrome mock đạt, giữ số dư theo DTO và trạng thái riêng | [Hồi quy](REGRESSION_TEST_REPORT.md) | Chạy hai vai trò với dữ liệu thật của DB test |
| Hồi quy | PASS ở tầng chạy được | 302 Backend Unit; 193 Frontend, 1 skip; 6 API/schema contract | [Hồi quy](REGRESSION_TEST_REPORT.md) | Chạy sạch trên ứng viên hợp nhất |
| Build / triển khai từ đầu | PARTIAL | Working tree build đạt; SHA sạch fail; cài offline và build sau khi chép hai thân hàm sửa đạt | [Hồi quy](REGRESSION_TEST_REPORT.md) | Mẫu env, migration, OCR, readiness và hai đăng nhập từ ứng viên sạch |
| MySQL, E2E và tài chính | BLOCKED | TCP 3307 ECONNREFUSED, thiếu TEST_DB_NAME. 12 E2E bị chặn. Chưa có Actual từ sổ MySQL | [MySQL](MYSQL_TEST_SETUP.md) · [E2E](E2E_TEST_REPORT.md) · [Đối soát](FINANCIAL_RECONCILIATION_REPORT.md) | Hoàn thành cả ba cổng trước merge |
| Rà soát quyền | PARTIAL | Vá quyền giữ phòng, tài sản và công nợ thủ công trong working tree; 3 unit guard đạt | `final-qa-owner-scope.test.js`, [ma trận](TRACEABILITY_MATRIX.md) | Hai chủ/hai khách và quyền vận hành job lập phiếu toàn hệ thống |

25 dòng kết luận Test Case gồm **2 PASS** phạm vi UI, **16 PARTIAL**, **3 BLOCKED**, **3 NOT RUN**, **1 OUTDATED**, **0 FAIL**. Lỗi build thuộc kiểm tra ứng viên sạch và được ghi riêng. Bộ ca do thành viên chạy có các thiếu sót nguồn và dữ liệu tiền điều kiện được ghi trong bản chạy lại.

Hai cổng P0 là bản sạch chưa chứa hai hunk sửa cú pháp và thiếu kiểm chứng MySQL/tài chính/E2E. Các mục P1/P2 ở [hạn chế](KNOWN_ISSUES.md). Tài liệu năm chương và sơ đồ được đối chiếu trong [cập nhật Word](REPORT_UPDATE_TODO.md) và [cập nhật sơ đồ](DIAGRAM_UPDATE_TODO.md). Quyết định merge ở [checklist](RELEASE_CHECKLIST.md).
