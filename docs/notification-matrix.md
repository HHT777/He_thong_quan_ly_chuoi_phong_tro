# Đích của thông báo

Thông báo lưu loại và mã trong khóa sự kiện. API kiểm người nhận, quyền hiện tại với bản ghi và danh sách trắng sau thanh lý trước khi cấp đường dẫn. Bản ghi đã hủy, bị xóa hoặc mất quyền trả đích rỗng và lời giải thích. Thông báo cũ thiếu mã đi tới trang chung nếu có trang hợp lệ với vai trò hiện tại.

| Loại hoặc sự kiện | Người nhận | Mã và đích | Điều kiện cấp đích |
|---|---|---|---|
| PHIEU_THU | Khách, chủ trọ | Phiếu. Tài chính khách hoặc Phiếu thu | Hợp đồng của khách và phiếu đã gửi hoặc đúng căn chủ trọ |
| CONG_NO, các mốc nhắc/chốt nợ | Khách, chủ trọ | Phiếu. Tài chính khách hoặc Công nợ | Cùng điều kiện phiếu. Nợ sau thanh lý của chính khách mở ở hồ sơ thanh lý |
| THANH_TOAN, nhắc đối soát | Chủ trọ, khách | Giao dịch. Đối soát hoặc phiếu của khách | Kiểm hợp đồng của phiếu và trạng thái giao dịch. Giao dịch đã hủy không cấp đích |
| HOP_DONG, CHUYEN_PHONG | Khách, chủ trọ | Hợp đồng. Phòng thuê hoặc Hợp đồng | Cùng khách đứng tên hoặc căn đang quản lý |
| YEU_CAU, KET_QUA_YEU_CAU | Chủ trọ, khách | Yêu cầu. Yêu cầu cư dân hoặc tab của khách | Phòng/hợp đồng đang thuộc phạm vi xem |
| CHI_SO_DIEN | Chủ trọ | Chỉ số. Chỉ số điện | Căn thuộc chủ trọ, chỉ số chưa xóa |
| SU_CO, SU_CO_MOI, KET_QUA_SU_CO | Chủ trọ, khách | Sự cố | Đúng căn hoặc người báo. Sự cố đã xóa không mở |
| GIU_PHONG_QUA_HAN | Chủ trọ | Lịch sử giữ phòng | Căn thuộc chủ trọ. Giữ phòng hết hạn vẫn xem được lịch sử |
| BAT_DAU_TRA_PHONG, RUT_DUYET_TRA_PHONG | Chủ trọ, khách | Yêu cầu trả phòng | Căn hoặc hợp đồng đúng phạm vi |
| THANH_LY_HOP_DONG | Khách | Hợp đồng. Hồ sơ thanh lý | Đúng khách đứng tên và hợp đồng đã thanh lý |
| CAN_KHOA_TAI_KHOAN | Chủ trọ | Tài khoản và biên bản. Tài khoản cư dân | Tác vụ còn mở và biên bản thuộc căn chủ trọ |
| YEU_CAU_DAT_LAI_MAT_KHAU | Chủ trọ | Yêu cầu, tài khoản khách. Tài khoản cư dân | Căn hiện tại và hợp đồng hiệu lực |
| RUT_YEU_CAU_TRA_PHONG, DE_NGHI_HUY_TRA_PHONG, KET_QUA_HUY_TRA_PHONG | Chủ trọ, khách | Yêu cầu hoặc đề nghị. Trả phòng và thanh lý hoặc Yêu cầu khách | Kiểm chủ thể, căn và trạng thái đề nghị. Lịch sử quyết định vẫn được giữ |
| THONG_BAO_CHU_TRO và thông báo truyền tin chung | Khách | Không có bản ghi đích | Nội dung dành cho người nhận |
| THANH_TOAN_KY (dữ liệu cũ) | Khách, chủ trọ | Phiếu nếu xác minh được mã. Trang tài chính hoặc phiếu thu nếu thiếu mã | Cùng phạm vi với PHIEU_THU |
| SU_CO_DA_XU_LY (dữ liệu cũ) | Chủ trọ, khách | Sự cố từ khóa ngoại `maSuCo` | Cùng phạm vi với SU_CO |
