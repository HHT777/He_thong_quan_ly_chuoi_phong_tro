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

### Thay đổi Phase 2

| Bước | Kết quả |
|---|---|
| 2.1–2.2 | Ánh xạ trạng thái tại `docs/moveout-lifecycle.md`. Danh sách trả phòng hiển thị yêu cầu đã duyệt kể cả trước ngày trả. Link từ yêu cầu mở đúng hồ sơ. |
| 2.3 | Chủ trọ có thể xử lý yêu cầu đã duyệt ngay hôm nay. Endpoint và cron cùng gọi luồng chuyển phòng có khóa hàng. Lý do của lần xử lý thủ công thành công được ghi audit. Checklist và phép tính quyết toán giữ nguyên. |
| 2.4–2.5 | Quyết toán giữ quyền đăng nhập của khách. Một tài khoản có tối đa một tác vụ khóa mở. Chủ trọ phụ trách nhận nhắc ngay, sau 3 ngày và mỗi 7 ngày. Xác nhận khóa hoặc có hợp đồng mới đóng tác vụ và ẩn nhắc trên hộp thư. Đọc thông báo không làm mất tác vụ. |
| 2.4b | Chủ trọ thấy cảnh báo trước khi khóa. Backend kiểm tra lại quyền, hợp đồng đang hiệu lực và các cảnh báo. Khóa, cập nhật tác vụ và ghi audit cùng transaction. |
| 2.6 | Guard mặc định chặn các route ngoài danh sách trong `docs/AUTHZ_MATRIX.md`. Cho phép minh chứng cho phiếu nợ sau thanh lý thuộc chính khách. Chủ trọ duyệt trên luồng xác nhận Phase 1 với cùng phép tính, biên nhận và sổ tiền thừa. |
| 2.7 | `GET /api/v1/move-outs/:contractId/print` kiểm quyền theo căn, trả HTML in được. Chủ trọ mở bản in từ kết quả quyết toán, danh sách hợp đồng hoặc thông báo tác vụ khóa. |
| 2.8 | `docs/account-lock-legacy-report.sql` đếm mỗi tài khoản bị khóa một lần trong tổng và một lần ở mỗi nhóm chưa hoàn tất. |

### Kiểm chứng DB

- MySQL test 8.0.46 báo `@@global.time_zone=SYSTEM`, `@@session.time_zone=SYSTEM`, `@@system_time_zone=UTC`. Ảnh backend test mặc định UTC, Compose vận hành đặt `TZ=Asia/Ho_Chi_Minh`. Mốc nghiệp vụ dùng `businessDate()` với múi giờ chỉ định. Ca test đi qua 17:00 UTC, tức 00:00 ngày kế tiếp ở Việt Nam.
- Migration 028 trên `phongtro_test` chạy down hai lần và up hai lần. Tra `information_schema` xác nhận bảng mất sau down và có lại sau up với 1 khóa chính, 2 khóa ngoại và 1 CHECK. Rollback kiểm tra số bản ghi trước khi bỏ bảng và giữ bảng nếu đã có tác vụ.
- D16 trên seed MySQL test sạch ghi nhận **0 tài khoản** có việc còn tồn. Từng nhóm thiếu biên bản, chưa hoàn cọc và nợ sau thanh lý đều bằng 0. Kết quả chỉ đại diện dữ liệu test. Luồng tự khóa cũ thiếu dấu vết audit riêng nên truy vấn đếm mọi tài khoản khách đã khóa thỏa điều kiện, không suy đoán nguồn khóa.
- Các ca Phase 2 mới dùng API và MySQL thật. Kiểm tra giao tranh cron với thao tác thủ công, và chèn lỗi ở bước ghi audit để chứng minh trạng thái tài khoản, tác vụ và thông báo cùng rollback.

### Diff hạ tầng và fixture

| File | So với commit Phase 1 đã duyệt |
|---|---|
| `scripts/run-test-suite.js` | +27/-8. Mỗi file integration có seed, tiến trình API, tiến trình chạy test và thư mục upload riêng. Ràng buộc URL API test vào loopback và `TEST_PORT`. |
| `tests/kt12-tenant-incidents.integration.test.js` | +6/-1. Đo số bảng trước và sau migration 019 thay vì dùng số 39 cố định. Test vẫn phát hiện lời gọi legacy tạo sự cố truyền sai tham số. |
| `tests/kt13-notifications.integration.test.js` | +6/-3. So sánh lõi lỗi thay cho `correlationId`, phân biệt route thiếu ID theo vai trò và dùng loại `SU_CO` cho fixture thông báo sự cố. |
| `src/config/testDatabaseSafety.js` | Không có diff. Hai lần thử cố ý dùng sai DB đều dừng trước DDL như ghi ở trên. |

### Kiểm thử hồi quy

| Bộ kiểm thử | Baseline | Phase 2 |
|---|---|---|
| Backend unit | 301/308 đạt, 7 lỗi cũ | 302/309 đạt, cùng 7 lỗi. Kiểm tra manifest route Phase 2 đạt. |
| Frontend test | 191/197 đạt, 5 lỗi, 1 bỏ qua | 193/199 đạt, cùng 5 lỗi và 1 bỏ qua. |
| Frontend Vite build | Đạt | Đạt. |
| Integration toàn bộ trên MySQL | Trước ổn định 47/113 đạt. Sau ổn định ở `3ac07b1` đạt 99/122, 23 lỗi. | Lượt toàn bộ 102/126 đạt, 24 lỗi. |
| Integration sau khi thay kết quả các file đã chạy lại | 99/122 đạt, 23 lỗi | 104/126 đạt, 22 lỗi, tất cả đều có trong baseline đã ổn định. |
| Integration mới của Phase 2 | Chưa có | 4/4 đạt, mọi chỉ số bất biến sau file bằng 0. |
| Integration quyết toán có sẵn | 5/5 đạt | 5/5 đạt. Chỉ số `incidentBranches=2` xuất hiện ở cả hai lượt. |

Các log cục bộ nằm trong `tmp/phase2-full-stabilized.log`, `tmp/phase2-full-final.log`, `tmp/phase2-targeted-final.log`, `tmp/phase2-regression-retest.log`, `tmp/phase2-backend-unit-final.log`, `tmp/phase2-frontend-tests.log` và `tmp/phase2-frontend-build.log`.

- Lượt toàn bộ có một assertion mới lỗi vì FR-002/007 vẫn mong khóa được tài khoản đang có hợp đồng hiệu lực. Cập nhật ca này để kiểm tra cả nhánh bị chặn và nhánh khóa/mở khóa hợp lệ. Chạy lại trên MySQL cho kết quả đạt. Ca KT13 về đích thông báo sự cố cũng đạt sau sửa fixture. Số 104/126 kết hợp lượt toàn bộ và kết quả chạy lại các file liên quan.
- KT10 vẫn phát hiện lỗi duyệt gia hạn khi có yêu cầu trả phòng xung đột. KT02 còn vấn đề thu hồi JWT cũ của chủ trọ và KT03 còn thiếu thông tin căn trong DTO chi tiết hợp đồng. Các nhóm còn lại được ghi trong `docs/integration-failures-triage.md`.

### Quyết định và câu hỏi

- Tác vụ lưu một bản ghi trạng thái theo tài khoản và lưu các lần tạo trong audit. Hợp đồng đã ký có trạng thái hiệu lực và chưa đến ngày kết thúc được tính vào điều kiện chặn khóa ngay cả khi ngày bắt đầu ở tương lai.
- Chế độ giới hạn tiếp tục cho khách hoàn tất đổi mật khẩu tạm nếu tài khoản đang bị bắt buộc đổi. Khi bootstrap xong khách chỉ còn quyền theo danh sách trắng. Chưa tìm thấy luồng khiếu nại trong hệ thống.
- D17. `ThanhVienPhong` đang lưu thông tin người ở cùng, không thấy liên kết tài khoản riêng nên chỉ áp dụng tác vụ cho tài khoản người đứng tên. Nếu sau này người ở cùng có tài khoản riêng, quyền của họ có tiếp tục theo hợp đồng khác hoặc cần xác nhận khóa riêng?
- Trước khi chạy backend Phase 2 trên DB đang dùng, phải áp dụng migration 028. Chờ duyệt Phase 2 trước khi sang Phase 3.

## Phase 3A — Chi phí điện/nước NCC, lợi nhuận và khóa kỳ

Nhánh `feat/phase-3a-supplier-costs` từ `ef31c04`. D19–D25 ở `CODEX_TASK.md`. D19, KT03, chia tiền thừa qua nhiều phiếu, tổng hợp tự động 3B và Phase 4 nằm ngoài đợt này.

### Điều kiện Phase 2

- **A1.** MySQL test và API thật trả 401 ngay cho hồ sơ thanh lý, route ghi yêu cầu và auth profile khi dùng token có trước lúc khóa. Sau khi có hợp đồng mới và mở khóa hợp lệ, token cũ lại truy cập được. Auth khách kiểm tra trạng thái và dấu vân tay mật khẩu mỗi request, nhưng khóa/mở không đổi dấu vân tay và chưa có phiên bản phiên khóa. Test đã đạt với hành vi hiện tại nên giữ nguyên. Đề xuất sau này vô hiệu hóa token cũ vĩnh viễn khi khóa. KT02 là lỗi khác vì token của chủ trọ vẫn dùng được sau đổi mật khẩu.
- **A2.** Đã đối chiếu các route trong `docs/AUTHZ_MATRIX.md`. Chưa thấy route tài nguyên lọt guard. Các ca đọc biên bản, cọc, nợ, thông báo, nộp ảnh nợ sau thanh lý và chặn luồng hoạt động khác đạt trên MySQL test. Khách còn hợp đồng hiệu lực khác vẫn dùng được route hợp đồng.
- **A3.** Truy vấn D16 cho 1 tài khoản có nợ sau thanh lý trong fixture khóa thật. Fixture độc lập có 2 tài khoản khóa cho kết quả 1 tài khoản có việc tồn, vừa thiếu hoàn tất biên bản vừa chưa hoàn cọc. Tài khoản đối chứng đã hoàn tất được loại. Truy vấn chạy trên test, không dùng dữ liệu DEV.
- **A4.** Commit `4143f72` áp dụng guard xung đột sẵn có tại lúc duyệt gia hạn. KT10 đạt 1/1 ở lượt tập trung. Guard trả `CONTRACT_REQUEST_CONFLICT` khi yêu cầu trả phòng đang chờ hoặc đã duyệt.
- **A5.** Quy ước kết nối, DATEONLY và TIMESTAMP nằm trong `docs/timezone-conventions.md`. Đã xác minh biên 00:00 Việt Nam bằng thời điểm 17:00 UTC, và đồng bộ ngày ghi thu trước khi kiểm tra kỳ. Dữ liệu lịch sử giữ nguyên ngày đã lưu.
- **A6.** Hướng dẫn áp dụng 029 bằng PowerShell 5 và Docker Compose nằm trong `docs/migrations-to-apply.md`. Trên MySQL test, chuỗi up → up → down → down → up đạt và cả ba unique index đều có `NON_UNIQUE=0`.

### Phạm vi và quyết định

- D22 dùng chính xác DIEN_CHUNG và NUOC_CHUNG theo căn/kỳ. Giữ cả khoản được xác nhận là khác. Khoản cùng hóa đơn có dấu thay thế, còn lịch sử và được đưa trở lại tổng nếu bản NCC bị hủy. Khoản có mã KHAC, ghi chú tự do hoặc chi toàn chuỗi cần đối chiếu thủ công.
- D24 dùng `assertPeriodOpen` trong transaction tại các đường ghi và đảo của KhoanThu/KhoanChi. Bảng kiểm liệt kê cả ngoại lệ ở `docs/period-lock.md`.
- D25 dùng toàn bộ tháng giao với bộ lọc ngày cho phần theo kỳ. Dòng tiền vẫn dùng chính xác các ngày chọn. Chỉ phiếu định kỳ đã gửi và nợ sau thanh lý được tính vào phần theo kỳ. Bản xuất Excel giữ trường dòng tiền cũ và cộng chi phí NCC thực trả.
- Khoản NCC ước tính chưa trả nằm trong số phải trả của báo cáo theo kỳ và được hiển thị riêng trong số ước tính. Khoản ước tính đã ghi là trả vẫn bị loại khỏi dòng tiền. Ngưỡng lệch lượng × đơn giá là biến `SUPPLIER_COST_VARIANCE_PERCENT`, mặc định 10%.
- Khóa kỳ trong phạm vi D24 chặn ghi KhoanThu, KhoanChi và chi phí NCC. Đường chốt phiếu, khấu trừ cọc khi thanh lý và hoàn cọc vẫn theo nghiệp vụ cũ, nên chỉ số kỳ phụ thuộc vào các dữ liệu đó có thể thay đổi. Cần chốt riêng phạm vi nếu muốn khóa cả các nguồn này sau 3A.
- `mysql-data-backup.tgz` xuất hiện trong git status nhưng chưa được ignore. Commit `9f2bca3` chỉ thêm tên backup và `before-025.sql` vào ignore. Giữ nguyên các tệp người dùng chưa theo dõi. Một lượt unit nháp gọi dotenv từ thư mục dự án có cấu hình địa phương. Không xem hoặc in nội dung. Hai mock thiếu kết nối dừng trước gửi SQL. Lượt cuối dùng bản sao whitelist không có cấu hình địa phương và vô hiệu cổng DB cho unit.

### Hồi quy phát hiện và xử lý

- Dashboard chỉ cần số dòng tiền nhưng từng gọi báo cáo tháng kèm cả phần phát sinh và gọi lại tháng trước. Commit `43cd1da` giữ số dòng tiền, bỏ phần dữ liệu không dùng trong lời gọi nội bộ và dùng lại tháng trước trong chuỗi sáu tháng. Ca UI-2a chạy lại trên MySQL đạt với **56 truy vấn**, dưới ngưỡng hiện hành 80.
- Bộ kiểm tra bất biến chi phí đã được cập nhật để tự đối chiếu SQL với cả khoản chi còn hiệu lực và chi phí NCC thực trả. Ca NCC đạt 3/3 và mọi chỉ số bất biến sau file bằng 0. Báo cáo cuối lấy từ lượt toàn bộ sau khi đã sửa, với các log chạy tập trung chỉ dùng để chẩn đoán.

### Lượt kiểm chứng toàn bộ sau sửa

| Bộ kiểm tra | Baseline đã chốt sau Phase 2 | Phase 3A, một lượt cuối |
|---|---|---|
| Integration trên MySQL 8.0.46 | 104/126 đạt, 22 lỗi | **109/130 đạt**, 21 lỗi cũ, 0 lỗi mới. Bốn ca mới đều đạt và KT10 chuyển sang đạt. |
| Backend unit | 302/309 đạt, 7 lỗi | **302/309 đạt**, cùng 7 tên lỗi. |
| Frontend | 193/199 đạt, 5 lỗi, 1 bỏ qua | **193/199 đạt**, cùng 5 tên lỗi và 1 bỏ qua. |
| Vite build | Đạt | **Đạt**, 118 module. |

Integration đã chạy đủ 55 file. Sau file Phase 3A, mọi chỉ số bất biến bằng 0. Kiểm tra `incidentBranches=2` trong file quyết toán cũ vẫn xuất hiện giống baseline. Các log của lượt cuối là `tmp/phase3a-integration-verified.log`, `tmp/phase3a-unit-verified.log`, `tmp/phase3a-frontend-verified.log` và `tmp/phase3a-build-verified.log`. Không ghép số liệu giữa các lượt.

Tài chính của căn mẫu tháng 2026-11 khớp thực thu 13.300.000, thực chi 3.580.000, lợi nhuận dòng tiền 9.720.000, chi phí phát sinh 3.830.000, lợi nhuận kỳ 9.470.000 và phải trả 250.000 đồng. Biên điện 920.000 và biên nước 50.000 đồng.

Đã hoàn tất phần triển khai 3A. Migration 029 chờ chủ trọ áp dụng theo tài liệu. Chờ duyệt trước Phase 3B. Các điểm cần chốt nếu mở rộng sau 3A là thu hồi vĩnh viễn phiên cũ khi khóa tài khoản và phạm vi khóa đối với phát hành phiếu, khấu trừ cọc, hoàn cọc.

## Phase 3B — Gợi ý lượng điện từ chỉ số

Nhánh `feat/phase-3b-electricity-suggestion` từ `4ae4fe7`. D26–D29 nằm trong `CODEX_TASK.md`. MySQL integration dùng riêng `phongtro_test` trên cổng 3307 trong namespace Docker của container test có nhãn. `approvedTestTarget()` giữ nguyên. Stack DEV và các tệp cấu hình, sao lưu cục bộ nằm ngoài phạm vi chạy.

### A1. Cô lập unit

- Hai ca nháp 3A **FIX-03 each completion branch uses the same transaction for finance, incident, notification and audit** và **FIX-04 expense create enforces ownership and replays an immutable audit fingerprint** truyền transaction giả thiếu `.connection` và không giả lập đường tra kỳ khóa. Sequelize dùng `options.transaction.connection` khi có transaction, vì vậy hai ca dừng ở chỗ đọc thuộc tính `uuid` của kết nối chưa có trước lúc gọi trình điều khiển để gửi truy vấn. Đây là bằng chứng ở hai đường thực thi đó. Dòng `[TEST DB DROP]` trong lỗi runner filter là chuỗi trong mã nguồn mà test đang kiểm tra.
- Unit chạy trực tiếp từ thư mục backend, với ba biến `DB_HOST`, `DB_PORT=3318`, `DB_NAME` giả được đưa vào có chủ đích. Preload xóa mọi biến `DB_*`, đặt `NODE_ENV=test`, vô hiệu gọi dotenv, chặn cả hai giao diện mysql2 và các socket tới 3306, 3307, 3318 trước khi mở kết nối. Tiến trình Node con kế thừa preload. Test mới xác nhận ba biến rỗng và nhận `UNIT_TEST_MYSQL_FORBIDDEN` từ driver, pool và `net.connect`. Cả hai ca FIX-03 và FIX-04 đạt theo đường mock.

### A2. Mốc thu hồi phiên

- Migration 030 đã được kiểm trên MySQL test bằng hai lượt up, hai lượt down, rồi up lại. `information_schema` xác nhận `DATETIME_PRECISION=3`. Sau khi lưu mốc thu hồi, down báo giữ cột và dữ liệu. Hướng dẫn PowerShell 5 ở `docs/migrations-to-apply.md`.
- Cập nhật khóa và mốc trong một transaction và ghi audit. Khi mở khóa, token cũ vẫn trả 401 và token mới dùng được. Test cùng giây có cả trường hợp token cũ được cấp đúng mili giây ghi mốc. Claim đã ký phân biệt trường hợp bằng mốc, và mốc tăng ít nhất 1 ms nếu giờ hệ thống trùng hoặc lùi so với mốc trước.
- Migration giữ mốc NULL cho dữ liệu có trước vì thời điểm khóa lịch sử chưa được lưu nhất quán. Tài khoản đang khóa vẫn bị từ chối. Nếu mở một tài khoản đã khóa trước 030 mà mật khẩu giữ nguyên, token cũ còn hạn có thể dùng lại. Cần chốt có đặt mốc chung cho các tài khoản đã khóa từ trước hay không.
- KT02 có thể dùng cùng cột. Cần kiểm mốc trên nhánh xác thực chủ trọ, ghi mốc cùng transaction cập nhật mật khẩu và cấp token mới theo mốc. Việc này thêm một lần tra tài khoản vào các request chủ trọ. Cần xác nhận thay đổi trước khi sửa KT02 và đo lại ngân sách truy vấn dashboard.

### A3. Khóa kỳ và ngoại lệ

| Đường ghi | Xử lý và bằng chứng |
|---|---|
| Gửi phiếu lần đầu, gửi lại, giảm giá hoặc thêm dòng điều chỉnh | Guard theo căn và kỳ phiếu. API trả 409 `PERIOD_LOCKED`, có hướng dẫn mở khóa. Số dòng thông báo, audit và chi tiết phiếu giữ nguyên trong test. Hệ thống hiện có hủy giao dịch thu, chưa có thao tác hủy toàn bộ phiếu. |
| Sửa, xóa, nhập tay, xác nhận chỉ số, gửi chỉ số OCR và thay đồng hồ | Guard trong transaction trước khi ghi. API test kiểm sửa, xóa, nhập tay và thay đồng hồ trả `PERIOD_LOCKED`, số dòng lịch sử và chỉ số giữ nguyên. Chỉ số định kỳ dùng tháng nghiệp vụ, mốc bàn giao dùng tháng Việt Nam. |
| Ghi thu hôm nay cho phiếu kỳ hiện tại, thanh lý, khấu trừ cọc, hoàn cọc và tạo chi phí kỳ hiện tại | Các thao tác đều thành công. Báo cáo chụp của 2026-11 bằng toàn bộ JSON trước và sau chuỗi thao tác, gồm dòng tiền, phần theo kỳ và biên điện/nước. |
| Ghi thu hôm nay cho phiếu kỳ khóa hoặc dùng cọc để xử lý nợ cũ | Tiếp tục cho thu. Test thu 25.000 đồng của phiếu 2026-11 làm khoản còn phải thu giảm từ 100.000 xuống 75.000 đồng. Các trường báo cáo còn lại bằng ảnh chụp ban đầu. |
| Thanh lý hồi tố, chuyển phòng qua căn | Giữ khả năng xử lý. Ngày kiểm tra thuộc kỳ cũ có thể làm đổi số quyết toán/cọc của kỳ đó. Báo cáo quy phiếu theo phòng hiện tại của hợp đồng nên chuyển qua căn khác có thể đổi phạm vi báo cáo cũ. |

Chi tiết các guard có sẵn của 3A và các đường ghi của 3B nằm trong `docs/period-lock.md`.

### A4 và 3B

- Thêm ba ca unit cho biên tháng Việt Nam, phép tính theo kỳ và biên điện/nước, chọn phiên bản hiện hành. Thêm kiểm tra frontend về phạm vi căn/kỳ và số tiền nhập tay. Ca UI 3B kiểm nút gợi ý lấy đúng endpoint, hiển thị phân rã, điền lượng và chỉ gửi ghi sau khi chủ trọ nhập số tiền.
- API gợi ý theo quyền sở hữu căn. Đọc các chỉ số đã xác nhận, phân rã khi thay đồng hồ, đánh dấu chờ, thiếu và đã sửa. Đối chiếu số kWh trên dòng điện của phiếu định kỳ tháng sau khi nhận diện được mô tả chuẩn. Phần nước tiếp tục nhập tay.
- Trường hợp 1.000 kWh theo phòng cộng 100 kWh khu vực chung không vượt ngưỡng 10%. 1.300 kWh cảnh báo lệch và 900 kWh cảnh báo âm. Khi dùng gợi ý, API tính lại để đối chiếu và ghi bản chụp trong audit. Quyết định dùng dấu vân tay của bản chụp để phát hiện chỉ số đổi trong lúc xem và không lưu đề xuất riêng. Giao diện chỉ điền lượng, chủ trọ nhập số tiền trên hóa đơn. Giao diện cho xem kỳ đã khóa, API chặn ghi chi phí vào kỳ đó.

### Kiểm thử toàn bộ

| Bộ kiểm tra | Baseline Phase 3A | Phase 3B |
|---|---|---|
| Integration MySQL | 109/130, 21 lỗi | 112/133 qua 57 file. Cả ba ca mới đạt. Cùng 21 tên lỗi. |
| Backend unit trực tiếp trong thư mục dự án | 302/309, 7 lỗi | 307/313. Bốn ca mới đạt. Sáu tên lỗi đã có từ baseline. Ca upload canary chuyển sang đạt trong lượt này. |
| Frontend | 193/199, 5 lỗi, 1 bỏ qua | 195/201. Hai ca mới đạt. Cùng năm tên lỗi và một ca bỏ qua. |
| Vite build | Đạt, 118 module | Đạt, 119 module. |

Frontend và build dùng bản sao chỉ gồm mã nguồn, test và tệp cấu hình build được chọn. Log cục bộ `tmp/phase3b-integration-final.log`, `tmp/phase3b-unit-final.log`, `tmp/phase3b-frontend-final.log` và `tmp/phase3b-build-final.log`.

Mỗi bộ dùng kết quả của một lượt cuối đầy đủ. Các lượt tập trung chỉ dùng để kiểm tra fixture. Bất biến MySQL trả 0 vi phạm sau các file 030, chi phí NCC, gợi ý điện và khóa kỳ. `incidentBranches=2` trong file quyết toán cũ vẫn trùng baseline. Giai đoạn 3B hoàn tất trên nhánh riêng, chờ duyệt.

### Điểm cần xác nhận

- D27. Khi thu nợ cũ hoặc khấu trừ cọc hôm nay, báo cáo kỳ khóa nên giữ số dư chốt tại thời điểm khóa hay tiếp tục hiển thị số dư hiện tại? Cách xử lý nợ trực tiếp trên phiếu có thể tiếp tục độc lập với quyết định về báo cáo.
- Với thanh lý hồi tố và chuyển phòng khác căn, có cần đóng băng ngày ghi sổ và căn của phiếu tại kỳ khóa hay duy trì cách quy theo hồ sơ hiện tại?
- Có áp dụng mốc thu hồi phiên của D26 cho chủ trọ khi đổi mật khẩu để xử lý KT02 ở đợt sau không?

## Phase 4 — Rút yêu cầu trả phòng và điều hướng thông báo

Nhánh `feat/phase-4-withdraw-notifications` bắt đầu từ `2c64875`. Quyết định D30–D35 đã ghi vào `CODEX_TASK.md`. Kiểm thử integration dùng `phongtro_test` trên cổng 3307 trong namespace của container test. `approvedTestTarget()` và preload unit giữ nguyên.

### A1–A4

| Mục | Thay đổi và kiểm thử |
|---|---|
| A1 · D32 | Mở khóa ghi mốc phiên trong cùng transaction với trạng thái và audit. Test bao gồm khóa/mở trong cùng giây và tài khoản đã khóa từ trước 030 có mốc NULL. |
| A2 · D33 | Mọi vai trò đổi mật khẩu trong transaction, cập nhật mốc và nhận JWT mới. Chủ trọ tra tài khoản khi xác thực. Đặt lại mật khẩu của khách cũng thu hồi phiên đang có. Integration KT02 đạt trong lượt tập trung. Dashboard trước là 56 truy vấn ở service. Sau vẫn là 56 ở service và 57 khi tính cả middleware xác thực, dưới ngưỡng dừng 70. Tái dùng migration 030. |
| A3 · D30 | Báo cáo tháng có thêm `periodAccounting.closed` và `currentBalance.asOf` khi toàn bộ căn trong phạm vi đã khóa. Các trường cũ vẫn được trả về. Trên UI, phần số dư mang nhãn “Số dư tại thời điểm xem”. Test thu 25.000 đồng hôm nay đối chiếu nhóm đã chốt, số dư và mốc tính. |
| A4 · D31 | Thanh lý hồi tố và chuyển khác căn trả cảnh báo với kỳ, căn và số phiếu. Xác nhận gửi lại kèm mã của cảnh báo hiện tại, audit ghi danh sách ảnh hưởng. Hai ca API kiểm trạng thái trước xác nhận và kết quả sau xác nhận. Phiếu hiện lưu mã hợp đồng, phần phát sinh xác định căn qua phòng hiện tại. Đóng băng căn trên phiếu là backlog. |

### Rút yêu cầu và đề nghị hủy

- Khách rút yêu cầu chờ xử lý và có thể gửi lại. Yêu cầu đã duyệt đi qua đề nghị hủy. Một đề nghị mở trên mỗi yêu cầu được ràng buộc bằng chỉ mục unique với cờ NULL cho lịch sử đã đóng.
- Dùng `DA_RUT` của schema cho cả rút trực tiếp và hủy sau duyệt. Ngày duyệt và lịch sử quyết định được giữ. UI phân biệt hai kết quả. Chủ trọ xử lý đề nghị tại **Trả phòng & thanh lý**. Sau khi phòng vào xử lý, đề nghị mở hết hiệu lực và tiếp tục dùng quy trình thanh lý.
- Cron, xử lý ngay và quyết định hủy cùng khóa hàng yêu cầu trước khi chuyển trạng thái. Test đồng thời MySQL kiểm một bên thắng, trạng thái cuối, số thông báo và audit. Test chèn lỗi audit xác minh rollback trạng thái, đề nghị và thông báo.
- Migration 031 có up/down, đã chạy up → up → down → down → up. MySQL xác nhận unique `(maYeuCau, dangMo)`. Down giữ bảng khi đã có lịch sử. Chạy lại dùng hướng dẫn PowerShell 5 trong `docs/migrations-to-apply.md`.

### Thông báo

- Backend cấp đích đã xác minh trong danh sách, chi tiết và phản hồi đánh dấu đọc. Ngay lúc nhấn, giao diện dùng kết quả kiểm quyền mới. API ẩn nội dung gắn với bản ghi không còn quyền hoặc đã hủy và trả lý do hiển thị. Giao dịch bị hủy giữ lịch sử nghiệp vụ.
- Phiếu thu, công nợ, giao dịch và các loại còn lại có chính sách trong `docs/notification-matrix.md`. Thông báo cũ thiếu mã chỉ tới trang chung phù hợp với vai trò. `THANH_TOAN_KY` là một trường hợp điển hình. `SU_CO_DA_XU_LY` cũ dùng khóa ngoại (maSuCo). Truyền tin chung không có tài nguyên đích. D12 giữ quyền đọc thông báo, biên bản và nợ sau thanh lý của chính tài khoản.
- Cùng fixture 1 và 12 thông báo nhắc đối soát, đường truy vấn cũ dùng 6 và 50 truy vấn. Đường mới dùng 5 và 5. Phép đo trực tiếp service gồm truy vấn đếm, đọc danh sách và các truy vấn kiểm quyền, không tính middleware xác thực dùng chung.

### Kiểm thử

Docker daemon tạm không khả dụng khi tiếp tục ngày 11/12/2026. Sau khi người dùng bật lại, runner đã xác minh nhãn và chỉ khởi động container MySQL test.

Lượt chẩn đoán toàn bộ phát hiện test migration 030 thử bỏ cột sau khi các fixture đổi mật khẩu đã ghi mốc theo D33. Đưa ca migration lên đầu file và thực hiện chuỗi up/down trước lần ghi mốc đầu tiên. Vẫn giữ phép thử down bảo toàn dữ liệu sau khi ghi mốc. File kiểm thử sửa xong đạt 7/7 trên MySQL test. Bảng dưới chỉ dùng số từ lượt kiểm chứng đầy đủ cuối cho mỗi bộ.

Ca FR-168/169 từng tự ký JWT của chủ trọ đã khóa để kiểm quyền tài nguyên khác căn. D33 đưa tính hợp lệ của tài khoản vào middleware, nên token đó hết quyền ở bước xác thực. Fixture dùng đăng nhập thật khi đang hoạt động để giữ kiểm tra 404 khác căn. Sau đó khóa tài khoản và kiểm 401 với cùng token.

| Bộ kiểm thử | Baseline 3B | Phase 4 |
|---|---|---|
| Integration MySQL | 112/133, 21 lỗi | 120/139 qua 60 file. Sáu ca mới đạt, 19 lỗi cũ, không có lỗi mới |
| Backend unit trực tiếp | 307/313, 6 lỗi | 307/313, cùng 6 tên lỗi |
| Frontend | 195/201, 5 lỗi, bỏ qua 1 | 197/203, cùng 5 tên lỗi, bỏ qua 1 |
| Vite | Đạt, 119 module | Đạt, 121 module |

KT-01 vẫn có bốn ca lỗi trong lượt chung, gồm đăng nhập lỗi, kiểm tra hồ sơ/401, 401 từ yêu cầu cũ và dọn phiên khi tải HTML/blob. KT-02 frontend vẫn lỗi ca thay JWT trong lượt chung. Các file chạy cùng một tiến trình làm ghi đè đối tượng `window` và `localStorage` của fixture. Khi chạy các file đó trong tiến trình Node riêng, KT-01, KT-02 và KT13 đạt 28/28. Kỳ vọng KT-01 và KT-02 frontend được giữ nguyên.

Integration KT02 và ca KT13 về kiểm quyền người nhận, phân trang và đánh dấu đọc chuyển sang đạt. Ca FR-168/169 đối chiếu đúng 404 đối với chủ trọ khác căn và 401 với token của tài khoản đã khóa. Đẳng thức đối soát Phase 1 và kịch bản báo cáo 3A vẫn đạt. Các file mới Phase 4 và ca hồi quy Phase 1/3A có 0 vi phạm bất biến. `incidentBranches=2` trong file quyết toán cũ xuất hiện như baseline.

Log của các lượt được dùng trong bảng là `tmp/phase4-integration-release.log`, `tmp/phase4-unit-verified.log`, `tmp/phase4-frontend-verified.log` và `tmp/phase4-build-verified.log`. Phase 4 hoàn tất và chờ duyệt.

### Cần xác nhận

- Có mở rộng nhãn số dư cho báo cáo quý, năm hoặc phạm vi gồm cả căn đã khóa và chưa khóa không? Hiện nhãn “Đã chốt” dành cho tháng có toàn bộ phạm vi đã khóa.
- Việc đóng băng căn trên phiếu cần chốt cách xử lý phiếu lịch sử đã chuyển phòng. D31 vẫn cho phép thao tác sau khi chủ trọ xác nhận ảnh hưởng.

## Phase 5A — Cổng thanh toán giả lập và webhook

Nhánh `feat/phase-5a-payment-simulator` từ `89f4909`. D36–D42 và phạm vi 5A/5B nằm trong `CODEX_TASK.md`. Dùng MySQL 8.0.46 với `phongtro_test`, cổng 3307 trong namespace của container có nhãn test. Runner dùng `approvedTestTarget()` và unit vẫn dùng preload chặn kết nối MySQL.

### Việc chuẩn bị

- A1. Runner frontend mở một tiến trình Node mỗi file, concurrency 1. Phase 4 đạt 197/203 với 5 lỗi và 1 bỏ qua. Lượt đầu sau tách đạt 200/203. Bốn ca KT-01 và ca KT-02 trong `docs/baseline-failures.md` chuyển sang đạt. Hai ca KT-06 lộ phụ thuộc vào biến `window` do file khác tạo. Điều chỉnh đọc hash trong UI rồi chạy lại đạt 202/203, 1 bỏ qua. Kỳ vọng test được giữ nguyên.
- A2. Ba ca unit kiểm bảng rút, đề nghị, quyết định hủy, điều kiện đã vào xử lý, trang đích theo nhóm thông báo và vai trò, quyền chỉ xem và trạng thái hợp đồng.
- A3. `docs/backlog.md` ghi D36, D37, chia tiền thừa nhiều phiếu, KT03, D19 và hoàn tiền tự động.

### Ghi thu và trạng thái

Chủ trọ mở nhật ký ở **Tài chính → Đối soát**. Khách có phiếu đã gửi còn nợ hoặc phiếu nợ sau thanh lý của mình mở **Thanh toán trực tuyến (giả lập)** trên phiếu. Cả webhook công khai, trang mô phỏng và quyết định ghi thu thủ công dùng đường `paymentLifecycle.recordConfirmedCash` của Phase 1. Ngày biên nhận dùng Asia/Ho_Chi_Minh và kiểm kỳ của ngày ghi thu. Một transaction bảo toàn giao dịch, biên nhận, số dư, phiên, sự kiện, tiền thừa, audit và thông báo.

| Chuyển trạng thái | Kiểm chứng API trên MySQL |
|---|---|
| PENDING + SUCCESS đúng phiếu và tiền → SUCCESS | Phiếu 3.000.000 đồng ghi thu 1.000.000, còn 2.000.000. Hai yêu cầu trùng đồng thời và gửi lại chỉ có một biên nhận. |
| PENDING + FAILED hoặc EXPIRED → trạng thái tương ứng | Các ca review và hết hạn xác nhận `DA_CAP_NHAT`, nợ giữ nguyên. Job hết hạn ghi audit riêng. |
| EXPIRED + SUCCESS → SUCCESS, cờ trễ | Thu 500.000 đồng, số dư giảm, có thông báo chủ trọ. |
| FAILED + SUCCESS hoặc SUCCESS sai mã phiếu hay tiền | `CAN_XEM_LAI`, ghi thông báo, chủ trọ đúng phạm vi mới được đối soát. Cả xác nhận ghi thu và bỏ qua đều ghi audit. |
| SUCCESS + sự kiện mới | `BO_QUA_DA_XU_LY`, giữ biên nhận và nợ. |
| Trùng mã sự kiện | HTTP 200, `BO_QUA_TRUNG` kèm kết quả gốc. MySQL giữ một sự kiện. |

Lượt kiểm tra tập trung đạt 13/13. Luồng cũng kiểm thiếu secret 503, chữ ký và thời điểm không hợp lệ 401, cổng tắt/production trả 404, hai yêu cầu tạo phiên cùng lúc, phạm vi D12, ghi thu cho phiếu kỳ khóa, rollback sau khi tạo biên nhận và thử lại bằng chính event ID. Ca thu 500.000,25 đồng giữ đúng hai chữ số thập phân ở biên nhận và trong đối soát. Sau file test, mọi chỉ số bất biến bằng 0. Khi nợ còn 40.000 đồng và nhận 100.000 đồng, 60.000 vào sổ tiền thừa. Doanh thu thực thu của ca đó là 100.000 đồng gồm hai biên nhận 60.000 và 40.000 đồng. Số truy vấn service nhật ký là 4 khi trả 0 sự kiện và 4 khi trả 12 sự kiện, gồm tra phạm vi và đếm/truy vấn trang.

### Migration và cổng bật

Migration 032 đã chạy up → up → down → down → up. `information_schema` xác nhận unique `PhienThanhToan(maThanhToan, dangCho)` và `SuKienWebhook(provider, eventId)`. Down khi chưa có lịch sử bỏ hai bảng. Down sau khi có lịch sử báo giữ dữ liệu và giữ các chỉ mục. Các API cũ có kiểm tra schema riêng với MOCKPAY. `docs/migrations-to-apply.md` có lệnh PowerShell 5 cho up/down. Migration mới chỉ chạy trên MySQL test.

`src/config/paymentSimulator.js` là nơi backend đọc `PAYMENT_SIMULATOR_ENABLED`, `PAYMENT_WEBHOOK_SECRET`, `PAYMENT_SESSION_TTL_MINUTES` và `PAYMENT_WEBHOOK_TOLERANCE_SECONDS`. Startup và app dùng cờ bật cộng với `NODE_ENV`. Service phiên đọc TTL qua module cấu hình. Webhook đọc secret/tolerance qua module, dùng HMAC-SHA256 trên byte gốc và `timingSafeEqual`. Compose chuyển tiếp các biến, mặc định chuỗi rỗng. Hai tệp mẫu được bổ sung tên trường trống ở working tree theo quy tắc không commit `.env*`. Runner tạo secret ngẫu nhiên cho tiến trình test và chỉ bật MOCKPAY ở file Phase 5A. Test độc lập đọc secret được truyền từ runner để dựng chữ ký, đồng thời thử sai secret. Trình duyệt chỉ nhận trạng thái phiên và kết quả xử lý. DB lưu digest thay cho body. Giới hạn webhook là 8 KiB và 60 yêu cầu/phút theo IP kết nối trong mỗi tiến trình.

### Kiểm thử toàn bộ

| Bộ kiểm thử | Baseline | Phase 5A |
|---|---|---|
| Integration MySQL | 120/139 đạt, 19 lỗi | 133/152 đạt qua 61 file. Cả 13 ca mới đạt, cùng 19 tên lỗi. |
| Backend unit trực tiếp | 307/313 đạt, 6 lỗi | 311/317 đạt. Bốn ca mới đạt, cùng 6 tên lỗi. |
| Frontend | 202/203 đạt sau A1, bỏ qua 1 | 205/206 đạt. Ba ca mới đạt, bỏ qua 1. |
| Vite | Đạt, 121 module | Đạt, 124 module. |

Bảng dùng một lượt đầy đủ cho mỗi bộ, không ghép với lượt tập trung. Log tương ứng là `tmp/phase5a-integration-verified.log`, `tmp/phase5a-unit-release.log`, `tmp/phase5a-frontend-release.log` và `tmp/phase5a-build-release.log`. `incidentBranches=2` vẫn xuất hiện trong file quyết toán cũ như Phase 4. File Phase 5A có 0 vi phạm bất biến.

### Quyết định triển khai và điểm cần xác nhận

- Dùng `DA_CAP_NHAT` khi nhận FAILED hoặc EXPIRED và phiên thực sự đổi trạng thái. Replay trả `originalResult` từ hàng gốc. Sự kiện đã ký có mã phiên không tồn tại được lưu với `TU_CHOI`. Nhật ký phía chủ trọ chỉ hiển thị bản ghi nối được tới phiên thuộc phạm vi của mình.
- Chủ trọ xác nhận ghi thu sự kiện cần xem lại theo số tiền phía MOCKPAY báo và ghi vào phiếu của phiên. Nếu tiền về nhiều hơn dư nợ, vào sổ tiền thừa. Khi dư nợ bằng 0, giữ giao dịch có số tiền áp dụng 0 để theo dõi tiền thừa. Hoàn tiền tự động còn trong backlog. Cần chốt có yêu cầu thêm bằng chứng đối chiếu khi chủ trọ chọn ghi thu thủ công cho sự kiện báo sai mã phiếu hay không.
- Thông báo ghi thu trực tuyến dùng đích giao dịch từ Phase 4. Thông báo cần xem lại dẫn tới tab Đối soát qua trang dự phòng của loại thanh toán. Cần chốt có mở thẳng từng sự kiện đã lọc từ thông báo trong một đợt sau hay không.
- Đường hủy tiền thu thủ công từ Phase 1 trả `ONLINE_PAYMENT_CANNOT_CANCEL` với giao dịch trực tuyến. Việc đảo tiền qua cổng và hoàn tiền tự động nằm trong backlog.

Phase 5A hoàn tất trên nhánh riêng và chờ duyệt trước 5B.

## Phase 5B — Chế độ demo và bộ kịch bản

Nhánh `feat/phase-5b-demo-mode` từ `75bf139`, với D43–D50 trong `CODEX_TASK.md`. `docker-compose.yml` thường khớp nguyên blob `661b10d4b0e34027408347f0cf7b67f250abfd99`. Phần phát triển dùng project tự kiểm có tiền tố `qlpt-demo-selftest`. Các lần đối chiếu DEV chỉ đọc tên, ID, trạng thái container và tên volume qua bộ lọc.

### A1–A4

- A1. Đối soát SUCCESS lệch mã phiếu hiển thị cả hai mã. API yêu cầu xác nhận có chủ đích và lý do từ 10 ký tự nếu ghi thu. Tiền được ghi vào phiếu của phiên. Audit lưu lý do, mã phiếu phiên và mã phiếu webhook.
- A2. Trước đây bộ giới hạn dùng IP socket của nginx cho mọi webhook qua proxy. Hiện nginx thay `X-Forwarded-For` bằng IP kết nối. Webhook chỉ nhận một giá trị IP hợp lệ nếu đúng IP socket đã cấu hình cho nginx. Kết nối trực tiếp dùng IP socket. Hai ca riêng kiểm giới hạn và bảo vệ bộ đếm của địa chỉ bị giả.
- A3. `docs/integration-failures-triage.md` giữ lịch sử và phân loại đủ 19 tên lỗi Phase 5A. Bảy ca cũ đã đạt sau khi gửi phiếu fixture, truyền mã hợp đồng và ngày trả hợp lệ, làm mới cache lịch cron, truyền URL OCR giả lập và cập nhật fixture cấu hình. Mười hai ca cũ còn lại được ghi trong bảng phân loại. Ca KT-08A quyền chủ trọ đã đi qua bước cấu hình OCR và còn lệch mã lỗi 404 ở bước kiểm quyền.
- A4. `docs/backlog.md` ghi D44, D48, D36 và D37.

### Bảo vệ reset

| Chốt | Ca kiểm |
|---|---|
| Project chính xác `phongtro-demo` | Tên khác hoặc rỗng bị từ chối. |
| DB khớp cấu hình và kết thúc `_demo` | `phongtro_dev`, tên thiếu hậu tố và tên khác cấu hình bị từ chối. |
| Marker `DEMO_MARKER` bằng `QLPT_DEMO_V1_COMPLETE` | Marker trống hoặc sai bị từ chối. |
| Danh sách trắng hai volume | Volume lặp hoặc ngoài danh sách bị từ chối. Khi chạy thật, script đối chiếu nhãn project và đường gắn của container. |
| Mô phỏng thao tác | `-WhatIf` kiểm đầy đủ rồi in kế hoạch. Unit xác nhận không gọi callback thay đổi Docker. |

Guard PowerShell đạt 11/11. Một ca kiểm demo thất bại có chủ đích sau khi tạo dữ liệu công nợ đã rollback tài khoản, phiếu, giao dịch, biên nhận và audit. DB vẫn ở trạng thái chưa có marker hoàn tất.

### Kịch bản và kiểm chứng

Hướng dẫn cấu hình, dựng lần đầu, dừng và reset nằm trong `docs/demo-mode.md`. Bảng tài khoản, bước thao tác và mức thu chi mong đợi nằm trong `docs/demo-scenarios.md`. Bootstrap chỉ lấy phần DDL và chỉ mục từ `data2.md`; dữ liệu demo là bộ kịch bản riêng. Ghi thu và ghi công nợ dùng service sẵn có. Ngày lấy theo mốc reset, với kỳ điện nước là tháng ngay trước ngày reset.

Stack `qlpt-demo-selftest` chạy ở các cổng 65163, 65164 và 65165 khi kiểm chứng cuối. Bộ API đã kiểm phiếu đủ/thiếu/thừa/quá hạn, các trạng thái MOCKPAY và replay, gợi ý điện, chặn ghi kỳ khóa, xử lý trả ngay, duyệt đề nghị hủy, quyền chỉ xem, thông báo và ảnh minh chứng. Bản chụp trước thao tác API của hai lượt seed khớp ID, số dư, trạng thái và báo cáo. Khi chèn lỗi ở nhóm MOCKPAY, seed rollback các hàng đã ghi trước đó và giữ marker hoàn tất chưa được cấp. Quét kết quả kiểm thử, audit, log container và tệp git bằng các giá trị phát sinh trong selftest, kết quả không có secret trùng.

| Metadata DEV chỉ đọc | Trước và sau selftest |
|---|---|
| Container frontend | `72bbe8c4db28 phongtro-frontend-1 running` |
| Container backend | `e15a4636aa76 phongtro-backend-1 running` |
| Container MySQL | `ef71a5e34c02 phongtro-mysql-1 running` |
| Volume | `phongtro_mysql-data`, `phongtro_uploads` |

### Lệnh Docker đã dùng

| Lệnh | Mục tiêu |
|---|---|
| `docker ps -a` và `docker volume ls` với bộ lọc tên/nhãn | Lấy metadata trước/sau của DEV, kiểm tên còn trống cho selftest. |
| `docker network ls` với nhãn project | Kiểm mạng tự kiểm trước khi dựng. |
| `docker compose --project-directory … --env-file … -p qlpt-demo-selftest -f … config --quiet` | Kiểm file tự kiểm đã đổi tên project và volume. Tệp truyền cho Compose được tạo rỗng, thông tin xác thực chỉ nằm trong môi trường tiến trình. |
| Cùng tiền tố Compose với `build demo-api demo-web`, `up -d --wait demo-mysql`, `up -d --wait`, `down` | Dựng image, khởi động, dừng và loại container/mạng của project tự kiểm. |
| Cùng tiền tố Compose với `run --rm --no-deps demo-api node demo/verify.cjs interrupted` | Tạo container một lần để chèn lỗi và kiểm rollback. |
| Cùng tiền tố Compose với `exec -T demo-api node demo/verify.cjs snapshot`, `exec -T demo-api node demo/verify.cjs api`, `exec -T demo-api node demo/marker.cjs` và `logs --no-color` | Chụp kết quả, gọi API qua nginx, đọc marker và kiểm log trong bộ nhớ. Khi chẩn đoán, lọc log service demo-api để lấy tên giai đoạn và mã lỗi. |
| `docker volume inspect` rồi `docker volume rm` với 2 tên tường minh, `docker image rm` với 2 tag tường minh | Xác minh nhãn và dọn hai volume `qlpt-demo-selftest-mysql-data`, `qlpt-demo-selftest-uploads` cùng các image `qlpt-demo-selftest-demo-api:latest`, `qlpt-demo-selftest-demo-web:latest`. |
| `docker run -d --rm --name …`, `docker exec … mysqladmin ping`, `docker run --rm --name …`, `docker stop …` sau khi đối chiếu nhãn | Chạy integration trên DB `phongtro_test`, cổng 3307 nội bộ. Hai lượt dùng cặp tên `qlpt-demo-selftest-integration-db`, `qlpt-demo-selftest-integration-runner` và cặp `qlpt-demo-selftest-release-db`, `qlpt-demo-selftest-release-runner`, đều gắn nhãn `qlpt.scope=qlpt-demo-selftest-integration`. |
| `docker ps -a`, `docker volume ls`, `docker network ls` với bộ lọc tiền tố `qlpt-demo-selftest` | Xác nhận danh sách trống sau khi dọn. |

Log tự kiểm cuối là `tmp/phase5b-selftest-release.log`. Không phát sinh migration mới.

### Kiểm thử toàn bộ

| Bộ kiểm | Baseline 5A | Phase 5B |
|---|---|---|
| Integration MySQL | 133/152, 19 lỗi cũ | 141/153 qua 61 file. Ca D43 mới đạt, bảy ca cũ chuyển sang đạt và còn 12 lỗi cũ. |
| Backend unit trực tiếp | 311/317, 6 lỗi cũ | 319/325, cùng 6 tên lỗi. |
| Frontend | 205/206, bỏ qua 1 | 206/207, bỏ qua 1. |
| Vite build | Đạt, 124 module | Đạt, 124 module. |

Mỗi dòng dùng kết quả một lượt đầy đủ. Log là `tmp/phase5b-integration-release.log`, `tmp/phase5b-unit-final.log`, `tmp/phase5b-frontend.log` và `tmp/phase5b-build.log`. Lượt chẩn đoán phát hiện thao tác ghi thu trên phiên đã hoàn tất có thể trả 422 trước mã 409 cũ. Bản sửa kiểm trạng thái phiên trước khi hỏi xác nhận lệch mã. Hai ca đối soát cũ và D43 đều đạt trong file MOCKPAY với 14/14 ca. Bất biến cũ `incidentBranches=2` xuất hiện ở file quyết toán như Phase 5A.

### Quyết định triển khai và điểm cần xác nhận

- `.env.demo.example` được tạo trong working tree với tên biến và giá trị trống theo quy tắc giữ `.env*` ngoài lịch sử git. Script PowerShell tạo cấu hình demo thực tế khi khởi chạy.
- Kịch bản phiếu lệch đối soát được bỏ qua vì để tạo nó phải đi ngoài đường ghi tiền chuẩn. Demo vẫn có thông báo trỏ tới giao dịch đã hủy. D44 và đồng hồ giả lập toàn cục D48 nằm trong backlog.
- Nếu xử lý tiếp KT-08A, cần xác nhận hợp đồng phản hồi 404 cho trường hợp đối chiếu phòng ngoài phạm vi với phòng thiếu hợp đồng.
- Phase 5B hoàn tất trên nhánh riêng. Chờ quyết định về Phase 6 PostgreSQL.
## Phase 5C — Dọn dẹp và tổng kết

Nhánh `feat/phase-5c-wrapup` bắt đầu tại `af8c75a`. D51–D54 và phạm vi 5C/6A được ghi trong [CODEX_TASK.md](CODEX_TASK.md). DEV và DEMO nằm ngoài phạm vi truy cập. Tất cả kiểm thử có cơ sở dữ liệu chạy bằng fixture trên MySQL cô lập.

| Việc | Kết quả | Commit |
|---|---|---|
| A1 · D51 | Nhập chỉ số bằng `tenantId` trước đây tra hợp đồng qua hai đường. Kiểm quyền trả `RESOURCE_NOT_FOUND` khi tài nguyên ngoài phạm vi, còn nhánh thiếu hợp đồng trả `ACTIVE_CONTRACT_NOT_FOUND`. Dùng chung phép kiểm hợp đồng hiệu lực và phản hồi 404 cho nhập tay, xem trước OCR chủ trọ và ghi nhận OCR chủ trọ. Thêm ca phòng thiếu hợp đồng và người thuê không có hợp đồng, giữ nguyên kỳ vọng ca KT-08A. | `b77932c` |
| A2 · D53 | Quét ba file mẫu theo danh sách tường minh, với 14, 13 và 22 biến ở `.env.docker.example`, `phong-tro-backend/.env.example` và `.env.demo.example`. Quét tên biến hợp lệ và duy nhất, chuỗi hex từ 24 ký tự, DSN chứa thông tin xác thực và mẫu lộ mật khẩu, secret hoặc token trong comment. Mọi giá trị ngoài danh sách mặc định không nhạy cảm phải để trống. Phép quét không in giá trị. | `c945f8a` |
| A3 | [Các lỗi đã biết](docs/known-issues.md) phân loại từng ca baseline. Rủi ro tiền lớn nhất xác nhận từ mã là tiền nước khi thanh lý hồi tố dùng số người đang ở tại thời điểm xử lý, có thể làm sai tiền cọc hoặc nợ cuối. Chưa định lượng trên dữ liệu DEV. Lỗi KT12 ở endpoint sự cố legacy là lỗi chữ ký service, ghi riêng trong tài liệu. | `0088cf2` |
| A4 · D54 | [Tổng kết cải tiến](docs/system-improvements-summary.md) ánh xạ đủ 10 mục, D1–D54, migration 025–032, hạn chế và cách tái lập kiểm chứng. | `0fd7fb3` |
| A5 | [Hướng dẫn migration](docs/migrations-to-apply.md) có bảng up/down với cột DEV trống, hàm PowerShell 5 tạo script LF không BOM và yêu cầu tên project tường minh. Đã parse cú pháp và kiểm tồn tại đủ 16 file. Các lệnh hướng dẫn nằm trong tài liệu. | `45901a1` |

Rà cùng nhóm tại [controller chỉ số](phong-tro-backend/src/controllers/meterReading.controller.js), [service thay công tơ](phong-tro-backend/src/services/meterReplacement.service.js) và [service đơn giá](phong-tro-backend/src/services/utilityRates.service.js). Danh sách lọc theo căn/phòng sở hữu. Chi tiết, lịch sử, ảnh riêng, nhập nước, sửa, xóa, xác nhận và hiệu chỉnh chỉ số kiểm tra quyền theo bản ghi hoặc phòng. Các đường danh sách, ảnh và tạo phiếu thay công tơ kiểm quyền căn hoặc phòng. Đơn giá kiểm phạm vi căn/phòng. Quyết định áp dụng điều kiện có hợp đồng hiệu lực cho ba đường nhập chỉ số yêu cầu hợp đồng. Xem lịch sử, cấu hình đơn giá và thay công tơ vẫn hỗ trợ quản trị phòng trống của chính chủ.

Đường đọc phòng và hợp đồng kiểm sở hữu tại [phong.service.js:62](phong-tro-backend/src/services/phong.service.js#L62) và [hopDong.service.js:174](phong-tro-backend/src/services/hopDong.service.js#L174). Rà thêm phát hiện **lỗi phân quyền ưu tiên cao** ở ba thao tác tạo, sửa, xóa phòng legacy. Router kiểm vai trò, còn service thiếu kiểm sở hữu căn/phòng. Đã xác nhận thiếu lớp kiểm qua mã nguồn, chưa đo bằng HTTP. Đây là lỗi thiếu kiểm quyền khi ghi, khác lỗi D51 trả nội dung 404 khác nhau sau khi kiểm quyền. Ghi nhận ở đầu [known-issues.md](docs/known-issues.md) để xử lý riêng.

### Kiểm thử sau A1

Một lượt đầy đủ cho mỗi bộ sau A1. Integration dùng MySQL 8.0.46 riêng, runner giữ guard `approvedTestTarget()` và chỉ làm việc với `phongtro_test` trên cổng nội bộ 3307. Unit chạy trực tiếp từ thư mục backend bằng `npm run test:unit` với preload chặn MySQL. Frontend và build chạy trực tiếp từ thư mục frontend.

| Bộ | Baseline Phase 5B | Lượt Phase 5C | Nhật ký cục bộ |
|---|---|---|---|
| Backend integration | 141/153 đạt, 12 lỗi | **143/154 đạt**, 11 lỗi cũ trên 61 file. KT-08A từ lỗi sang đạt, ca D51 phòng thiếu hợp đồng thêm mới đạt. | `tmp/phase5c-integration.log` |
| Backend unit | 319/325 đạt, 6 lỗi | **319/325 đạt**, cùng 6 tên lỗi. Dấu vân tay thư mục uploads trước/sau khớp. | `tmp/phase5c-unit.log` |
| Frontend | 206/207 đạt, 0 lỗi, 1 bỏ qua | **206/207 đạt**, 0 lỗi, vẫn bỏ qua ca API trực tiếp UI-1a. | `tmp/phase5c-frontend.log` |
| Frontend build | Đạt | **Đạt** với `npm run build`. | `tmp/phase5c-build.log` |

So tên lỗi với `tmp/phase5b-integration-release.log` và `tmp/phase5b-unit-final.log`, không có tên lỗi mới. Chỉ số bất biến `incidentBranches=2` vẫn xuất hiện riêng trong fixture `tests/move-out-settlement.integration.test.js`, giống baseline, chưa kết luận ghi tiền trùng. Lượt theo bộ lọc trước khi chạy toàn bộ cho KT-08A và ca mới đạt 2/2, toàn bộ bất biến của lượt lọc bằng 0. Nhật ký lọc ở `tmp/phase5c-focused.log`.

## Phase 6A — Đánh giá PostgreSQL

**NO-GO cho 6B ở thời điểm đánh giá.** Chưa có yêu cầu vận hành bắt buộc. Năm rủi ro lớn nhất là ràng buộc tiền, khóa và retry đồng thời, SQL báo cáo/đối soát, lệch kỳ theo múi giờ, và định danh/collation/khóa ngoại khi chuyển dữ liệu. [Đánh giá PostgreSQL](docs/postgres-assessment.md) và [kiểm kê file:dòng](docs/postgres-inventory.md) nằm trong commit `dd75286`.

PostgreSQL 16.11 từ image ghim chạy trên mạng riêng. Mã đầu dò, driver và sửa kiểu tạm nằm trong bản sao `tmp/pg-spike` được Git bỏ qua. Sync nguyên trạng dừng ở TINYINT. Đổi tạm bốn kiểu tạo được 47 bảng, nhưng còn 0 CHECK nghiệp vụ trong schema sync và thêm được hai phiên PENDING cho một phiếu. DDL/seed MySQL qua 0/82 lệnh. Ghi thu mẫu ghi 1.000.000,25 và nợ còn 1.999.999,75, tạo được phiên PENDING, báo cáo chỉ tiền mặt khớp fixture. Báo cáo mặc định, đối soát và khóa theo tên lỗi tương ứng tại LPAD, tên bảng thiếu quote và GET_LOCK. Kết quả đo trên dữ liệu tổng hợp ở `tmp/phase6a-spike-final.log`.

### Lệnh Docker trong Phase 5C và 6A

Các mẫu bên dưới biểu diễn lệnh đã gọi, gom các lần lặp như dò trạng thái khởi động. Tên MySQL `$db`/`$runner` lần tập trung là `qlpt-demo-selftest-5c-mysql`/`qlpt-demo-selftest-5c-runner` và lần toàn bộ là `qlpt-demo-selftest-5c-release-mysql`/`qlpt-demo-selftest-5c-release-runner`. Cả hai cặp có nhãn `qlpt.scope=qlpt-demo-selftest-5c`. PostgreSQL dùng `qlpt-pg-spike-db`, `qlpt-pg-spike-client`, `qlpt-pg-spike-net` và nhãn `qlpt.scope=qlpt-pg-spike`. Lệnh đọc trạng thái chạy với bộ lọc tên tường minh hoặc nhãn của hai nhóm này.

| Lệnh | Đối tượng và tác động |
|---|---|
| `docker ps -a --filter "name=^/<tên>$" --format '{{.Names}}'` | Kiểm tên trống cho hai cặp MySQL và cặp PostgreSQL trước khi chạy. |
| `docker run -d --rm --name $db --label qlpt.scope=qlpt-demo-selftest-5c -e MYSQL_ROOT_PASSWORD mysql:8.0.46 --port=3307 --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci` | Tạo DB test độc lập cho mỗi lượt. Không publish cổng host. Mật khẩu sinh cho tiến trình. |
| `docker exec $db mysqladmin ping -h 127.0.0.1 -P 3307 --silent` | Dò sẵn sàng tại hai DB MySQL test. |
| `docker run --rm --name $runner --label qlpt.scope=qlpt-demo-selftest-5c --network container:$db --mount … --env-file phong-tro-backend/test.env.template … --entrypoint sh phongtro-backend -c …` | Runner lấy mã qua bind mount chỉ đọc và chép phần cần thiết sang thư mục tạm. Chạy `node scripts/run-test-suite.js integration`, có thêm bộ lọc KT-08A ở lượt tập trung. Template là fixture test, mật khẩu runtime được ghi đè. Mạng dùng chung với container DB test. |
| `docker network ls --filter 'name=^qlpt-pg-spike-net$' --format '{{.Name}}'` và `docker network create --label qlpt.scope=qlpt-pg-spike qlpt-pg-spike-net` | Kiểm tên trống và tạo mạng riêng của spike mỗi lượt đo/chẩn đoán. |
| `docker run -d --rm --name qlpt-pg-spike-db --label qlpt.scope=qlpt-pg-spike --network qlpt-pg-spike-net -e POSTGRES_PASSWORD -e POSTGRES_DB=qlpt_pg_spike postgres:16.11-bookworm` | Khởi động DB dùng một lần với volume ẩn danh, lấy image ghim khi cần. Mật khẩu sinh riêng cho tiến trình. |
| `docker exec qlpt-pg-spike-db pg_isready -h 127.0.0.1 -U postgres -d qlpt_pg_spike` | Kiểm sẵn sàng trong container spike. |
| `docker inspect --format '{{json .HostConfig.PortBindings}} {{range .Mounts}}{{.Type}} {{end}}' qlpt-pg-spike-db` | Xác minh không khớp cổng host và có một volume của container spike. |
| `docker run --rm --name qlpt-pg-spike-client --label qlpt.scope=qlpt-pg-spike --network qlpt-pg-spike-net --mount … -w /spike -e PGHOST=qlpt-pg-spike-db -e PGUSER=postgres -e PGDATABASE=qlpt_pg_spike -e PGPASSWORD -e NODE_PATH=/spike/node_modules:/app/node_modules --entrypoint node phongtro-backend /spike/probe.cjs` | Chạy đầu dò từ bản sao mount chỉ đọc. Container client tự dọn sau khi thoát. |
| `docker ps --filter "name=^/<tên DB>$" --filter "label=qlpt.scope=<nhãn>" --format '{{.Names}}'`, rồi `docker stop <tên DB>` | Chỉ dừng DB MySQL test hoặc PostgreSQL spike đúng tên và nhãn. Container và volume ẩn danh được Docker dọn qua `--rm`. |
| `docker network ls --filter 'name=^qlpt-pg-spike-net$' --filter 'label=qlpt.scope=qlpt-pg-spike' --format '{{.Name}}'`, rồi `docker network rm qlpt-pg-spike-net` | Kiểm nhãn rồi dọn mạng riêng của spike. |
| `docker ps -a --filter 'label=qlpt.scope=<nhãn>' --format '{{.Names}}'` và `docker network ls --filter 'label=qlpt.scope=qlpt-pg-spike' --format '{{.Name}}'` | Kiểm trạng thái và dọn xong bằng nhãn riêng. Lượt kiểm chỉ đọc đầu tiên bị từ chối truy cập named pipe của Docker trong sandbox. Lặp lại với quyền chạy được duyệt. |

Sau khi runner MySQL kết thúc, kiểm tra cuối theo hai nhãn trả danh sách rỗng cho container và mạng spike. Không gọi Compose cho DEV hoặc DEMO trong hai phase.

### Quyết định và điểm cần xác nhận

- Giữ MySQL. Nếu về sau có yêu cầu PostgreSQL bắt buộc, cần xác nhận mục tiêu vận hành, có cần hai dialect hay chuyển hẳn, nguồn bản sao dữ liệu được duyệt, RTO/RPO và cửa sổ chuyển. Ước lượng sơ bộ cho chuyển hẳn là 19–29 ngày công.
- Cần chốt nghiệp vụ lấy số người tính nước theo ngày kiểm tra khi thanh lý hồi tố. Đề xuất mở việc riêng để tái hiện tình huống thay đổi số người sau ngày kiểm tra trước khi sửa.
- Cần duyệt riêng việc bổ sung kiểm quyền sở hữu cho đường ghi phòng legacy. Đây là phát hiện ưu tiên cao qua đọc mã tại 5C.
- Các file mẫu để trống thông tin xác thực. Template fixture đã theo dõi phục vụ runner giữ nguyên. Dữ liệu DEV/DEMO và Phase 6B nằm ngoài phạm vi của lượt thực hiện.
## Phase 7 — Sửa ba lỗi ưu tiên và rà quyền ghi

Nhánh `feat/phase-7-fixes` từ `fcd8d2c`. Phase 5C và 6A đã duyệt. D60 đóng 6B, giữ MySQL và ghi điều kiện xem xét lại trong [đánh giá PostgreSQL](docs/postgres-assessment.md#quyết-định). D55–D60 được thêm vào [CODEX_TASK.md](CODEX_TASK.md).

D59 ghi quy tắc nghiệm thu theo mục C của yêu cầu Phase 7 để hoàn chỉnh dãy quyết định.

| Hạng mục | Kết quả thực tế | Commit |
|---|---|---|
| A1 · D56 | Đọc mã cũ xác nhận phòng legacy thiếu kiểm sở hữu ở ba thao tác ghi. Hồi quy HTTP trên mã đã vá trả cùng 404 cho tài nguyên ngoài phạm vi/không tồn tại, không đổi DB/audit/upload khi từ chối, khách thuê nhận 403 và thao tác đúng quyền vẫn hoạt động. Ca đồng thời cho người đúng quyền 200 và người ngoài phạm vi 404. Không chạy ghi trái quyền trên bản cũ để đo HTTP trước vá. | `28a1c66` |
| A2 · D55 | Trước sửa ngày 15/11 tính 50.000 đồng thay vì 100.000 đồng với hai người ở tại thời điểm kiểm tra. Ca người vào 16/11 vướng CHECK ngày rời. Sau sửa cả sáu tình huống đều đạt, ca hôm nay ở 133.333,33 đồng như trước, một người ở nửa tháng là 50.000 đồng. Cả file quyết toán đạt 12/12. | `9bda4e5` |
| A3 · D57 | KT12 trước sửa legacy trả 400 thay vì 201. Sau khi truyền tùy chọn ở tham số thứ tư, legacy tạo 201 và gọi lại cùng khóa ở đường mới trả 200 với cùng nghiệp vụ và không ghi thêm. MySQL test cũng phát hiện deadlock giữa tiếp nhận và hủy, khắc phục bằng khóa phòng trước khi khóa sự cố ở nhánh tiếp nhận. Fixture hết hợp đồng dùng chính sự cố đang chờ vừa tạo để tránh chọn nhầm bản ghi đã xóa mềm. KT12 đạt 1/1. | `73c710d` |

A1 kiểm sở hữu căn dưới khóa chia sẻ khi thêm phòng và khóa ghi phòng khi sửa/xóa. Hai đường cập nhật và xóa căn của quản lý legacy thiếu cùng phép kiểm, nên A1 gọi chung helper dưới khóa ghi. Tạo căn vẫn gán chủ sở hữu theo tài khoản đăng nhập. Cập nhật phòng qua `ma_can` trong body bị Joi từ chối 400 như hợp đồng API cũ, kể cả khi phòng nguồn thuộc người gọi. Các đường ghi hợp đồng đã rà gồm tạo (phòng, khách và phiếu giữ), chuyển phòng (hợp đồng và phòng đích), cập nhật hợp đồng (hợp đồng sở hữu) và gia hạn trực tiếp (khóa 409). Danh sách từng route, alias và vị trí guard nằm trong [authz-sweep.md](docs/authz-sweep.md).

A2 dùng lại bộ đếm theo ngày của đường lập phiếu. Lỗi trong bộ đếm cũ là vẫn lọc `DANG_O` kể cả khi đã cung cấp ngày tham chiếu, khiến người rời sau ngày đó bị loại. Quy ước khoảng cư trú gồm ngày vào, loại đúng ngày rời. Quyết toán hồi tố chốt người còn ở và vào sau ngày kiểm tra bằng ngày xử lý, tối thiểu bằng ngày vào để giữ ràng buộc MySQL. Biên ngày và số liệu được ghi tại [moveout-lifecycle.md](docs/moveout-lifecycle.md). Quyết toán hoàn tất giữ snapshot cũ. F.2 vẫn lỗi do regex đòi lời gọi trực tiếp trong file sinh phiếu, trong khi đường này đi qua `waterBreakdown`.

B đối chiếu **103 khai báo ghi** tương ứng **112 đường dẫn nếu tính bí danh** từ route manifest, ma trận và mã nguồn. Còn hai khai báo mức Cao và một khai báo Cao có điều kiện. Thiếu quyền được ghi ở mức kết luận từ mã. Không chạy HTTP tái hiện ghi trái quyền ở B2. Ngoài nhóm phòng/căn A1, các phát hiện dành cho lượt duyệt riêng.

### Kiểm thử nghiệm thu

Một lượt đầy đủ hợp lệ cho mỗi bộ, trên mã ứng dụng đã sửa A1–A3. Lượt integration chạy trên MySQL 8.0.46 với guard giữ nguyên. Backend unit chạy trực tiếp với preload chặn MySQL. Frontend test và build chạy trực tiếp từ thư mục frontend. Lần thử trực tiếp ban đầu bị sandbox Windows chặn tiến trình con (`EPERM spawn`). Lượt nghiệm thu môi trường có quyền sinh tiến trình con khớp baseline. Dấu vân tay uploads unit trước/sau giống nhau.

| Bộ | Baseline 5C | Phase 7 | Nhật ký cục bộ |
|---|---|---|---|
| Integration | 143/154 đạt, 11 lỗi | **152/162 đạt**, 10 lỗi cũ, đủ 61 file. Thêm 8 ca tính theo runner, gồm 1 ca D56, 1 nhóm D55 và 6 ca con. KT12 là ca cũ duy nhất từ lỗi sang đạt. | `tmp/phase7-integration-release.log` |
| Backend unit | 319/325 đạt, 6 lỗi | **319/325 đạt**, cùng 6 tên lỗi. F.2 giữ kết quả. | `tmp/phase7-unit-release.log` |
| Frontend | 206/207 đạt, 0 lỗi, 1 bỏ qua | **206/207 đạt**, 0 lỗi, vẫn bỏ qua UI-1a. | `tmp/phase7-frontend-release.log` |
| Frontend build | Đạt | **Đạt** | `tmp/phase7-build-release.log` |

Đối chiếu tên lỗi và chỉ số bất biến với `tmp/phase5c-integration.log` và `tmp/phase5c-unit.log`. Không có lỗi mới. Bất biến `incidentBranches=2` vẫn chỉ xuất hiện ở fixture quyết toán, giống baseline. Đối soát Phase 1, thu nợ sau thanh lý và hai ca tổng hợp tài chính Phase 3A đều đạt. Bằng chứng tập trung gồm `tmp/phase7-a1-after.log`, `tmp/phase7-a2-before.log`, `tmp/phase7-a2-after.log`, `tmp/phase7-a3-before.log` và `tmp/phase7-a3-verified.log`. Các log `phase7-a3-after` và `phase7-a3-final` ghi các bước chẩn đoán trước khi hoàn tất.

### Lệnh Docker trong Phase 7

Tên dùng riêng gồm `qlpt-demo-selftest-phase7-mysql` (DB), `qlpt-demo-selftest-phase7-runner` (runner theo lượt), `qlpt-demo-selftest-phase7-net` (mạng) và `qlpt-demo-selftest-phase7-data` (volume). Tất cả mang nhãn `qlpt.scope=qlpt-demo-selftest-phase7`. Không ánh xạ cổng host. MySQL chỉ có trong mạng test riêng và runner chia sẻ namespace với DB. `approvedTestTarget()` vẫn yêu cầu `phongtro_test` và `127.0.0.1:3307`.

| Lệnh | Đối tượng và tác động |
|---|---|
| `docker ps -a --filter "name=^/<tên>$" --format '{{.Names}}'` | Dò tên trống của DB, runner trước khi tạo hoặc chạy lại. |
| `docker volume ls --filter "name=^<volume>$" --format '{{.Name}}'`, `docker network ls --filter "name=^<mạng>$" --format '{{.Name}}'` | Dò tên trống của đúng volume/mạng test. |
| `docker volume create --label qlpt.scope=qlpt-demo-selftest-phase7 qlpt-demo-selftest-phase7-data`, `docker network create --label qlpt.scope=qlpt-demo-selftest-phase7 qlpt-demo-selftest-phase7-net` | Tạo volume và mạng có nhãn dành riêng. |
| `docker run -d --rm --name qlpt-demo-selftest-phase7-mysql --label … --network qlpt-demo-selftest-phase7-net --mount type=volume,source=qlpt-demo-selftest-phase7-data,target=/var/lib/mysql --env MYSQL_ALLOW_EMPTY_PASSWORD mysql:8.0.46 --port=3307 --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci` | Tạo DB dùng một lần giới hạn trong mạng test. Fixture chạy trong namespace đó. |
| `docker exec qlpt-demo-selftest-phase7-mysql mysqladmin ping -h 127.0.0.1 -P 3307 --silent` | Dò DB test sẵn sàng. |
| `docker ps --filter "name=^/qlpt-demo-selftest-phase7-mysql$" --filter 'label=qlpt.scope=qlpt-demo-selftest-phase7' --format '{{.Names}}'` | Xác nhận DB đúng tên/nhãn trước khi chạy test, đo khóa hoặc dọn. |
| `docker run --rm --name qlpt-demo-selftest-phase7-runner --label … --network container:qlpt-demo-selftest-phase7-mysql --mount … --env-file phong-tro-backend/test.env.template … --entrypoint sh phongtro-backend -c …` | Mount repo chỉ đọc, chép phần test vào container, chạy runner trên `phongtro_test`. Lượt tập trung dùng bộ lọc `room-owner`, `move-out-settlement`, `kt12-tenant`. Lượt release quét đủ file. |
| `docker exec qlpt-demo-selftest-phase7-mysql mysql -h 127.0.0.1 -P 3307 -uroot -N -B -e 'SHOW ENGINE INNODB STATUS'` | Đọc chẩn đoán fixture KT12. Xác nhận transaction giữ khóa ghi sự cố chờ khóa chia sẻ phòng, trong khi transaction còn lại giữ khóa ghi phòng và chờ sự cố. |

| `docker volume inspect --format '{{index .Labels "qlpt.scope"}}' <volume>` | Lần đầu kiểm đúng volume test nhưng mẫu Go template mất dấu nháy qua PowerShell. Dừng tại bước đọc nhãn. |
| `docker volume inspect --format '{{json .Labels}}' <volume>`, `docker network inspect --format '{{json .Labels}}' <mạng>` | Đọc nhãn dạng JSON và xác nhận đúng scope test trước khi dọn. |
| `docker stop qlpt-demo-selftest-phase7-mysql`, `docker volume rm qlpt-demo-selftest-phase7-data`, `docker network rm qlpt-demo-selftest-phase7-net` | Dừng DB đã cấu hình tự xóa container, gỡ volume và mạng test đúng tên. Runner đã tự xóa khi thoát. |
| `docker ps -a`, `docker volume ls`, `docker network ls` với bộ lọc nhãn `qlpt.scope=qlpt-demo-selftest-phase7` | Xác nhận không còn container, volume hoặc mạng Phase 7. Không có lệnh Docker Compose trong lượt này. |

### Điểm cần xác nhận

- Chốt hồ sơ khách chưa có hợp đồng thuộc riêng người tạo, một căn hay dùng chung. Xác định quyền sửa danh tính của khách có nhiều hợp đồng thuộc nhiều chủ trọ. Hai quy tắc này quyết định cách sửa quyền khách legacy và cách xử lý tài khoản legacy thiếu hợp đồng.
- Duyệt thứ tự xử lý các phát hiện còn lại trong [authz-sweep.md](docs/authz-sweep.md), ưu tiên ghi vi phạm hợp đồng và chỉnh sửa khách legacy.
- Quyết định kỹ thuật của lượt này là giữ lỗi validation 400 khi truyền `ma_can` vào PUT phòng legacy và giữ ngày rời đã ghi. Người vào sau ngày kiểm tra chốt ngày rời tại ngày xử lý theo giới hạn đã mô tả. Phase 6B đã đóng theo D60.
## Phase 8 — Đóng các phát hiện phân quyền ghi

Nhánh `feat/phase-8-authz-closure` từ `1aa59d7`. A0 (commit `c11a43c`) chỉnh D59 đúng quyết định duyệt và thêm D61–D67. D60 tiếp tục đóng 6B.

### A1 · Phạm vi bằng chứng D56 trên mã cũ

Tạo bản sao tạm chỉ gồm mã, test và seed đã theo dõi tại `fcd8d2c` bằng `git archive`. Chạy bộ HTTP `room-owner` nguyên gốc của commit này trên MySQL test, đạt 1/1. GET ngoài phạm vi và GET đối tượng không tồn tại đều 404, GET đúng quyền 200. Điểm kiểm sở hữu đường đọc nằm trong `getPhongById` và `getPhongList`.

Ở mã cũ, kiểm vai trò trong router bao quanh ba thao tác ghi phòng và hai thao tác ghi căn. Các thao tác này chưa kiểm sở hữu ở nơi ghi. Thao tác xóa có thêm điều kiện về lịch sử hợp đồng hoặc phòng thuộc căn. Chạy HTTP trên mã cũ giới hạn ở bộ đọc nguyên gốc và dữ liệu fixture. Chưa phát sinh số liệu HTTP hoặc số dòng biến đổi cho các yêu cầu ghi ngoài quyền trên mã cũ. Bằng chứng D56 gồm đối chiếu mã cũ và các hồi quy từ chối trên bản vá. Bản sao `tmp/phase8-d56-fcd8d2c` đã được dọn, nhật ký còn ở `tmp/phase8-a1-baseline-read.log`.

### Tier 1 · Kiểm quyền ghi

Các ca trước sửa kiểm chính sách bằng mock trên thao tác hợp lệ, với preload chặn MySQL. Các ca HTTP kiểm phản hồi từ chối trên mã đã vá. Chưa đo HTTP hay thay đổi DB cho thao tác ghi ngoài quyền trên mã cũ.

| Hạng mục | Trước sửa | Sau sửa |
|---|---|---|
| T1.1 · D63 | 0/1. Chuỗi mock là khóa → ghi → audit, thiếu kiểm phạm vi. `tmp/phase8-t11-before.log`, commit test `7764c7c`. | 1/1 unit, 1/1 HTTP tập trung. Ghi đúng quyền 201 và một audit, khách thuê 403, chủ trọ ngoài phạm vi cùng mã/nội dung 404 như ID thiếu, yêu cầu từ chối giữ nguyên snapshot DB và upload. Đồng thời 201/404. `tmp/phase8-t11-unit-after.log`, `tmp/phase8-t11-after.log`, commit `389d90e`. |
| T1.2 · D61–D62 | 0/3. Tạo hồ sơ không ghi chủ tạo, sửa/xóa chưa khóa hồ sơ và kiểm lịch sử. `tmp/phase8-t12-before.log`, commit test `ad448a6`. | 3/3 unit. HTTP xác nhận hai mount tạo hồ sơ có chủ, 404 cho người ngoài và khách nháp NULL, 409 `CUSTOMER_SHARED` khi có hợp đồng của nhiều chủ, sửa được khi tất cả hợp đồng thuộc người gọi. Vẫn cấm xóa khách có lịch sử. Luồng tạo khách rồi tạo hợp đồng chạy qua fixture HTTP. `tmp/phase8-t12-after.log`, commit `bd5c5b7`. |
| T1.3 · D64 | 0/2. Mock khóa và reset cho thấy thiếu chính sách chủ tạo trong guard. `tmp/phase8-t13-before.log`, commit `303e7cc`. | 2/2 unit và ca HTTP D64 đạt. Chủ tạo được xem điều kiện khóa, đặt lại và khóa khách nháp, người khác và hồ sơ NULL nhận 404. Quyền theo hợp đồng và chặn khóa tài khoản có hợp đồng hiệu lực được giữ. `tmp/phase8-t13-unit-after.log`, `tmp/phase8-t13-after.log`, commit `9e0a953`. |

Migration 033 chạy trên MySQL 8.0.46 test. Hạ schema về trước 033, chạy up → up → down → down → up, đối chiếu sau mỗi bước bằng `information_schema`. Cột `VARCHAR(36)` nullable dùng `utf8mb4_unicode_ci`, có chỉ mục `ix_KhachThue_maChuTroTao` và FK đến `ChuTro.maChuTro`. Sau khi thêm một hồ sơ test có chủ tạo, down trả thông báo chặn và giữ cột, chỉ mục, FK và giá trị. Seed `data2.md` đo được **20 khách, 0 được tự gán, 2 khách chưa có hợp đồng và NULL** trước/sau chuỗi migration. Chế độ demo reset dùng kịch bản riêng. Đối chiếu mã kịch bản cho thấy 24 khách được tạo cùng hợp đồng, nên dự kiến 0 khách nháp NULL khi seed hoàn tất. Chưa chạy kịch bản reset trong Phase 8. [Thao tác migration cho người vận hành](docs/migrations-to-apply.md#033--chủ-trọ-tạo-hồ-sơ-khách)

### Tier 2 · Đọc, đo cọc và manifest

- **T2.1 · D66.** Mock truy vấn đọc từ 0/2 sang 2/2. HTTP trên bản vá lọc danh sách và chi tiết căn/khách ở cả hai mount, trả 404 chung, cắt quan hệ hợp đồng do người khác quản lý. Hash cấu trúc JSON công khai của chủ đúng quyền giống nhau trước và sau (`eaeb627d…bd94`). Các khóa hash mật khẩu và mốc phiên bị loại khỏi chi tiết theo DTO tối thiểu, nên không đưa vào phép so hash. Vi phạm được lọc từ T1.1. Nhật ký `tmp/phase8-t21-before.log`, `tmp/phase8-owned-read-before.log` và `tmp/phase8-tier2-verified.log`. Commit `8da19fd`.
- **T2.2 · D65.** Hai xác nhận, hai hủy và một cặp xác nhận/hủy chạy đồng thời trên ba cọc đúng quyền. Mỗi nhóm trả 200/200, giữ một bản ghi cọc, không thêm `KhoanThu` hay `GiaoDichHoanCoc`. Lượt tập trung ghi cặp hỗn hợp kết thúc `DA_HOAN`. Sau hủy, gọi xác nhận hợp lệ vẫn cho về `DA_NHAN` dù đã hoàn đủ **2.500.000 đồng**. Đối chiếu mã cho thấy đọc kiểm quyền và đọc cọc trước update, không có khóa hàng tường minh hoặc transaction chung. Đã ghi lỗi tiền đầu [known-issues.md](docs/known-issues.md). D65 chỉ đo, commit test `6a37233`.
- **T2.3 · D67.** Manifest từ 3/4 sang 4/4. Bổ sung POST đơn giá và hai GET chỉ số bị thiếu. Khớp 180 khai báo với ma trận, trong đó 103 route ghi có loại `owner`, `self`, `public` hoặc `global` và được test đối chiếu với guard/quy tắc đã duyệt. Trên bản sao ma trận, đổi POST đơn giá sang `global` hoặc bỏ loại đều làm test thất bại đúng dòng. `tmp/phase8-t23-before.log`, `tmp/phase8-t23-after.log` và `tmp/phase8-manifest-*.log`, commit `d4b6910`. [Ma trận quyền](docs/AUTHZ_MATRIX.md)

### Kiểm thử nghiệm thu Phase 8

Một lượt nghiệm thu đầy đủ cho mỗi bộ. Integration chạy trên MySQL 8.0.46 riêng, chỉ dùng `phongtro_test` và các biến môi trường fixture đã duyệt. Backend unit chạy trực tiếp trong thư mục dự án với preload chặn kết nối MySQL. Dấu vân tay uploads unit trước/sau khớp.

| Bộ | Baseline Phase 7 | Phase 8 | Nhật ký cục bộ |
|---|---|---|---|
| Integration MySQL | 152/162 đạt, 10 lỗi | **160/170 đạt**, 8 ca mới đều đạt, cùng 10 tên lỗi trên 65 file. | `tmp/phase8-integration-release.log` |
| Backend unit | 319/325 đạt, 6 lỗi | **328/333 đạt**, 8 ca mới đều đạt, manifest cũ chuyển sang đạt, 5 lỗi cũ. | `tmp/phase8-unit-release.log` |
| Frontend | 206/207 đạt, 0 lỗi, 1 bỏ qua | **206/207 đạt**, UI-1a vẫn bỏ qua. | `tmp/phase8-frontend-release.log` |
| Frontend build | Đạt | **Đạt**. | `tmp/phase8-build-release.log` |

So bằng tên lỗi và bất biến với các log release Phase 7. Không có lỗi mới. Fixture `move-out-settlement.integration.test.js` vẫn ghi `incidentBranches=2` như baseline trong cùng file. Lượt toàn bộ lặp lại đúng hash DTO của D66, số 2 hồ sơ NULL chưa có hợp đồng ở seed test và quan sát cọc D65.

### Lệnh Docker trong Phase 8

Tài nguyên riêng gồm `qlpt-demo-selftest-phase8-mysql`, `qlpt-demo-selftest-phase8-runner`, `qlpt-demo-selftest-phase8-data` và `qlpt-demo-selftest-phase8-net`. Mọi tài nguyên mang nhãn `qlpt.scope=qlpt-demo-selftest-phase8`. DB không publish cổng host. Runner chia sẻ namespace với DB và `approvedTestTarget()` giữ nguyên.

| Lệnh | Đối tượng và tác động |
|---|---|
| `docker ps -a --filter "name=^/<tên>$" --format '{{.Names}}'`, `docker volume ls --filter "name=^<volume>$" --format '{{.Name}}'`, `docker network ls --filter "name=^<mạng>$" --format '{{.Name}}'` | Dò tên chính xác trước khi dựng hoặc khi chuẩn bị mỗi lượt chạy. |
| `docker volume create --label qlpt.scope=qlpt-demo-selftest-phase8 qlpt-demo-selftest-phase8-data`, `docker network create --label qlpt.scope=qlpt-demo-selftest-phase8 qlpt-demo-selftest-phase8-net` | Tạo volume và mạng riêng. |
| `docker run -d --rm --name qlpt-demo-selftest-phase8-mysql --label … --network qlpt-demo-selftest-phase8-net --mount type=volume,source=qlpt-demo-selftest-phase8-data,target=/var/lib/mysql --env MYSQL_ALLOW_EMPTY_PASSWORD mysql:8.0.46 --port=3307 --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci` | Dựng DB test. Sau khi tiếp tục, DB container vắng mặt nên dựng lại cùng tên sau khi xác nhận nhãn volume/mạng cũ. |
| `docker exec qlpt-demo-selftest-phase8-mysql mysqladmin ping -h 127.0.0.1 -P 3307 --silent` | Dò sẵn sàng trong DB test. |
| `docker ps --filter "name=^/qlpt-demo-selftest-phase8-mysql$" --filter 'label=qlpt.scope=qlpt-demo-selftest-phase8' --format '{{.Names}}'` | Xác nhận đúng scope DB trước runner. Lần tiếp tục đầu tiên phát hiện container không còn chạy và dừng trước khi chạy test. |
| `docker run --rm --name qlpt-demo-selftest-phase8-runner --label … --network container:qlpt-demo-selftest-phase8-mysql --mount … --env-file phong-tro-backend/test.env.template … --entrypoint sh phongtro-backend -c …` | Mount chỉ đọc bản sao A1 hoặc repo, chép các mục test vào runner và chạy trên `phongtro_test`. Lượt tập trung lọc `room-owner`, `phase8-authorization`, `phase8-` hoặc `phase8-owned-read`. Lượt nghiệm thu chạy toàn bộ. |
| `docker ps -a`, `docker volume ls`, `docker network ls` với nhãn `qlpt.scope=qlpt-demo-selftest-phase8` | Đối chiếu tài nguyên test trong quá trình khôi phục. |
| `docker volume inspect --format '{{json .Labels}}' <volume>`, `docker network inspect --format '{{json .Labels}}' <mạng>` | Kiểm nhãn chính xác bằng JSON trước khi dựng lại hoặc dọn. |
| `docker stop qlpt-demo-selftest-phase8-mysql`, `docker volume rm qlpt-demo-selftest-phase8-data`, `docker network rm qlpt-demo-selftest-phase8-net` | Dừng container MySQL test tự xóa và gỡ volume/mạng đúng tên sau khi runner kết thúc, đã kiểm nhãn từng đối tượng. |
| `docker ps -a`, `docker volume ls`, `docker network ls` với nhãn `qlpt.scope=qlpt-demo-selftest-phase8` | Sau dọn không còn đối tượng mang nhãn Phase 8. Các thao tác Docker chỉ dùng môi trường test trong bảng. |

### Quyết định kỹ thuật và điểm cần xác nhận

- Bản ghi không có hợp đồng và chủ tạo NULL giữ nguyên dữ liệu. Chính sách giữ cách tạo hợp đồng hiện tại với dữ liệu legacy chưa gán, đồng thời ngăn gắn hồ sơ nháp đã có chủ tạo của người khác. Nếu cần siết bước gắn hợp đồng cho hồ sơ cũ NULL, cần chốt quy trình xác minh và quyền quản trị riêng.
- D66 dùng cùng quy tắc cho danh sách và chi tiết. Chủ tạo nhìn thấy hồ sơ nháp của mình. Khi khách có nhiều hợp đồng, mỗi chủ thấy các hợp đồng trong phạm vi của họ. Metadata chủ tạo nằm nội bộ, thông tin xác thực và mốc phiên được bỏ khỏi DTO.
- Cần chốt chuyển trạng thái cọc sau hoàn và cách sửa số liệu cọc nếu phát hiện trạng thái đã lệch. Kết quả trên đây dùng fixture, chưa đo dữ liệu DEV.
## Phase 9 — Sửa cọc legacy và đóng băng bản phát hành

Nhánh `feat/phase-9-release` từ `621a5ff`. D65 chuyển từ đo ở Phase 8 sang xử lý theo D68. D68–D72 và giới hạn bản chốt nằm ở [CODEX_TASK.md](CODEX_TASK.md). Diễn giải D70 theo mục B là rà, đo và giữ riêng các đường ghi khác ngoài cọc để chủ hệ thống quyết định sau. D71 là phase cuối.

### A · Cọc legacy

- A1 lưu bảng trạng thái cũ từ mã nguồn, đối chiếu trạng thái mới và hướng dẫn đọc báo cáo tại [deposit-lifecycle.md](docs/deposit-lifecycle.md). Trạng thái chờ nhận thật trong DB là `CHUA_NHAN`.
- A2 chạy test đỏ trước khi sửa. Xác nhận và hoàn cọc đủ xong, lần xác nhận lại cho **HTTP 200, `DA_NHAN`, tổng hoàn 2.500.000 đồng**. Test đòi 409 và giữ trạng thái đã hoàn nên thất bại. Chứng cứ `tmp/phase9-a2-before.log`, test commit `dc5a639`.
- A3–A4 sau sửa cùng kịch bản cho **HTTP 409 `INVALID_DEPOSIT_STATE`, `DA_HOAN`, tổng hoàn 2.500.000 đồng**, không ghi thêm khoản thu/hoàn. Các thao tác đọc trạng thái sau khi khóa cọc, kiểm quyền và ghi audit cùng transaction. Tạo cọc khóa hợp đồng và dựa vào unique đã có. Thành công giữ DTO và quan hệ `hopDong`. Hai xác nhận hoặc hai hủy đồng thời cho một 200 và một 409. Cặp hỗn hợp đang chờ có thể hoàn sau khi xác nhận đã thắng, hoặc từ chối hủy trước và giữ đã nhận. Khi cọc đã nhận, xác nhận lại bị chặn và hủy hợp lệ vẫn hoàn. Test ép ghi audit lỗi xác nhận rollback trên MySQL, chủ trọ ngoài phạm vi trả 404 chung, khách thuê 403. Quyết toán theo biên bản giữ đường ghi và khóa chống trùng hiện có. Mã sửa trong `54fcb88`. [Test D68](phong-tro-backend/tests/phase9-deposit-lifecycle.integration.test.js)
- A5 [SELECT D69](docs/deposit-consistency-report.sql) bắt đúng 4 fixture lệch trong 7 ca. Seed test gốc trả 0 dòng. Giao dịch hoàn tổng hợp theo cọc, mức chuẩn lấy từ biên bản mới hoặc tiền cọc trừ khấu trừ. Lượt tập trung đầu ghi nhận bất biến lệch do fixture giữ thay đổi mô phỏng sau phép đo. Test bản chốt hoàn tác các thay đổi đó và đạt bất biến sau khi kiểm đếm. Không thêm migration 034. `ce5cde4`. [Kiểm đếm D69](phong-tro-backend/tests/phase9-deposit-report.integration.test.js)

### B · Rà cuối các đường ghi tiền

Đối chiếu **17 khai báo, 20 đường dẫn nếu tính bí danh**. Còn **2 đường mức Cao** ngoài cọc, đã tái hiện bằng fixture đúng quyền. PUT hợp đồng legacy đóng/mở lại trả 200, lúc đóng có 0 biên bản, phòng `DANG_THUE` và cọc `DA_NHAN`. POST phiếu thu legacy trả 201 với hợp đồng đã thanh lý hoặc kỳ đã khóa, mỗi fixture ghi phiếu nháp còn nợ 100.000 đồng. Chỉ ghi nhận hai ca quan sát này theo D70. [Bảng khóa, trạng thái và transaction](docs/legacy-money-paths.md) · [Test quan sát](phong-tro-backend/tests/phase9-legacy-money-observation.integration.test.js)

### C · Hồ sơ bản phát hành

- [Ghi chú phát hành](docs/release-notes.md) tổng hợp nhóm thay đổi, migration, cấu hình và hạn chế.
- [Checklist nâng cấp](docs/upgrade-checklist.md) có bước chuẩn bị backup, chạy migration, build, kiểm `/ready`, năm kiểm tra nhanh và phương án khôi phục.
- [Hướng dẫn bảo vệ](docs/defense-guide.md) có dàn ý, kịch bản 13 phút, phương án dự phòng và 20 câu hỏi dẫn tới bằng chứng.
- [Tổng kết cải tiến](docs/system-improvements-summary.md) cập nhật D1–D72. [Các lỗi đã biết](docs/known-issues.md) ghi D70 và tình trạng D68 đã sửa.

Kiểm liên kết nội bộ, mốc dòng và tiêu đề neo trong tám tài liệu, đủ D1–D72 và 9 cặp up/down 025–033. Kiểm bảng 17 route, thứ tự và dẫn chứng của 20 câu hỏi, tính liền mạch của lịch demo 13 phút. Mã tài khoản, mã kịch bản và số trên slide đối chiếu với `demo-scenarios.md`. Số Phase 3A đối chiếu thêm với assertion báo cáo ở `phase3a-supplier-costs.integration.test.js`. Kiểm cú pháp 8 khối PowerShell của checklist và hướng dẫn migration bằng parser. Chưa thực thi checklist trên hệ đang chạy.

### Kiểm thử nghiệm thu Phase 9

Lượt chẩn đoán toàn bộ đầu tiên bị dừng sau khi phát hiện bản vá thiếu import `Op` dùng cho danh sách cọc, và fixture FR-043/044 bắt đầu với cọc đã nhận rồi lại gọi xác nhận. Khôi phục import, đổi fixture về nguồn hợp lệ `CHUA_NHAN` và kiểm chính xác bước chuyển sang `DA_NHAN`. Hai lượt tập trung `authz-owner-regression` và KT-04 đạt 3/3 và 9/9. Lượt unit nghiệm thu chạy lại trực tiếp trên mã backend đã chỉnh. Frontend giữ nguyên mã giữa hai lần kiểm backend. Nhật ký chẩn đoán được giữ riêng ở `tmp/phase9-integration-diagnostic.log` và `tmp/phase9-unit-diagnostic.log`.

Lượt nghiệm thu đầy đủ dùng mã đã sửa. Integration chạy trên MySQL 8.0.46 cô lập. Unit chạy trực tiếp với preload chặn MySQL. Dấu vân tay uploads trước/sau unit giống nhau.

| Bộ | Baseline Phase 8 | Phase 9 | Nhật ký cục bộ |
|---|---|---|---|
| Integration MySQL | 160/170 đạt, 10 lỗi | **167/177 đạt**, 7 ca mới đạt và cùng 10 tên lỗi, đủ 68 file. | `tmp/phase9-integration-release.log` |
| Backend unit | 328/333 đạt, 5 lỗi | **328/333 đạt**, cùng 5 tên lỗi. | `tmp/phase9-unit-release.log` |
| Frontend | 206/207 đạt, 0 lỗi, 1 bỏ qua | **206/207 đạt**, ca UI-1a vẫn bỏ qua. | `tmp/phase9-frontend-release.log` |
| Frontend build | Đạt | **Đạt**. | `tmp/phase9-build-release.log` |

So danh sách tên lỗi và kết quả bất biến với nhật ký release Phase 8. Không có lỗi mới. `incidentBranches=2` vẫn xuất hiện riêng ở fixture `move-out-settlement.integration.test.js`, giống baseline. KT-06, ca quyết toán có khấu trừ hoặc hoàn một phần, ca rollback và báo cáo Phase 3A đều đạt. Trong lượt đầy đủ, hai xác nhận và hai hủy đều cho 200/409. Cặp trên cọc đã nhận cho xác nhận 409, hủy 200 và cuối `DA_HOAN`.

### Lệnh Docker trong Phase 9

Tài nguyên riêng gồm `qlpt-demo-selftest-phase9-mysql`, `qlpt-demo-selftest-phase9-runner`, `qlpt-demo-selftest-phase9-data` và `qlpt-demo-selftest-phase9-net`. Tất cả dùng nhãn `qlpt.scope=qlpt-demo-selftest-phase9`. DB không publish cổng host. Runner chia sẻ namespace DB và giữ nguyên `approvedTestTarget()`.

| Lệnh | Đối tượng và tác động |
|---|---|
| `docker ps -a --filter "name=^/<tên>$" --format '{{.Names}}'`, `docker volume ls --filter "name=^<volume>$" --format '{{.Name}}'`, `docker network ls --filter "name=^<mạng>$" --format '{{.Name}}'` | Dò đúng tên trước khi tạo hoặc chạy lại runner. |
| `docker volume create --label qlpt.scope=qlpt-demo-selftest-phase9 qlpt-demo-selftest-phase9-data`, `docker network create --label qlpt.scope=qlpt-demo-selftest-phase9 qlpt-demo-selftest-phase9-net` | Tạo volume và mạng riêng để kiểm thử. |
| `docker run -d --rm --name qlpt-demo-selftest-phase9-mysql --label … --network qlpt-demo-selftest-phase9-net --mount type=volume,source=qlpt-demo-selftest-phase9-data,target=/var/lib/mysql --env MYSQL_ALLOW_EMPTY_PASSWORD mysql:8.0.46 --port=3307 --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci` | Khởi động DB test cô lập. |
| `docker exec qlpt-demo-selftest-phase9-mysql mysqladmin ping -h 127.0.0.1 -P 3307 --silent` | Dò DB test sẵn sàng. |
| `docker ps --filter "name=^/qlpt-demo-selftest-phase9-mysql$" --filter 'label=qlpt.scope=qlpt-demo-selftest-phase9' --format '{{.Names}}'` | Kiểm đúng tên/nhãn trước mỗi lượt runner và trước dọn. |
| `docker run --rm --name qlpt-demo-selftest-phase9-runner --label … --network container:qlpt-demo-selftest-phase9-mysql --mount … --env-file phong-tro-backend/test.env.template … --entrypoint sh phongtro-backend -c …` | Mount repo chỉ đọc, chép mã vào runner, dùng `phongtro_test` để chạy `node scripts/run-test-suite.js integration`. Các bộ lọc tập trung là `phase9-deposit-lifecycle`, `phase9-`, `authz-owner-regression` và `kt04-tenant-deposit`. Lượt nghiệm thu chạy đủ file. |
| `docker ps --filter "name=^/qlpt-demo-selftest-phase9-runner$" --filter 'label=qlpt.scope=qlpt-demo-selftest-phase9' --format '{{.Names}}'`, rồi `docker stop qlpt-demo-selftest-phase9-runner` | Sau khi xác nhận nhãn, chỉ dừng runner của lượt chẩn đoán để sửa lỗi và chạy nghiệm thu từ đầu. DB test được giữ cho lượt sau. |
| `docker volume inspect --format '{{json .Labels}}' <volume>`, `docker network inspect --format '{{json .Labels}}' <mạng>` | Đọc nhãn volume và mạng đúng tên trước dọn. |
| `docker stop qlpt-demo-selftest-phase9-mysql`, `docker volume rm qlpt-demo-selftest-phase9-data`, `docker network rm qlpt-demo-selftest-phase9-net` | Dừng MySQL test đã bật tự xóa container, gỡ đúng volume và mạng test sau khi runner kết thúc. |
| `docker ps -a`, `docker volume ls`, `docker network ls` với bộ lọc `label=qlpt.scope=qlpt-demo-selftest-phase9` | Xác nhận không còn container, volume hoặc mạng mang nhãn Phase 9. |

### Quyết định kỹ thuật và điểm cần xác nhận

- Hai trạng thái cuối của API cọc legacy là `DA_HOAN` và `DA_KHAU_TRU_TOAN_BO`. Mã lưu `CHUA_NHAN` tương ứng với cách gọi chờ xác nhận trong yêu cầu. Bản vá dùng chung audit hiện có và giữ đường ghi tổng hoàn trực tiếp, vì cọc legacy có thể chưa có biên bản để lập giao dịch hoàn riêng.
- Cần chốt cách xử lý dữ liệu cọc cũ bị lệch và quy tắc nếu cọc đã được xử lý qua legacy trước khi bắt đầu quyết toán. Chỉ có bằng chứng fixture, chưa đo DEV.
- Cần quyết định có giữ PUT trạng thái pháp lý trực tiếp và lập phiếu lịch sử tại kỳ khóa hay loại khỏi các đường legacy. D70 chỉ ghi nhận, không thay đổi hai đường này.
- Quyền gắn hợp đồng cho hồ sơ chưa có chủ tạo NULL, đóng băng căn trên phiếu D37, chia tiền thừa nhiều phiếu, hoàn tự động, KT03 và D19 còn theo các quyết định đã ghi. Đây là bản chốt Phase 9.
