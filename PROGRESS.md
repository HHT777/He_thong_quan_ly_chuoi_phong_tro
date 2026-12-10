# Tiến độ nâng cấp hệ thống

## Phase 0 — Chuẩn bị

- Trạng thái: hoàn tất. Người dùng đã duyệt để bắt đầu Phase 1.
- Nhánh: `feat/phase-0-baseline`. Commit nền: `851714f`.
- Phạm vi đã đọc: `confirm.md` và `CODEX_TASK.md`. Các quyết định D1–D8 trong `CODEX_TASK.md` là yêu cầu triển khai.
- File thay đổi: `PROGRESS.md` và checklist Phase 0 trong `CODEX_TASK.md`.

### Model liên quan

Các model được khai báo trong `phong-tro-backend/src/models/schema.js`.

| Model | Vai trò |
|---|---|
| `ThanhToan` | Phiếu thu định kỳ hoặc khoản phải thu sau thanh lý, tổng phải thu và số dư nợ. |
| `ChiTietThanhToan` | Dòng tính tiền của phiếu như tiền phòng, điện, nước và điều chỉnh. |
| `GiaoDichThanhToan` | Lần thanh toán hoặc khấu trừ cọc, nguồn và trạng thái xác nhận. |
| `KhoanThu` | Khoản thu đã ghi vào sổ, có thể liên kết một giao dịch và lưu dấu vết hủy. |
| `KhoanChi` | Khoản chi theo căn hoặc phạm vi toàn chuỗi, gồm cả chi phí do luồng sự cố tạo. |
| `TaiKhoan` | Vai trò và trạng thái truy cập của tài khoản. |

### Đối chiếu hiện trạng

| Hạng mục | Kết quả và nguồn trong repo |
|---|---|
| Thanh toán, phiếu thu, công nợ | `thanhToan.service.js`, `paymentEvidence.service.js`, `paymentConfirmation.service.js`, `paymentLifecycle.service.js`, `khoanPhaiThu.service.js` và `debtLifecycle.service.js` xác nhận có nhiều đường ghi thu. `updateBillStatus()` cộng giao dịch đã xác nhận và dùng số đó để cập nhật nợ. Hủy giao dịch đã cập nhật khoản thu và công nợ trong cùng transaction. Seed `data2.md` và model đã khai báo unique cho `KhoanThu.maGiaoDichThanhToan`. Cần kiểm tra các schema MySQL đã tồn tại ở Phase 1 trước khi quyết định migration bổ sung. |
| Chi phí và lợi nhuận | `cashflowReport.service.js` lấy chi phí từ `KhoanChi`. `incident.service.js` có đường tự tạo khoản chi sự cố. Chưa có nguồn chi phí điện/nước nhà cung cấp theo căn và kỳ trong báo cáo. |
| Rút yêu cầu | `mvp.routes.js` và `tenantIncident.service.js` đã cho khách hủy sự cố khi chưa được tiếp nhận, lưu `DA_HUY`. Route rút duyệt trả phòng hiện thuộc chủ trọ. |
| Trả phòng ngay và trạng thái | `GET /v1/move-outs` hiện đã trả ngày duyệt, `tinh_trang_xu_ly` và `co_the_quyet_toan`, nên yêu cầu đã duyệt có thể xuất hiện trước khi phòng sẵn sàng. `moveOutRequest.service.js` vẫn chuyển phòng qua job đến hạn. `moveOut.service.js` giữ bộ bước kiểm tra và chỉ chuyển hợp đồng sang `DA_THANH_LY` khi quyết toán. |
| Khóa tài khoản | `moveOut.service.js` vẫn tự khóa nếu khách hết hợp đồng hiệu lực khác. Route `PATCH /v1/accounts/:id/status` và màn hình tài khoản đã có thao tác khóa thủ công. Tác vụ nhắc và điều kiện quyền chỉ đọc của D4 chưa có. |
| Đích thông báo | `notification.service.js` cấp đích cho một số thông báo trả phòng, sự cố, chỉ số điện và đặt lại mật khẩu. Phía frontend vẫn có đích chung hoặc thiếu đích chi tiết cho một số thông báo tài chính. |
| Thanh toán giả lập | `POST /v1/me/bills/:id/evidence` là luồng nộp ảnh hiện tại. Chưa thấy luồng tạo phiên thanh toán và webhook nhà cung cấp trong bộ route backend hiện hành. |
| MySQL, Compose và demo | `src/config/database.js`, `docker-compose.yml` và `docker-entrypoint.cjs` xác nhận MySQL, seed khi schema trống và volume riêng cho dữ liệu DB, upload. Compose thường giữ dữ liệu qua lần chạy tiếp theo. Chưa có bộ kịch bản demo reset theo D7. |

### Audit log dùng chung

Phase 0 dùng lại `audit_log` do `migrations/004_uuid_lifecycle_and_audit.sql` tạo và đã có trong seed. `src/models/AuditLog.js` lưu người thao tác, hành động, loại và mã bản ghi, ảnh chụp trước/sau, lý do, mã tương quan và thời điểm. `src/services/auditLog.service.js` yêu cầu transaction và lọc trường nhạy cảm khỏi snapshot. Các phase sau dùng `writeAuditLog()` trong cùng transaction với thao tác nghiệp vụ. Không cần thêm một bảng audit trùng chức năng.

### Baseline kiểm thử

Chạy bằng Node.js `v24.19.0` trên workspace hiện tại. Lỗi sau đây xuất hiện trước khi thay đổi nghiệp vụ.

| Lệnh | Kết quả |
|---|---|
| Backend `npm run test:unit` | 307 test, 300 đạt, 7 lỗi. Gồm route manifest, hai test runner, helper occupancy tính theo ngày, assertion màn hình hợp đồng FR-195 và hai test upload filesystem. Dấu vân tay thư mục uploads trước và sau khớp. |
| Frontend `node --test --test-isolation=none` với toàn bộ `tests/*.test.mjs` | 197 test, 191 đạt, 5 lỗi, 1 bỏ qua. Các lỗi thuộc nhóm phiên đăng nhập và đổi mật khẩu KT-01/KT-02. |
| Backend `node --test --test-isolation=none tests/foundation-services.test.js tests/co-tenant-detail.test.js` | 6/6 đạt, gồm kiểm tra payload audit và lọc dữ liệu nhạy cảm. |
| Frontend `npm run build` | Đạt. |
| Backend integration trên MySQL | Chưa có baseline. Các biến `TEST_DB_NAME`, `TEST_DB_ALLOWED_NAME`, `TEST_DB_HOST`, `TEST_DB_PORT` và `TEST_DB_USER` chưa được cấu hình. Runner yêu cầu đích MySQL test vì có bước tạo và xóa schema test. |

### Điểm cần chốt trước khi triển khai Phase 1

- Thời hạn của minh chứng ở `CHO_XAC_NHAN` được tính từ lúc gửi là bao lâu? Chưa có thời hạn được chốt trong `CODEX_TASK.md`.
- Ca “hủy rồi xác nhận lại” cần xác nhận một giao dịch thay thế hay khôi phục chính giao dịch `DA_HUY`? Sơ đồ đã chốt hiện kết thúc ở `DA_HUY`, chưa định nghĩa đường khôi phục.
- Ca trả thừa do chủ trọ nhập nhầm và ca tiền thực tế đã về vượt số dư có dùng cùng quy trình cảnh báo hay cần lưu khoản tiền chờ đối soát riêng? Code hiện từ chối số tiền vượt nợ.

Rủi ro còn lại là các lỗi baseline và việc chưa thể kiểm chứng ràng buộc DB, rollback và đồng thời bằng MySQL test. Ghi riêng lỗi có sẵn và lỗi phát sinh ở từng phase. Phase 1 sẽ bắt đầu sau khi người dùng duyệt Phase 0 theo mục 6 của `CODEX_TASK.md`.

## Phase 1 — Công nợ và đối soát

- Trạng thái: hoàn tất Phase 1 trên `feat/phase-1-payment-lifecycle`, chờ duyệt. Nhánh xuất phát từ `feat/phase-0-baseline`. Người dùng đã duyệt Phase 0 và chốt D9–D11.
- Chuẩn bị: cập nhật `CODEX_TASK.md`, lập `docs/baseline-failures.md` và tiếp tục dùng `writeAuditLog()`.
- MySQL test: container riêng `qlpt-phase1-mysql-test`, image `mysql:8.0.46`, mạng `none`, không công bố cổng. Container runner dùng chung namespace mạng của MySQL test, kết nối `127.0.0.1:3307` tới schema `phongtro_test`, với mã nguồn mount chỉ đọc. Runner giữ schema test sau lần chạy để kiểm tra migration.
- Lần chạy integration đầu đã seed được schema và API `/ready` trả 200. Hai file KT12/KT13 tham chiếu helper kiểm tra đích DB không còn tồn tại. Hook KT13 làm hỏng cả suite vì runner dùng chung tiến trình. Đã đổi về `approvedTestTarget()` và tách tiến trình theo file, vẫn chạy tuần tự. File test cũ còn giữ kết nối được cho phép thoát sau khi hoàn thành các test và hook. Đây là sửa hạ tầng cần thiết để đo baseline thực tế.

### Việc đã làm theo từng bước

| Bước | Kết quả | File chính |
|---|---|---|
| 1.1 | Ghi sơ đồ trạng thái, phương trình đối soát, quy tắc tiền thừa và bảng đường ghi tiền. | `docs/payment-lifecycle.md` |
| 1.2 | Kiểm tra schema thực tế. `KhoanThu.maGiaoDichThanhToan` đã có unique và truy vấn `GROUP BY … HAVING COUNT(*) > 1` trả về 0 nhóm. Migration 025 giữ index đã có, tạo index nếu thiếu. | `migrations/025_payment_receipt_unique.sql` và rollback |
| 1.3 | Ghi thu trực tiếp, xác nhận minh chứng và đánh dấu đã đóng đơn/lô cùng dùng `recordConfirmedCash()`. Xác nhận, từ chối, hủy và tạo bản thay thế nằm trong `paymentLifecycle.service.js`. Khóa phiếu trước giao dịch khi chuyển trạng thái. Hủy đảo biên nhận và tính lại nợ trong cùng transaction, giao dịch gốc giữ `DA_HUY`. | `paymentLifecycle.service.js`, `paymentConfirmation.service.js`, `thanhToan.service.js`, migration 026 và rollback |
| 1.4 | Minh chứng có thể ghi đúng tiền đã chuyển. Xác nhận chỉ áp dụng đến nợ lúc giữ khóa, lưu phần dư để bù, ghi nhận tiền đã hoàn hoặc từ chối. Tách phần dư khỏi doanh thu cho đến khi bù. Đảo giao dịch bù trả tiền dư về hàng chờ và giữ audit. Chủ trọ nhập nhầm vẫn bị chặn khi ghi thu thủ công. | `paymentEvidence.service.js`, `paymentLifecycle.service.js`, `schema.js`, migration 027 và rollback |
| 1.5 | Đối soát theo mã phiếu và giao dịch, kèm lọc lệch số, chờ quá lâu, hủy, tiền thừa. Giới hạn dữ liệu bằng quyền sở hữu căn. Thêm nhắc minh chứng theo ngưỡng cấu hình và cập nhật manifest riêng cho bốn route mới. | `paymentReconciliation.service.js`, `mvp.routes.js`, `cron.jobs.js`, `notification.service.js`, `.env.example`, `docs/AUTHZ_MATRIX.md` |
| 1.6 | Thêm **Tài chính → Đối soát**, phân biệt phiếu thu và biên nhận, hiển thị tình trạng và mở thao tác thay thế, từ chối, xử lý tiền thừa. Khách được báo phần vượt nợ khi gửi minh chứng. | `reconciliation.tab.js`, `payments.tab.js`, `tenant-payment-evidence.js` |
| 1.7 | Bổ sung kiểm tra phương trình số dư, đồng thời trên MySQL, rollback khi ghi biên nhận lỗi, từ chối, thay thế, nợ sau thanh lý và bù/đảo tiền thừa. Ổn định fixture hai test tài chính phát hiện khi so lại với baseline. | `payment-evidence.integration.test.js`, `finance.integration.test.js`, `kt05-tenant-billing.integration.test.js`, các test hợp đồng UI và schema liên quan |

### Migration trên MySQL 8.0.46

- Schema seed cũ có sẵn `uq_KhoanThu_maGiaoDichThanhToan`, `NON_UNIQUE=0`. Không có dữ liệu trùng trong `phongtro_test` tại thời điểm kiểm tra.
- Trên schema riêng thiếu unique, 025 tạo được index và rollback giữ khóa ngoại. Trên fixture có hai khoản thu cùng `payment1`, up in ra nhóm trùng, trả lỗi MySQL `1062` và để nguyên cả hai dòng.
- Trên `phongtro_phase1_ddl_test` khởi tạo bằng seed trước Phase 1, đã chạy 025–027 theo chuỗi `up → up → down → down → up`. Sau down, index seed gốc còn nguyên. Sau up, các index cho giao dịch thay thế và sổ tiền thừa xuất hiện. 027 giữ sổ nếu đã có bản ghi nghiệp vụ. Chỉ các schema trong container test được dùng để chạy DDL.

### Đường ghi thu và phạm vi kiểm thử

- Đã gom phần ghi biên nhận, snapshot và cập nhật số dư cho các đường thu tiền phiếu định kỳ, nợ sau thanh lý ghi thu trực tiếp, xác nhận ảnh, đánh dấu đã đóng đơn/lô, giao dịch thay thế và bù tiền thừa. `moveOut.service.js` vẫn ghi khấu trừ cọc trong transaction quyết toán và gọi phép tính công nợ chung. Tiền giữ phòng không hoàn là khoản thu ngoài phiếu, do `reservation.service.js` giữ.
- Baseline integration cố định dùng snapshot `567b4b1` và schema mới. Các lỗi tồn tại trước Phase 1 gồm fixture tài khoản dùng chung bị đổi mật khẩu, fixture theo ngày và assertion ở các luồng khác. Đã so danh sách tên test lỗi của lần chạy lại với baseline. Hai danh sách integration trùng nhau.
- Kiểm thử bắt buộc chạy với MySQL thật trong container cô lập. Chèn lỗi ghi biên nhận trong transaction để kiểm tra rollback. Hai request xác nhận đi qua API và DB thật, chỉ một request thành công và đúng một `KhoanThu`.

| Lệnh kiểm tra | Baseline | Phase 1 |
|---|---|---|
| Backend `npm run test:unit` | 300/307 đạt, 7 lỗi | 301/308 đạt, cùng 7 lỗi |
| Frontend toàn bộ `tests/*.test.mjs` với `--test-isolation=none` | 191/197 đạt, 5 lỗi, 1 bỏ qua | 191/197 đạt, cùng 5 lỗi và 1 bỏ qua |
| Frontend `npm run build` | Đạt | Đạt |
| Backend `node scripts/run-test-suite.js integration` trên MySQL 8.0.46 | 47/113 đạt, 66 lỗi | 48/114 đạt, cùng 66 lỗi |
| Backend `node scripts/run-test-suite.js integration payment-evidence` trên DB mới, gồm ca bổ sung ghi thu và đảo nợ sau thanh lý | Không đo riêng | 4/4 đạt. Kiểm tra bất biến sau tích hợp trả 0 vi phạm. |

Log integration cục bộ nằm trong `tmp/phase1-frozen-baseline.log`, `tmp/phase1-release-integration.log` và `tmp/phase1-payment-debt-verified.log`. Danh sách 7 lỗi unit backend và 5 lỗi frontend nằm trong `docs/baseline-failures.md`.

### Điểm cần biết khi duyệt

- Cách bù hiện áp dụng toàn bộ khoản dư vào một phiếu kỳ sau đã gửi của cùng khách và còn đủ số nợ. Nếu cần chia khoản dư qua nhiều phiếu, cần chốt thêm quy tắc phân bổ.
- “Ghi nhận đã hoàn” lưu quyết định và audit sau khi chủ trọ hoàn tiền ngoài hệ thống. Luồng chuyển hoàn tiền tự động thuộc tích hợp thanh toán.
- Database MySQL đang dùng cần áp dụng 025–027 trước khi chạy backend mới. Chưa triển khai Phase 2.

## Phase 2 — Trả phòng và khóa tài khoản

- Phase 1 đã được duyệt. Bù tiền thừa vẫn áp dụng toàn bộ vào một phiếu kỳ sau. Chia qua nhiều phiếu được đưa vào backlog. Ghi nhận hoàn tiền vẫn thủ công, chỉ xem xét tự động hóa ở Phase 5.
- Nhánh `feat/phase-2-moveout-account-lock` xuất phát từ `89e3bc4`. D12–D18 đã được ghi vào `CODEX_TASK.md`.
- Phase 1 đổi `runNodeTests(..., { isolateFiles: true })` cho integration, chạy từng file trong tiến trình Node riêng với concurrency 1 và `--test-force-exit`. KT12 và KT13 thay import không tồn tại `approvedDisposableTarget` bằng `approvedTestTarget`. Diff `git diff 4be0968..HEAD -- phong-tro-backend/src/config/testDatabaseSafety.js` không có thay đổi.
- Bằng chứng bảo vệ: `runIntegration()` gọi `safeDatabaseName()` trước khi seed. `safeDatabaseName()` gọi `approvedTestTarget(process.env, name)` để chặn tên được bảo vệ, yêu cầu hậu tố `_test`/`_ci`, tên khớp `TEST_DB_ALLOWED_NAME` và đúng `127.0.0.1:3307`. `assertAuthorizedDatabaseTarget()` được gọi ngay trước từng `DROP` hoặc `CREATE`. Khi chạy `node scripts/run-test-suite.js integration move-out` với `TEST_DB_NAME=phong_tro_copy_ci` và allowlist trùng, runner trả `Target is a protected database name`. Với tên `phongtro_wrong_test` và allowlist `phongtro_test`, runner trả `Target must exactly match TEST_DB_ALLOWED_NAME`. Cả hai thoát mã 1 và không có dòng `[TEST DB DROP]` hoặc `[TEST DB CREATE]`.
- Phân loại đủ 66 lỗi trong `docs/integration-failures-triage.md`. Tách seed, API và uploads theo file để loại lỗi tài khoản dùng chung. Runner chỉ chấp nhận `TEST_BASE_URL` trỏ tới API test cục bộ cùng `TEST_PORT`.
