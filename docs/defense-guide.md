# Hướng dẫn bảo vệ đồ án quản lý chuỗi phòng trọ

Dành cho sinh viên năm 3 IT chuyên ngành Hệ thống thông tin. Khi trình bày, đi theo một giao dịch hoặc một hồ sơ từ UI tới ràng buộc dữ liệu và ca kiểm. Dùng mã fixture để giảng viên có thể đối chiếu lại.

## Dàn ý báo cáo

| Chương | Nội dung cần trình bày | Bằng chứng nên đưa vào |
|---|---|---|
| 1 · Bài toán và phạm vi | Vai trò chủ trọ/khách, quản lý nhiều căn, vấn đề xác nhận thu, trả phòng và đối soát. Đánh dấu mục đã làm và còn mở. | [Bảng ánh xạ 10 mục](system-improvements-summary.md) |
| 2 · Phân tích nghiệp vụ | Trạng thái phiếu/giao dịch/cọc/hợp đồng, tiền thừa, khóa kỳ, quyết toán và nhắc khóa tài khoản. Nêu một đẳng thức kiểm soát và một trường hợp chặn. | [Vòng đời thanh toán](payment-lifecycle.md) · [Trả phòng](moveout-lifecycle.md) · [Cọc](deposit-lifecycle.md) |
| 3 · Thiết kế dữ liệu và ứng dụng | Vẽ đường chủ sở hữu từ căn tới phòng/hợp đồng/phiếu. Giải thích transaction, khóa hàng, unique, audit, API và DTO. Tách demo khỏi cấu hình vận hành. | [Schema](../data2.md) · [Migration](migrations-to-apply.md) · [Ma trận quyền](AUTHZ_MATRIX.md) · [Demo](demo-mode.md) |
| 4 · Triển khai và kiểm thử | Đi từ màn hình tới test HTTP/MySQL. Cho thấy trước/sau D68, đồng thời, rollback, đối soát và một ca thông báo. | [Test D68](../phong-tro-backend/tests/phase9-deposit-lifecycle.integration.test.js) · [Test tiền](../phong-tro-backend/tests/payment-evidence.integration.test.js) · [Test thông báo](../phong-tro-backend/tests/phase4-notification-target.integration.test.js) |
| 5 · Kết quả và giới hạn | So báo cáo cho một căn/kỳ, trình bày baseline và rủi ro còn lại, giải thích quyết định giữ MySQL. | [Số liệu kịch bản](demo-scenarios.md) · [Nghiệm thu](../PROGRESS.md) · [Đánh giá PostgreSQL](postgres-assessment.md) |

## Kịch bản demo 13 phút

Chuẩn bị project demo theo [demo-mode.md](demo-mode.md). Mật khẩu lấy từ phiên khởi tạo. Mở một cửa sổ cho chủ trọ và một cửa sổ riêng cho khách để giữ hai phiên. Tìm phòng theo mã kịch bản. Chụp trước các màn hình cần trình bày sau khi seed, nhất là đối soát và báo cáo.

| Thời gian | Tài khoản và thao tác | Lời thoại gợi ý và kết quả cần thấy |
|---|---|---|
| 0:00–1:30 | Chủ trọ `0009000000`. Mở bảng điều hướng, giới thiệu các căn và chọn bộ fixture. | “Tôi sẽ đi qua công nợ, báo cáo và trả phòng bằng cùng một bộ dữ liệu mẫu.” Chỉ vị trí Đối soát và Trả phòng & thanh lý. |
| 1:30–4:00 | Chủ trọ tìm **CN-02** trong đối soát. Nếu còn thời gian so với **CN-01** và **CN-03**. | “Phiếu là số phải thu, biên nhận là phần đã thu.” CN-02 cho thấy **3.000.000 = 1.000.000 + 2.000.000**. CN-03 có **60.000** tiền thừa chờ đối soát. |
| 4:00–6:15 | Khách **MP-06** `0009000010`. Mở phiếu, bấm **Thanh toán trực tuyến (giả lập)**, **Thành công**, rồi **Gửi trùng sự kiện**. | “Cùng sự kiện được giao lại, tiền chỉ ghi sổ một lần.” Kiểm công nợ giảm theo phiên thành công và lần gửi trùng giữ kết quả ghi thu. Nếu hết thời gian phiên, chuyển sang **MP-04** để trình bày nhật ký sự kiện. |
| 6:15–8:30 | Chủ trọ mở báo cáo **Demo · Điện nước 3A**, chọn tháng liền trước lần seed. | “Thực chi chỉ gồm khoản đã trả. Chi phí theo kỳ đã gồm khoản còn phải trả.” Mở **thực thu 13.300.000**, **thực chi 3.580.000**, **chi phí phát sinh 3.830.000** và **phải trả 250.000 đồng**. |
| 8:30–11:00 | Chủ trọ mở **TP-02**, bấm **Xử lý ngay hôm nay** và ghi lý do. Mở quyết toán rồi chuyển sang biên bản **TK-01** và tác vụ khóa. | “Duyệt, xử lý và thanh lý là các bước khác nhau. Quyết toán chốt cọc và nợ, sau đó chủ trọ mới xác nhận khóa.” TP-02 sẵn sàng quyết toán, TK-01 đã có biên bản và nợ sau thanh lý. |
| 11:00–13:00 | Khách **TB-01** `0009000023` mở thông báo mẫu về giao dịch đã hủy. Quay lại trang kết quả hoặc bảng nghiệm thu. | “Đích thông báo được kiểm quyền khi mở. Với giao dịch đã hủy, hệ thống giải thích trạng thái.” Kết thúc bằng hai đường tiền legacy còn mở và kết quả test đã đo. |

### Dự phòng

- Nếu phiên MOCKPAY không còn chờ, dùng MP-04 và ảnh đã chụp nhật ký cùng phiếu. Dùng ca test webhook lặp để giải thích ràng buộc.
- Nếu UI báo cáo hoặc thông báo không tải, mở ảnh chuẩn hoặc bảng kết quả trong [demo-scenarios.md](demo-scenarios.md), nêu rõ đang trình bày bằng chứng đã lưu. Dùng [test API demo](../phong-tro-backend/demo/verify.cjs) để đối chiếu thao tác.
- Nếu Docker không sẵn sàng, dùng bộ ảnh từ một lượt demo đã chạy và nhật ký test. Nêu phần nào đã chạy trực tiếp trong buổi bảo vệ và phần nào dùng minh họa lưu trước.

## 20 câu hỏi bảo vệ

| # | Câu hỏi | Trả lời ngắn và dẫn chứng |
|---:|---|---|
| 1 | Vì sao tách trạng thái quy trình trả phòng và trạng thái pháp lý hợp đồng? | Đã duyệt hoặc vào xử lý cho biết việc vận hành đã tiến tới đâu. Chỉ quyết toán thành công mới ghi biên bản, thanh lý hợp đồng và trả phòng trống cùng transaction. [Vòng đời trả phòng](moveout-lifecycle.md) |
| 2 | Phiếu thu và biên nhận khác nhau thế nào? | Phiếu là yêu cầu thanh toán. Biên nhận là bằng chứng phần tiền đã thu từ giao dịch xác nhận. [Vòng đời thanh toán](payment-lifecycle.md) |
| 3 | Kiểm công nợ đúng bằng cách nào? | Đối chiếu tổng phải thu với tiền đã xác nhận, cọc khấu trừ và nợ còn lại. Test có trả một phần, đủ và hủy. [KT-06](../phong-tro-backend/tests/kt06-debt-reconciliation.integration.test.js) |
| 4 | Vì sao tiền thừa chưa vào doanh thu? | Phần đó chưa được áp vào nghĩa vụ thanh toán. Nó ở sổ chờ đối soát đến khi được bù, hoàn hoặc từ chối. [Vòng đời và tiền thừa](payment-lifecycle.md) |
| 5 | Vì sao hủy rồi thay giao dịch bằng bản ghi mới? | Giữ lịch sử giao dịch gốc đã hủy và liên kết bản thay thế, để lần thay có thể truy vết. [Migration 026](../phong-tro-backend/migrations/026_payment_replacement.sql) |
| 6 | Vì sao dùng unique với cờ NULL? | Cờ 1 dành cho bản đang mở và nằm trong unique theo phiếu. Bản đã đóng dùng NULL, nhờ vậy giữ được nhiều bản lịch sử mà vẫn chặn hai bản mở. [Migration 032](../phong-tro-backend/migrations/032_payment_simulator.sql) |
| 7 | Vì sao webhook idempotent? | Mã sự kiện và khóa DB nhận diện lượt giao lại, còn khóa phiếu bảo vệ số dư. Test gửi trùng và đồng thời chỉ ghi một lần. [Test MOCKPAY](../phong-tro-backend/tests/phase5a-payment.integration.test.js) |
| 8 | Vì sao kiểm chữ ký và thời gian webhook? | Xác thực nội dung gốc và giới hạn độ lệch thời gian trước khi ghi. Test chữ ký sai hoặc quá cũ giữ nguyên DB. [Cổng mô phỏng](payment-simulator.md) · [Test chữ ký](../phong-tro-backend/tests/phase5a-payment.integration.test.js) |
| 9 | Vì sao cần khóa hàng khi xác nhận/hủy cọc? | Hai thao tác phải thấy trạng thái mới nhất trước khi ghi. D68 khóa hàng, kiểm trạng thái và audit cùng transaction. [Test đồng thời](../phong-tro-backend/tests/phase8-deposit-observation.integration.test.js) |
| 10 | Rollback được chứng minh thế nào? | Ca kiểm ép ghi audit lỗi sau khi trạng thái cọc đã đổi trong transaction. Sau rollback, hàng cọc, audit và sổ thu/hoàn khớp trước test. [Test rollback](../phong-tro-backend/tests/phase9-deposit-lifecycle.integration.test.js) |
| 11 | Vì sao truy vấn D69 xem riêng số tổng và giao dịch hoàn? | Đường legacy có thể chỉ lưu số tổng. Giao dịch hoàn hiện đại là chi tiết của tổng đã ghi. Hai nguồn dùng để đối chiếu lệch và tránh đếm hai lần. [Báo cáo cọc](deposit-lifecycle.md#đọc-báo-cáo-nhất-quán-d69) |
| 12 | Vì sao không dùng giá bán điện/nước làm giá mua? | Giá thu từ khách tạo doanh thu. Giá mua lấy theo chi phí NCC/hóa đơn và trạng thái trả để đo lợi nhuận và phải trả. [Báo cáo lợi nhuận](profit-report.md) · [Fixture 3A](../phong-tro-backend/tests/phase3a-supplier-costs.integration.test.js) |
| 13 | Tiền mặt và dồn tích khác nhau chỗ nào? | Tiền mặt tính thực thu và thực chi. Dồn tích ghi khoản phát sinh theo kỳ. Fixture 3A có 250.000 đồng chi phí NCC còn phải trả, tạo chênh lệch giữa hai cách tính. [Bảng đối chiếu 3A](demo-scenarios.md#số-đối-chiếu-căn-demo--điện-nước-3a) |
| 14 | Vì sao khóa kỳ vẫn cho xử lý thanh lý? | Nghiệp vụ bàn giao vẫn cần kết thúc. Luồng cảnh báo tác động tới kỳ khóa, đòi xác nhận tường minh và ghi audit. [Khóa kỳ](period-lock.md) · [Test D31](../phong-tro-backend/tests/phase4-locked-period-impact.integration.test.js) |
| 15 | Hệ thống xử lý thiếu chỉ số hay thay đồng hồ thế nào? | Gợi ý tách phần tiêu thụ đồng hồ cũ/mới, liệt kê phòng thiếu dữ liệu và hạ mức tin cậy. [Tài liệu gợi ý](electricity-suggestion.md) |
| 16 | Vì sao đường ngoài phạm vi trả 404? | Cùng phản hồi với mã thiếu để hạn chế suy ra sự tồn tại của hồ sơ. Service kiểm quyền từ căn tới đối tượng. [Ma trận phân quyền](AUTHZ_MATRIX.md) · [Ca truy cập phòng](../phong-tro-backend/tests/room-owner.integration.test.js) |
| 17 | Vì sao chủ trọ còn phải xác nhận khóa tài khoản sau thanh lý? | Đó là quyết định riêng có cảnh báo về nghĩa vụ còn lại và lịch sử. Tác vụ nhắc tồn tại đến khi được xử lý, tài khoản đã thanh lý có quyền giới hạn. [Test trả phòng và khóa](../phong-tro-backend/tests/phase2-moveout-account.integration.test.js) |
| 18 | Thông báo xử lý đích bị hủy ra sao? | Backend kiểm lại quyền và trạng thái tài nguyên lúc mở, có kết quả dự phòng khi tài nguyên hết hiệu lực. [Ma trận thông báo](notification-matrix.md) · [Test đích thông báo](../phong-tro-backend/tests/phase4-notification-target.integration.test.js) |
| 19 | Vì sao giữ MySQL? | Spike 6A cho thấy cần chuyển DDL, SQL báo cáo, ràng buộc tiền và khóa. D60 giữ MySQL khi chưa có nhu cầu vận hành bắt buộc. [Đánh giá 6A](postgres-assessment.md#quyết-định) |
| 20 | Làm sao test mà không tác động dữ liệu vận hành? | Runner integration yêu cầu DB test được cho phép trên cổng riêng, còn unit có preload chặn MySQL. Demo dùng cấu hình và volume riêng. [Guard DB](../phong-tro-backend/src/config/testDatabaseSafety.js) · [Demo](demo-mode.md) |

## Điều nên nói thẳng khi bị hỏi về hạn chế

- “Bản chốt đã nghiệm thu trên MySQL test. Số demo dẫn về bộ kịch bản đã kiểm ở Phase 5B. Dữ liệu DEV, cổng thanh toán thật và cách dọn cọc cũ chưa xác minh ở bản này.” [Nghiệm thu](../PROGRESS.md) · [Báo cáo đối soát cọc](deposit-lifecycle.md)
- “Các ca baseline còn lỗi được liệt kê theo tên. Một ca frontend bỏ qua. Hai đường tiền legacy D70 tái hiện được trong fixture và chưa sửa.” [Các lỗi đã biết](known-issues.md) · [Đường ghi tiền legacy](legacy-money-paths.md)
- “D37, chia tiền thừa nhiều phiếu, hoàn tự động, KT03, D19 và hồ sơ nháp NULL còn giới hạn riêng.” [Hạn chế trong bản phát hành](release-notes.md#hạn-chế-còn-mở)
