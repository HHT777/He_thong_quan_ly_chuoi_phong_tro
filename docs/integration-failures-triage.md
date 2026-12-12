# Phân loại lỗi integration sau Phase 5A

Baseline 133/152 đạt và 19 ca lỗi. Phân loại theo lỗi đầu tiên quan sát được.

| Ca | Nguyên nhân quan sát được | Xử lý |
|---|---|---|
| FR-073/079/164 xác nhận thu | Phiếu fixture còn nháp, nhận BILL_NOT_SENT. | Gửi phiếu qua API. |
| Phase 1 quyền tài chính khác chủ trọ | Phiếu fixture còn nháp, ghi thu nhận BILL_NOT_SENT. | Gửi phiếu qua API. |
| FR-151 lập phiếu tự động | Cron gọi trong tiến trình test thấy due=false sau khi đổi cấu hình ở tiến trình API có cache riêng. | Cần xác minh vòng đời cache của fixture. |
| FR-166 xem đề xuất | Ngày vào của hồ sơ fixture đã qua, nhận INVALID_CO_TENANT_DATE trước bước kiểm quyền. | Cần cập nhật fixture ngày và kiểm lại kỳ vọng quyền. |
| FR-166 duyệt hồ sơ thiếu trường | Hồ sơ ban đầu dùng cùng ngày vào đã qua. | Cần cập nhật fixture ngày. |
| FR-036 thêm người ở cùng | Payload kiểu cũ nhận INVALID_CO_TENANT_PAYLOAD. | Cần đối chiếu hợp đồng API thêm người. |
| UC-28 đề xuất người ở cùng | Ngày bắt đầu ở cố định đã qua. | Cần cập nhật fixture ngày. |
| KT-03 hợp đồng và vi phạm | Response thiếu đối tượng chứa ten_can mà assertion truy cập. | Backlog KT03. |
| KT-07 ảnh chỉ số | Test thiếu OCR_BASE_URL trỏ tới stub 18087. | Cần chạy với stub của ca để kiểm tiếp. |
| KT-08A quyền chủ trọ | Test thiếu OCR_BASE_URL trỏ tới stub 18088. | Cần chạy với stub của ca để kiểm tiếp. |
| KT-08A multipart | Test thiếu OCR_BASE_URL trỏ tới stub 18089. | Cần chạy với stub của ca để kiểm tiếp. |
| KT09 gia hạn | Fixture yêu cầu duyệt gói bị trả INVALID_RENEWAL_PACKAGE. | Cần đối chiếu gói fixture với gói 6 hoặc 12 tháng. |
| KT11 đề xuất người ở | Ca quyền cần 403 nhưng kiểm payload trả 400. Response ẩn theo thiết kế test. | Cần kiểm fixture với payload hợp lệ. |
| KT12 sự cố và multipart | Ca tạo báo sự cố mong 201 nhưng nhận 400. Response ẩn theo thiết kế test. | Cần kiểm fixture của tệp và nội dung yêu cầu. |
| UC-09/10 OCR | API xem OCR trả 409 trên kỳ chỉ số fixture. | Cần xác minh điều kiện kỳ và dữ liệu đầu vào. |
| FR-159 quyền thông báo | Trang kết quả thiếu khóa sự kiện fixture mong đợi. | Cần đối chiếu kỳ hạn và phân trang thông báo. |
| UC-08/17/18/19/25 vận hành | Yêu cầu đầu trong luồng cũ nhận 409. | Cần đối chiếu seed với điều kiện nghiệp vụ. |
| FR-200 danh mục công khai | Fixture cố định 14 mục, danh mục có 16 mục. | Đối chiếu toàn bộ tập khóa với catalog và giữ ca chống lộ cấu hình. |
| FR-200 ghi cấu hình | Fixture dùng số cho boolean và thiếu đầu vào danh sách căn. | Fixture dùng giá trị theo kiểu và căn chủ trọ sở hữu. |
