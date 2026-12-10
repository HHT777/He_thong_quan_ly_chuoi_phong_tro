# Báo cáo lợi nhuận và chi phí nhà cung cấp

**Dòng tiền.** Giữ cách hiện có của `totalRevenue` gồm khoản thu hiệu lực và khấu trừ cọc được quyết toán. `totalExpenses` gồm khoản chi đang hiệu lực theo ngày phát sinh và chi phí nhà cung cấp hiện hành đã xác nhận, đã trả theo ngày trả. Loại ước tính khỏi dòng tiền kể cả khi ghi trạng thái đã trả. `profit = totalRevenue - totalExpenses`.

**Theo kỳ.** Các phiếu định kỳ đã gửi và phiếu nợ sau thanh lý được tính theo tháng của phiếu. Cộng số phải thu và số còn nợ của chúng. Chi phí phát sinh gồm khoản chi theo ngày phát sinh và chi phí NCC hiện hành theo kỳ hóa đơn, kể cả chưa trả. Lợi nhuận kỳ bằng phải thu trừ phát sinh. Phải trả còn lại là số tiền của chi phí NCC chưa trả. Dòng trong đó ước tính nằm trong tổng phát sinh.

**Biên điện/nước.** Cộng dòng TIEN_DIEN và TIEN_NUOC đã lập phiếu và gửi cho từng căn/tháng, rồi trừ số tiền NCC tương ứng. Giá bán cho khách không ảnh hưởng chi phí NCC. Giữ phân bổ doanh thu thu tiền hiện tại. Phiếu nháp không được tính vào số phải thu hoặc biên.

**Trùng chi phí.** UI hiện có dùng mã DIEN_CHUNG/NUOC_CHUNG. Chỉ đối chiếu hai mã xác định này cùng căn và kỳ. KHAC, ghi chú tự do và khoản toàn chuỗi không đủ căn cứ để gán tự động. Chủ trọ quyết định khoản nào cùng hóa đơn. Khoản thay thế vẫn xuất hiện trong lịch sử chi phí. Nếu hóa đơn NCC bị hủy, bỏ dấu thay thế để khoản chi cũ trở lại báo cáo.

Ví dụ căn A, tháng 2026-11. Tiền phòng 9.000.000, điện 4.000.000 và nước 300.000 đồng. Điện NCC đã trả 3.080.000, nước chưa trả 250.000, sửa chữa đã chi 500.000. Dòng tiền có thực thu 13.300.000, thực chi 3.580.000 và lợi nhuận 9.720.000. Theo kỳ, phải thu 13.300.000, chi phí 3.830.000, lợi nhuận 9.470.000 và phải trả 250.000. Biên điện 920.000, nước 50.000 đồng.
