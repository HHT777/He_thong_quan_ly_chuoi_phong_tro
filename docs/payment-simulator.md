# MOCKPAY

Phiên thuộc một phiếu, hợp đồng và khách đứng tên. Một phiếu có tối đa một phiên chờ. Phiên hết hạn theo giờ hệ thống. Ngày ghi thu dùng giờ Việt Nam.

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> SUCCESS: SUCCESS khớp
    PENDING --> FAILED: FAILED khớp
    PENDING --> EXPIRED: EXPIRED khớp hoặc quá hạn
    EXPIRED --> SUCCESS: SUCCESS khớp, đánh dấu đến trễ
    FAILED --> SUCCESS: Chủ trọ đối soát và xác nhận ghi thu
```

| Trạng thái phiên | Sự kiện hợp lệ | Kết quả |
|---|---|---|
| PENDING | SUCCESS đúng số tiền và phiếu | SUCCESS, ghi thu |
| PENDING | FAILED hoặc EXPIRED | Đổi trạng thái, không ghi thu |
| EXPIRED | SUCCESS đúng số tiền và phiếu | SUCCESS, ghi thu và thông báo chủ trọ về sự kiện đến trễ |
| FAILED | SUCCESS | Cần xem lại, không ghi thu |
| PENDING, EXPIRED hoặc FAILED | SUCCESS sai số tiền hoặc mã phiếu | Cần xem lại, không ghi thu |
| SUCCESS | Sự kiện mới | Bỏ qua và lưu kết quả sự kiện |
| Mọi trạng thái | Cùng mã sự kiện đã nhận | Trả lại kết quả trước đó và đánh dấu phản hồi trùng |

Job hết hạn đặt phiên chờ thành EXPIRED. Sự kiện FAILED hoặc EXPIRED hợp lệ làm đổi trạng thái với kết quả `DA_CAP_NHAT`. Webhook trùng trả `BO_QUA_TRUNG` kèm `originalResult` và dùng lại hàng sự kiện đã lưu. Đối soát thủ công cho phép chủ trọ xác nhận giao dịch đã về theo đúng phiếu của phiên hoặc bỏ qua kèm lý do. Ghi tiền dùng `paymentLifecycle.recordConfirmedCash` cùng transaction với phiên, audit và nhật ký. Số tiền vượt nợ vào sổ tiền thừa của Phase 1. Giữ cả giao dịch giá trị áp dụng bằng 0 nếu toàn bộ tiền vào sổ tiền thừa.

Webhook POST `/api/v1/payment-simulator/webhook`. Header `X-Mockpay-Timestamp` là giây epoch UTC và `X-Mockpay-Signature` là hex của HMAC-SHA256 trên chuỗi timestamp, dấu chấm, rồi byte body gốc. Ví dụ dữ liệu được ký bắt đầu bằng `1700000000.{"eventId":"evt-1",…}`. Body gửi `eventId`, `type`, `sessionId`, `billId`, `amount`. Máy chủ chỉ lưu digest và các trường đã xác thực. Dùng cùng bộ xác minh khi ký sự kiện từ giao diện mô phỏng.

Webhook chấp nhận JSON tối đa 8 KiB ở dạng gốc, giới hạn 60 yêu cầu mỗi phút cho một IP kết nối trong từng tiến trình. Bật MOCKPAY cần migration 032. Kiểm tra schema khi khởi động cô lập cổng và job hết hạn khỏi các luồng đang chạy.

Trước Phase 5B, backend sau nginx lấy IP socket của nginx cho mọi lượt gửi qua proxy. Phase 5B cho phép IP socket chính xác của nginx qua `PAYMENT_WEBHOOK_TRUSTED_PROXY`. Nginx thay toàn bộ `X-Forwarded-For` bằng `$remote_addr`. Bộ giới hạn chỉ sử dụng đúng một IP hợp lệ từ header khi socket đến từ IP đã cấu hình. Kết nối trực tiếp, thiếu cấu hình hoặc header dạng chuỗi nhiều proxy dùng IP socket. Quy tắc này nằm riêng trong webhook.

| Biến | Giá trị và phạm vi |
|---|---|
| PAYMENT_SIMULATOR_ENABLED | Chỉ `true` mới mount route trong môi trường ngoài production hoặc khi APP_PROFILE=demo. |
| PAYMENT_WEBHOOK_SECRET | Cấu hình riêng phía máy chủ. Thiếu hoặc rỗng thì webhook từ chối 503. |
| PAYMENT_SESSION_TTL_MINUTES | Mặc định 15. |
| PAYMENT_WEBHOOK_TOLERANCE_SECONDS | Mặc định 300. |
