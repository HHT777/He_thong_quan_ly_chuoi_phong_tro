# Hạn chế và lỗi còn mở

| Mức | ID | Phát hiện | Trạng thái |
| --- | --- | --- | --- |
| P0 | QA-DB | Thiếu `TEST_DB_NAME`, cổng 3307 từ chối. Tất cả transaction, đối soát và E2E thực chờ DB test. | BLOCKED |
| P0 | QA-CLEAN | Bản Git sạch 7434660 lỗi cú pháp ở `incident-form.mjs` và `tenantIncident.service.js`; workspace đã có hai hunk phục hồi cú pháp. | Có bản sửa trong working tree; cần đóng gói riêng và kiểm chứng trên ứng viên clean mới |
| P1 | QA-AUTHZ | Thiếu scope ở giữ phòng, tài sản và các tác vụ công nợ chạy thủ công. | Đã sửa trong working tree. Unit phạm vi qua; kiểm tra SQL và E2E hai chủ còn chờ |
| P1 | QA-ENVR | README hướng dẫn sao chép `.env.example`, nhưng file mẫu Backend chỉ hiện trong working tree. Các migration 022–024 cũng đang untracked. SQL hiện có 40 khai báo bảng, khác chú thích cũ. | Cần rà soát và đưa file phù hợp vào ứng viên trước khi thử fresh install đầy đủ |
| P1 | QA-JOBS | `/jobs/billing` vẫn gọi lịch lập phiếu cấp chuỗi, trong khi login Chủ trọ dùng chung cho nhiều phạm vi. | NEED CONFIRMATION về vai trò vận hành job toàn hệ thống; giữ cổng phát hành nhiều chủ đến khi quyết định và test |
| P1 | QA-CASH | BR-44 dùng thuật ngữ doanh thu trước giảm; contract tách thực nhận và doanh thu gộp. Chi chung ở nhiều chủ cần quy ước đã duyệt. | NEED CONFIRMATION cho chi chung nhiều chủ; đối chiếu nhãn chỉ tiêu khi cập nhật Word |
| P2 | QA-IMG | Backend kiểm JPEG theo cấu trúc, có thể bỏ sót lỗi trong luồng nén. Chrome phía khách decode trước gửi. Ảnh lịch sử thiếu tệp cần kiểm tra nguồn gốc. | Known limitation; giữ lỗi 404 ảnh mất |
| P2 | QA-EVIDENCE | Thiếu bảng gốc các ca TC-06 ưu tiên và bộ ảnh OCR gán nhãn. | Chưa thể sửa Expected của từng dòng hoặc đo độ chính xác OCR |
| P2 | QA-DEPS | npm ci checkpoint báo deprecated `uuid@8`, `dottie`, `whatwg-encoding` và chính sách script esbuild. | Cài đặt offline qua. Chưa có audit advisory trực tuyến trong lượt này |

Rà soát quyền và dữ liệu thực hiện trong source của dự án và test nội bộ. Kiểm tra unit bao phủ việc xác thực JWT, hash mật khẩu, mã lỗi an toàn, bộ lọc Sequelize, escape nội dung hiển thị, giới hạn lưu tệp và đường đọc ảnh. Kiểm tra toàn bộ end-to-end, dữ liệu seed thực và secret scanner chuyên dụng vẫn là các cổng riêng.

## Hạn chế sau checkpoint UI/UX

| FIX | Test Case | Kết quả Mock trước đó | Kết quả E2E thực tế | Minh chứng | Trạng thái cuối |
| --- | --- | --- | --- | --- | --- |
| 01, 05 | Nhãn ưu tiên, đóng riêng ảnh, menu dòng cuối | Đã sửa và kiểm lại trên Chrome | Chưa kiểm với dữ liệu Backend thật | [UI/UX](UI_UX_REGRESSION_REPORT.md) | BLOCKED |
| 01–06 | QA-DB | — | Có Docker Desktop theo người dùng; chưa thấy Engine, cổng 3307 từ chối; DB đang chạy là MariaDB XAMPP | [Thiết lập](MYSQL_TEST_SETUP.md) | BLOCKED |
| 03 | QA-CLEAN, bản Git sạch | Bản xuất tạm build sau khi áp dụng hai hunk phục hồi cú pháp | Hai hunk phục hồi vẫn thuộc working tree, ngoài checkpoint UI/UX | [Regression](REGRESSION_TEST_REPORT.md) | PARTIAL |
