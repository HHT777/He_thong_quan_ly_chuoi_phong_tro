# Tiến độ nâng cấp hệ thống

## Phase 0 — Chuẩn bị

- Trạng thái: hoàn tất rà soát và ghi baseline, chờ duyệt để bắt đầu Phase 1.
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

- Trạng thái: đang thực hiện trên `feat/phase-1-payment-lifecycle` từ `feat/phase-0-baseline`. Người dùng đã duyệt Phase 0 và chốt D9–D11.
- Chuẩn bị: cập nhật `CODEX_TASK.md`, lập `docs/baseline-failures.md` và tiếp tục dùng `writeAuditLog()`.
- MySQL test: container riêng `qlpt-phase1-mysql-test`, image `mysql:8.0.46`, mạng `none`, không công bố cổng. Container runner dùng chung namespace mạng của MySQL test, kết nối `127.0.0.1:3307` tới schema `phongtro_test`, với mã nguồn mount chỉ đọc. Runner giữ schema test sau lần chạy để kiểm tra migration.
- Lần chạy integration đầu đã seed được schema và API `/ready` trả 200. Hai file KT12/KT13 tham chiếu helper kiểm tra đích DB không còn tồn tại. Hook KT13 làm hỏng cả suite vì runner dùng chung tiến trình. Đã đổi về `approvedTestTarget()` và tách tiến trình theo file, vẫn chạy tuần tự. File test cũ còn giữ kết nối được cho phép thoát sau khi hoàn thành các test và hook. Đây là sửa hạ tầng cần thiết để đo baseline thực tế.
