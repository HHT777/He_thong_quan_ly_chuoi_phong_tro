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
| Gửi lần đầu, gửi lại phiếu tháng qua /api/v1/bills/send | `billingCron.sendOne` kiểm tra căn và kỳ phiếu trước thông báo, audit và cập nhật. Lô hỗn hợp trả kết quả từng phiếu. Lô chỉ có phiếu khóa trả 409. |
| Điều chỉnh phiếu qua đường giảm giá hoặc /api/v1/bills/:id/adjustments | `billAdjustment.adjust` kiểm tra căn và kỳ phiếu trước khi thêm dòng điều chỉnh. Schema/route hiện hành chưa có thao tác hủy cả phiếu. Hủy giao dịch thu vẫn kiểm tra ngày biên nhận như trên. |
| Gửi/sửa/xóa/xác nhận chỉ số định kỳ và thay đồng hồ | Controller chỉ số, service tiếp nhận OCR và service thay đồng hồ kiểm tra căn và kỳ chỉ số. Thao tác xem/chụp trước và yêu cầu chụp lại chưa có ghi chỉ số. |
| Chuyển phòng và ghi chỉ số bàn giao trong cùng giao dịch | Giữ quy trình chuyển phòng. Báo cáo hiện quy căn theo phòng hiện tại của hợp đồng, nên chuyển sang căn khác có thể đổi phạm vi báo cáo cũ. Cần xác nhận quy tắc gắn căn vào dữ liệu lịch sử. |

Kỳ bị khóa trả 409 PERIOD_LOCKED. Các thao tác thu vào hôm nay dùng ngày hôm nay, kể cả khi thu nợ kỳ đã khóa.

D30 bổ sung `periodAccounting.closed` và `periodAccounting.currentBalance` kèm `asOf` cho báo cáo tháng khi toàn bộ căn trong phạm vi đã khóa.

D31 yêu cầu xác nhận cảnh báo trước khi ghi thanh lý hồi tố hoặc chuyển căn có ảnh hưởng đến kỳ khóa. Phản hồi chứa mã, kỳ, căn và số phiếu bị ảnh hưởng. Xác nhận và danh sách ảnh hưởng được ghi audit trong cùng giao dịch. `ThanhToan` lưu mã hợp đồng và không lưu căn tại thời điểm phát hành. Phần phát sinh quy theo phòng hiện tại của hợp đồng. `KhoanThu` có căn ghi nhận riêng. Đưa việc đóng băng căn trên phiếu vào backlog.

Chi phí kỳ sau, thu theo phiếu kỳ sau và thanh lý/hoàn cọc theo ngày của kỳ sau không đổi kỳ trước. Thu hôm nay hoặc khấu trừ cọc vào nợ của một phiếu cũ vẫn có thể giảm trường còn phải thu của kỳ đã khóa. Quyết toán gán ngày kiểm tra thuộc kỳ khóa còn có thể đổi dòng tiền khấu trừ cọc của kỳ đó. Giữ nghiệp vụ cho phép theo D27 và chờ chốt cách báo cáo nợ lịch sử, cách ghi ngày với thanh lý hồi tố.
