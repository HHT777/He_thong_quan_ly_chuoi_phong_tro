# BÁO CÁO CUỐI KỲ MÔN PHÁT TRIỂN ỨNG DỤNG

## XÂY DỰNG HỆ THỐNG QUẢN LÝ CHUỖI PHÒNG TRỌ

Nhóm 7 – SpiderMan · Lớp DHHTTT19BTT – 422000422702

Giảng viên lý thuyết: Lê Thùy Trang · Giảng viên thực hành: Nguyễn Hữu Quang

Thành phố Hồ Chí Minh, tháng 12 năm 2026

[CẦN NHÓM XÁC NHẬN: thông tin bìa cuối kỳ và tên học phần theo danh sách chính thức]

## LỜI CẢM ƠN

Nhóm trân trọng cảm ơn các giảng viên của học phần Phát triển ứng dụng đã hướng dẫn phương pháp khảo sát, phân tích, thiết kế và kiểm thử. Nhóm cũng cảm ơn người tham gia phỏng vấn đã làm rõ các quy tắc vận hành phòng trọ. Báo cáo cuối kỳ này phản ánh kết quả hiện thực có thể đối chiếu tại thời điểm biên soạn; những phần chưa nghiệm thu được ghi rõ để tiếp tục hoàn thiện.

## TÓM TẮT

Đề tài xây dựng một ứng dụng web để quản lý nhiều căn trọ trên một nguồn dữ liệu. Hệ thống hiện thực các luồng quản lý phòng, khách thuê, hợp đồng, tiền cọc, chỉ số điện, phiếu thu, thanh toán, công nợ, sự cố, trả phòng và báo cáo. Giao diện Chủ trọ và Khách thuê cùng sử dụng API có xác thực và kiểm tra phạm vi dữ liệu. Dịch vụ OCR hỗ trợ đọc ảnh công tơ; kết quả cần được xác nhận theo quy tắc kỳ và chỉ số trước. Báo cáo phân biệt yêu cầu, thiết kế, mã hiện thực và bằng chứng kiểm thử. Những mâu thuẫn về ngưỡng cảnh báo, phạm vi cấu hình và Kafka vẫn để ngỏ theo SRS v0.4.

## THÔNG TIN NHÓM VÀ KẾ HOẠCH

| Thành viên | MSSV | Vai trò ghi trong giữa kỳ |
| --- | --- | --- |
| Huỳnh Hữu Tuấn | 23659411 | Trưởng nhóm |
| Cù Đức Khoa | 23676921 | Thư ký |
| Thái Thành Luân | 23732511 | Thành viên |
| Trần Đàm Thoại Vi | 23670471 | Người lưu hồ sơ |
| Phạm Quang Trường | 23692461 | Thành viên |
| Hồ Phúc Khang | 23695871 | Time keeper |

Kế hoạch giữa kỳ ghi các tuần 00–09 từ ngày 10/08/2026 đến khoảng tháng 10/2026. Công việc sau giữa kỳ gồm tích hợp API, giao diện, OCR, kiểm thử và sửa lỗi; phân công chính xác theo tuần cần nhóm xác nhận từ biên bản họp, vì tác giả commit không chứng minh người thực hiện mọi đầu việc.

| Tuần | Thời gian theo giữa kỳ | Công việc ghi trong kế hoạch | Nguồn |
| --- | --- | --- | --- |
| Tuần 00 | (Từ: 10/08/2026 Đến: 16/08/2026 ) | Xác định mục tiêu và đối tượng phỏng vấn | Theo kế hoạch giữa kỳ |
| Tuần 01 | (Từ: 17/08/2026 Đến: 23/08/2026 ) | Tiến hành phỏng vấn GV để thu thập yêu cầu | Theo kế hoạch giữa kỳ |
| Tuần 02 | (Từ: 24/08/2026 Đến: 30/08/2026 ) | Xác định quy tắc nghiệp vụ | Theo kế hoạch giữa kỳ |
| Tuần 03 | (Từ: 31/08/2026 Đến: 06/09/2026 ) | Đánh giá đặc tả use case của thành viên khác trong nhóm | Theo kế hoạch giữa kỳ |
| Tuần 04 | (Từ: 07/09/2026 Đến: 13/09/2026 ) | Phân công Use Case cho mỗi thành viên trong nhóm (mỗi thành viên ít nhất 1 use case Quản lý) | Theo kế hoạch giữa kỳ |
| Tuần 05 | (Từ: 14/09/2026 Đến: 20/09/2026) | Vẽ sơ đồ Sequence | Theo kế hoạch giữa kỳ |
| Tuần 06 | (Từ: 21/09/2026 Đến: 27/09/2026) | Sửa và đánh giá lại sơ đồ activity , sơ đồ sequence | Theo kế hoạch giữa kỳ |
| Tuần 07 | (Từ: 28/09/2026 Đến: 04/10/2026) | Tổng kết Đặc tả use case, sơ đồ activity, sơ đồ sequence | Theo kế hoạch giữa kỳ |
| Tuần 08 | (Từ: 05/10/2026 Đến: 11/10/2026) | Tổng kết Chương 1, Chương 2, Chương 3 (Giao diện ) | Theo kế hoạch giữa kỳ |
| Tuần 09 | (Từ: 12/10/2026 Đến: 18/10/2026) |  | Theo kế hoạch giữa kỳ |
| Tuần 10 | (Từ: 19/10/2026 Đến: 25/10/2026) |  | Theo kế hoạch giữa kỳ |
| Tuần 11 | (Từ: 26/10/2026 Đến: 01/11/2026) |  | Theo kế hoạch giữa kỳ |

[CẦN NHÓM XÁC NHẬN: bảng kế hoạch và phân công tuần cuối kỳ]

## MỤC LỤC

[MỤC LỤC TỰ ĐỘNG: cập nhật trường TOC trong Word trước khi nộp]

## DANH MỤC HÌNH VÀ BẢNG

Danh mục hình dự kiến gồm 21 vị trí tại IMAGE_TODO.md. Danh mục bảng được cập nhật tự động/thủ công sau khi chốt bố cục và chèn hình.

# CHƯƠNG 1. PHÂN TÍCH YÊU CẦU CỦA BÀI TOÁN

## 1.1. Mục đích

Chủ trọ đang vận hành nhiều căn với thông tin phân tán giữa bảng tính, hợp đồng giấy và trao đổi trực tiếp. Mỗi kỳ thu tiền cần tổng hợp hợp đồng, người đang ở, điện, phí và các lần đã thanh toán. Mục tiêu nghiệp vụ là theo dõi phòng và công nợ nhất quán, giảm việc đối chiếu thủ công và giữ lịch sử quyết định. Mục tiêu hệ thống là xây dựng giao diện cho hai vai trò chính trên một dữ liệu tập trung, có kiểm tra quyền truy cập và khả năng truy vết thay đổi.

Giá trị kỳ vọng là Chủ trọ nhìn được trạng thái từng căn và toàn chuỗi; Khách thuê theo dõi các thông tin gắn với hợp đồng của mình. Báo cáo không gán tỷ lệ tiết kiệm thời gian hay độ chính xác OCR vì chưa có phép đo trước–sau.

## 1.2. Phạm vi

### 1.2.1. Phạm vi trong hệ thống

Phạm vi gồm quản lý căn, phòng, khách thuê, tài khoản, hợp đồng, cọc, giữ phòng, người ở cùng, điện, khoản phải thu, phiếu thu, các lần thanh toán, công nợ, yêu cầu, sự cố, trả phòng, thu chi và báo cáo. Tác vụ định thời hỗ trợ nhắc hạn, lập phiếu Nháp và cập nhật công nợ. Giao diện Khách thuê chỉ được xem và tác động lên dữ liệu thuộc chính mình.

### 1.2.2. Stakeholders và Actors

| Đối tượng | Vai trò | Trách nhiệm | Quyền hạn | Tương tác |
| --- | --- | --- | --- | --- |
| Chủ trọ | Actor chính | Quản lý vận hành và tài chính | Duyệt, ghi nhận, xem dữ liệu sở hữu | SPA Chủ trọ |
| Khách thuê | Actor chính | Cung cấp thông tin và theo dõi nghĩa vụ | Xem/gửi dữ liệu cá nhân | SPA Khách thuê |
| Người quản lý căn | Stakeholder vận hành | Hỗ trợ thực tế theo phân công | Không có vai trò tài khoản riêng | Ngoài hệ thống |
| Người ở cùng | Đối tượng dữ liệu | Cư trú cùng người đứng tên | Không có tài khoản riêng | Qua hồ sơ/đề xuất |
| Bộ định thời | Actor thời gian | Kích hoạt tác vụ | Theo cấu hình Chủ trọ | Cron nội bộ |
| Dịch vụ OCR | Hệ thống hỗ trợ | Đọc ảnh công tơ | Trả chuỗi nhận dạng | API nội bộ |

### 1.2.3. Phạm vi ngoài hệ thống

Việc chuyển tiền, hoàn cọc bằng tiền thật, ký hợp đồng giấy, thương lượng giá và sửa chữa vật lý diễn ra ngoài ứng dụng. Hệ thống ghi nhận chứng từ, trạng thái và kết quả do người có quyền xác nhận; nó không thay thế ngân hàng hoặc nhà cung cấp dịch vụ sửa chữa.

## 1.3. Mô tả bài toán

### 1.3.1. Tổ chức khách hàng và hiện trạng AS-IS

Theo nguồn phỏng vấn được tổng hợp ở giữa kỳ, chủ trọ quản lý ba căn, dùng các file Excel riêng và hợp đồng giấy. Các quyết định về phòng, tiền cọc, sửa chữa và trả phòng phải được tổng hợp bằng thao tác thủ công. Khi một khách thanh toán nhiều lần, việc đối chiếu số còn thiếu qua nhiều nguồn dễ bị chậm hoặc sai.

Hình 1.1 mô tả dòng thông tin hiện trạng từ phòng, hợp đồng và Excel đến thu tiền và đối chiếu.

[CHÈN HÌNH 1.1: Quy trình quản lý hiện trạng AS-IS]

Hình 1.1. Quy trình quản lý hiện trạng AS-IS.

Sơ đồ cần chỉ ra nơi dữ liệu bị lặp, nơi quyết định dựa trên giấy tờ và nơi phải tổng hợp thủ công.

### 1.3.2. Các vấn đề và định hướng TO-BE

| Mã | Hiện trạng | Hạn chế | Ảnh hưởng |
| --- | --- | --- | --- |
| P01 | Nhiều bảng Excel | Số liệu phân tán | Khó tổng hợp theo căn |
| P02 | Hợp đồng giấy | Lịch sử khó tra cứu | Chậm theo dõi hạn |
| P03 | Ghi điện thủ công | Dễ nhầm chỉ số/kỳ | Sai khoản phải thu |
| P04 | Thu tiền nhiều lần | Đối chiếu dư nợ phức tạp | Khó nhắc đúng hạn |
| P05 | Sự cố qua trao đổi | Thiếu trạng thái và trách nhiệm | Khó quyết toán |

| Vấn đề AS-IS | Giải pháp TO-BE | Chức năng hỗ trợ | Giá trị dự kiến |
| --- | --- | --- | --- |
| Excel phân tán | Dữ liệu căn–phòng–hợp đồng chung | UC-03–06 | Tra cứu nhất quán |
| Ghi điện thủ công | OCR kèm xác nhận | UC-09–10 | Giảm nhập lặp |
| Đối chiếu tiền | Phiếu và giao dịch từng lần | UC-11/20/23 | Theo dõi còn thiếu |
| Theo dõi sự cố | Trạng thái và trách nhiệm chi phí | UC-17–18 | Giữ lịch sử xử lý |

Hình 1.2 trình bày phạm vi giải pháp tương lai và vị trí của OCR, dữ liệu tập trung.

[CHÈN HÌNH 1.2: Mô hình vận hành TO-BE]

Hình 1.2. Mô hình vận hành TO-BE.

Mô hình cần thể hiện hai vai trò hệ thống và các nghiệp vụ ngoài hệ thống được ghi nhận bằng chứng từ.

## 1.4. Phân tích yêu cầu

### 1.4.1. Các quy trình nghiệp vụ

| WF | Mục tiêu | Tác nhân | Đầu vào | Xử lý chính | Đầu ra | BR |
| --- | --- | --- | --- | --- | --- | --- |
| WF-01 | Căn, phòng và Khách thuê | Chủ trọ | Hồ sơ căn/phòng/khách | Kiểm tra sở hữu, lưu hồ sơ và trạng thái | Danh sách vận hành | BR-10, BR-15 |
| WF-02 | Hợp đồng và tiền cọc | Chủ trọ | Phòng, khách, điều khoản | Kiểm tra phòng, lập hợp đồng, ghi cọc | Hợp đồng/hồ sơ cọc | BR-01, BR-22 |
| WF-03 | Yêu cầu | Hai vai trò | Loại yêu cầu, lý do/ngày | Gửi, duyệt/từ chối, thông báo | Trạng thái yêu cầu | BR-30, BR-45 |
| WF-04 | Tiền điện | Hai vai trò | Ảnh/chỉ số, kỳ | OCR, so chỉ số trước, xác nhận | Chỉ số hợp lệ | BR-04 |
| WF-05 | Khoản phải thu và phiếu | Chủ trọ/tác vụ | Hợp đồng, điện, phí | Tính dòng tiền, lập Nháp, gửi | Phiếu theo phòng/kỳ | BR-03, BR-28 |
| WF-06 | Thanh toán và công nợ | Hai vai trò | Phiếu, minh chứng, lần thu | Ghi nhận, đối chiếu dư, quá hạn | Số còn thiếu | BR-19, BR-46 |
| WF-07 | Sự cố | Hai vai trò | Mô tả, ảnh, phòng | Tiếp nhận, xử lý, phân trách nhiệm | Lịch sử sự cố | BR-31, BR-50 |
| WF-08 | Trả phòng | Hai vai trò | Yêu cầu, ngày trả, cọc | Duyệt ngày, quyết toán, thanh lý | Biên bản, trạng thái phòng | BR-45, BR-48 |
| WF-09 | Thu chi và báo cáo | Chủ trọ | Khoản thu/chi hiệu lực | Tổng hợp theo kỳ/căn | Doanh thu, chi phí, lợi nhuận | BR-44 |
| WF-10 | Giữ phòng | Chủ trọ | Thỏa thuận và tiền giữ | Giữ/hủy/chuyển hợp đồng | Trạng thái giữ phòng | BR-05, BR-41 |
| WF-11 | Người ở cùng | Hai vai trò | Đề xuất và hồ sơ cá nhân | Duyệt, kiểm sức chứa | Thành viên phòng | BR-23, BR-43 |

### 1.4.2. Functional Requirements

| Nhóm FR | Chức năng | Yêu cầu chính | Actor | UC |
| --- | --- | --- | --- | --- |
| FR-001–019 | Tài khoản và xác thực | Cấp/khóa tài khoản, reset và đổi mật khẩu | Chủ trọ/Khách thuê | UC-01/02/24 |
| FR-020–054 | Căn, phòng, hợp đồng, người ở cùng | Quản lý thông tin, quan hệ thuê và cọc | Hai vai trò | UC-03–08 |
| FR-055–080 | Điện và thanh toán | OCR, xác nhận, ghi nhận từng lần | Hai vai trò | UC-09–11 |
| FR-081–112 | Theo dõi và yêu cầu | Thanh toán, gia hạn, trả phòng, duyệt | Hai vai trò | UC-12–16 |
| FR-113–163 | Sự cố, báo cáo, phiếu và hệ thống | Xử lý, thống kê, lập phiếu, thông báo | Hai vai trò | UC-17–20/25 |
| FR-164–200 | Điều chỉnh, công nợ, giữ phòng và bổ sung | Quy tắc mở rộng sau phỏng vấn | Hai vai trò | UC-22–29 |
| FR-201–210 | Giao diện Chủ trọ v0.4 | Điều hướng, bộ lọc, chi tiết | Chủ trọ | Nhiều UC |

Danh mục 210 FR và liên kết từng UC được giữ trong ma trận truy vết bổ trợ. FR-045 đã ngừng sử dụng theo SRS; số ID không được tái cấp.

### 1.4.3. Non-functional Requirements

| Nhóm | Mục tiêu cần đáp ứng | Tình trạng bằng chứng |
| --- | --- | --- |
| Usability | Giao diện dễ đọc, thao tác nhất quán | Có UI và test cấu trúc; chưa UAT đầy đủ |
| Performance | Phản hồi và OCR trong thời gian chấp nhận | Chưa đo tải/latency chuẩn |
| Security | Xác thực, kiểm tra vai trò và sở hữu | Có guard/test chéo phạm vi; cần kiểm thử tổng |
| Reliability | Không ghi dữ liệu sai khi lỗi dịch vụ | Có fallback OCR và transaction; cần test môi trường |
| Data Integrity | Ràng buộc DB, idempotency, đối chiếu tổng | Có migration/test; chưa so DB thật |
| Maintainability | Tách frontend, API, OCR và test | Có tổ chức mã; chưa đánh giá định lượng |
| Scalability | Quản lý nhiều căn theo chủ sở hữu | Có lọc sở hữu; multi-owner chưa nghiệm thu toàn diện |
| Backup/Recovery | Sao lưu và thử khôi phục định kỳ | Chưa có log nghiệm thu khôi phục trong lượt này |

### 1.4.4. Business Rules

| Nhóm BR | Quy tắc chi phối | Tác động thiết kế |
| --- | --- | --- |
| BR-01–06 | Điều kiện tài khoản, hợp đồng, điện và cọc | Chặn thao tác khi dữ liệu nền chưa đủ |
| BR-10–24 | Trạng thái phòng/hợp đồng, quyền xem, hạn | State transition và guard |
| BR-25–34 | Phiếu, thanh toán, yêu cầu | Transaction, thông báo, lịch |
| BR-35–43 | Lịch sử, bảo mật, giữ phòng và người ở cùng | Audit và dữ liệu liên kết |
| BR-44–50 | Doanh thu, công nợ, trả phòng, chi phí | Snapshot, đối chiếu và toàn vẹn |

### 1.4.5. Chức năng phức tạp

Kỳ T là tháng phát hành phiếu: tiền phòng và nước của T, điện của T−1. Chỉ số điện được kiểm tra so với chỉ số kỳ trước; ảnh OCR là gợi ý, Chủ trọ có thể sửa tay theo quyền. Tiền nước không dùng đồng hồ mà tính theo đơn giá, số người đang ở và tỷ lệ ngày theo quy tắc đã chốt. Phiếu lưu các dòng có dấu; giảm trừ ghi âm để tổng phải trả bằng tổng đại số của các dòng.

Thanh toán được ghi nhiều lần với khóa idempotency ràng buộc nội dung. Khi tổng thu vượt số còn thiếu, API từ chối thay vì tạo số dư có. Công nợ sau ngày 10 là snapshot theo kỳ, còn số đang quá hạn trên giao diện được suy từ ngày nghiệp vụ Việt Nam và số còn thiếu hiện tại. Sự cố khách chịu phí đi qua khoản khấu trừ khi quyết toán, không cộng vào phiếu đang mở.

Doanh thu báo cáo là tiền thực nhận hiệu lực cộng phần cọc bị khấu trừ đúng nguồn; lợi nhuận là doanh thu trừ chi phí. Giảm trừ có snapshot phân bổ để báo cáo lịch sử không thay đổi khi phiếu về sau được điều chỉnh. Tiền cọc hoàn lại không được tính là doanh thu hoặc chi phí. Các công thức này mô tả quyết định nghiệp vụ, không thay thế việc kiểm tra số liệu trên DB test.

# CHƯƠNG 2. MÔ HÌNH HÓA CHỨC NĂNG VÀ CẤU TRÚC CỦA HỆ THỐNG

## 2.1. Phân tích và mô hình hóa chức năng

### 2.1.1. Actors và Use Case Diagram

Hai actor người dùng là Chủ trọ và Khách thuê; tác vụ định thời và OCR hỗ trợ xử lý. Người quản lý căn và người ở cùng không có vai trò tài khoản riêng trong bản yêu cầu hiện hành. Ba hình Use Case đặt sau phần này giúp tách góc nhìn toàn hệ thống và từng vai trò.

Hình 2.1 trình bày use case tổng quát theo actor và nhóm nghiệp vụ đã xác minh.

[CHÈN HÌNH 2.1: Use Case tổng quát]

Hình 2.1. Use Case tổng quát.

Sơ đồ cần giữ quan hệ actor–chức năng và không tạo quyền riêng cho người quản lý căn.

Hình 2.2 trình bày use case chủ trọ theo actor và nhóm nghiệp vụ đã xác minh.

[CHÈN HÌNH 2.2: Use Case Chủ trọ]

Hình 2.2. Use Case Chủ trọ.

Sơ đồ cần giữ quan hệ actor–chức năng và không tạo quyền riêng cho người quản lý căn.

Hình 2.3 trình bày use case khách thuê theo actor và nhóm nghiệp vụ đã xác minh.

[CHÈN HÌNH 2.3: Use Case Khách thuê]

Hình 2.3. Use Case Khách thuê.

Sơ đồ cần giữ quan hệ actor–chức năng và không tạo quyền riêng cho người quản lý căn.

### 2.1.2. Danh sách Use Case

| Mã UC | Tên Use Case | Actor chính | Mục tiêu | Phạm vi hiện thực |
| --- | --- | --- | --- | --- |
| UC-01 | Đặt lại mật khẩu | chính Khách thuê | Giải quyết nghiệp vụ đặt lại mật khẩu | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-02 | Quản lý tài khoản khách thuê | Chủ trọ | Giải quyết nghiệp vụ quản lý tài khoản khách thuê | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-03 | Quản lý căn trọ | Chủ trọ | Giải quyết nghiệp vụ quản lý căn trọ | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-04 | Quản lý phòng | Chủ trọ | Giải quyết nghiệp vụ quản lý phòng | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-05 | Quản lý khách thuê | Chủ trọ | Giải quyết nghiệp vụ quản lý khách thuê | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-06 | Quản lý hợp đồng | Chủ trọ | Giải quyết nghiệp vụ quản lý hợp đồng | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-07 | Xem hợp đồng | Khách thuê | Giải quyết nghiệp vụ xem hợp đồng | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-08 | Đề xuất bạn cùng phòng (thêm người ở cùng) | Khách thuê (người đứng tên) | Giải quyết nghiệp vụ đề xuất bạn cùng phòng (thêm người ở cùng) | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-09 | Nhập chỉ số điện | Khách thuê | Giải quyết nghiệp vụ nhập chỉ số điện | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-10 | Quản lý tiền điện | Chủ trọ | Giải quyết nghiệp vụ quản lý tiền điện | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-11 | Quản lý thanh toán | Chủ trọ | Giải quyết nghiệp vụ quản lý thanh toán | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-12 | Theo dõi thanh toán | Khách thuê | Giải quyết nghiệp vụ theo dõi thanh toán | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-13 | Yêu cầu gia hạn | chính Khách thuê | Giải quyết nghiệp vụ yêu cầu gia hạn | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-14 | Yêu cầu trả phòng | chính Khách thuê | Giải quyết nghiệp vụ yêu cầu trả phòng | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-15 | Xử lý trả phòng | Chủ trọ | Giải quyết nghiệp vụ xử lý trả phòng | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-16 | Phê duyệt yêu cầu | Chủ trọ | Giải quyết nghiệp vụ phê duyệt yêu cầu | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-17 | Quản lý sự cố | Chủ trọ | Giải quyết nghiệp vụ quản lý sự cố | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-18 | Gửi thông báo sự cố | chính Khách thuê | Giải quyết nghiệp vụ gửi thông báo sự cố | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-19 | Thống kê báo cáo | Chủ trọ | Giải quyết nghiệp vụ thống kê báo cáo | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-20 | Lập phiếu thu | Chủ trọ | Giải quyết nghiệp vụ lập phiếu thu | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-22 | Quản lý phí phát sinh và khoản giảm trừ | Chủ trọ | Giải quyết nghiệp vụ quản lý phí phát sinh và khoản giảm trừ | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-23 | Quản lý công nợ | Chủ trọ | Giải quyết nghiệp vụ quản lý công nợ | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-24 | Đăng nhập, đăng xuất, đổi mật khẩu | Chủ trọ, Khách thuê | Giải quyết nghiệp vụ đăng nhập, đăng xuất, đổi mật khẩu | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-25 | Xem thông báo | Chủ trọ, Khách thuê | Giải quyết nghiệp vụ xem thông báo | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-26 | Giữ phòng | Chủ trọ | Giải quyết nghiệp vụ giữ phòng | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-27 | Chuyển phòng (P1) | Chủ trọ | Giải quyết nghiệp vụ chuyển phòng (p1) | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-28 | Xử lý đề xuất bạn cùng phòng | Chủ trọ | Giải quyết nghiệp vụ xử lý đề xuất bạn cùng phòng | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |
| UC-29 | Tác vụ định thời của hệ thống (ACT-03) | [CẦN KIỂM TRA] | Giải quyết nghiệp vụ tác vụ định thời của hệ thống (act-03) | Đối chiếu mã/test ở ma trận; chưa xác nhận nghiệm thu toàn UC |

UC-21 không được sử dụng theo SRS v0.4. Bảng trên là danh mục yêu cầu; trạng thái test cụ thể nằm ở ma trận và Chương 5.

### 2.1.3. Đặc tả Use Case trọng tâm

#### UC-09/10: Nhập và quản lý chỉ số điện

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-09/10 |
| Tên | Nhập và quản lý chỉ số điện |
| Mục đích | Kiểm soát nghiệp vụ nhập và quản lý chỉ số điện trong phạm vi quyền. |
| Mô tả | Luồng giữa Khách thuê gửi ảnh; Chủ trọ kiểm tra và hệ thống. |
| Tác nhân | Khách thuê gửi ảnh; Chủ trọ kiểm tra |
| Điều kiện trước | Có hợp đồng/phòng và kỳ hợp lệ |
| Basic Flow | Tiếp nhận ảnh → OCR → so chỉ số trước → Chủ trọ sửa/xác nhận → ghi lịch sử |
| Alternative Flows | Ảnh không đọc được, chỉ số giảm, sai kỳ |
| Exception Flows | Dữ liệu/điều kiện không hợp lệ bị từ chối; không ghi kết quả nửa chừng. |
| Điều kiện sau | Chỉ số đã xác nhận có thể dùng để tính điện |
| Business Rules | BR-04, BR-35 |

#### UC-11: Quản lý thanh toán

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-11 |
| Tên | Quản lý thanh toán |
| Mục đích | Kiểm soát nghiệp vụ quản lý thanh toán trong phạm vi quyền. |
| Mô tả | Luồng giữa Chủ trọ và hệ thống. |
| Tác nhân | Chủ trọ |
| Điều kiện trước | Phiếu đã lập và còn số phải thu |
| Basic Flow | Chọn phiếu → nhập lần thu → kiểm tra dư nợ/idempotency → ghi giao dịch → cập nhật số còn thiếu |
| Alternative Flows | Thu một phần, trùng khóa, vượt dư nợ |
| Exception Flows | Dữ liệu/điều kiện không hợp lệ bị từ chối; không ghi kết quả nửa chừng. |
| Điều kiện sau | Lần thu và dư nợ đối ứng |
| Business Rules | BR-19, BR-25, BR-46 |

#### UC-14/15: Yêu cầu và xử lý trả phòng

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-14/15 |
| Tên | Yêu cầu và xử lý trả phòng |
| Mục đích | Kiểm soát nghiệp vụ yêu cầu và xử lý trả phòng trong phạm vi quyền. |
| Mô tả | Luồng giữa Khách thuê; Chủ trọ và hệ thống. |
| Tác nhân | Khách thuê; Chủ trọ |
| Điều kiện trước | Hợp đồng hiệu lực; yêu cầu đã duyệt khi quyết toán |
| Basic Flow | Gửi ngày dự kiến → duyệt ngày → tới ngày trả → kiểm tra phòng/cọc/nợ → lập biên bản → thanh lý |
| Alternative Flows | Rút duyệt trước ngày, trả sớm ngoại lệ, thiếu ngày, thanh lý trùng |
| Exception Flows | Dữ liệu/điều kiện không hợp lệ bị từ chối; không ghi kết quả nửa chừng. |
| Điều kiện sau | Trạng thái hợp đồng/phòng và cọc nhất quán |
| Business Rules | BR-45, BR-48 |

#### UC-16: Phê duyệt yêu cầu

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-16 |
| Tên | Phê duyệt yêu cầu |
| Mục đích | Kiểm soát nghiệp vụ phê duyệt yêu cầu trong phạm vi quyền. |
| Mô tả | Luồng giữa Chủ trọ và hệ thống. |
| Tác nhân | Chủ trọ |
| Điều kiện trước | Yêu cầu chờ và thuộc phạm vi sở hữu |
| Basic Flow | Đọc yêu cầu → kiểm tra loại và điều kiện → duyệt hoặc từ chối có lý do → thông báo |
| Alternative Flows | Không đủ điều kiện, yêu cầu đã xử lý |
| Exception Flows | Dữ liệu/điều kiện không hợp lệ bị từ chối; không ghi kết quả nửa chừng. |
| Điều kiện sau | Lưu quyết định và lịch sử |
| Business Rules | BR-30, BR-36 |

#### UC-17: Xử lý sự cố

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-17 |
| Tên | Xử lý sự cố |
| Mục đích | Kiểm soát nghiệp vụ xử lý sự cố trong phạm vi quyền. |
| Mô tả | Luồng giữa Chủ trọ và hệ thống. |
| Tác nhân | Chủ trọ |
| Điều kiện trước | Sự cố gắn phòng hợp lệ |
| Basic Flow | Tiếp nhận → cập nhật tiến độ → xác định trách nhiệm/chi phí → hoàn tất |
| Alternative Flows | Sự cố đã hoàn tất không mở lại trực tiếp; tạo sự cố mới liên kết |
| Exception Flows | Dữ liệu/điều kiện không hợp lệ bị từ chối; không ghi kết quả nửa chừng. |
| Điều kiện sau | Lịch sử và chi phí có nguồn |
| Business Rules | BR-31, BR-50 |

#### UC-19: Thống kê báo cáo

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-19 |
| Tên | Thống kê báo cáo |
| Mục đích | Kiểm soát nghiệp vụ thống kê báo cáo trong phạm vi quyền. |
| Mô tả | Luồng giữa Chủ trọ và hệ thống. |
| Tác nhân | Chủ trọ |
| Điều kiện trước | Có dữ liệu thu chi hiệu lực |
| Basic Flow | Chọn kỳ/phạm vi → tổng hợp khoản thu, khấu trừ cọc, chi phí → hiển thị hoặc xuất Excel |
| Alternative Flows | Dữ liệu chưa phân căn, kỳ không hợp lệ |
| Exception Flows | Dữ liệu/điều kiện không hợp lệ bị từ chối; không ghi kết quả nửa chừng. |
| Điều kiện sau | Các chỉ tiêu đối ứng |
| Business Rules | BR-44 |

#### UC-20: Lập phiếu thu

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-20 |
| Tên | Lập phiếu thu |
| Mục đích | Kiểm soát nghiệp vụ lập phiếu thu trong phạm vi quyền. |
| Mô tả | Luồng giữa Chủ trọ hoặc tác vụ và hệ thống. |
| Tác nhân | Chủ trọ hoặc tác vụ |
| Điều kiện trước | Hợp đồng và dữ liệu kỳ sẵn sàng |
| Basic Flow | Tính khoản phải thu → tạo Nháp → kiểm tra → gửi khách |
| Alternative Flows | Thiếu điện, trùng kỳ, điều chỉnh |
| Exception Flows | Dữ liệu/điều kiện không hợp lệ bị từ chối; không ghi kết quả nửa chừng. |
| Điều kiện sau | Một phiếu theo phòng/kỳ và dòng chi tiết |
| Business Rules | BR-03, BR-28 |

#### UC-26: Giữ phòng

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-26 |
| Tên | Giữ phòng |
| Mục đích | Kiểm soát nghiệp vụ giữ phòng trong phạm vi quyền. |
| Mô tả | Luồng giữa Chủ trọ và hệ thống. |
| Tác nhân | Chủ trọ |
| Điều kiện trước | Phòng trống |
| Basic Flow | Ghi thỏa thuận/tiền giữ → theo dõi hạn → chuyển hợp đồng hoặc hủy |
| Alternative Flows | Quá hạn chỉ nhắc; không tự trả phòng về Trống |
| Exception Flows | Dữ liệu/điều kiện không hợp lệ bị từ chối; không ghi kết quả nửa chừng. |
| Điều kiện sau | Hồ sơ giữ và lịch sử |
| Business Rules | BR-05, BR-41 |

### 2.1.3a. Đặc tả rút gọn các Use Case còn lại

Mỗi dòng dưới đây ghi một luồng nghiệp vụ ở mức chức năng. Các thao tác CRUD cùng đối tượng được gộp để tránh lặp đặc tả giữa kỳ. Điều kiện lỗi cụ thể theo SRS và mã kiểm tra ở ma trận truy vết.

#### UC-01: Đặt lại mật khẩu

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-01 |
| Tên | Đặt lại mật khẩu |
| Mục đích | Thực hiện đặt lại mật khẩu đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Khách gửi yêu cầu reset bằng SĐT; Chủ trọ duyệt hoặc từ chối có lý do; chỉ tài khoản được reset mới buộc đổi mật khẩu khi đăng nhập lại. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 30, 36, 37 |

#### UC-02: Quản lý tài khoản khách thuê

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-02 |
| Tên | Quản lý tài khoản khách thuê |
| Mục đích | Thực hiện quản lý tài khoản khách thuê đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Chủ trọ cấp, khóa, mở khóa và reset tài khoản người đứng tên khi hồ sơ, hợp đồng và cọc đủ điều kiện. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 01, 17, 37, 49 |

#### UC-03: Quản lý căn trọ

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-03 |
| Tên | Quản lý căn trọ |
| Mục đích | Thực hiện quản lý căn trọ đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Chủ trọ thêm, sửa, xem căn và đổi trạng thái sau khi kiểm tra phòng đang thuê hoặc đã giữ. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 15 |

#### UC-04: Quản lý phòng

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-04 |
| Tên | Quản lý phòng |
| Mục đích | Thực hiện quản lý phòng đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Chủ trọ quản lý phòng và nội thất; trạng thái phòng chỉ thay đổi theo miền trạng thái hợp lệ. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 10, 15 |

#### UC-05: Quản lý khách thuê

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-05 |
| Tên | Quản lý khách thuê |
| Mục đích | Thực hiện quản lý khách thuê đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Chủ trọ quản lý hồ sơ khách thuê và giữ liên kết lịch sử thuê thay vì xóa dữ liệu đang tham chiếu. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 49 |

#### UC-06: Quản lý hợp đồng

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-06 |
| Tên | Quản lý hợp đồng |
| Mục đích | Thực hiện quản lý hợp đồng đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Chủ trọ lập và sửa hợp đồng hợp lệ, ghi cọc, xem lịch sử, in hợp đồng và xử lý thay đổi trạng thái. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 11, 20, 21, 22, 24, 38, 40, 41 |

#### UC-07: Xem hợp đồng

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-07 |
| Tên | Xem hợp đồng |
| Mục đích | Thực hiện xem hợp đồng đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Khách thuê xem hợp đồng thuộc phiên đăng nhập, điều khoản và thông tin phòng của mình. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 02, 13 |

#### UC-08: Đề xuất bạn cùng phòng (thêm người ở cùng)

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-08 |
| Tên | Đề xuất bạn cùng phòng (thêm người ở cùng) |
| Mục đích | Thực hiện đề xuất bạn cùng phòng (thêm người ở cùng) đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Khách đề xuất người ở cùng; hệ thống lưu yêu cầu để Chủ trọ kiểm tra sức chứa và hồ sơ. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 23, 43 |

#### UC-12: Theo dõi thanh toán

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-12 |
| Tên | Theo dõi thanh toán |
| Mục đích | Thực hiện theo dõi thanh toán đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Khách theo dõi phiếu, lần thu và số còn thiếu; không xem giao dịch của người khác. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 13, 25, 33 |

#### UC-13: Yêu cầu gia hạn

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-13 |
| Tên | Yêu cầu gia hạn |
| Mục đích | Thực hiện yêu cầu gia hạn đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Khách gửi yêu cầu gia hạn theo gói cho phép; Chủ trọ xét điều kiện hợp đồng và phản hồi. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 21, 30 |

#### UC-18: Gửi thông báo sự cố

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-18 |
| Tên | Gửi thông báo sự cố |
| Mục đích | Thực hiện gửi thông báo sự cố đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Khách báo sự cố gắn phòng đang thuê và theo dõi tiến độ xử lý. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 31, 32 |

#### UC-22: Quản lý phí phát sinh và khoản giảm trừ

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-22 |
| Tên | Quản lý phí phát sinh và khoản giảm trừ |
| Mục đích | Thực hiện quản lý phí phát sinh và khoản giảm trừ đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Chủ trọ ghi khoản phát sinh/giảm trừ theo loại; điều chỉnh giảm vượt dư nợ bị từ chối. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 03, 09, 42 |

#### UC-23: Quản lý công nợ

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-23 |
| Tên | Quản lý công nợ |
| Mục đích | Thực hiện quản lý công nợ đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Chủ trọ xem công nợ theo kỳ, hạn và số chưa thanh toán tại ngày nghiệp vụ Việt Nam. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 19, 33, 34, 46 |

#### UC-24: Đăng nhập, đăng xuất, đổi mật khẩu

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-24 |
| Tên | Đăng nhập, đăng xuất, đổi mật khẩu |
| Mục đích | Thực hiện đăng nhập, đăng xuất, đổi mật khẩu đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Hai vai trò đăng nhập, đăng xuất và đổi mật khẩu; middleware buộc xác thực cho tài nguyên riêng. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 37 |

#### UC-25: Xem thông báo

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-25 |
| Tên | Xem thông báo |
| Mục đích | Thực hiện xem thông báo đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Người dùng xem thông báo trong ứng dụng, đánh dấu đã đọc theo đúng tài khoản nhận. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | — |

#### UC-27: Chuyển phòng (P1)

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-27 |
| Tên | Chuyển phòng (P1) |
| Mục đích | Thực hiện chuyển phòng (p1) đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Chủ trọ chuyển phòng qua luồng hợp đồng, lưu lịch sử và kiểm tra phòng mới có thể nhận khách. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 16, 22, 38 |

#### UC-28: Xử lý đề xuất bạn cùng phòng

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-28 |
| Tên | Xử lý đề xuất bạn cùng phòng |
| Mục đích | Thực hiện xử lý đề xuất bạn cùng phòng đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Chủ trọ duyệt đề xuất người ở cùng và cập nhật thành viên cư trú khi hồ sơ hợp lệ. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 23, 43 |

#### UC-29: Tác vụ định thời của hệ thống (ACT-03)

| Thành phần | Nội dung |
| --- | --- |
| Use Case ID | UC-29 |
| Tên | Tác vụ định thời của hệ thống (ACT-03) |
| Mục đích | Thực hiện tác vụ định thời của hệ thống (act-03) đúng quy tắc nghiệp vụ. |
| Tác nhân | Chủ trọ/Khách thuê hoặc tác vụ theo phạm vi UC |
| Điều kiện trước | Đã xác thực và có tài nguyên hợp lệ, trừ luồng reset trước đăng nhập. |
| Basic Flow | Bộ định thời chạy các tác vụ nhắc, lập Nháp và cập nhật trạng thái theo lịch cấu hình; phải chống chạy trùng. |
| Alternative Flows | Xem/sửa/hủy hoặc nhánh từ chối tùy loại chức năng và trạng thái hiện tại. |
| Exception Flows | Sai quyền, dữ liệu thiếu/trùng hoặc trạng thái không cho phép thì không ghi thay đổi. |
| Điều kiện sau | Dữ liệu và lịch sử được cập nhật nhất quán nếu thành công. |
| Business Rules | 02, 19, 41, 45 |

Các mô tả rút gọn cần nhóm rà lại với giao diện ở bản nộp; chúng không thay thế điều kiện lỗi chi tiết trong SRS. Trước khi nộp, nhóm cần xác nhận với giảng viên mức chi tiết đặc tả chấp nhận khi rút từ báo cáo giữa kỳ.

### 2.1.4. Activity Diagram

Hình 2.4 minh họa các quyết định, điều kiện lỗi và trạng thái sau xử lý của activity – chỉ số điện và ocr.

[CHÈN HÌNH 2.4: Activity – Chỉ số điện và OCR]

Hình 2.4. Activity – Chỉ số điện và OCR.

Sơ đồ cần thể hiện nhánh từ chối và điểm ghi dữ liệu, tránh suy diễn bước không tồn tại trong mã.

Hình 2.5 minh họa các quyết định, điều kiện lỗi và trạng thái sau xử lý của activity – lập phiếu thu.

[CHÈN HÌNH 2.5: Activity – Lập phiếu thu]

Hình 2.5. Activity – Lập phiếu thu.

Sơ đồ cần thể hiện nhánh từ chối và điểm ghi dữ liệu, tránh suy diễn bước không tồn tại trong mã.

Hình 2.6 minh họa các quyết định, điều kiện lỗi và trạng thái sau xử lý của activity – thanh toán và công nợ.

[CHÈN HÌNH 2.6: Activity – Thanh toán và công nợ]

Hình 2.6. Activity – Thanh toán và công nợ.

Sơ đồ cần thể hiện nhánh từ chối và điểm ghi dữ liệu, tránh suy diễn bước không tồn tại trong mã.

Hình 2.7 minh họa các quyết định, điều kiện lỗi và trạng thái sau xử lý của activity – duyệt yêu cầu.

[CHÈN HÌNH 2.7: Activity – Duyệt yêu cầu]

Hình 2.7. Activity – Duyệt yêu cầu.

Sơ đồ cần thể hiện nhánh từ chối và điểm ghi dữ liệu, tránh suy diễn bước không tồn tại trong mã.

Hình 2.8 minh họa các quyết định, điều kiện lỗi và trạng thái sau xử lý của activity – trả phòng và thanh lý.

[CHÈN HÌNH 2.8: Activity – Trả phòng và thanh lý]

Hình 2.8. Activity – Trả phòng và thanh lý.

Sơ đồ cần thể hiện nhánh từ chối và điểm ghi dữ liệu, tránh suy diễn bước không tồn tại trong mã.

## 2.2. Mô hình hóa cấu trúc

### 2.2.1. Khái niệm và Domain Model

| Khái niệm | Ý nghĩa nghiệp vụ | Quan hệ |
| --- | --- | --- |
| Căn trọ | Đơn vị quản lý của Chủ trọ | Có nhiều phòng |
| Phòng trọ | Đơn vị cho thuê | Có hợp đồng, chỉ số, sự cố |
| Hợp đồng | Thỏa thuận thuê theo thời hạn | Gắn khách đứng tên, phòng, cọc |
| Khách thuê | Người đứng tên | Có tài khoản và yêu cầu |
| Người ở cùng | Thành viên cư trú | Gắn phòng/hợp đồng, không có tài khoản |
| Chỉ số điện | Số đo theo kỳ | Là đầu vào tiền điện |
| Phiếu thu | Yêu cầu trả tiền theo kỳ | Có dòng chi tiết và lần thu |
| Giao dịch | Một lần ghi nhận tiền | Giảm số còn thiếu |
| Sự cố | Vấn đề tại phòng | Có chi phí/trách nhiệm |
| Biên bản trả phòng | Quyết toán cuối kỳ thuê | Cọc, khấu trừ, hợp đồng |

Hình 2.9 thể hiện domain model trên những thực thể và luồng đã hiện thực.

[CHÈN HÌNH 2.9: Domain Model]

Hình 2.9. Domain Model.

Khi chèn, đối chiếu lại class, trạng thái và tên phương thức với phiên bản mã dùng để nộp.

Hình 2.10 thể hiện sequence – ocr và xác nhận trên những thực thể và luồng đã hiện thực.

[CHÈN HÌNH 2.10: Sequence – OCR và xác nhận]

Hình 2.10. Sequence – OCR và xác nhận.

Khi chèn, đối chiếu lại class, trạng thái và tên phương thức với phiên bản mã dùng để nộp.

Hình 2.11 thể hiện sequence – ghi nhận thanh toán trên những thực thể và luồng đã hiện thực.

[CHÈN HÌNH 2.11: Sequence – Ghi nhận thanh toán]

Hình 2.11. Sequence – Ghi nhận thanh toán.

Khi chèn, đối chiếu lại class, trạng thái và tên phương thức với phiên bản mã dùng để nộp.

Hình 2.12 thể hiện sequence – phê duyệt yêu cầu trên những thực thể và luồng đã hiện thực.

[CHÈN HÌNH 2.12: Sequence – Phê duyệt yêu cầu]

Hình 2.12. Sequence – Phê duyệt yêu cầu.

Khi chèn, đối chiếu lại class, trạng thái và tên phương thức với phiên bản mã dùng để nộp.

Hình 2.13 thể hiện class diagram rút gọn trên những thực thể và luồng đã hiện thực.

[CHÈN HÌNH 2.13: Class Diagram rút gọn]

Hình 2.13. Class Diagram rút gọn.

Khi chèn, đối chiếu lại class, trạng thái và tên phương thức với phiên bản mã dùng để nộp.

### 2.2.2. Class Diagram và đặc tả Class

| Nhóm lớp | Thành phần tiêu biểu | Trách nhiệm | Giới hạn đối chiếu |
| --- | --- | --- | --- |
| Người và quyền | TaiKhoan, ChuTro, KhachThue | Xác thực và phạm vi sở hữu | Không lưu mật khẩu bản rõ |
| Cho thuê | CanTro, PhongTro, HopDong | Cấu trúc căn/phòng và vòng đời | Trạng thái theo miền DB |
| Tài chính | ThanhToan, KhoanThu, KhoanChi | Phiếu, giao dịch và báo cáo | Tổng tiền qua service |
| Vận hành | ChiSoDien, SuCo, YeuCau | Tiếp nhận, duyệt, xử lý | Audit khi thay đổi |

Đặc tả chi tiết từng thuộc tính và phương thức của lớp phải dựa trên model/service hiện hành; không biến mỗi bảng vật lý thành một class nghiệp vụ độc lập. Báo cáo giữa kỳ mô tả 24 lớp theo giả định thiết kế; một số lớp và quan hệ đã thay đổi khi triển khai.

# CHƯƠNG 3. THIẾT KẾ HỆ THỐNG

## 3.1. Thiết kế giao diện

Giao diện là SPA xây bằng các module JavaScript của Vite, tách khu vực Chủ trọ và Khách thuê theo vai trò. Thanh điều hướng dẫn đến Tổng quan, Căn & Phòng, Cư dân & Hợp đồng, Tài chính, Chỉ số điện, Sự cố, Trả phòng, Thông báo và Cài đặt. Từng tab sử dụng API theo phạm vi tài khoản. Các màn tài chính và OCR phải hiển thị trạng thái tải, lỗi và thao tác xác nhận rõ ràng; không coi phản hồi HTTP 200 là đủ nếu dữ liệu sai hợp đồng API.

Hình 3.1 cho thấy bố cục và hành động chính của màn hình tổng quan chủ trọ.

[CHÈN HÌNH 3.1: Màn hình Tổng quan Chủ trọ]

Hình 3.1. Màn hình Tổng quan Chủ trọ.

Ảnh cần che thông tin cá nhân, dùng dữ liệu demo và giữ kích thước đọc được khi in A4.

Hình 3.2 cho thấy bố cục và hành động chính của màn hình chỉ số điện.

[CHÈN HÌNH 3.2: Màn hình Chỉ số điện]

Hình 3.2. Màn hình Chỉ số điện.

Ảnh cần che thông tin cá nhân, dùng dữ liệu demo và giữ kích thước đọc được khi in A4.

Hình 3.3 cho thấy bố cục và hành động chính của màn hình phiếu thu và thanh toán.

[CHÈN HÌNH 3.3: Màn hình Phiếu thu và thanh toán]

Hình 3.3. Màn hình Phiếu thu và thanh toán.

Ảnh cần che thông tin cá nhân, dùng dữ liệu demo và giữ kích thước đọc được khi in A4.

Hình 3.4 cho thấy bố cục và hành động chính của màn hình khách thuê.

[CHÈN HÌNH 3.4: Màn hình Khách thuê]

Hình 3.4. Màn hình Khách thuê.

Ảnh cần che thông tin cá nhân, dùng dữ liệu demo và giữ kích thước đọc được khi in A4.

## 3.2. Thiết kế cơ sở dữ liệu

Văn bản schema hiện có 40 định nghĩa CREATE TABLE, chia các nhóm tài khoản, căn/phòng, hợp đồng/yêu cầu, chỉ số điện, thanh toán, sự cố và lịch sử/audit. PK UUID ở nhiều bảng, FK thể hiện quan hệ; UNIQUE, CHECK và NOT NULL bảo vệ miền dữ liệu. InnoDB và utf8mb4 được khai báo. Quan hệ nhiều bảng còn được kiểm soát tại service trong transaction, không dựa hoàn toàn vào ràng buộc từng cột.

Hình 3.5 trình bày ERD và khóa ngoại chính của các nhóm dữ liệu.

[CHÈN HÌNH 3.5: ERD cơ sở dữ liệu]

Hình 3.5. ERD cơ sở dữ liệu.

Sơ đồ cần phân biệt bảng chính, bảng subtype và bảng lịch sử; kiểm lại 40 bảng với DB test trước khi chèn.

### 3.2.1. Mô tả chi tiết bảng

Các bảng dưới đây dùng đúng cột/kiểu SQL trong data2.md. Bản DATA_DICTIONARY.md giữ đầy đủ ràng buộc cấp bảng. Trong thân báo cáo trình bày toàn bộ cột để đúng mẫu giảng viên; diễn giải nghiệp vụ chi tiết cần nhóm rà soát trước nộp.

#### Bảng TaiKhoan

Bảng TaiKhoan có 6 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maTaiKhoan | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| tenDangNhap | varchar(15) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| matKhauHash | varchar(255) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| vaiTro | varchar(30) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThai | varchar(30) | NOT NULL | 'HOAT_DONG' | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| batBuocDoiMatKhau | boolean | NOT NULL | true | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng ChuTro

Bảng ChuTro có 4 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maChuTro | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| hoTen | varchar(100) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soDienThoai | varchar(15) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maTaiKhoan | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng KhachThue

Bảng KhachThue có 5 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maKhachThue | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| hoTen | varchar(100) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soDienThoai | varchar(15) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soGiayTo | varchar(20) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maTaiKhoan | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng CanTro

Bảng CanTro có 8 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maCan | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| tenCan | varchar(100) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| diaChi | varchar(255) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| moTa | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| quyDinhChung | varchar(255) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| hinhAnhTongQuanUrl | varchar(500) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThai | varchar(30) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maChuTro | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng PhongTro

Bảng PhongTro có 8 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maPhong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soPhong | varchar(255) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| dienTich | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| giaThue | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soNguoiToiDa | integer | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| noiThatMoTa | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThai | varchar(30) | NOT NULL | 'TRONG' | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maCan | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng TaiSan

Bảng TaiSan có 6 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maTaiSan | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| tenTaiSan | varchar(100) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soLuong | integer | NOT NULL | 1 | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| tinhTrang | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ghiChu | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maPhong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng HopDong

Bảng HopDong có 15 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maHopDong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayBatDau | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayKetThuc | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| giaThue | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| donGiaDien | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| donGiaNuoc | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| dieuKhoan | varchar(255) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThai | varchar(30) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayThanhLy | date | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| daCoBanGiayKy | boolean | NOT NULL | false | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| phiDichVu | decimal(18,2) | NOT NULL | 0 | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| goiGiaHanChoPhep | varchar(20) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maKhachThue | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maPhong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maPhongDangThue | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng TienCoc

Bảng TienCoc có 7 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maTienCoc | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTienCoc | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayNhanCoc | date | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThai | varchar(30) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTienDaHoan | decimal(18,2) | NOT NULL | 0 | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTienDaKhauTru | decimal(18,2) | NOT NULL | 0 | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maHopDong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng ThanhVienPhong

Bảng ThanhVienPhong có 13 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maThanhVienPhong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| hoTen | varchar(100) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soDienThoai | varchar(15) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayVao | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayRoi | date | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThaiCuTru | varchar(50) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soGiayTo | varchar(50) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngaySinh | date | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| gioiTinh | varchar(20) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| diaChiThuongTru | varchar(255) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| quanHe | varchar(80) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maPhong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maHopDong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng ViPhamHopDong

Bảng ViPhamHopDong có 6 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maViPham | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| noiDung | varchar(1000) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayGhiNhan | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| dieuKhoanLienQuan | varchar(255) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| mucPhat | decimal(18,2) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maHopDong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng ChiSoDien

Bảng ChiSoDien có 18 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maChiSo | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thang | integer | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nam | integer | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| loaiChiSo | varchar(30) | NOT NULL | 'DINH_KY' | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| khoaNghiepVu | varchar(100) | NOT NULL | 'DINH_KY' | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| chiSoMoi | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| anhCongToUrl | varchar(500) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| donGiaApDung | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThaiXacNhan | varchar(30) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayGhiNhan | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiGhiNhanId | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiXacNhanId | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayXacNhan | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maPhong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| daXoa | boolean | NOT NULL | false | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDoXoa | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayXoa | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiXoaId | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng YeuCau

Bảng YeuCau có 10 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maYeuCau | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayGui | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| noiDung | varchar(1000) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThai | varchar(30) | NOT NULL | 'CHO_XU_LY' | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| loaiYeuCau | varchar(30) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maKhachThue | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDoXuLy | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayDuyet | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayRutDuyet | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiXuLyId | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng ThanhToan

Bảng ThanhToan có 22 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maThanhToan | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thang | integer | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nam | integer | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| tongPhaiTra | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| tongDaThanhToan | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTienConNo | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThai | varchar(30) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maHopDong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| loaiThanhToan | varchar(30) | NOT NULL | 'DINH_KY' | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maBienBanTraPhong | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayLap | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| daGui | boolean | NOT NULL | false | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayGui | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiGuiId | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soLanGui | integer | NOT NULL | 0 | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| daNhacHan | boolean | NOT NULL | false | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayNhacHan | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| quaHan | boolean | NOT NULL | false | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayQuaHan | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| daChotCongNo | boolean | NOT NULL | false | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayChotCongNo | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTienChotCongNo | decimal(18,2) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng SuCo

Bảng SuCo có 22 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maSuCo | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| loaiSuCo | varchar(50) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| mucDoUuTien | varchar(255) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| moTa | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| hinhAnhUrl | varchar(500) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThai | varchar(30) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayGui | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayChinhSua | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayTiepNhan | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ketQuaXuLy | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thietBiThayThe | varchar(255) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| chiPhiSuaChua | decimal(18,2) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| doiTuongChiuPhi | varchar(255) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayHoanTat | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| daXoa | boolean | NOT NULL | false | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDoXoa | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayXoa | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiTiepNhanId | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiXoaId | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maNguoiGui | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maPhong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maSuCoTruoc | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng YeuCauGiaHan

Bảng YeuCauGiaHan có 4 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| ngayKetThucDeXuat | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| goiGiaHanThang | tinyint | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maYeuCau | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maHopDong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng YeuCauTraPhong

Bảng YeuCauTraPhong có 5 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maYeuCau | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maHopDong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayTraDuKien | date | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayTraDaDuyet | date | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDoTraSom | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng DeXuatBanCungPhong

Bảng DeXuatBanCungPhong có 14 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| hoTenNguoiDeXuat | varchar(255) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soDienThoaiNguoiDeXuat | varchar(15) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| noiDungBoSung | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soGiayTo | varchar(50) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngaySinh | date | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| gioiTinh | varchar(20) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| diaChiThuongTru | varchar(255) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| quanHe | varchar(80) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayBatDauO | date | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDoTuChoi | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiXuLyId | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayXuLy | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maYeuCau | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maPhong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng GiaoDichThanhToan

Bảng GiaoDichThanhToan có 11 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maGiaoDich | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTien | decimal(18,2) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thoiDiemGhiNhan | timestamp | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| minhChungUrl | varchar(500) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThaiXacNhan | varchar(30) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thoiDiemXacNhan | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDoHuy | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayHuy | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiHuyId | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maThanhToan | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguonThanhToan | varchar(30) | NOT NULL | 'THU_TIEN' | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng KhoanDieuChinh

Bảng KhoanDieuChinh có 16 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maKhoanDieuChinh | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maHopDong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| loaiKhoan | varchar(30) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| tenLyDo | varchar(255) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTien | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| cheDo | varchar(20) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thangApDung | integer | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| namApDung | integer | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayBatDau | date | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThai | varchar(20) | NOT NULL | 'DANG_AP_DUNG' | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayTao | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayCapNhat | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayTat | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDoTat | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiTaoId | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiCapNhatId | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng ChiTietThanhToan

Bảng ChiTietThanhToan có 9 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maChiTiet | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| loaiKhoan | varchar(30) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTien | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| dienGiai | varchar(255) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maThanhToan | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maSuCo | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maKhoanDieuChinh | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiThucHienId | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thoiDiemTao | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng KhoanChi

Bảng KhoanChi có 12 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maKhoanChi | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| loaiKhoanChi | varchar(50) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTien | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayPhatSinh | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| phamVi | varchar(30) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ghiChu | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThai | varchar(30) | NOT NULL | 'HIEU_LUC' | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDoHuy | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayHuy | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiHuyId | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maCan | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maSuCo | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng ThongBao

Bảng ThongBao có 9 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maThongBao | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| loaiThongBao | varchar(50) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| noiDung | varchar(1000) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thoiDiemTao | timestamp | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| daDoc | boolean | NOT NULL | false | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| daAn | boolean | NOT NULL | false | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maSuCo | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maTaiKhoan | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| khoaSuKien | varchar(150) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng SuCoTaiSan

Bảng SuCoTaiSan có 2 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maSuCo | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maTaiSan | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng BienBanTraPhong

Bảng BienBanTraPhong có 17 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maBienBan | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayKiemTra | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| tinhTrangPhong | varchar(1000) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ghiChu | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| tongKhoanKhauTru | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTienCocDuocHoan | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maHopDong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maYeuCauTraPhong | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiLapId | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| laDuLieuLegacy | boolean | NOT NULL | false | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayQuyetToan | date | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| tienCocBanDau | decimal(18,2) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| tienPhongTraTruocDuocHoan | decimal(18,2) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| giaTriQuyetToanRong | decimal(18,2) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTienNoSauThanhLy | decimal(18,2) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| congThucQuyetToan | varchar(255) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| snapshotJson | json | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng KhoanThu

Bảng KhoanThu có 13 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maKhoanThu | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| loaiKhoanThu | varchar(50) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTien | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayGhiNhan | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ghiChu | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThaiGhiNhan | varchar(50) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDoHuy | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayHuy | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maGiaoDichThanhToan | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| doanhThuGop | decimal(18,2) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| giamTruPhanBo | decimal(18,2) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguonSnapshot | varchar(20) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maCan | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng KhoanKhauTru

Bảng KhoanKhauTru có 10 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maKhauTru | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| loaiKhauTru | varchar(50) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDo | varchar(1000) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTien | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ghiChu | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maBienBanTraPhong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maTaiSan | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soLuongTaiSan | integer | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maViPham | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maChiPhiSuCo | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng GiaoDichHoanCoc

Bảng GiaoDichHoanCoc có 8 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maGiaoDichHoanCoc | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maBienBanTraPhong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maTienCoc | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayHoan | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTien | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiGhiNhanId | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| khoaChongTrung | varchar(100) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thoiDiemTao | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng LichSuGiaHanHopDong

Bảng LichSuGiaHanHopDong có 7 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maLichSu | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maHopDong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayKetThucCu | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayKetThucMoi | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soThang | integer | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiDuyetId | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thoiDiemDuyet | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng LichSuSuaHopDong

Bảng LichSuSuaHopDong có 7 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maLichSu | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maHopDong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| truocJson | json | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| sauJson | json | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDo | varchar(1000) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiSuaId | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thoiDiemSua | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng LichSuChuyenPhong

Bảng LichSuChuyenPhong có 11 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maLichSu | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maHopDong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maPhongCu | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maPhongMoi | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayChuyen | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| giaThueCu | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| giaThueMoi | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| chiSoDienCuoiPhongCu | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| chiSoDienDauPhongMoi | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiThucHienId | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thoiDiemTao | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng ThayDongHoDien

Bảng ThayDongHoDien có 13 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maThayDongHo | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maPhong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nam | integer | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thang | integer | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayThay | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| chiSoCuoiCu | decimal(18,2) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| sanLuongCuUocTinh | decimal(18,2) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| chiSoDauMoi | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDo | varchar(1000) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| anhDongHoCuUrl | varchar(500) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| anhDongHoMoiUrl | varchar(500) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiTaoId | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thoiDiemTao | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng LichSuChinhSuaChiSoDien

Bảng LichSuChinhSuaChiSoDien có 7 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maLichSu | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| chiSoCu | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| chiSoMoi | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDo | varchar(1000) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thoiDiemSua | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiSuaId | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maChiSo | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng ChiPhiSuCoKhachThue

Bảng ChiPhiSuCoKhachThue có 8 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maChiPhiSuCo | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maSuCo | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maHopDong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTien | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| canCuTrachNhiem | varchar(1000) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThai | varchar(30) | NOT NULL | 'CHO_KHAU_TRU' | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayGhiNhan | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayKhauTru | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng audit_log

Bảng audit_log có 10 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| id | bigint | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| actor_id | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| action | varchar(100) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| entity_type | varchar(100) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| entity_id | varchar(100) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| before_json | json | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| after_json | json | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| reason | text | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| correlation_id | varchar(100) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| created_at | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng DatGiuPhong

Bảng DatGiuPhong có 14 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maDatGiu | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| hoTenNguoiGiu | varchar(100) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soDienThoai | varchar(15) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTienGiu | decimal(18,2) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayNhan | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| hanGiu | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| dieuKien | varchar(1000) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ghiChu | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThai | varchar(30) | NOT NULL | 'DANG_GIU' | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soTienHoan | decimal(18,2) | NOT NULL | 0 | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDoHuy | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayHuy | timestamp | — | null | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiThucHienId | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maPhong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng LichSuGiaHanGiuPhong

Bảng LichSuGiaHanGiuPhong có 7 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maLichSu | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| hanCu | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| hanMoi | date | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| lyDo | varchar(1000) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thoiDiemTao | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiThucHienId | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maDatGiu | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng CauHinhHeThong

Bảng CauHinhHeThong có 6 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maCauHinh | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| khoa | varchar(100) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| giaTri | json | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| moTa | varchar(500) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ngayCapNhat | timestamp | NOT NULL | current_timestamp | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| nguoiCapNhatId | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng DanhMucSuCo

Bảng DanhMucSuCo có 5 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maDanhMuc | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ma | varchar(50) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ten | varchar(100) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| dangHoatDong | boolean | NOT NULL | true | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thuTu | integer | NOT NULL | 0 | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng NhatKyLapPhieu

Bảng NhatKyLapPhieu có 10 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maLanChay | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ky | char(7) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| thoiDiemHen | datetime | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| batDau | datetime | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ketThuc | datetime | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| trangThai | varchar(20) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soPhieuLap | integer | NOT NULL | 0 | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soPhongBoQua | integer | NOT NULL | 0 | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| soPhongLoi | integer | NOT NULL | 0 | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| phamViJson | json | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

#### Bảng ChiTietNhatKyLapPhieu

Bảng ChiTietNhatKyLapPhieu có 7 cột trong schema văn bản; mục đích được xác định theo quan hệ với các bảng cùng nhóm. Chi tiết ràng buộc và các cột còn lại nằm trong từ điển dữ liệu.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maChiTiet | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maLanChay | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maPhong | varchar(36) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maHopDong | varchar(36) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| ketQua | varchar(20) | NOT NULL | — | Không | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| maLyDo | varchar(60) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |
| dienGiai | varchar(255) | — | — | Có | Định danh/liên kết/thuộc tính theo tên cột; [CẦN KIỂM TRA] mô tả chi tiết |

Chú thích đầu data2.md còn ghi 37 bảng; số 40 ở đây là phép đếm CREATE TABLE, chưa chứng minh 40 bảng đã tồn tại ở DB thật. Các migration mới và schema runtime phải được đối chiếu trước khi nộp.

# CHƯƠNG 4. HIỆN THỰC BÀI TOÁN

## 4.1. Công cụ sử dụng

| Công nghệ | Phiên bản xác minh | Vai trò | Lý do dùng |
| --- | --- | --- | --- |
| JavaScript/Node.js | Node v24.19.0 trong môi trường audit | API và giao diện | Dùng chung ngôn ngữ |
| Vite | 5.4.21 tại lần build gần nhất | Bundler SPA | Biên dịch module frontend |
| Express | ^4.18.2 trong package.json | HTTP API | Route và middleware |
| Sequelize | ^6.35.1 trong package.json | ORM | Model và transaction |
| MySQL | Yêu cầu ≥ 8.0.16 | CSDL quan hệ | FK/CHECK/InnoDB |
| Python/FastAPI | Python 3.11.9 audit; FastAPI chưa khóa phiên bản | OCR API | Tách xử lý ảnh |
| Ultralytics/OpenCV | Chưa khóa phiên bản requirements.txt | Nhận dạng công tơ | Mô hình và tiền xử lý ảnh |
| Node test runner | Node v24.19.0 | Unit/integration | Kiểm tra hợp đồng API và BR |
| Git | [CẦN KIỂM TRA phiên bản] | Quản lý mã | Lưu lịch sử thay đổi |

## 4.2. Cài đặt hệ thống

### 4.2.1. Kiến trúc hiện thực

Trình duyệt tải SPA và gửi request đến API Express. Middleware xác thực JWT, kiểm tra vai trò và sở hữu tài nguyên trước khi controller gọi service. Service thực hiện validation, transaction và truy cập model Sequelize/MySQL. Ảnh công tơ được đưa tới dịch vụ FastAPI OCR; kết quả trở lại backend để tạo bản xem trước và token upload. Thông báo lưu trong DB, tác vụ định thời chạy trong backend. Đây là kiến trúc web nhiều thành phần; chưa có bằng chứng cho Kafka hoặc một hệ microservices độc lập hoàn chỉnh.

Hình 4.1 mô tả các thành phần runtime và chiều dữ liệu.

[CHÈN HÌNH 4.1: Kiến trúc triển khai]

Hình 4.1. Kiến trúc triển khai.

Cần tách đường xử lý OCR khỏi luồng giao dịch tài chính và thể hiện MySQL là nguồn dữ liệu nghiệp vụ.

### 4.2.2. Tổ chức mã nguồn

Frontend có module theo màn hình và thành phần dùng chung. Backend tách routes, controllers, services, models, middleware, validation, jobs, scripts và tests. OCR có FastAPI endpoint và pipeline mô hình. Các migration SQL ghi lịch sử thay đổi schema. Cấu trúc này giúp gắn mỗi test với một luồng nghiệp vụ, nhưng không tự chứng minh chất lượng hay khả năng mở rộng.

### 4.2.3. Nghiệp vụ trọng tâm

Hợp đồng liên kết phòng, Khách thuê, tiền cọc và lịch sử. Tạo/sửa hoặc chuyển phòng phải bảo vệ trạng thái phòng và quan hệ sở hữu. Khi Chủ trọ reset mật khẩu, cờ buộc đổi mới được đặt và khách đăng nhập bằng mật khẩu khởi tạo phải tạo mật khẩu mới; mật khẩu lưu dạng băm.

OCR sử dụng model tìm vùng hiển thị và model đọc chữ số. Backend tạo preview, kiểm tra kỳ, phòng và chỉ số trước. Giao diện Chủ trọ cho sửa tay khi OCR không chắc chắn; khách gửi ảnh theo hợp đồng đang thuê. Chưa có benchmark trên bộ ảnh gán nhãn, nên không công bố tỷ lệ nhận đúng.

Phiếu thu gồm nhiều dòng có dấu, lấy dữ liệu hợp đồng, điện và khoản điều chỉnh. Thu tiền từng lần gắn khóa idempotency; hệ thống cập nhật số còn thiếu, trạng thái và báo cáo dựa trên giao dịch hiệu lực. Phần còn thiếu sau ngày nghiệp vụ được đánh dấu công nợ nhưng vẫn giảm khi có thu bổ sung. Báo cáo giữ snapshot giảm trừ để số lịch sử ổn định.

Sự cố có trạng thái xử lý và trách nhiệm chi phí. Trả phòng cần yêu cầu được duyệt, ngày trả đã đến và hợp đồng còn hiệu lực. Quyết toán liên kết biên bản, khấu trừ, cọc và cập nhật phòng/hợp đồng trong một giao dịch; trường hợp đã thanh lý phải bị từ chối.

### 4.2.4. Authentication và Authorization

JWT dùng cho phiên đăng nhập; tài nguyên theo căn/phòng được kiểm tra sở hữu. ID không tồn tại và ID của Chủ trọ/Khách thuê khác cùng phản hồi không tìm thấy để hạn chế lộ thông tin. Mật khẩu khởi tạo đơn giản '1' là quyết định nghiệp vụ có rủi ro; điều kiện buộc đổi, giới hạn quyền và quy trình reset giảm rủi ro nhưng không biến mật khẩu này thành mạnh.

### 4.2.5. Toàn vẹn dữ liệu

Validation kiểm tra định dạng và miền trạng thái; transaction gộp những thao tác thay đổi nhiều bảng; UNIQUE/FK/CHECK bảo vệ dữ liệu quan hệ. Audit log, khóa sự kiện thông báo và idempotency hỗ trợ truy vết và chống ghi lặp. Một số quy tắc liên bảng phải thực thi trong service vì DB không có trigger tổng hợp tự động.

### 4.2.6. Cài đặt và vận hành

Theo README, chạy frontend bằng npm trong thư mục ứng dụng, backend qua npm start, OCR FastAPI có thể chạy riêng bằng môi trường Python. Cần cấu hình biến môi trường DB/JWT/OCR theo tài liệu thiết lập; không đưa secret thật vào báo cáo. Migration chỉ chạy trên DB test hoặc DB đã sao lưu và được duyệt. Seed demo dùng dữ liệu giả, không chạy trên DB thật. Trong phiên này không kết nối DB dev/thật, không chạy migration/seed.

# CHƯƠNG 5. ĐÁNH GIÁ HỆ THỐNG

## 5.1. Mục tiêu và phương pháp kiểm thử

Kiểm thử chia thành unit cho quy tắc độc lập, API contract cho dữ liệu giao diện, integration cho các nghiệp vụ nhiều bảng, UI test bằng jsdom và kiểm tra thủ công sau build. UAT chỉ được ghi khi có biên bản người dùng. Phép thử phủ định ở một số luồng quyền và tài chính giúp xác nhận test sẽ đỏ nếu bỏ guard; đó là bằng chứng chất lượng test, không thay thế kiểm thử hệ thống toàn diện.

## 5.2. Môi trường kiểm thử

| Thành phần | Môi trường/công cụ | Phiên bản | Ghi chú |
| --- | --- | --- | --- |
| Node | Máy audit Windows | 24.19.0 | Dùng cho test và build |
| Python | Máy audit Windows | 3.11.9 | OCR chạy riêng |
| MySQL test | TCP 127.0.0.1:3307 theo AGENTS | 8.0.46 theo tài liệu | Không reset/kết nối trong lượt viết |
| Trình duyệt | [CẦN KIỂM TRA] | — | Chưa nghiệm thu UI thủ công trong lượt này |

## 5.3. Test Cases

Bảng 5.1 chọn các Test Case tiêu biểu; toàn bộ danh mục nằm ở TEST_CASES.md. Cột kết quả thực tế chỉ ghi khi đã chạy lệnh tương ứng và có kết quả, không lấy expected làm actual.

| Test ID | Chức năng | Điều kiện trước | Mô tả | Dữ liệu Test | Kết quả mong muốn | Kết quả thực tế | Pass/Fail |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TC-11/UC-19 | Dashboard tiền lẻ | API 200 | Đọc insights | 2910451.6100000003 | Hiển thị tiền hữu hạn | Test mục tiêu đạt 01/12/2026 | Pass |
| TC-12/UC-17 | Form sự cố | Có khách thuê | Tải danh sách | Không limit/page | Không trả 400 | Test mục tiêu đạt 01/12/2026 | Pass |
| TC-08/UC-15 | Thanh lý | Có ngày trả duyệt | Quyết toán | Hợp đồng hiệu lực | Chặn thiếu ngày/đã thanh lý | Test mục tiêu đạt 01/12/2026 | Pass |
| TC-06/UC-11 | Thu một phần | Phiếu còn nợ | Thu hai lần | Hai khoản | Dư nợ đúng | [CẦN CHẠY TEST] | [CHƯA KIỂM THỬ] |

## 5.4. Thực hiện kiểm thử

Ngày 01/12/2026, build Vite đạt. Bộ frontend chạy từng file để tránh lỗi spawn EPERM và trạng thái window dùng chung trong sandbox: 182 Pass, 0 Fail, 1 Skip (ca live DB). Bộ backend unit chạy ngoài giới hạn spawn của sandbox: 286 Pass, 0 Fail. Các ca kiểm tra import CSS, chuông thông báo và bộ lọc cư dân đã được đồng bộ với mã hiện hành trước khi chạy lại. Integration DB, migration đối chiếu và UAT chưa chạy trong lượt phát hành vì cổng DB test 127.0.0.1:3307 không mở.

## 5.5. Mức độ đáp ứng yêu cầu

| Nhóm chức năng | Yêu cầu | Hiện thực | Kiểm thử | Hạn chế |
| --- | --- | --- | --- | --- |
| Căn/phòng/hợp đồng | Quản lý vòng đời | Có route/model/UI | Có test liên quan | Cần nghiệm thu trên DB test |
| OCR/điện | Đọc và xác nhận chỉ số | Có FastAPI + backend + UI | Test mục tiêu đạt | Chưa đo độ chính xác ảnh mới |
| Thanh toán/công nợ | Thu nhiều lần và đối chiếu | Có service và lịch | Có test trong repo | Chưa chạy integration lượt này |
| Yêu cầu/sự cố/trả phòng | Duyệt, xử lý, quyết toán | Có route/service/UI | Test mục tiêu đạt một phần | Cần UAT luồng dài |
| Báo cáo | Doanh thu/chi phí/lợi nhuận | Có API và giao diện | Dashboard test đạt | Cần đối chiếu tiền DB thật |
| Thông báo/cấu hình | Thông báo trong app và cron | Có DB/job/config | Test mục tiêu cấu hình đạt | Không có Kafka runtime |

## 5.6. Đánh giá hệ thống

Hệ thống đã hình thành một luồng dữ liệu tập trung cho nhiều nghiệp vụ và có cơ chế kiểm tra quyền sở hữu, giao dịch nhiều bảng, kiểm soát ghi lặp. Điểm mạnh là giữ được quan hệ giữa hợp đồng, chỉ số, phiếu, lần thu và báo cáo. Hạn chế hiện tại gồm độ chính xác OCR chưa đo, bộ test tổng còn lỗi ở môi trường hiện tại, cấu hình/SRS còn điểm chưa thống nhất và trạng thái giao diện Khách thuê chưa có UAT tổng. Chưa có phép đo định lượng hiệu quả vận hành nên không kết luận giảm thời gian/chi phí theo tỷ lệ.

# KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

Nhóm đã phân tích và mô hình hóa bài toán quản lý chuỗi phòng trọ, thiết kế dữ liệu và hiện thực một ứng dụng web có phân vai cùng dịch vụ OCR. Kiểm thử theo luồng nghiệp vụ đã phát hiện và xử lý nhiều sai lệch giữa API và giao diện, đồng thời chỉ ra các rủi ro còn mở. Trước khi nộp, cần hoàn tất ảnh/sơ đồ, đối chiếu schema DB, chạy lại bộ test tổng và UAT, chốt các mâu thuẫn SRS. Các hướng phát triển như Kafka hoặc đo hiệu năng chỉ được xem là kế hoạch khi chưa có bằng chứng triển khai.

# TÀI LIỆU THAM KHẢO

1. Nhóm 7 – SpiderMan, Báo cáo giữa kỳ môn Phát triển ứng dụng, 12/10/2026.

2. Nhóm 7 – SpiderMan, Software Requirements Specification v0.4, 22/10/2026.

3. Mẫu báo cáo học phần Phát triển ứng dụng do giảng viên cung cấp, không ghi năm xuất bản.

4. Repository dự án Hệ thống quản lý chuỗi phòng trọ, mã nguồn và test tại thời điểm 01/12/2026.

[CẦN KIỂM TRA: tài liệu tham khảo công nghệ chính thức nếu giảng viên yêu cầu nguồn ngoài]
