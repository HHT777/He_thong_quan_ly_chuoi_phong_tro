# Test Cases truy vết

Trạng thái Pass chỉ áp dụng test mục tiêu đã chạy trong phiên làm việc; không đồng nghĩa nghiệm thu UI/DB thật. Tên test được đối chiếu trong repository khi hoàn thiện báo cáo.

| Test ID | Chức năng | Điều kiện trước | Mô tả | Dữ liệu Test | Kết quả mong muốn | Kết quả thực tế | Pass/Fail |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TC-01/UC-01 | Gửi yêu cầu reset và đổi mật khẩu | SĐT hợp lệ; Chủ trọ duyệt | Tạo yêu cầu, đăng nhập bằng 1, đổi mật khẩu | SĐT fixture; mật khẩu mới hợp lệ | Chỉ buộc đổi sau reset; mật khẩu mới lưu băm | [CẦN CHẠY TEST] | [CHƯA KIỂM THỬ] |
| TC-02/UC-02 | Cấp/khóa tài khoản | Khách có hợp đồng/cọc | Tạo rồi khóa tài khoản | SĐT fixture | Tài khoản hợp lệ; khóa thì không đăng nhập | [CẦN CHẠY TEST] | [CHƯA KIỂM THỬ] |
| TC-03/UC-06 | Lập hợp đồng | Phòng trống | Ký hợp đồng và nhận cọc | Phòng/hợp đồng fixture | Không trùng phòng, lưu quan hệ và cọc | [CẦN CHẠY TEST] | [CHƯA KIỂM THỬ] |
| TC-04/UC-09 | Khách gửi OCR | Đúng kỳ và phòng | Gửi ảnh công tơ | Ảnh fixture | Token gắn khách/phòng/kỳ; không ghi sai | Test mục tiêu đạt ngày 01/12/2026 | Pass (test mục tiêu) |
| TC-05/UC-10 | Chủ xác nhận chỉ số | Có ảnh và chỉ số trước | Xem OCR, sửa tay khi cần | Ảnh OCR sai | Chặn chỉ số nhỏ hơn kỳ trước | Test mục tiêu đạt ngày 01/12/2026 | Pass (test mục tiêu) |
| TC-06/UC-11 | Thanh toán một phần | Phiếu còn dư nợ | Thu hai lần | Hai khóa idempotency | Tổng thu không quá số còn thiếu | [CẦN CHẠY TEST] | [CHƯA KIỂM THỬ] |
| TC-07/UC-14 | Trả phòng thường | Hợp đồng còn hiệu lực | Gửi yêu cầu đủ 30 ngày | Ngày trả hợp lệ | Yêu cầu chờ duyệt | [CẦN CHẠY TEST] | [CHƯA KIỂM THỬ] |
| TC-08/UC-15 | Quyết toán | Đã duyệt và đến ngày trả | Tạo biên bản | Phòng/hợp đồng fixture | Đóng hợp đồng, tính cọc, chặn thanh lý trùng | Test mục tiêu đạt ngày 01/12/2026 | Pass (test mục tiêu) |
| TC-09/UC-16 | Từ chối có lý do | Yêu cầu chờ | Chủ từ chối | Lý do không rỗng | Ghi lý do và thông báo | [CẦN CHẠY TEST] | [CHƯA KIỂM THỬ] |
| TC-10/UC-17 | Sự cố khách chịu phí | Sự cố hợp lệ | Hoàn tất sự cố | Chi phí fixture | Chi phí đi vào quyết toán theo quy tắc | [CẦN CHẠY TEST] | [CHƯA KIỂM THỬ] |
| TC-11/UC-19 | Dashboard doanh thu lẻ | API insights 200 | Hiển thị doanh thu | 2910451.6100000003 | Thẻ hiển thị 2.910.451,61 đ | Test mục tiêu đạt ngày 01/12/2026 | Pass (test mục tiêu) |
| TC-12/UC-17 | Tải form sự cố | Có danh sách khách | Mở form | GET /management/khach-thue | Không gửi limit/page không được hỗ trợ | Test mục tiêu đạt ngày 01/12/2026 | Pass (test mục tiêu) |
| TC-13/UC-20 | Lập phiếu trùng | Kỳ/phòng đã có phiếu | Lập lại | Cùng kỳ và phòng | Không tạo phiếu trùng | [CẦN CHẠY TEST] | [CHƯA KIỂM THỬ] |
| TC-14/UC-23 | Công nợ quá hạn | Phiếu còn thiếu sau ngày 10 | Chạy tác vụ | Ngày nghiệp vụ VN | Ghi snapshot không đóng băng dư nợ | [CẦN CHẠY TEST] | [CHƯA KIỂM THỬ] |
| TC-15/UC-26 | Giữ phòng quá hạn | Có thỏa thuận giữ | Đến hạn | Ngày giờ fixture | Chỉ thông báo; phòng không tự về trống | [CẦN CHẠY TEST] | [CHƯA KIỂM THỬ] |
