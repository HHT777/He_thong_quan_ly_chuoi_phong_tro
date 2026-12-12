# Trạng thái trả phòng và thanh lý

| Trạng thái hiển thị | Nguồn dữ liệu | Trạng thái pháp lý hợp đồng |
|---|---|---|
| `CHO_XU_LY` · Chờ duyệt | Yêu cầu trả phòng đang `CHO_XU_LY`. | Hợp đồng giữ trạng thái hiện tại. |
| `DA_PHE_DUYET` · Đã duyệt, chờ trả phòng | Yêu cầu `DA_PHE_DUYET` và phòng chưa chuyển sang xử lý. `tinh_trang_xu_ly` có thể là `CHO_NGAY_TRA`, `CHO_XU_LY_TRA_PHONG`, `THIEU_NGAY_TRA` hoặc `PHONG_KHONG_SAN_SANG`. | Hợp đồng giữ trạng thái hiện tại. `co_the_quyet_toan` là `false`. |
| `DANG_XU_LY_TRA_PHONG` · Đang xử lý trả phòng | Yêu cầu còn được duyệt, đã đến ngày trả theo múi giờ Việt Nam và phòng ở `DANG_XU_LY_TRA_PHONG`. `tinh_trang_xu_ly` là `SAN_SANG_QUYET_TOAN`. | Hợp đồng giữ trạng thái hiện tại. `co_the_quyet_toan` là `true`. |
| `HOAN_TAT` · Đã thanh lý | Đã ghi biên bản và quyết toán. Lịch sử yêu cầu vẫn lưu quyết định duyệt. | Hợp đồng `DA_THANH_LY`. Phòng được trả về `TRONG` trong cùng transaction. |

Trạng thái quy trình được dẫn xuất từ yêu cầu, phòng, ngày duyệt và hợp đồng. Kết quả từ chối hoặc rút duyệt tiếp tục hiển thị trong lịch sử yêu cầu. Thao tác xử lý ngay chỉ mở bước quyết toán. Quyết toán vẫn yêu cầu chỉ số điện cuối, kiểm kê tài sản, tình trạng phòng, kiểm tra công nợ và cọc.

- Khách đứng tên có thể chuyển `CHO_XU_LY` sang `DA_RUT` và nêu lý do tùy chọn. Chủ trọ nhận thông báo. Hợp đồng còn hiệu lực có thể gửi yêu cầu mới.
- Với `DA_PHE_DUYET`, khách gửi đề nghị hủy có lý do từ 10 ký tự. Mỗi yêu cầu có tối đa một đề nghị `CHO_XU_LY`. Xác nhận chuyển đề nghị sang `DA_PHE_DUYET` và yêu cầu sang `DA_RUT`, giữ ngày đã duyệt để lưu lịch sử. Từ chối có lý do, giữ nguyên yêu cầu đã duyệt. Giao diện dùng kết quả đề nghị để phân biệt “Đã hủy sau duyệt” với “Đã rút”.
- Khi phòng vào xử lý hoặc đã quyết toán, không nhận hay xác nhận hủy. Nếu xử lý trả phòng thắng trong lúc có đề nghị mở, đề nghị hết hiệu lực và hai bên thấy kết quả. Job bỏ qua yêu cầu đã rút hoặc hủy.
- Rút, yêu cầu hủy, quyết định và thông báo đi cùng audit trong một transaction. Quyết định hủy không thay đổi phòng hoặc hợp đồng.

## Tiền nước khi quyết toán hồi tố

Chốt ngày kiểm tra theo múi giờ Việt Nam. Đếm người đứng tên hợp đồng và người ở cùng có ngày vào nhỏ hơn hoặc bằng ngày kiểm tra, với ngày rời bỏ trống hoặc lớn hơn ngày kiểm tra. Người vào đúng ngày kiểm tra được tính. Người rời đúng ngày kiểm tra không được tính. Đường lập phiếu dùng cùng bộ đếm theo ngày.

Ngày kiểm tra trùng ngày xử lý vẫn dùng số người đang ở như trước. Khi thanh lý hồi tố, ngày rời đã lưu được giữ. Người còn ở vào thời điểm xử lý và vào sau ngày kiểm tra chốt ngày rời theo ngày xử lý, tối thiểu bằng ngày vào. Quyết toán đã hoàn tất giữ số liệu lưu trong biên bản.

Ví dụ ngày 15/11 với đơn giá 100.000 đồng/người/tháng và hai người ở cùng phòng đến hết ngày đó cho tiền nước 100.000 đồng theo tỷ lệ 15/30. Một người rời ngày 16/11 vẫn được tính. Fixture trước khi sửa ghi 50.000 đồng. [Kiểm thử quyết toán D55](../phong-tro-backend/tests/move-out-settlement.integration.test.js)
