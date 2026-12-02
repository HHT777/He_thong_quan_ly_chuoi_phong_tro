# Điều kiện chuẩn bị merge

**RELEASE CANDIDATE – PENDING INTEGRATION VERIFICATION.** Chưa đề xuất merge hoặc phát hành chính thức.

| Hạng mục | Trạng thái | Điều kiện còn lại |
| --- | --- | --- |
| Checkpoint FIX-01–06 | Đạt kiểm tra lịch sử | Giữ SHA, đưa phần sửa sau checkpoint vào ứng viên bằng commit có phạm vi rõ |
| Conflict và thay đổi nhóm | Không thấy conflict, Git index trống | Rà soát các tệp sửa dở, migration và tài liệu từ overlay trước đóng gói |
| Secret/dữ liệu cá nhân | Không có .env hoặc uploads trong danh sách file checkpoint FIX-06 | Rà soát nội dung cuối và fixture trước merge; commit mẫu cấu hình đã làm sạch khi được duyệt |
| Dependency/lockfile | npm ci offline hai ứng dụng đạt trên bản sạch | Rà soát cảnh báo và advisory khi có quyền mạng |
| Build | Working tree đạt. SHA sạch fail; bản sạch vá hai hàm đạt | Bắt buộc build sạch ứng viên sẽ merge |
| API Contract và schema | 6 ca contract đạt trên working tree | Chạy verifier trên MySQL 8 và đặc tả lại quyền job toàn chuỗi |
| Phân quyền | Ba unit scope mới đạt | Hai chủ và hai khách trên DB riêng, gồm tài chính và luồng nhạy cảm |
| Tài chính và integration | BLOCKED | MySQL đầy đủ, bất biến sau seed/sau test, tiền lặp, cạnh tranh, rollback, biên bản và doanh thu |
| E2E | BLOCKED | 12 kịch bản; lưu minh chứng thực và xác minh trình duyệt theo vai trò |
| Báo cáo và vận hành | TODO 5 chương và sơ đồ đã lập | Chốt số bảng, BR-44/tên chỉ tiêu, mô tả chi chung đa chủ, mẫu env và chụp màn hình trên dữ liệu test |

Thứ tự đóng gói là hai hunk phục hồi cú pháp, bản sửa quyền đã test, phần thay đổi nhóm được chọn, cấu hình mẫu và migration đã xác minh. Sau đó chạy regression từ một bản xuất sạch, MySQL integration và E2E. Xem [hạn chế](KNOWN_ISSUES.md) và [hướng dẫn DB](MYSQL_TEST_SETUP.md).

## Cổng nghiệm thu sau checkpoint UI/UX

**Final release · NO-GO.** Fetch `origin` thành công. `origin/main` tại `17ca18552981f25a5684a06d35a49e73d23f03fb` là tổ tiên của checkpoint UI/UX; không có phân kỳ văn bản ở hai đầu nhánh đã fetch. Nhánh làm việc chưa có trên `origin`. Lịch sử từ main đưa vào `phong_tro_backup_truoc_khi_sua.sql` tại `e9dfeb8`; file có 30 lệnh INSERT và trường nhạy cảm. Phải chuẩn bị lịch sử phát hành sạch trước push; xóa file ở tip vẫn để lại blob trong lịch sử. Push, draft PR, merge và smoke sau merge chưa thực hiện.

MySQL test tại `127.0.0.1:3307` đã trả lời handshake **8.0.46**. Phiên chạy thiếu `TEST_DB_*`; runner dừng ở `TEST_DB_NAME` trước bước mở kết nối DB, nên quyền và schema riêng chưa xác minh. Cấu hình ứng dụng cục bộ trỏ 3306 và nằm ngoài lượt test. E2E, đối soát tài chính và build trên ứng viên sạch tiếp tục là cổng nghiệm thu.

| FIX | Test Case | Kết quả Mock trước đó | Kết quả E2E thực tế | Minh chứng | Trạng thái cuối |
| --- | --- | --- | --- | --- | --- |
| 01–06 | UI/UX và nghiệp vụ trên DB test | Commit 6a1e2c7; ảnh fixture đã rà soát | Chưa có đăng nhập, phân quyền, thao tác ghi hoặc đối soát trên MySQL test | [MySQL](MYSQL_TEST_SETUP.md) · [E2E](E2E_TEST_REPORT.md) | BLOCKED |

Giữ **RELEASE CANDIDATE – PENDING INTEGRATION VERIFICATION**. Cần bản clean chứa các phần sửa đã duyệt, smoke schema, suite FIX-01–06 và Actual đối soát hai vai trò trước khi đề xuất merge.
