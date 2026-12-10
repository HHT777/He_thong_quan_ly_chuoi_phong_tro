# Trạng thái trả phòng và thanh lý

| Trạng thái hiển thị | Nguồn dữ liệu | Trạng thái pháp lý hợp đồng |
|---|---|---|
| `CHO_XU_LY` · Chờ duyệt | Yêu cầu trả phòng đang `CHO_XU_LY`. | Hợp đồng giữ trạng thái hiện tại. |
| `DA_PHE_DUYET` · Đã duyệt, chờ trả phòng | Yêu cầu `DA_PHE_DUYET` và phòng chưa chuyển sang xử lý. `tinh_trang_xu_ly` có thể là `CHO_NGAY_TRA`, `CHO_XU_LY_TRA_PHONG`, `THIEU_NGAY_TRA` hoặc `PHONG_KHONG_SAN_SANG`. | Hợp đồng giữ trạng thái hiện tại. `co_the_quyet_toan` là `false`. |
| `DANG_XU_LY_TRA_PHONG` · Đang xử lý trả phòng | Yêu cầu còn được duyệt, đã đến ngày trả theo múi giờ Việt Nam và phòng ở `DANG_XU_LY_TRA_PHONG`. `tinh_trang_xu_ly` là `SAN_SANG_QUYET_TOAN`. | Hợp đồng giữ trạng thái hiện tại. `co_the_quyet_toan` là `true`. |
| `HOAN_TAT` · Đã thanh lý | Đã ghi biên bản và quyết toán. Lịch sử yêu cầu vẫn lưu quyết định duyệt. | Hợp đồng `DA_THANH_LY`. Phòng được trả về `TRONG` trong cùng transaction. |

Trạng thái quy trình được dẫn xuất từ yêu cầu, phòng, ngày duyệt và hợp đồng. Kết quả từ chối hoặc rút duyệt tiếp tục hiển thị trong lịch sử yêu cầu. Thao tác xử lý ngay chỉ mở bước quyết toán. Quyết toán vẫn yêu cầu chỉ số điện cuối, kiểm kê tài sản, tình trạng phòng, kiểm tra công nợ và cọc.
