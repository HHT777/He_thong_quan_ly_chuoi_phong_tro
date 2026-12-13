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

## Quy tắc Phase 9

| Trạng thái đã khóa | Xác nhận | Hủy legacy | PUT hợp lệ |
|---|---|---|---|
| `CHUA_NHAN` | Sang `DA_NHAN`, lưu ngày nhận | 409 | Giữ nguyên hoặc sang `DA_NHAN` khi có ngày nhận |
| `DA_NHAN` | 409 | Sang `DA_HOAN`, hoàn cọc trừ khấu trừ | Giữ nguyên hoặc sang hoàn, khấu trừ một phần hay toàn bộ khi số tiền hợp lệ |
| `DA_KHAU_TRU_MOT_PHAN` | 409 | Sang `DA_HOAN`, hoàn phần còn lại | Giữ nguyên, sang hoàn hoặc khấu trừ toàn bộ khi số tiền hợp lệ |
| `DA_HOAN` hoặc `DA_KHAU_TRU_TOAN_BO` | 409 | 409 | 409 |

Các lỗi trạng thái trả mã `INVALID_DEPOSIT_STATE`. `DA_HOAN` qua PUT yêu cầu số hoàn bằng cọc trừ khấu trừ. Khấu trừ toàn bộ yêu cầu khấu trừ bằng tiền cọc. Tạo cọc khóa hợp đồng và không tạo trên hợp đồng đã thanh lý. Xác nhận/hủy/PUT khóa hàng cọc trước khi đọc trạng thái và giữ cùng transaction cho kiểm quyền, ghi cọc và audit. Hủy legacy vẫn cập nhật số tổng trên cọc. Ghi nhận giao dịch hoàn theo biên bản tiếp tục dùng đường quyết toán và khóa chống trùng hiện có. [Kiểm thử D68](../phong-tro-backend/tests/phase9-deposit-lifecycle.integration.test.js) · [Quyết toán](../phong-tro-backend/tests/move-out-settlement.integration.test.js)

## Đọc báo cáo nhất quán D69

Chạy [deposit-consistency-report.sql](deposit-consistency-report.sql) trên bản sao được phép đọc. Một dòng tương ứng một hồ sơ cọc cần kiểm tra. Các cột cờ có thể cùng bằng 1. Báo cáo gộp giao dịch hoàn theo cọc. Mức hoàn dựa trên biên bản mới nếu có, còn với hồ sơ cũ thì lấy tiền cọc trừ số đã khấu trừ. Hai tổng là hai góc nhìn của cùng dòng tiền. Đối chiếu chúng riêng để tránh cộng hai lần.

| Cờ | Cách đọc |
|---|---|
| `daHoanDuChuaChot` | Tổng trên cọc hoặc tổng giao dịch đã đủ mức hoàn, trạng thái chưa `DA_HOAN`. |
| `daChotHoanThieu` | Trạng thái `DA_HOAN` nhưng cả hai tổng đều thấp hơn mức hoàn. |
| `giaoDichLonHonTong` | Tổng chi tiết giao dịch vượt số tổng đã hoàn trên cọc. |
| `vuotMucHoan` | Ít nhất một tổng vượt mức hoàn dùng để đối chiếu. |

Hồ sơ hoàn trực tiếp cũ có thể có tổng dương và không có dòng `GiaoDichHoanCoc`. So với biên bản, audit và chứng từ trước khi kết luận. Truy vấn chỉ liệt kê chênh lệch và chưa được chạy trên DEV/DEMO. [Fixture kiểm đếm](../phong-tro-backend/tests/phase9-deposit-report.integration.test.js)
