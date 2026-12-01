# Audit báo cáo và hệ thống

Nguồn đọc: mẫu giảng viên, báo cáo giữa kỳ, SRS v0.4, source và test trong repository ngày 01/12/2026. Không truy cập DB thật.

## So sánh báo cáo giữa kỳ và mẫu

| Mảng | Phát hiện | Cách xử lý trong báo cáo cuối kỳ |
| --- | --- | --- |
| Cấu trúc | Mẫu giảng viên có năm chương; giữa kỳ dừng ở Chương 3 | Bổ sung Chương 4–5 và biên tập lại 1–3 |
| Độ dài | Metadata giữa kỳ: 269 trang, 38.371 từ | Rút gọn CRUD lặp, dồn chi tiết truy vết ra phụ lục |
| UC | Giữa kỳ tách nhiều CRUD thành UC con; SRS v0.4 có 28 UC, bỏ UC-21 | Gộp CRUD theo UC quản lý |
| Class | Giữa kỳ mô tả 24 lớp thực thể | Đối chiếu lớp hiện thực, không đồng nhất class với bảng |
| CSDL | Giữa kỳ ghi chi tiết 24 bảng; data2.md hiện có 40 CREATE TABLE dù chú thích ghi 37 | Từ điển dữ liệu riêng, kiểm lại schema DB trước nộp |
| Nghiệp vụ | Gia hạn, trả phòng, giữ phòng, công nợ có quyết định sau giữa kỳ | Theo SRS v0.4 và source; ghi mâu thuẫn chưa chốt |
| Công nghệ | Giữa kỳ chủ yếu là phân tích và thiết kế | Bổ sung Vite SPA, Express, Sequelize/MySQL, FastAPI OCR |
| Kiểm thử | Chưa có Chương 5 hoàn chỉnh | Chỉ ghi Pass từ lệnh đã chạy; không suy từ file test |

## Chênh lệch cần quyết định

| Mã | Yêu cầu/tài liệu | Mã hiện hành | Xử lý |
| --- | --- | --- | --- |
| FR-158 | Ít nhất một tháng lịch | contractWarningDays mặc định 30 ngày | Cần Chủ trọ chốt nghĩa của một tháng |
| FR-200/UC-26 | Hạn giữ mặc định và hạn theo từng thỏa thuận | Không tự áp hạn giữ mặc định | Cần chốt phạm vi cấu hình |
| INT-02 | Kafka được nhắc trong SRS | Repository dùng bảng thông báo + cron | Không ghi Kafka đã triển khai |
| Schema | Chú thích đầu data2.md ghi 37 bảng | 40 CREATE TABLE; migration 022–024 chưa theo dõi | Đối chiếu DB test và migration |
| Nghiệm thu | FR-201…210 và giao diện Khách thuê | Có mã và test rời rạc | Chưa coi là UAT hoàn tất |

## Giới hạn audit

Giữa kỳ có nhiều đặc tả CRUD trùng và heading sai cấp. Mẫu Word không có số trang mục tiêu; chỉ quy định năm chương, biểu mẫu UC, dữ liệu và Test Case. Repository có nhiều file làm việc chưa commit; audit phản ánh cây mã tại thời điểm đọc, không mặc định là bản release. Chưa đo OCR trên bộ ảnh chuẩn, chưa chạy integration DB trong lượt viết báo cáo.
