# QA báo cáo cuối kỳ

| Tiêu chí | Kết quả | Minh chứng | Vấn đề còn lại |
| --- | --- | --- | --- |
| Năm chương theo mẫu | Đạt theo cấu trúc | 5 heading CHƯƠNG | Cần rà bố cục Word |
| SRS v0.4 | Đã đọc | 210 FR, 50 BR, 28 UC trong SRS | Một số quyết định §22.9 chưa chốt |
| Schema | Đã trích | 40 CREATE TABLE | Chưa đối chiếu DB thực tế |
| Từ điển dữ liệu | Đủ 392 cột và ràng buộc trích từ DDL | DATA_DICTIONARY.md | Ý nghĩa nghiệp vụ từng cột cần nhóm xác nhận |
| Hình | Khung chờ | 21 placeholder | Cần nhóm chèn ảnh và cập nhật caption |
| Test | Unit đạt | Frontend 182 Pass, 1 Skip; backend unit 286 Pass; Vite build đạt | Integration/UAT chưa chạy do DB test không sẵn sàng |
| DOCX | Đã tạo từ nội dung Markdown | OOXML kiểm tra bằng zip/xml | Cần mở Word để cập nhật TOC và rà phân trang |
| PDF | Chưa xuất | Không có công cụ headless ổn định | Xuất sau khi mở Word/LibreOffice |

## Ngân sách trang

Bản Markdown có khoảng 21365 từ theo phép đếm tự động; Word chưa được công cụ dàn trang xác nhận nên **số trang thực tế: [CẦN KIỂM TRA]**. Ước lượng thô sau khi chèn 21 hình khoảng 70 trang (360 từ/trang và 0,5 trang/hình), không thay thế phép đếm PDF. Mục tiêu 75–85 trang cần rà sau khi chèn ảnh, bảng và cập nhật TOC.

| Phần | Mục tiêu trang | Nhận xét |
| --- | --- | --- |
| Đầu báo cáo | 6 | Cần kế hoạch tuần cuối kỳ |
| Chương 1 | 12 | Cô đọng workflow/FR/BR |
| Chương 2 | 26 | Nhiều hình chờ chèn |
| Chương 3 | 17 | Có 40 bảng rút gọn |
| Chương 4 | 8 | Dựa trên source |
| Chương 5 | 9 | Chưa có UAT tổng |
| Kết luận/tài liệu | 2 | Nguồn nội bộ đã kiểm chứng |

## Lưu ý kỹ thuật

TOC trong DOCX là trường Word tự cập nhật khi mở; caption đang đánh số tĩnh nhất quán. Chưa có PDF vì môi trường không có trình kết xuất headless hoạt động.
