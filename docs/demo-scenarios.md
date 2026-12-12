# Kịch bản demo

Đăng nhập chủ trọ bằng `0009000000`. Mật khẩu tài khoản lấy từ phiên chạy script khởi tạo. Các mã phòng trùng mã kịch bản để tìm nhanh. Mỗi tài khoản khách dưới đây có hợp đồng riêng. Các ngày nghiệp vụ lấy theo Việt Nam. Kỳ đối chiếu điện nước là tháng đã kết thúc ngay trước ngày reset. Mã nghiệp vụ, số tiền và kết quả sổ theo ngày seed được kiểm lại sau hai lượt.

| Mã | Đăng nhập khách | Mở và kiểm tra |
|---|---|---|
| CN-01 | 0009000001 | Đối soát phiếu 3.000.000 đồng, biên nhận đủ và dư nợ bằng 0. |
| CN-02 | 0009000002 | Đối soát phiếu 3.000.000 đồng, đã thu 1.000.000, còn 2.000.000. |
| CN-03 | 0009000003 | Phiếu 100.000 đồng đã thu tay 60.000 trước webhook thành công 100.000. Sổ dư có 60.000 chờ đối soát, nợ bằng 0. |
| CN-04 | 0009000004 | Mở Công nợ, tìm phiếu kỳ trước còn 3.000.000 đồng. Job đã áp trạng thái quá hạn của kỳ trước. |
| MP-01 | 0009000005 | Xem phiên thành công 1.000.000 đồng, còn nợ 2.000.000 đồng. |
| MP-02 | 0009000006 | Xem phiên thất bại, phiếu vẫn còn nợ 3.000.000 đồng. |
| MP-03 | 0009000007 | Job đã đánh dấu hết hạn. SUCCESS đến sau đó có biên nhận và cờ đến trễ. |
| MP-04 | 0009000008 | Nhật ký lưu một sự kiện thành công. Gửi cùng mã sự kiện lần nữa trả BO_QUA_TRUNG. |
| MP-05 | 0009000009 | Chủ trọ bật bộ lọc Cần xem lại. Số tiền sự kiện lệch 1 đồng, dư nợ vẫn 3.000.000. |
| MP-06 | 0009000010 | Mở phiếu, bấm Thanh toán trực tuyến để mở phiên đang chờ. Bấm Thành công rồi Gửi trùng sự kiện. |
| DN-1 | 0009000011 | Phiếu đã thu đủ 4.500.000 đồng, gồm tiền điện 1.400.000 và nước 100.000. |
| DN-2 | 0009000012 | Phiếu đã thu đủ 4.400.000 đồng, gồm tiền điện 1.300.000 và nước 100.000. |
| DN-3 | 0009000013 | Phiếu đã thu đủ 4.400.000 đồng, gồm tiền điện 1.300.000 và nước 100.000. |
| DN-METER | 0009000014 | Mở Gợi ý lượng điện của căn đã khóa. Đồng hồ cũ 150 kWh, đồng hồ mới 250 kWh. |
| DN-MISSING | 0009000015 | Phòng có chỉ số kỳ trước và thiếu chỉ số cuối kỳ. Gợi ý hiển thị cảnh báo thiếu. Căn có hóa đơn nước ước tính 250.000 đồng và kỳ đã khóa. |
| TP-01 | 0009000016 | Ca đến đúng ngày đã duyệt, job chuyển phòng sang xử lý trả phòng. |
| TP-02 | 0009000017 | Chủ trọ bấm Xử lý ngay hôm nay và nhập lý do. Phòng sẵn sàng quyết toán. |
| TP-03 | 0009000018 | Khách đã rút khi yêu cầu còn chờ. Lịch sử hiển thị đã rút. |
| TP-04 | 0009000019 | Chủ trọ mở đề nghị hủy đang chờ và xác nhận để đóng yêu cầu. |
| TP-05 | 0009000020 | Đề nghị đã được chủ trọ xác nhận, yêu cầu trả phòng ở trạng thái đã rút. |
| TK-01 | 0009000021 | Hồ sơ có biên bản, đối chiếu cọc và phiếu nợ sau thanh lý. Chủ trọ thấy tác vụ xác nhận khóa. |
| TK-02 | 0009000022 | Khách đã thanh lý, chỉ mở được hồ sơ thanh lý, phần hoàn cọc và thông báo thuộc quyền. Chủ trọ thấy tác vụ xác nhận khóa. |
| TB-01 | 0009000023 | Mở thông báo giao dịch mẫu đã hủy. Giao diện hiển thị lý do tài nguyên hết hiệu lực. |
| MC-01 | 0009000024 | Ảnh minh chứng JPEG từ ảnh mẫu trong repo, tải qua API bảo vệ. Giao dịch đang chờ xác nhận. |

## Số đối chiếu căn Demo · Điện nước 3A

| Chỉ tiêu | Đồng |
|---|---:|
| Thực thu | 13.300.000 |
| Thực chi | 3.580.000 |
| Lợi nhuận dòng tiền | 9.720.000 |
| Phải thu theo kỳ | 13.300.000 |
| Chi phí phát sinh | 3.830.000 |
| Nợ NCC còn phải trả | 250.000 |
| Lợi nhuận theo kỳ | 9.470.000 |
| Biên điện | 920.000 |
| Biên nước | 50.000 |

Chi phí gồm hóa đơn điện đã trả 3.080.000 đồng, hóa đơn nước chưa trả 250.000 đồng và khoản chi sửa chữa 500.000 đồng. API báo cáo phải khớp bảng này trước khi ghi nhận seed hoàn tất.

Phiếu lệch số được loại khỏi seed. Các service tạo phiếu và ghi thu luôn cập nhật dư nợ từ giao dịch đã xác nhận. Tạo chênh lệch có chủ đích cần bỏ qua các đường ghi chuẩn. TB-01 minh họa thông báo mất đích bằng nghiệp vụ hủy giao dịch có audit.
