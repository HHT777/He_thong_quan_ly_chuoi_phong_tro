# Ghi chú phát hành · Chốt Phase 9

Bản phát hành giữ MySQL theo D60 và chốt phạm vi tại D71. Thành quả kiểm thử dùng MySQL cô lập và fixture demo. Kết quả trên dữ liệu DEV chưa xác minh. [Quyết định hệ quản trị](postgres-assessment.md#quyết-định) · [Nghiệm thu Phase 9](../PROGRESS.md)

## Thay đổi theo nhóm

| Nhóm | Nội dung phát hành |
|---|---|
| Tài chính | Tách phiếu yêu cầu thanh toán và biên nhận. Xác nhận, hủy, giao dịch thay thế và tiền thừa đi qua vòng đời chung. Cọc legacy khóa hàng, từ chối chuyển sai bằng **409 `INVALID_DEPOSIT_STATE`** và giữ audit cùng transaction. [Thanh toán](payment-lifecycle.md) · [Cọc](deposit-lifecycle.md) |
| Trả phòng và tài khoản | Tách trạng thái quy trình khỏi trạng thái pháp lý. Xử lý ngay, rút yêu cầu/hủy sau duyệt, quyết toán cọc/nợ và tác vụ đề nghị khóa tài khoản. Thanh lý hồi tố tính nước theo ngày kiểm tra. [Trả phòng](moveout-lifecycle.md) · [Ca quyết toán](../phong-tro-backend/tests/move-out-settlement.integration.test.js) |
| Báo cáo | Báo cáo tiền mặt, phải thu/phải trả theo kỳ, chi phí NCC, biên điện/nước, chi phí ước tính và khóa kỳ. Gợi ý lượng điện từ chỉ số phòng, có ca thiếu chỉ số và thay đồng hồ. [Lợi nhuận](profit-report.md) · [Gợi ý điện](electricity-suggestion.md) · [Khóa kỳ](period-lock.md) |
| Thông báo | Tra quyền của đích khi mở, dẫn đúng màn hình hoặc báo trạng thái khi đích mất hiệu lực. [Ma trận thông báo](notification-matrix.md) |
| Thanh toán giả lập và demo | MOCKPAY có phiên, giao dịch lặp, đến trễ và xử lý lệch. Demo dùng project/volume riêng và bộ kịch bản có kết quả đối chiếu. [MOCKPAY](payment-simulator.md) · [Demo](demo-mode.md) · [Kịch bản](demo-scenarios.md) |
| Phân quyền | Kiểm phạm vi chủ trọ cho phòng/căn, vi phạm, hồ sơ và tài khoản khách. Hồ sơ nháp mới gắn chủ tạo. Manifest kiểm 103 route ghi theo loại phạm vi. [Rà quyền](authz-sweep.md) · [Ma trận API](AUTHZ_MATRIX.md) |
| Hạ tầng test | Backend unit dùng preload chặn MySQL. Integration làm việc với DB test được cho phép trước khi khởi tạo lại. So sánh số ca, tên lỗi và bất biến với baseline. [Guard DB](../phong-tro-backend/src/config/testDatabaseSafety.js) · [Runner](../phong-tro-backend/scripts/run-test-suite.js) |

## Migration theo thứ tự áp dụng

| Mã | Mục đích |
|---|---|
| 025 | Unique khoản thu theo giao dịch thanh toán và phát hiện trùng trước khi thêm. |
| 026 | Liên kết giao dịch thay thế với giao dịch gốc đã hủy. |
| 027 | Sổ tiền thừa và trạng thái bù, hoàn, từ chối. |
| 028 | Tác vụ xác nhận khóa tài khoản sau thanh lý. |
| 029 | Chi phí NCC, khóa kỳ và liên kết khoản chi thay thế. |
| 030 | Mốc hết hiệu lực phiên đăng nhập của tài khoản. |
| 031 | Lịch sử đề nghị hủy trả phòng, giới hạn một đề nghị mở. |
| 032 | Phiên MOCKPAY, sự kiện webhook và ràng buộc xác nhận. |
| 033 | Chủ tạo của hồ sơ khách nháp mới, có FK/index. Dữ liệu cũ giữ NULL. |

Phase 9 dùng ràng buộc cọc hiện có và không cần migration 034. Xem tên file up/down, điều kiện giữ schema và hàm PowerShell 5 trong [bảng migration](migrations-to-apply.md).

## Hạn chế còn mở

- D37 chưa đóng băng căn trên phiếu. Báo cáo lịch sử sau chuyển phòng cần xác nhận quy tắc điền dữ liệu. Các khoản tiền thừa còn giới hạn cách bù. Chia nhiều phiếu và hoàn tiền tự động nằm trong backlog. [Backlog](backlog.md)
- KT03 còn lỗi về dữ liệu chi tiết hợp đồng được thấy theo quyền. D19 chưa cấp tài khoản riêng cho người ở cùng. D36, D44 và D48 vẫn nằm trong phạm vi backlog. [Các lỗi đã biết](known-issues.md) · [Quyết định nghiệp vụ](../CODEX_TASK.md)
- D70 còn hai đường mức cao. PUT hợp đồng cho phép đổi trạng thái pháp lý trực tiếp. POST phiếu thu legacy còn có thể tạo phiếu nháp trên hợp đồng đã thanh lý hoặc tại kỳ đã khóa. Ca đo xác nhận trên fixture. [Đường ghi tiền legacy](legacy-money-paths.md)
- Hồ sơ cũ NULL chưa có hợp đồng bị chặn sửa/xóa và thao tác khóa/reset theo D61–D64. Cách xác minh để gắn hợp đồng hoặc chủ sở hữu cho các hồ sơ cũ cần quyết định riêng. [Báo cáo Phase 8](../PROGRESS.md#phase-8--đóng-các-phát-hiện-phân-quyền-ghi)
- D69 chỉ báo chênh lệch. Trạng thái/số tiền cọc lệch trên dữ liệu lịch sử và trường hợp thanh lý hợp đồng có cọc đã hoàn từ đường legacy cần đối chiếu riêng. [Đọc báo cáo cọc](deposit-lifecycle.md#đọc-báo-cáo-nhất-quán-d69)
- Danh sách lỗi baseline và kết quả cuối nằm trong báo cáo, gồm một ca frontend bỏ qua. Cổng thanh toán thật và dữ liệu vận hành chưa được kiểm chứng. [Lỗi còn lại](known-issues.md) · [Kết quả phát hành](../PROGRESS.md)

## Việc chủ hệ thống thực hiện

1. Xác nhận project và DB đích, tạo bản sao MySQL và upload, rồi kiểm khả năng khôi phục ở môi trường riêng.
2. Đối chiếu migration đã áp dụng, chạy các file còn thiếu theo 025 → 033. Đọc cảnh báo trùng và điều kiện down giữ dữ liệu.
3. Kiểm cấu hình backend và cấu hình mô phỏng theo mẫu tương ứng. Phase 9 không thêm biến môi trường. MOCKPAY cần cấu hình bật/tắt, bí mật webhook và có các tùy chọn TTL, dung sai thời gian. Demo có profile, biến reset, mật khẩu fixture và cấu hình proxy riêng. [Mẫu backend](../phong-tro-backend/.env.example) · [Mẫu Docker](../.env.docker.example) · [Mẫu demo](../.env.demo.example)
4. Build lại ứng dụng và kiểm `/ready`. Chạy năm kiểm tra nhanh trong môi trường được phép ghi fixture. [Checklist nâng cấp và quay lui](upgrade-checklist.md)
