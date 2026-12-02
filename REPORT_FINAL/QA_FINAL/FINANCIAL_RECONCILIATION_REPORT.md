# Đối soát tài chính

Dữ liệu minh họa trong cột trước/sau là **fixture dự kiến**. Actual ghi rõ tầng kiểm thử. MySQL chưa chạy, vì vậy chưa có số sổ cái thực tế để đối chiếu.

| Nghiệp vụ | Dữ liệu trước | Dữ liệu sau | Expected | Actual | Pass/Fail |
| --- | --- | --- | --- | --- | --- |
| Sự cố Chủ chịu | Chi hiệu lực X | X + 30.000 | 1 khoản chi thuộc căn, phiếu/nợ giữ nguyên | Unit FIX-03 xác nhận ghi trong cùng transaction mô phỏng | PARTIAL |
| Khách chịu phí | Phiếu tháng, cọc hiện có | CHO_KHAU_TRU 65.000 | Phiếu/nợ/cọc hiện tại giữ nguyên; xử lý một lần khi quyết toán | Unit FIX-03 xác nhận nhánh và transaction mô phỏng | PARTIAL |
| Chi phí 0 | Sự cố đang xử lý | Hoàn tất | Không phát sinh dòng tài chính | Unit FIX-03 xác nhận nhánh | PARTIAL |
| Chuyển phạm vi khoản chi | Căn 100.000 | Chung 100.000 | Cùng ID; tổng chi/lợi nhuận toàn chuỗi giữ nguyên | Unit mô phỏng FIX-04 đạt; không có số đọc MySQL | PARTIAL |
| Nộp, retry minh chứng | Phiếu 1.000.000; đã thu 400.000, dư 600.000 | Một giao dịch chờ 300.000 | Đã thu 400.000, còn 600.000; doanh thu giữ nguyên | Chrome mock hiển thị 600.000 và khóa không đổi; số giao dịch và doanh thu trên DB chưa đo | PARTIAL |
| Xác nhận, lặp hoặc xác nhận đồng thời | 400.000 / 600.000 | 700.000 / 300.000 | Một khoản thu thêm 300.000; lần lặp và thao tác từ tab cũ không ghi thêm | 300.000 hiển thị từ DTO mock; chưa có DB Actual | BLOCKED |
| Rollback ghi khoản thu | Giao dịch chờ | Giữ chờ và giữ số dư | Mọi cập nhật tài chính rollback cùng nhau | Fixture injection đã có, MySQL chưa chạy | BLOCKED |
| Hủy một lần thu trong hai lần | 700.000 / 300.000 | 400.000 / 600.000 | Lần 400.000 còn hiệu lực. Lần 300.000 hủy, doanh thu giảm 300.000 một lần; giữ lý do/lịch sử | Chrome mock thấy 600.000 và trạng thái hủy; dòng thu/DB chưa đo | PARTIAL |
| Thu hàng loạt | Hai phiếu đã chọn, một phiếu ngoài chọn | Hai giao dịch | Ghi 2 dòng; phiếu thứ ba giữ nguyên. Thu chọn từng khoản giữ phần đã thu khi lỗi | Fixture API đã có, MySQL chưa chạy | BLOCKED |
| Mốc nợ kỳ | Còn thiếu ngày 05, 06, 10, 11 | Quá hạn từ 06, snapshot từ 11 | Dư hiện tại vẫn thay đổi sau chốt | Kiểm tra logic `actionDue`, suite unit đạt; cron MySQL chưa chạy | PARTIAL |
| Giảm trừ, hoàn cọc, cọc không đủ | Tổng dòng có dấu, cọc và khoản chờ | Phân bổ/hoàn và nợ sau thanh lý theo quyết toán | Không trùng doanh thu khấu trừ cọc; lợi nhuận = thực nhận − chi hiệu lực | Unit quyết toán và báo cáo có trong bộ hồi quy; chưa đối chiếu sổ liên bảng | PARTIAL |
| Phân quyền tài chính | Hai chủ và hai khách | Dữ liệu bên kia giữ nguyên | Dư, ảnh, phiếu và báo cáo theo phạm vi | Unit guard và DTO đạt; chưa đo MySQL | BLOCKED |

Nguồn đọc gồm phiếu và chi tiết, giao dịch, khoản thu và khoản chi hiệu lực, biên bản trả phòng, cọc, khấu trừ, hoàn cọc và chi phí sự cố. Snapshot công nợ theo kỳ và số dư hiện tại cần đối chiếu riêng; dự thảo không đưa vào công nợ.

## Đối soát sau checkpoint UI/UX

| FIX | Test Case | Kết quả Mock trước đó | Kết quả E2E thực tế | Minh chứng | Trạng thái cuối |
| --- | --- | --- | --- | --- | --- |
| 03 | Ba nhánh 30.000 đ, 0 đ, 65.000 đ | Biểu mẫu hiện thông tin chờ khấu trừ | Chưa có số khoản chi, phiếu, cọc, công nợ và quyết toán trước/sau | [Thiết lập](MYSQL_TEST_SETUP.md) | BLOCKED |
| 04 | TC-03-18, chuyển Một căn sang Toàn chuỗi | Cùng ID, mã căn được xóa trên fixture | Chưa đo phần chi của căn, chi chung hoặc tổng chuỗi | [UI/UX](UI_UX_REGRESSION_REPORT.md) | BLOCKED |
| 05–06 | Minh chứng 300.000 đ trên phiếu đã thu 400.000 đ | DTO mock hiển thị dư 600.000 → 300.000 → 600.000 đ | Chưa đo dư nợ, khoản thu, doanh thu, hủy và xác nhận lần hai | [E2E](E2E_TEST_REPORT.md) | BLOCKED |

Các số trên là kỳ vọng fixture. Lượt chốt chưa có Actual từ MySQL.
