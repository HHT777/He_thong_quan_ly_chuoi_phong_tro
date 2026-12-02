# FIX-01 – Quản lý sự cố phía Chủ trọ

## Nghiệm thu FIX-01.1

**IMPLEMENTED – PARTIALLY VERIFIED.** Bảng dưới đây là kết quả mới nhất trên `merge/tenant-overlay`. Đã tách phần thực nghiệm FIX-02 dở khỏi mã đang kiểm thử. Không tạo commit, merge hoặc push.

| Hạng mục | Kết quả trước | Kết quả sau | Minh chứng | Trạng thái |
| --- | --- | --- | --- | --- |
| Backend Test | 32/32 mục tiêu | 289/289 unit | `npm.cmd run test:unit`, runner chính thức, canary upload trước/sau trùng nhau | Đạt |
| Frontend Test | 16/16 mục tiêu | 185 đạt, 1 live DB bỏ qua, 0 lỗi | `node --test --test-concurrency=1 tests/*.test.mjs`, cách ly tiến trình theo file, có kiểm DOM modal và sắp xếp/lọc/phân trang | Đạt phạm vi không dùng DB |
| MySQL Integration Test | Chưa chạy | Runner dừng trước khi kết nối DB | `node scripts/run-test-suite.js integration incident-link` báo `Missing required integration-test variable: TEST_DB_NAME`. Năm lần kiểm tra TCP trả `connect ECONNREFUSED 127.0.0.1:3307` | Blocked |
| Frontend Build | Chưa chạy | Build thành công, 113 module | `npm.cmd run build`, Vite 5.4.21 | Đạt |
| Browser/E2E Test | Chưa chạy | Chưa chạy luồng 1–14 | Có trình duyệt cục bộ, chưa có API nối MySQL test để đăng nhập, gửi ảnh, đối chiếu DB và hoàn tất | Blocked |
| Full Regression Test | Chưa đạt | Toàn bộ unit và frontend đạt phạm vi trên. Còn integration/E2E | Hai lệnh test trên. Ca SQL và hồi quy khoản chi đã chuẩn bị, chưa chạy | Một phần |
| Git Diff Check | Đạt | Đạt | `git diff --check` | Đạt |

### Lỗi tìm thấy và chỉnh sửa

- Audit trước đây thiếu ảnh chụp phân loại khi Khách thuê sửa báo cáo. `INCIDENT_EDITED` nay lưu loại và ưu tiên trước/sau trong cùng transaction. `INCIDENT_CREATED` và `INCIDENT_RECEIVED` giữ hai mốc còn lại. Thời điểm sửa báo cáo của Khách thuê không bị ghi đè khi Chủ trọ tiếp nhận hoặc hoàn tất. Dữ liệu legacy thiếu chứng cứ vẫn để rỗng.
- API PATCH Chủ trọ từ chối cả file multipart. API danh sách mặc định ẩn sự cố đã hủy theo FR-130, giữ truy vấn lịch sử `?status=DA_HUY` và kiểm quyền khi xem chi tiết. Tháo liên kết cũ vẫn được bảo vệ riêng theo FR-192. Luồng xử lý hiện hành không có nút tạo hay sửa liên kết.
- Đã gỡ nhánh giao diện biểu mẫu tạo cũ khỏi tab đang chỉ dùng biểu mẫu Hoàn tất. Sửa fixture integration UC-17/18 từ payload `roomId/title` cũ sang `contractId/type/priority` và bổ sung kiểm đúng một khoản chi. Mở rộng integration FIX-01 để kiểm tra bốn mức ưu tiên, ngày gửi cùng ưu tiên, người/thời điểm tiếp nhận, audit ba mốc, chuyển trạng thái, xóa mềm và các bảng tiền. Đây là các ca đã viết, chưa có kết quả MySQL.
- `spawnSync(process.execPath, ["--version"])` báo `EPERM` trong sandbox trước khi load mã dự án. Khi cấp quyền tạo tiến trình, build và test chạy được. Lệnh Node chạy trực tiếp với backend thiếu `UPLOAD_TEST_SESSION_ROOT` và có bảy lỗi nhóm upload. Runner backend chính thức cấp thư mục tạm, chạy cả bộ và xác nhận canary. Test frontend từng nhiễu mock `window`/session khi dùng `--test-isolation=none`. Chạy mỗi file trong tiến trình riêng đã loại bỏ hiện tượng này, giữ nguyên các ca kiểm thử.

### Điều kiện để kiểm thử tiếp

Dùng MySQL test cục bộ tại `127.0.0.1:3307`. Tham chiếu [test.env.template](../phong-tro-backend/test.env.template) và [README backend](../phong-tro-backend/README.md). Thiết lập `TEST_DB_NAME=qlpt_authz_test`, `TEST_DB_ALLOWED_NAME=qlpt_authz_test`, `TEST_DB_HOST=127.0.0.1`, `TEST_DB_PORT=3307`, `TEST_DB_USER`, `TEST_DB_PASSWORD` và các biến fixture `TEST_LANDLORD_*`, `TEST_TENANT_*`, `TEST_OTHER_TENANT_*`, `TEST_NEW_ACCOUNT_PASSWORD` trong terminal riêng. Dùng tài khoản dành cho DB test và giữ credential cục bộ.

Sau khi xác nhận DB test có thể được runner tạo và xóa, chạy `npm run test:integration -- incident-link`, rồi chạy toàn suite `npm run test:integration`. Kiểm tra luồng trình duyệt bằng backend đã trỏ riêng vào DB test có fixture và một phiên upload test. Chạy 14 bước nghiệm thu, đặc biệt đối chiếu DB trước/sau nút Hủy, truy cập ảnh giữa hai Chủ trọ, audit và khoản chi khi hoàn tất. Không có migration mới. Rủi ro còn lại là tương thích SQL và hành vi xuyên suốt giữa UI, API, upload, DB và audit.

### Chuẩn bị checkpoint Git

- Đặc tả và báo cáo: `SRS.md`, `usecase.md`, `docs/AUTHZ_MATRIX.md`, `REPORT_FINAL/TEST_CASES.md`, `REPORT_FINAL/FIX_01_INCIDENT_OWNER.md`.
- Backend: `src/routes/mvp.routes.js`, `src/services/incident.service.js`, `src/services/tenantIncident.service.js`.
- Test backend: `tests/fix01-incident-owner.test.js`, `tests/incident-link-frontend.test.js`, `tests/incident-link.integration.test.js`, `tests/operations.integration.test.js`, `tests/frontend-api-contract.test.js`, `tests/stage6-spa-actions.test.js`.
- Frontend: `src/layout/app-shell.js`, `src/modules/operations/incidents.tab.js`, `src/modules/operations/incident-owner-detail.mjs`, `src/modules/operations/incidents-form.css`, `src/shared/components/view.js`, `tests/fix01-incident-owner.test.mjs`.

Các đường dẫn `src/` và `tests/` tính từ thư mục ứng dụng tương ứng. Một số file có thay đổi từ trước, đặc biệt route MVP, service Khách thuê, app shell, render list, ma trận quyền và các test hợp đồng. Chọn từng hunk thuộc FIX-01 khi chuẩn bị commit. Commit message đề xuất: `fix(incidents): complete owner incident workflow and preserve original report data`.

TC-02-03 cần thêm lần sửa của Khách thuê trước tiếp nhận và đối chiếu ba mốc audit. TC-02-11 cần kiểm thứ tự khi kết hợp tìm kiếm, lọc trạng thái và phân trang. Activity UC-17 cần thể hiện xóa mềm và thao tác theo trạng thái. Sequence UC-17/18 cần thể hiện audit lúc gửi, sửa và tiếp nhận cùng transaction tương ứng. Class/ERD dùng các bảng hiện có, chỉ cập nhật chú giải truy vết audit.

## Báo cáo triển khai FIX-01 ban đầu

Ngày: 01/12/2026. Phạm vi xác minh: mã nguồn hiện tại trên `merge/tenant-overlay`; không kết nối database thật. Nội dung gốc của TC-02-01/02/03/04/11 chưa được cung cấp, nên ánh xạ dưới đây theo các hiện tượng trong prompt và cần đối chiếu lại với bộ Test Case của thành viên.

| Test ID | Hiện tượng | Trạng thái xác minh | Nguyên nhân gốc | File đã sửa | Kết quả kiểm thử | Việc còn lại |
| --- | --- | --- | --- | --- | --- | --- |
| TC-02-01 | Chủ trọ còn Tạo sự cố và lối tắt Tạo mới | CONFIRMED BUG (mã nguồn) | Cấu hình `create` ở tab và shortcut; POST còn cho Chủ trọ | `incidents.tab.js`, `app-shell.js`, `mvp.routes.js`, `incident.service.js` | Test quyền/kiểm tĩnh mục tiêu đạt; chưa chạy DB | Kiểm tra trình duyệt và API trên DB test |
| TC-02-02 | Ưu tiên chưa quyết định thứ tự trong cùng trạng thái | CONFIRMED BUG (mã nguồn) | API chỉ `ngay_gui DESC`, frontend không có sort | `mvp.routes.js`, `incident-owner-detail.mjs`, `incidents.tab.js` | Test bốn mức và lấy 10 dòng đầu đạt; SQL chưa chạy trên MySQL | Kiểm chứng thứ tự API trên DB test |
| TC-02-03 | Thiếu Chi tiết và modal Tiếp nhận đổi loại/ưu tiên | CONFIRMED BUG (mã nguồn) | Tab gọi PATCH trạng thái trực tiếp, không có modal chi tiết | `incident-owner-detail.mjs`, `incidents.tab.js`, `view.js`, `incident.service.js` | Test modal VIEW/RECEIVE, Hủy không gọi API, payload xác nhận đạt | Kiểm tra UI thật, ảnh qua API, phản hồi 409 |
| TC-02-04 | Thao tác không khớp trạng thái sau hoàn tất | CONFIRMED BUG một phần | Tab đã ẩn Hoàn tất theo trạng thái; backend trước đây cho PATCH không đổi trạng thái | `incident.service.js`, `incidents.tab.js` | Test chuyển trạng thái chính xác và từ chối lặp đạt | Kiểm tra tab cũ qua API trên DB test |
| TC-02-11 | Mất loại/ưu tiên Khách khai báo sau khi Chủ trọ xác nhận | CONFIRMED BUG (mã nguồn) | Trước đây không ghi snapshot phân loại vào audit, không cho xác nhận lại | `tenantIncident.service.js`, `incident.service.js` | Test contract/nguồn và unit liên quan đạt; integration mới chưa chạy | Chạy integration; dữ liệu cũ thiếu audit để `null` |

## Thay đổi

- **Frontend:** bỏ nút và lối tắt tạo sự cố phía Chủ trọ. Thêm modal dùng chung VIEW/RECEIVE, dữ liệu gốc chỉ đọc, ảnh lấy bằng `getBlob` có JWT và quyền của API. Tiếp nhận đổi loại/ưu tiên, đóng modal và tải lại danh sách khi thành công. Chi tiết có ở mọi trạng thái hiển thị; Hoàn tất chỉ ở `DANG_XU_LY`.
- **Backend/API:** `POST /api/v1/incidents` của Chủ trọ nay trả 403; Khách thuê vẫn dùng route hiện hành. `PATCH /api/v1/incidents/:id` chỉ nhận chuyển `CHO_TIEP_NHAN → DANG_XU_LY` với `type`/`priority`, hoặc `DANG_XU_LY → DA_XU_LY` với trường hoàn tất. Trường mô tả, ảnh, người gửi, căn/phòng bị từ chối. Tiếp nhận/hoàn tất lặp bị 409. `GET /api/v1/incidents` của Chủ trọ sắp xếp tại SQL trước khi trả dữ liệu: trạng thái chờ, đang xử lý, đã xử lý, đã hủy; trong trạng thái theo ưu tiên rồi ngày gửi cũ trước. `GET /api/v1/incidents/:id` trả `senderName`, `roomName`, `buildingName`, `receiverName`, `originalType`, `originalPriority`, `imageUrl`; không trả đường dẫn ảnh trên máy chủ.
- **Tương thích:** client từng dựa vào POST của Chủ trọ hoặc PATCH cùng trạng thái sẽ phải đổi theo BR-INC-01/03. Thứ tự danh sách thay đổi. Các cột gốc trên `SuCo` vẫn là phân loại hiện hành; audit `INCIDENT_CREATED` giữ phân loại Khách gửi lần đầu và `INCIDENT_RECEIVED` giữ trước/sau xác nhận. Bản ghi cũ thiếu giá trị gốc trong audit trả `null`, không dựng lại giá trị giả.
- **Migration:** không cần DDL vì dùng `audit_log` hiện có. Không chạy migration hay seed trên DB thật.
- **Business Rules/Use Case:** đã sửa SM-06, UC-17, FR-116, BR-31 trong `SRS.md`, bổ sung FIX-01 vào `usecase.md`, cập nhật quyền POST trong `docs/AUTHZ_MATRIX.md`.
- **Test Case:** thêm TC-02-03 và TC-02-11 theo nghiệp vụ mới trong `REPORT_FINAL/TEST_CASES.md`; hai test cũ kỳ vọng Chủ trọ tạo sự cố được thay bằng test quyền/tiếp nhận mới. Cần đối chiếu ID và bước gốc khi thành viên cung cấp bản chi tiết.
- **Sơ đồ cần cập nhật:** Activity UC-17 (bỏ Chủ trọ tạo, thêm Chi tiết/Tiếp nhận/xóa mềm); Sequence UC-17 (GET chi tiết/ảnh, PATCH xác nhận trong transaction, kiểm 403/409); Class (SuCo và AuditLog phân loại trước/sau); ERD (quan hệ SuCo–AuditLog để truy vết, không thêm cột).

## Kiểm chứng

- `node --test --test-isolation=none` trên 7 file backend liên quan: **32 đạt, 0 lỗi**; gồm kiểm quyền/transition, contract API, manifest route, an toàn `innerHTML`, KT-12, hành vi tab.
- `node --test --test-isolation=none` trên 2 file frontend liên quan: **16 đạt, 0 lỗi**; gồm sort trước lấy trang, modal và luồng Khách thuê.
- Phép thử phủ định: tạm bỏ chặn trường không được phép trong `ownerIncidentChange` làm test `FIX-01 owner API cannot replace tenant submitted fields` **đỏ (2 đạt, 1 lỗi)**; khôi phục guard, chạy lại **3/3 xanh**.
- `node --check` các file JS đã sửa và `git diff --check`: đạt.
- Chạy toàn bộ backend/frontend trong một tiến trình với `--test-isolation=none` có lỗi do test khác chia sẻ global và test filesystem cần child process; đây không phải kết quả regression xanh. Chạy mặc định bị sandbox chặn `spawn EPERM`. Không có `TEST_DB_*`, nên **chưa chạy integration MySQL**, chưa kiểm tra ảnh và giao diện trên trình duyệt, chưa chạy frontend build.

## Lỗi chưa xử lý và rủi ro khi merge

- Các test tích hợp khác có thể còn giả định Chủ trọ tạo sự cố (FR-192 cũ); cần chạy toàn bộ suite trên DB test được duyệt để phát hiện và cập nhật theo nghiệp vụ mới, không hạ điều kiện kiểm tra.
- Lịch sử cũ không có snapshot phân loại ban đầu; UI hiển thị “Chưa có dữ liệu”.
- Chưa xác minh câu SQL sắp xếp với MySQL 8 trên fixture lớn hoặc kiểm chứng ảnh thật. Chưa kết luận FIXED/đã nghiệm thu.
- Worktree có nhiều thay đổi dở của thành viên khác từ trước lượt này. Chưa commit, merge hoặc push.
