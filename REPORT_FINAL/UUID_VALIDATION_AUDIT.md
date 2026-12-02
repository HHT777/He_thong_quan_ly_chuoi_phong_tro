# Rà soát UUID · FIX-05

Nguồn kiểm tra gồm validators Joi, route, ownership resolver, model và fixture trong `data2.md`. Seed có ID v5, ví dụ phiếu `ee23c735-b9d4-52e4-9699-a8d0c49a8567`; tạo mới thường dùng v4. Xác minh v5 trên API mới ở unit và chuẩn bị fixture tương ứng cho MySQL.

| Module | Kết quả rà soát | Xử lý |
| --- | --- | --- |
| Căn, phòng, khách thuê | Các luồng CRUD hiện hành dùng tra cứu ID, phạm vi sở hữu và giới hạn dài ở một số payload. Không thấy validator phiên bản v4 áp dụng ở các luồng này. | Theo dõi chỗ chỉ dùng giới hạn độ dài trong đợt chuẩn hóa riêng. |
| Hợp đồng | Tra PK và phạm vi hợp đồng. UC cọc khách dùng `Joi.string().uuid()` không đặt phiên bản trong `tenantDeposit.service.js`. | Giữ hiện hành. |
| Phiếu thu, giao dịch, công nợ | Route cũ tra PK, phạm vi và dùng mã phiếu dài tối đa 36 ở một số payload. Hai endpoint minh chứng kiểm tra GUID có dấu gạch nối, sau đó kiểm tra sở hữu và trạng thái. | `payment-evidence.test.js` xác nhận v5 và ID sai. Kiểm tra DB đặt trong `payment-evidence.integration.test.js`. |
| Sự cố | Luồng khách dùng hợp đồng theo tài khoản và tra cứu ID; `UUID_PATTERN` phía Chủ trọ chấp nhận v1–v8 khi lọc chuỗi tên hiển thị. | Giữ FIX-01–03. |
| Khoản chi | Validate mã căn bằng `guid()` sau FIX-04 và kiểm tra căn thuộc Chủ trọ. `id` v4-only ở đầu `management.validation.js` không có caller. | Checkpoint FIX-04 đã chứa thay đổi có hiệu lực. |
| Giữ phòng, ngoài FIX-05 | `GET /api/v1/reservations/:id/extension-history`, `GET /api/v1/reservations/:id/cancellation-quote` đặt `uuidv4` trong `mvp.routes.js`. Chúng từ chối v5 hợp lệ ở lớp validation nếu có bản ghi v5. | Tách việc đối chiếu dữ liệu thật và sửa hai route sang phạm vi giữ phòng. |
