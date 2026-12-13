# Vòng đời cọc legacy

## Hành vi trước Phase 9

Bảng đọc từ phiên bản `621a5ff` của [datCoc.service.js](../phong-tro-backend/src/services/datCoc.service.js), [validations](../phong-tro-backend/src/validations/datCoc.validation.js) và [quyết toán](../phong-tro-backend/src/services/moveOut.service.js). Mã lưu cho cọc chờ nhận là `CHUA_NHAN`.

| Hành động | Trạng thái nguồn mà mã chấp nhận | Kết quả |
|---|---|---|
| Tạo cọc legacy | Hợp đồng tồn tại, thuộc phạm vi và chưa có cọc | `CHUA_NHAN` nếu thiếu ngày nhận. Có ngày nhận thì `DA_NHAN`. Hoàn và khấu trừ bắt đầu bằng 0. |
| Xác nhận legacy | Mọi trạng thái của cọc tìm được | Ghi `DA_NHAN`, giữ hoặc điền ngày nhận. Giữ hai số tiền hoàn/khấu trừ. |
| Hủy legacy, đồng thời ghi nhận hoàn | Bốn trạng thái ngoài `CHUA_NHAN` | Ghi `DA_HOAN`, đặt số đã hoàn bằng cọc trừ số đã khấu trừ. Không tạo giao dịch hoàn cọc riêng. |
| Cập nhật legacy bằng PUT | Mọi trạng thái. Joi nhận năm giá trị trạng thái và các trường ngày, hoàn, khấu trừ. | Ghi theo body nếu tổng hoàn và khấu trừ không vượt cọc. DB kiểm thêm CHECK về ngày nhận, giới hạn tiền và trạng thái. |
| Khấu trừ lúc quyết toán | Quyết toán kiểm hồ sơ cọc tồn tại và trạng thái khác `CHUA_NHAN`. | Cập nhật số khấu trừ và ghi `DA_NHAN`, `DA_KHAU_TRU_MOT_PHAN` hoặc `DA_KHAU_TRU_TOAN_BO` theo tiền khấu trừ. |
| Ghi nhận hoàn sau quyết toán | Biên bản hỗ trợ hoàn, cùng khóa chống trùng phải cùng nội dung, khoản mới nằm trong mức được hoàn. | Thêm `GiaoDichHoanCoc`, cộng vào tổng đã hoàn và chuyển `DA_HOAN` khi đạt số được hoàn trong biên bản. |

Nguồn năm trạng thái và các CHECK ở [schema chuẩn](../data2.md#L153). Phase 8 đã đo cả hai yêu cầu cùng loại nhận 200 và việc xác nhận sau khi đã hoàn đổi trạng thái về `DA_NHAN`. [Ghi nhận Phase 8](../PROGRESS.md#tier-2--đọc-đo-cọc-và-manifest)
