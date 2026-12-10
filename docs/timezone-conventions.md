# Ngày nghiệp vụ và múi giờ

`src/config/database.js` không truyền `timezone` vào Sequelize, nên dùng mặc định `+00:00` của dialect MySQL. Máy MySQL test có múi giờ hệ thống UTC. Compose đặt biến TZ của backend thành Asia/Ho_Chi_Minh. Hai cấu hình hệ thống và phiên kết nối được xét riêng.

| Bản ghi | MySQL | Sequelize | Ngữ nghĩa |
|---|---|---|---|
| KhoanThu.ngayGhiNhan | DATE | DATEONLY | Ngày ghi thu dùng để lọc báo cáo dòng tiền. |
| KhoanChi.ngayPhatSinh | DATE | DATEONLY | Ngày chủ trọ chọn khi ghi chi, hoặc ngày hệ thống ghi nhận chi sự cố. |
| ThanhToan.ngayLap, ngayGui | TIMESTAMP | DATE | Thời điểm lập/gửi, lưu tách với kỳ nghiệp vụ nam/thang. |

`businessDate()` giữ nguyên chuỗi DATEONLY hoặc chuyển thời điểm bằng Intl với Asia/Ho_Chi_Minh. Ngày mới bắt đầu lúc 17:00 UTC. Kỳ là bảy ký tự đầu của ngày nghiệp vụ. Khi lọc ngày phải bao gồm cả ngày đầu và cuối. Khi lọc kỳ phải dùng tháng dân sự YYYY-MM và bao gồm các tháng giao với bộ lọc ngày.

Khoản thu mới và chi phí sự cố cần chuẩn hóa sang DATEONLY Việt Nam trước khi lưu và kiểm tra khóa kỳ. Giá trị giờ UTC truyền trực tiếp vào DATEONLY có thể rơi về tháng trước giữa 00:00 và 06:59 giờ Việt Nam. Phase 3A không cập nhật lại bản ghi lịch sử.
