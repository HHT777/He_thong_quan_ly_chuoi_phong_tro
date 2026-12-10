# Gợi ý lượng điện theo căn và kỳ

Kỳ điện là tháng dân sự Việt Nam. Chỉ số định kỳ có tháng/năm nghiệp vụ do form và API ghi rõ, nên dùng kỳ đó kể cả khi ảnh được nộp muộn. Mốc mở/chốt hợp đồng và chuyển phòng dùng thời điểm ghi theo Asia/Ho_Chi_Minh. Cuối tháng 11, 16:30 UTC ngày 30/11 vẫn thuộc tháng 11 và 17:30 UTC đã thuộc tháng 12.

Đọc chỉ số chưa xóa và dùng giá trị hiện hành của hàng đã xác nhận. Mốc mở hợp đồng hoặc nhận phòng bắt đầu một đoạn. Chỉ số kỳ và chỉ số chốt trả/chuyển phòng kết thúc một đoạn. Mốc đầu kỳ có thể lấy từ lần đọc đã xác nhận tháng trước. Khoảng trống trên một tháng thiếu mốc đầu được đánh cờ thay vì gán lượng của nhiều tháng vào một tháng.

Nếu có thay đồng hồ, lượng trước thay bằng chỉ số cuối đồng hồ cũ trừ mốc đầu, hoặc dùng lượng cũ đã khai ước tính. Lượng sau thay bằng chỉ số cuối đoạn trừ đầu đồng hồ mới. Ví dụ 150 kWh trước và 250 kWh sau cho 400 kWh. Mỗi lần thay chỉ tính một lần. Chỉ số chờ xác nhận không được tính. Phòng không có người thuê trong kỳ và không có mốc chốt được ghi riêng, không tính là phòng thiếu. Lịch sử sửa xác định cờ đã sửa, còn số kWh lấy từ chỉ số đang hiệu lực.

Lập phiếu tiêu thụ điện tháng trước. Đối chiếu với phiếu định kỳ đã gửi của tháng kế tiếp khi dòng TIEN_DIEN có mô tả định lượng theo mẫu chuẩn do service lập phiếu sinh. Dữ liệu chuỗi cũ hoặc chỉ có đơn giá không được suy đoán thành kWh.

Ba phòng 300, 400 và 300 kWh có tổng 1.000 kWh. Đồng hồ tổng 1.100 kWh cho 100 kWh khu vực chung. Đúng 10% không vượt ngưỡng. Tổng 1.300 kWh cảnh báo lệch và tổng 900 kWh cảnh báo âm. Khi phòng 3 chưa xác nhận, tổng đã biết là 700 kWh và một phòng bị đánh dấu thiếu.

Route gợi ý chỉ đọc. Khi dùng gợi ý để lập chi phí, API tính lại phân rã trong transaction và từ chối bản gợi ý cũ nếu dữ liệu đã đổi. Lượng nhập khác quá ngưỡng cần ghi chú ít nhất 10 ký tự. Chủ trọ luôn nhập số tiền thực từ hóa đơn. Gợi ý không tính số tiền từ chỉ số hay giá bán. Kỳ khóa cho xem gợi ý và chặn lưu chi phí.
