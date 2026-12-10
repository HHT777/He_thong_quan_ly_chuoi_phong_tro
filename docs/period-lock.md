# Khóa kỳ theo căn

Chủ trọ sở hữu căn được khóa kỳ đã kết thúc theo tháng Việt Nam và mở lại với lý do từ 10 ký tự. Lịch sử khóa và mở ghi audit cùng transaction. Guard khóa hàng căn để đồng bộ hóa thay đổi kỳ và ghi sổ trên MySQL. Tất cả các ngày được hiểu theo quy ước trong `timezone-conventions.md`.

Đối chiếu các điểm ghi với bảng trong [Vòng đời thanh toán](payment-lifecycle.md).

| Đường ghi | Điểm đặt guard và ngày kiểm tra |
|---|---|
| POST /api/management/thu-chi, PUT/DELETE /api/management/thu-chi/:id; các alias /api/thu-chi | `management.controller.js` kiểm tra ngày phát sinh. Sửa kiểm tra cả phạm vi/ngày cũ và mới. Chi toàn chuỗi kiểm tra các căn của chủ trọ. |
| PATCH /api/v1/incidents/:id khi hoàn tất sự cố chủ trọ chịu phí | `incident.service.js` kiểm tra ngày phát sinh của KhoanChi và căn của phòng sự cố. |
| Tạo, sửa, đánh dấu đã trả hoặc hủy ở /api/v1/supplier-costs | `supplierCost.service.js` kiểm tra kỳ hóa đơn và ngày trả cũ/mới có ảnh hưởng đến dòng tiền. Đánh dấu thay thế KhoanChi dùng chung khóa của căn/kỳ hóa đơn. |
| POST /api/khoan-phai-thu/payment/create, gồm thu nợ sau thanh lý; POST /api/khoan-phai-thu/payment/:id/confirm | `paymentLifecycle.recordConfirmedCash` kiểm tra ngày ghi thu khi tạo KhoanThu. |
| POST /api/v1/bills/:id/mark-paid, /api/v1/bills/mark-all-paid, /api/v1/payments/:id/replace, /api/v1/payments/:id/surplus/resolve khi bù | Cùng guard của `paymentLifecycle.recordConfirmedCash`. |
| POST /api/v1/payments/:id/cancel | `paymentLifecycle.cancel` kiểm tra ngày của biên nhận gốc trước khi đảo. |
| Hủy giữ phòng có khoản không hoàn | `reservation.service.js` kiểm tra ngày ghi nhận khoản giữ lại. |
| Gửi hoặc từ chối minh chứng, bù được 0 đồng, hoàn hoặc từ chối tiền thừa | Ngoài guard ghi biên nhận vì không tạo hoặc đảo KhoanThu. |
| Khấu trừ cọc quyết toán, hoàn cọc | Ngoài phạm vi D24 vì ghi giao dịch cọc hoặc quyết toán, không tạo KhoanThu hoặc KhoanChi. |

Kỳ bị khóa trả 409 PERIOD_LOCKED. Các thao tác thu vào hôm nay dùng ngày hôm nay, kể cả khi thu nợ kỳ đã khóa.
