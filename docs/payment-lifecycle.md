# Vòng đời phiếu thu, giao dịch và công nợ

Phiếu thu yêu cầu thanh toán. Biên nhận xác nhận tiền đã thu và được cấp từ `KhoanThu` cho một giao dịch thu tiền đã xác nhận. Khấu trừ cọc giảm nợ theo nguồn `KHAU_TRU_COC`.

```mermaid
stateDiagram-v2
    [*] --> CHO_XAC_NHAN: Khách gửi minh chứng
    CHO_XAC_NHAN --> DA_XAC_NHAN: Chủ trọ xác nhận
    CHO_XAC_NHAN --> TU_CHOI: Chủ trọ từ chối
    [*] --> DA_XAC_NHAN: Chủ trọ ghi nhận tiền thực thu
    DA_XAC_NHAN --> DA_HUY: Hủy và đảo biên nhận
    TU_CHOI --> [*]
    DA_HUY --> [*]
```

Sau 72 giờ theo cấu hình, minh chứng vẫn chờ xác nhận và được gắn cờ để nhắc chủ trọ. `HET_HAN` áp dụng cho phiên cổng thanh toán giả lập ở Phase 5. Khi cần ghi thu lại, tạo giao dịch mới liên kết đến giao dịch đã hủy. Giao dịch đã hủy và biên nhận bị đảo được giữ lại để đối soát.

## Đối soát

```text
tổng phải thu = tiền đã xác nhận + cọc đã khấu trừ + còn nợ
```

- Tính tiền đã xác nhận từ giao dịch `THU_TIEN` đang `DA_XAC_NHAN`. Tính cọc từ giao dịch `KHAU_TRU_COC` đang `DA_XAC_NHAN`. Hai nhóm cùng làm giảm công nợ của phiếu.
- Ghi giao dịch, biên nhận, số dư và audit trong cùng transaction. DB giới hạn mỗi giao dịch thu tiền có tối đa một `KhoanThu`. Hủy làm đảo biên nhận và tính lại nợ cùng transaction.
- Khi xác nhận minh chứng, đọc lại nợ dưới khóa. Áp dụng tới số nợ đang có và lưu phần dư chờ đối soát. Nếu số nợ bằng 0, ghi nhận toàn bộ tiền thực nhận vào khoản dư chờ xử lý. Khoản dư chưa áp dụng vẫn nằm trong sổ tiền thừa. Chủ trọ có thể bù toàn bộ vào một phiếu kỳ sau đã gửi của cùng khách, ghi nhận tiền đã hoàn hoặc từ chối và lưu audit cho quyết định. Đảo một giao dịch bù sẽ đưa khoản tiền đó về hàng chờ đối soát.
- Số tiền nhập sai khi chủ trọ ghi thu thủ công tiếp tục bị từ chối. Nợ sau thanh lý được ghi thu thủ công và được tách khỏi thao tác đánh dấu đã đóng hàng loạt.

## Đường ghi thu hiện có

| Nguồn | Route hoặc điểm gọi | Service hiện tại | Hướng hợp nhất |
|---|---|---|---|
| Khách nộp ảnh | `POST /api/v1/me/bills/:id/evidence` | `paymentEvidence.service.js` | Giữ kiểm tra ảnh và lưu minh chứng. Giao dịch chờ xác nhận chưa có biên nhận. |
| Chủ trọ xác nhận ảnh | `POST /api/khoan-phai-thu/payment/:id/confirm` | `paymentConfirmation.service.js` | Dùng lifecycle để khóa phiếu, xác nhận, ghi biên nhận và cập nhật nợ. |
| Ghi thu trực tiếp từ Thanh toán hoặc Công nợ | `POST /api/khoan-phai-thu/payment/create` | `thanhToan.service.js` | Dùng lifecycle cho ghi thu, giữ idempotency và hợp đồng phản hồi của route cũ. |
| Đánh dấu đã đóng một phiếu | `POST /api/v1/bills/:id/mark-paid` | `paymentLifecycle.service.js` | Dùng cùng thao tác ghi thu với số nợ còn lại. |
| Đánh dấu đã đóng theo căn và kỳ | `POST /api/v1/bills/mark-all-paid` | `paymentLifecycle.service.js` | Dùng cùng thao tác ghi thu trong transaction của cả lô. |
| Hủy tiền đã thu | `POST /api/v1/payments/:id/cancel` | `paymentLifecycle.service.js` | Dùng lifecycle để lưu lý do, đảo biên nhận và cập nhật công nợ. |
| Khấu trừ cọc lúc trả phòng | `POST /api/v1/move-outs/:contractId/settle` | `moveOut.service.js` | Giữ transaction quyết toán. Dùng phép tính số dư chung cho nguồn cọc, không cấp biên nhận thu tiền. |
| Giữ tiền khi hủy giữ phòng | `reservation.service.js` | `reservation.service.js` | Là khoản thu giữ phòng riêng, không liên kết phiếu định kỳ hay giao dịch thanh toán. |

Lifecycle là nơi thực hiện chuyển trạng thái và thao tác sổ. Các entry point hiện có tiếp tục xử lý quyền, kiểm tra đầu vào và trả về dữ liệu theo hợp đồng của từng API. Báo cáo đối soát đọc theo mã phiếu và mã giao dịch trong phạm vi căn mà chủ trọ quản lý.

## Cấu hình và triển khai

- Database MySQL đang dùng cần chạy các migration `025_payment_receipt_unique.sql`, `026_payment_replacement.sql` và `027_payment_surplus.sql` theo thứ tự trước khi khởi động bản backend này. Seed cho schema mới đã phản ánh cả ba thay đổi.
- `PAYMENT_PENDING_REMINDER_HOURS` mặc định là `72`. Sau mốc đó, màn hình Đối soát gắn cờ minh chứng. Tác vụ mỗi giờ gửi một thông báo theo giao dịch cho chủ trọ và dùng khóa sự kiện để chống lặp.
- Màn hình nằm trong **Tài chính → Đối soát**. Khách vẫn gửi được minh chứng cho số tiền thực tế đã chuyển và được báo trước khi số tiền vượt nợ.
