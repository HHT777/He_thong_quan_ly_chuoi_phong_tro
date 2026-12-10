# Khóa kỳ theo căn

Chủ trọ sở hữu căn được khóa kỳ đã kết thúc theo tháng Việt Nam và mở lại với lý do từ 10 ký tự. Lịch sử khóa và mở ghi audit cùng transaction. Guard khóa hàng căn để đồng bộ hóa thay đổi kỳ và ghi sổ trên MySQL. Tất cả các ngày được hiểu theo quy ước trong `timezone-conventions.md`.

| Đường ghi | Kỳ kiểm tra |
|---|---|
| Khoản chi thủ công | Ngày phát sinh. Sửa kiểm tra cả phạm vi/ngày cũ và mới. Chi toàn chuỗi kiểm tra các căn của chủ trọ. |
| Chi phí sự cố tạo KhoanChi | Ngày phát sinh và căn của sự cố. |
| NCC tạo, phiên bản mới, đánh dấu đã trả, hủy | Kỳ hóa đơn và ngày trả cũ/mới có ảnh hưởng đến dòng tiền. |
| Thu thủ công, xác nhận ảnh, đánh dấu đã đóng đơn/lô, thay thế, bù tiền thừa, nợ sau thanh lý ghi thu | Ngày ghi thu qua service ghi biên nhận chung. |
| Hủy giao dịch đã xác nhận | Ngày ghi nhận của biên nhận bị đảo. |
| Hủy giữ phòng có khoản không hoàn | Ngày ghi nhận khoản giữ lại. |
| Từ chối/gửi minh chứng, xử lý tiền thừa chưa áp dụng | Không tạo hoặc đảo KhoanThu. |
| Khấu trừ cọc quyết toán, hoàn cọc | Các đường ghi này không tạo KhoanThu hoặc KhoanChi. |

Kỳ bị khóa trả 409 PERIOD_LOCKED. Các thao tác thu vào hôm nay dùng ngày hôm nay, kể cả khi thu nợ kỳ đã khóa.
