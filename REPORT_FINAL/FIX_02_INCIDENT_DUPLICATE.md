# FIX-02 – Chống gửi trùng sự cố và chuẩn hóa phân loại

Checkpoint FIX-01 trên `merge/tenant-overlay` là `50e575b5e75e6cff9cd4b19891a08d30898d6342`, với trạng thái **IMPLEMENTED – PARTIALLY VERIFIED**. Commit chỉ chứa phần đã tách cho FIX-01/01.1. Số liệu nghiệm thu FIX-01.1 được đo trên worktree lúc đó. MySQL và Browser/E2E vẫn Blocked.

## Trước khi sửa

| Cơ chế | Điều kiện thực tế |
| --- | --- |
| Gửi cùng khóa | ID báo cáo suy từ tài khoản và `Idempotency-Key`, được bảo vệ bằng PK `SuCo.maSuCo`. So payload với trường hiện hành trên báo cáo, gồm phòng, người gửi, loại, ưu tiên, mô tả và ảnh. Retry có thể bị báo xung đột sau khi phân loại hoặc nội dung của báo cáo thay đổi. API cũ chưa chuyển khóa xuống service. |
| Báo cáo đang mở | Cùng người gửi, phòng, loại và trạng thái Chờ tiếp nhận hoặc Đang xử lý, chưa xóa mềm. Trả báo cáo cũ ngay cả khi mô tả khác. Đổi loại có thể né phép kiểm. Đổi riêng ưu tiên không né được nhánh này nếu loại và người gửi vẫn giống nhau. |
| Cửa sổ 60 giây | Cùng người gửi, phòng, loại, ưu tiên, mô tả và ảnh, chỉ với báo cáo Chờ tiếp nhận chưa xóa mềm. Chưa chuẩn hóa hoa/thường và khoảng trắng. |
| Database và thông báo | Không có UNIQUE theo phòng/mô tả. Khóa event thông báo theo người nhận và sự kiện. Thông báo tạo sau commit, nên lỗi ghi thông báo có thể để lại báo cáo không có thông báo. |

## Kết quả xác minh

Không tìm thấy văn bản gốc của các TC-01 trong repo. Bảng ánh xạ theo hiện tượng và yêu cầu được cung cấp. Các kết quả Pass lịch sử của thành viên giữ nguyên.

| Test ID | Hiện tượng | Trạng thái xác minh | Nguyên nhân gốc | File đã sửa | Kết quả kiểm thử | Việc còn lại |
| --- | --- | --- | --- | --- | --- | --- |
| TC-01-03 | Gửi hai lần, timeout hoặc cùng khóa | CONFIRMED BUG một phần | Replay đọc dữ liệu có thể thay đổi. Thông báo nằm ngoài transaction | Service, controller, tab, test KT12 | Kiểm retry cùng khóa ở DOM và replay sau đổi phân loại với mock đạt | Kiểm ghi lặp đồng thời và rollback trên MySQL |
| TC-01-03B | Cùng phòng và mô tả, khác loại/ưu tiên | CONFIRMED BUG và REQUIREMENT CHANGE | Kiểm báo cáo mở ràng buộc loại và người gửi. Quy trình cũ tự gộp | Service, tab, modal, test KT12 | Chuẩn hóa, cảnh báo, xác nhận và giới hạn ID đạt test mục tiêu | Kiểm hai phiên gửi đồng thời và dữ liệu giữa hai Khách trên MySQL |
| TC-01-04 | Cùng phòng khác nội dung hoặc cùng nội dung khác phòng | CONFIRMED BUG một phần | Cùng loại trong cùng phòng bị gộp dù mô tả khác | Service, test KT12 và integration FIX-02 | Ca khác nội dung đạt mock. SQL chưa chạy | Chạy integration với hai phòng |
| TC-01-05 | Báo lại sau khi báo cáo cũ đóng | ALREADY ALLOWED theo điều kiện truy vấn. Cần tái kiểm thử | Phép kiểm cũ và mới đều giới hạn trạng thái mở | Integration FIX-02 và KT12 | Ca hoàn tất, hủy, xóa mềm đã chuẩn bị | Chạy MySQL và trình duyệt |
| TC-01-13 | Cần cách chọn loại | REQUIREMENT CHANGE | Thiếu hướng dẫn chung | Module phân loại, form Khách, modal Chủ | Kiểm DOM hướng dẫn trong form đạt | Đối chiếu TC gốc và giao diện thật |
| TC-01-14 | Cần cách chọn đủ bốn mức ưu tiên | REQUIREMENT CHANGE | Thiếu quy ước hiển thị thống nhất | Module phân loại và hai form | Kiểm bốn mức trên cả hai giao diện đạt | Đối chiếu TC gốc và giao diện thật |

## Thay đổi và tương thích

- POST `/api/v1/incidents` và `/api/su-co` dùng chung service. Tạo mới trả 201, phát lại có khóa trả 200 với báo cáo đã lưu. Khóa cũ thiếu fingerprint vẫn có đường tương thích dựa trên dữ liệu hiện có. Web giữ cùng khóa trong phiên thao tác và khi thử lại sau timeout. Reload trang hoặc đổi bản nháp là thao tác mới.
- POST có thêm `confirmSimilar` tùy chọn. Cảnh báo dùng HTTP 409 và mã `INCIDENT_SIMILAR_OPEN`. API v1 chỉ đặt `error.details.ownIncidentId` nếu chính tài khoản gửi sở hữu báo cáo. Cùng khóa đã lưu với payload khác dùng `IDEMPOTENCY_CONFLICT`. Client cũ nhận 409 nếu gặp nghi trùng và cần hỗ trợ bước xác nhận để gửi tiếp.
- Chuẩn hóa chỉ gộp khoảng trắng và bỏ phân biệt hoa/thường. Dấu tiếng Việt, dấu câu và khác biệt nội dung vẫn được so sánh. Có khóa phòng trong transaction tạo để tuần tự hóa các thao tác gửi cùng phòng. ID nguồn không lưu vào bản ghi nghi trùng. Owner GET chi tiết trả cờ `suspectedDuplicate`, đọc từ audit. Tạo báo cáo, ghi audit và tạo thông báo cùng transaction. Dấu nghi trùng không kích hoạt xóa tự động.
- Dùng danh mục đã có trong schema, mã backend và seed 022. Ví dụ chỉ xuất hiện cho mã đang được chào trong form. Hai vai trò dùng chung mô tả bốn mức ưu tiên. Không có suy luận ưu tiên từ loại.
- Cập nhật BR-INC-04/05/06 trong SRS, UC17, UC18, ma trận quyền và TC-01-03. Bổ sung TC-01-03B. Activity UC18 cần thêm hai nhánh khóa/cảnh báo và quyết định xác nhận. Sequence UC18 cần thể hiện giữ khóa khi retry, khóa phòng và transaction tạo cùng audit/thông báo. Activity/Sequence UC17 cần thể hiện kiểm tra dấu nghi trùng và xóa mềm theo quyền. Class và ERD giữ bảng hiện có, có thể bổ sung chú giải PK, khóa sự kiện và audit JSON.
- Migration **không cần**. Dùng PK và audit sẵn có. Không tạo UNIQUE vĩnh viễn theo phòng/mô tả.

## File thay đổi trong FIX-02

- Backend `src/services/tenantIncident.service.js`, `src/controllers/tenant.controller.js`.
- Frontend `src/modules/operations/incident-classification.mjs`, `src/modules/operations/incident-owner-detail.mjs`, `src/modules/tenant/tenant-incident.model.mjs`, `src/modules/tenant/tenant-incidents.tab.js`.
- Test backend `tests/kt12-tenant-incidents.test.js`, `tests/kt12-tenant-incidents.integration.test.js`, `tests/fix02-incident-duplicate.integration.test.js`. Test frontend `tests/kt12-tenant-incidents.test.mjs`, `tests/fix01-incident-owner.test.mjs`.
- Tài liệu `SRS.md`, `usecase.md`, `docs/AUTHZ_MATRIX.md`, `REPORT_FINAL/TEST_CASES.md` và báo cáo này.

## Kiểm thử và rủi ro

| Lệnh | Kết quả |
| --- | --- |
| `npm.cmd run test:unit` trong backend | 289/289 đạt. Bộ quét innerHTML 0 vi phạm. Hash thư mục upload theo dõi giống nhau trước và sau. |
| `node --test --test-concurrency=1 tests/*.test.mjs` trong frontend | 186 đạt, 1 live DB bỏ qua, 0 lỗi. |
| `npm.cmd run build` trong frontend | Vite build đạt, 114 module. |
| `node --check` hai file integration và `git diff --check` | Đạt. |

- Phép thử phủ định bỏ điều kiện chính chủ khi chọn liên kết đã làm test riêng tư đỏ. Khôi phục thì bộ test service mục tiêu 11/11 đạt.
- Mốc 289 so với FIX-01.1 giữ nguyên vì hai ca unit đã đăng ký trong worktree được thay hoặc mở rộng: ca khóa kiểm retry, khác payload và đổi phân loại sau lưu, ca báo cáo đang mở kiểm chuẩn hóa, xác nhận và giới hạn ID. Ca integration mới không tính vào unit. Khóa dựa trên PK và digest audit trong MySQL dùng chung giữa các tiến trình. Ca integration hỗ trợ `TEST_INCIDENT_SECOND_URL` trỏ đến backend test thứ hai tại `127.0.0.1`, dùng cùng DB test và cấu hình xác thực. Chưa chạy một hoặc hai tiến trình.
- Ca MySQL trực tiếp nằm ở `tests/fix02-incident-duplicate.integration.test.js`. Suite KT12 cũ có bước migration riêng và vẫn tham chiếu helper `approvedDisposableTarget` đang thiếu trong worktree. Dùng ca FIX-02 độc lập để kiểm luồng MySQL theo runner chuẩn khi môi trường sẵn sàng. Không thay guard của suite cũ.
- `node scripts/run-test-suite.js integration fix02-incident-duplicate` dừng ở `Missing required integration-test variable: TEST_DB_NAME`. Kiểm tra TCP nhận `connect ECONNREFUSED 127.0.0.1:3307`. Integration MySQL và Browser/E2E đều **Blocked**. Các ca cạnh tranh, ghi thông báo, phạm vi phòng, xóa mềm và báo lại đã chuẩn bị, chưa có kết quả DB.
- Rủi ro trước khi merge là hành vi khóa trên MySQL thực và hiệu năng khi một phòng có nhiều báo cáo đang mở. Kiểm tra hồi quy qua runner test và trình duyệt khi DB test hoạt động. Không có thao tác ghi DB trong lượt này.
