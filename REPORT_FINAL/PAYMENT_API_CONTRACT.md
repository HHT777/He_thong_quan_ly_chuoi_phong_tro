# API thanh toán dùng chung · FIX-05

Mọi đường dẫn dưới đây bắt đầu từ gốc API HTTP và cần `Authorization: Bearer <token>`. ID phiếu là `ma_thanh_toan`; ID giao dịch là `ma_giao_dich`. Tiền là VND. Các trường DECIMAL khi đọc có thể là chuỗi như `"400000.00"`.

| API | Method | Quyền | Request | Response | Validation | Error Code |
| --- | --- | --- | --- | --- | --- | --- |
| `/api/khoan-phai-thu` | GET | Chủ trọ theo căn; khách theo hợp đồng | `page`, `limit`, `ky` | 200 `data[]`, `pagination` | Khách chỉ nhận phiếu định kỳ đã gửi và phiếu sau thanh lý | `INVALID_QUERY_PARAMETER`, `INVALID_ISSUANCE_FILTER` |
| `/api/khoan-phai-thu/:id` | GET | Chủ trọ hoặc khách có quyền phiếu | ID phiếu | 200 `data`, chi tiết và giao dịch | Phiếu nháp ẩn với khách | `RESOURCE_NOT_FOUND` |
| `/api/khoan-phai-thu/payment/list` | GET | Chủ trọ hoặc khách | `ma_thanh_toan`, `page`, `limit`, `trang_thai_xac_nhan` | 200 `data[]`, `pagination` | Phạm vi JWT và phiếu hiển thị trước phân trang | `INVALID_QUERY_PARAMETER` |
| `/api/khoan-phai-thu/payment/:id` | GET | Chủ trọ hoặc khách có quyền giao dịch | ID giao dịch | 200 `data` | Phiếu nháp ẩn với khách | `RESOURCE_NOT_FOUND` |
| `/api/v1/me/bills/:id/evidence` | POST | Khách đứng tên hợp đồng của phiếu | Multipart `amount` và `file`; header `Idempotency-Key` | 201 giao dịch chờ, 200 khi gửi lại cùng dữ liệu | Phiếu định kỳ đã gửi còn phải trả; số nguyên dương ≤ số dư; JPEG/PNG, tối đa 10 MiB và giới hạn cấu hình | `INVALID_IDEMPOTENCY_KEY`, `INVALID_PAYMENT_EVIDENCE_UPLOAD`, `INVALID_PAYMENT_AMOUNT`, `PAYMENT_EVIDENCE_REQUIRED`, `FILE_TOO_LARGE`, `INVALID_PAYMENT_EVIDENCE`, `BILL_NOT_SENT`, `BILL_NOT_PAYABLE`, `PAYMENT_EXCEEDS_OUTSTANDING`, `IDEMPOTENCY_CONFLICT`, `RESOURCE_NOT_FOUND` |
| `/api/v1/payments/:id/evidence` | GET | Chủ trọ theo căn; khách theo giao dịch của phiếu hiển thị thuộc hợp đồng | ID giao dịch | 200 ảnh JPEG/PNG, `Cache-Control: private, no-store` | Đọc ảnh theo ID sau kiểm tra quyền | `RESOURCE_NOT_FOUND`, `PAYMENT_EVIDENCE_NOT_FOUND` |
| `/api/khoan-phai-thu/payment/:id/confirm` | POST | Chủ trọ theo căn | ID giao dịch, body rỗng | 200 `data` giao dịch đã xác nhận | Đang chờ, nguồn thu tiền, phiếu định kỳ đã gửi, nguyên dương và đủ số dư hiện tại | `RESOURCE_NOT_FOUND`, `PAYMENT_CANCELLED`, `PAYMENT_NOT_PENDING`, `INVALID_PAYMENT_SOURCE`, `BILL_NOT_SENT`, `INVALID_PAYMENT_AMOUNT`, `PAYMENT_EXCEEDS_OUTSTANDING`, `PAYMENT_RECEIPT_EXISTS` |
| `/api/v1/payments/:id/cancel` | POST | Chủ trọ theo căn | `{"reason":"Ghi nhận nhầm giao dịch"}` | 200 `data.payment`, `data.bill` | Lần thu xác nhận, lý do sau trim 1–1000 ký tự | `RESOURCE_NOT_FOUND`, `PAYMENT_CANCEL_REASON_REQUIRED`, `INVALID_PAYMENT_CANCEL_REASON`, `PAYMENT_ALREADY_CANCELLED`, `DEPOSIT_OFFSET_CANNOT_CANCEL`, `PAYMENT_NOT_CONFIRMED` |
| `/api/v1/me/billing-summary`, `/api/v1/debt` | GET | Tổng hợp kỳ của khách; công nợ theo vai trò | Dùng route phù hợp, tổng hợp khách không nhận bộ lọc | 200 số dư kỳ hiện tại, nợ kỳ cũ và nợ sau thanh lý riêng; `/debt` trả các khoản còn thiếu theo phạm vi | Số dư lấy theo phiếu sau khi transaction hoàn tất | `INVALID_BILLING_SUMMARY_QUERY` |
| `/api/khoan-phai-thu/payment/create` | POST | Chủ trọ theo căn | `ma_khoan_phai_thu`, `so_tien`, `ngay_thanh_toan`, `phuong_thuc`, `ghi_chu` tùy chọn, header `Idempotency-Key` | 201 giao dịch ghi nhận, kể cả trả lại giao dịch cùng khóa/phiếu/số tiền | Còn số dư và phiếu định kỳ đã gửi; trường `minh_chung_url` cũ chỉ nhận null/rỗng | `RESOURCE_NOT_FOUND`, `BILL_NOT_SENT`, `PAYMENT_EXCEEDS_OUTSTANDING`, `IDEMPOTENCY_CONFLICT` |
| `/api/v1/bills/:id/mark-paid` | POST | Chủ trọ theo căn | ID phiếu và header `Idempotency-Key` | 201 `data.payment`, `data.bill` | Số thu lấy từ phần còn thiếu, phiếu sau thanh lý dùng ghi nhận thu | `IDEMPOTENCY_KEY_REQUIRED`, `RESOURCE_NOT_FOUND`, `BILL_NOT_SENT`, `POST_LIQUIDATION_NOT_SUPPORTED` |
| `/api/v1/bills/mark-all-paid` | POST | Chủ trọ theo căn | `buildingId`, `period: "2026-12"`, header `Idempotency-Key` | 201 `data.processed`, `data.payments[]` | Mọi phiếu định kỳ đã gửi của căn/kỳ trong một transaction | `IDEMPOTENCY_KEY_REQUIRED`, `INVALID_MARK_ALL_SCOPE`, `RESOURCE_NOT_FOUND` |

Chọn nhiều khoản ở tab Công nợ gọi `payment/create` tuần tự, một khóa mỗi phiếu. Dừng khi một yêu cầu lỗi và giữ những lần đã thu thành công. Xác nhận nhiều minh chứng trên tab Thanh toán gọi `confirm` từng giao dịch và báo kết quả theo từng dòng.

**Trạng thái.** Phiếu dùng `CHUA_THANH_TOAN`, `THANH_TOAN_MOT_PHAN`, `DA_THANH_TOAN`; `da_gui` cho biết đã gửi. Giao dịch dùng `CHO_XAC_NHAN`, `DA_XAC_NHAN`, `DA_HUY`. Số dư đọc qua `tong_phai_tra`, `tong_da_thanh_toan`, `so_tien_con_no`. `isOverdue` ở phản hồi khách và công nợ được suy ra theo giờ nghiệp vụ. Mặc định từ ngày 06 hiển thị quá hạn và từ ngày 11 ghi snapshot công nợ. Số còn phải trả hiện tại dùng cho lần thu.

**Ảnh và lịch sử.** Khách nhận `evidenceUrl`, trạng thái và `ngay_huy`; Chủ trọ nhận `minh_chung_url` dưới dạng URL API và các trường `ly_do_huy`, `nguoi_huy_id`, `ngay_huy`. Tải ảnh bằng fetch kèm JWT và đọc blob, sau đó thu hồi blob URL khi đóng. API xử lý tệp mất bằng 404 riêng. Client không gửi đường dẫn tệp. Khách không nhận ghi chú hay lý do/người hủy nội bộ.

**Gửi lại.** Giữ cùng khóa cho cùng phiếu, số tiền và bytes ảnh khi mất phản hồi. Ảnh thay đổi thì dùng khóa mới. 200 trả lại giao dịch theo trạng thái hiện thời, kể cả đã xác nhận hoặc hủy. Xác nhận lần hai trả 409 và client đọc lại giao dịch qua GET.

**Tích hợp FIX-06.** Hai API đọc phiếu Khách thuê trả thêm `hopDong.phongTro.canTro` với `ma_can` và `ten_can` khi có liên kết. Màn hình lấy trạng thái, quá hạn và tiền trực tiếp từ DTO, dùng `evidenceUrl` làm chỉ dấu và gọi GET ảnh theo ID giao dịch. Nộp ảnh vẫn qua `postForm` với khóa riêng theo tài khoản, phiếu, tiền và SHA-256 của ảnh. Tạo khóa trên trình duyệt dùng HTTPS hoặc localhost. Sau khi nhận 200/201, đọc lại lịch sử, phiếu và tổng quan. Trường lỗi upload trên form nhận mã lỗi đã mô tả trong bảng, còn quyền và dung lượng cuối cùng do Backend quyết định.

```http
POST /api/v1/me/bills/ee23c735-b9d4-52e4-9699-a8d0c49a8567/evidence
Authorization: Bearer <token>
Idempotency-Key: <unique-request-key>
Content-Type: multipart/form-data; boundary=<client-generated-boundary>

amount=400000
file=<binary JPEG or PNG>
```

```json
{
  "success": true,
  "data": {
    "ma_giao_dich": "c5c294c5-65c3-508e-ae56-3a4f28755fb9",
    "ma_thanh_toan": "ee23c735-b9d4-52e4-9699-a8d0c49a8567",
    "so_tien": 400000,
    "thoi_diem_ghi_nhan": "2026-12-01T02:00:00.000Z",
    "trang_thai_xac_nhan": "CHO_XAC_NHAN",
    "thoi_diem_xac_nhan": null,
    "nguon_thanh_toan": "THU_TIEN",
    "ngay_huy": null,
    "evidenceUrl": "/v1/payments/c5c294c5-65c3-508e-ae56-3a4f28755fb9/evidence"
  }
}
```

Endpoint v1 trả lỗi nghiệp vụ trong `error.code`, `error.message`. Route cũ thường trả `code`, `message` ở gốc; lỗi Joi trả `details`. 403 cho vai trò sai và 404 đồng dạng `RESOURCE_NOT_FOUND` cho ID ngoài quyền hoặc không tồn tại.
