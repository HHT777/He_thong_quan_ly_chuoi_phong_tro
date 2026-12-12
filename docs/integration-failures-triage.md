# Phân loại 66 lỗi integration trước Phase 2

Nguồn là baseline MySQL 8.0.46 từ snapshot `567b4b1` với 47/113 test đạt. Các nhóm phản ánh lỗi đầu tiên quan sát được. Ca lỗi tại đăng nhập cần chạy lại vì các assertion phía sau chưa được thực thi.

## Phiếu fixture chưa gửi (2)

Dùng phiếu định kỳ đã gửi khi kiểm tra thu tiền hoặc xác nhận. Giữ nguyên điều kiện bảo vệ trong nghiệp vụ.

- FR-073/079/164 owning landlord can confirm evidence and discount own bill (`tests/authz-owner-regression.integration.test.js:41:1`)
- PHASE 1 AUTHZ: Landlord A cannot read or modify Landlord B finance/contract resources (`tests/authz-phase1.integration.test.js:55:1`)

## Kỳ và ngày của fixture (7)

Đối chiếu mốc thời gian trong báo lỗi. Dùng ngày Việt Nam tương đối cho API nhận yêu cầu hoặc mô phỏng mốc cố định khi test service tính tiền. Tái hiện lại ca OCR để phân biệt điều kiện ngày với cấu hình OCR.

- FR-151 enabled automatic schedule creates one July draft and disabled schedule does not run (`tests/billing-lifecycle.integration.test.js:261:1`)
- FR-166 detail is read-only and limited to owner and proposing tenant (`tests/co-tenant-detail.integration.test.js:9:1`)
- FR-183 creates the initial meter reading atomically with the contract (`tests/contract-lifecycle-transfer.integration.test.js:66:1`)
- UC-28 co-tenant proposal validates, deduplicates and admits only after approval (`tests/focused-business-branches.integration.test.js:23:1`)
- KT-07 tenant image-only OCR signed scope oldest period replacement race and owner regression (`tests/kt07-meter-submission.integration.test.js:27:1`)
- KT-08A every owner meter route rejects cross-building access without DB audit or upload effects; own flow and evidence survive TTL (`tests/kt08a-meter-ownership.integration.test.js:49:1`)
- KT-08A real multipart uses session storage, rejects MIME and oversized files, isolates concurrent names and preserves owner OCR manual fallback (`tests/kt08a-upload-http.integration.test.js:39:1`)

## Payload, phản hồi hoặc số bảng đã đổi (9)

Đối chiếu phiên bản API hiện hành. Sửa fixture và assertion nếu kỳ vọng cũ. Giữ lại ca kiểm thử nếu có dấu hiệu sai nghiệp vụ.

- FR-166 approval rejects each missing identity field and succeeds when complete (`tests/co-tenant-detail.integration.test.js:47:1`)
- FR-042 contract creation is recorded and history respects tenant ownership (`tests/contract-lifecycle-transfer.integration.test.js:16:1`)
- FR-108 rejects renewal approval unless the contract is SAP_HET_HAN (`tests/contract-lifecycle-transfer.integration.test.js:44:1`)
- FR-036 new tenant and contract commit together; landlord adds one co-tenant within capacity (`tests/contract-tenant-flow.integration.test.js:8:1`)
- UC-15 move-out rejects incomplete input, settles once, and preserves lifecycle state (`tests/focused-business-branches.integration.test.js:77:1`)
- KT-02 only owner reset to password 1 restricts tenant access until changed (`tests/kt02-password-session.integration.test.js:5:1`)
- KT11 HTTP owner scope masked PII duplicates capacity races review decision lifecycle and optional notice (`tests/kt11-co-tenant-proposal.integration.test.js:46:1`)
- KT12 HTTP incident scope private multipart edit cancel race migration and owner regression (`tests/kt12-tenant-incidents.integration.test.js:44:1`)
- schema contract: every table and foreign-key string pair uses utf8mb4_unicode_ci (`tests/schema-collation.integration.test.js:5:1`)

## Tài khoản fixture dùng chung (46)

Seed lại cùng schema test được duyệt trước từng file. Mỗi file có tiến trình backend, tiến trình test và thư mục upload riêng. KT02 có thể đổi mật khẩu chủ trọ của fixture mà không làm hỏng file kế tiếp.

- KT-03 contracts and violations are scoped to the tenant and landlord; expiring is landlord-only (`tests/kt03-contract-read.integration.test.js:16:1`)
- KT-04 tenant deposit ownership, ledger states, child FKs, whitelist and owner regression (`tests/kt04-tenant-deposit.integration.test.js:26:1`)
- KT09 scoped renewal packages race legacy rejection revalidation and shared-request regression (`tests/kt09-renewal-request.integration.test.js:21:1`)
- KT10 scoped move-out dates duplicates race mutual renewal conflicts decisions revoke notices and no liquidation (`tests/kt10-move-out-request.integration.test.js:20:1`)
- FR-023/193 management validation, soft cancellation and building guards (`tests/management-integrity.integration.test.js:6:1`)
- FR-038 management filters bills by building and protects linked assets (`tests/management-integrity.integration.test.js:26:1`)
- FR-193 deactivation guards each occupied room state and allows an all-empty building (`tests/management-integrity.integration.test.js:41:1`)
- FR-038 asset deletion blocks a settlement deduction link (`tests/management-integrity.integration.test.js:57:1`)
- FR-065/183 history API returns four persisted reading types (`tests/meter-reading-types.integration.test.js:6:1`)
- UC-09/UC-10 real API flow: OCR preview, submit, ownership, confirm and idempotency (`tests/meter-reading.integration.test.js:27:1`)
- FR-109 approval schedules move-out and due cron is locked/idempotent (`tests/move-out-request-lifecycle.integration.test.js:24:1`)
- FR-186 landlord revokes approval, tenant is forbidden, and rollback is atomic (`tests/move-out-request-lifecycle.integration.test.js:72:1`)
- BR-45 requires a reason for early approval and blocks revoke after liquidation (`tests/move-out-request-lifecycle.integration.test.js:115:1`)
- FR-187/188 Vietnam business day controls settlement, meter month and refund at UTC month boundary (`tests/move-out-settlement.integration.test.js:68:1`)
- FR-096/187/188 settlement context, detailed deductions, debt offset and partial refund (`tests/move-out-settlement.integration.test.js:104:1`)
- FR-189 zero/negative settlement is idempotent and post-liquidation debt remains collectible (`tests/move-out-settlement.integration.test.js:194:1`)
- FR-190 settlement rolls back all lifecycle state after a mid-transaction failure (`tests/move-out-settlement.integration.test.js:253:1`)
- FR-195 transfer then move-out in the same month uses the transferred-room reading (`tests/move-out-settlement.integration.test.js:272:1`)
- UC-13/14/16/15 request approval and move-out settlement (`tests/move-out.integration.test.js:7:1`)
- UC-02..07 real lifecycle: account, building, room, tenant, deposit and contract (`tests/mvp-lifecycle.integration.test.js:5:1`)
- UC-26 contract race allows only one active rental (`tests/mvp-lifecycle.integration.test.js:29:1`)
- FR-159 reservation expiry race creates exactly one event-key notification (`tests/notification-integrity.integration.test.js:15:1`)
- FR-159 contract expiry race uses the event key and emits one notification per recipient (`tests/notification-integrity.integration.test.js:29:1`)
- FR-159 broadcast retry with the same maBroadcast returns sent=0 and skipped=N (`tests/notification-integrity.integration.test.js:39:1`)
- FR-159 only the owning landlord receives reservation, contract and broadcast notifications (`tests/notification-ownership.integration.test.js:11:1`)
- FR-065 landlord OCR preview, manual fallback, monotonic reading, audit and RBAC (`tests/ocr-landlord.integration.test.js:13:1`)
- UC-08/17/18/19/25 operations flow and ownership (`tests/operations.integration.test.js:10:1`)
- FIX-05 PAY-01 through PAY-21 evidence, authorization, races, rollback and cancellation on MySQL (`tests/payment-evidence.integration.test.js:42:1`)
- FIX-05 PAY-22/23 selected debt collections preserve partial success and the third bill (`tests/payment-evidence.integration.test.js:162:1`)
- FIX-06 TEN-PAY-12–18 tenant reads pending, confirmed and cancelled amounts after owner actions (`tests/payment-evidence.integration.test.js:192:1`)
- FR-167 reservation changes TRONG to DA_GIU and rejects a non-empty room (`tests/reservation-lifecycle.integration.test.js:11:1`)
- FR-168 reservation extension records its history (`tests/reservation-lifecycle.integration.test.js:18:1`)
- FR-169 cancellation returns agreed refund and records non-refundable income (`tests/reservation-lifecycle.integration.test.js:25:1`)
- FR-168 expiry only notifies once and keeps room and hold DA_GIU (`tests/reservation-lifecycle.integration.test.js:32:1`)
- FR-170 valid hold converts to contract and room becomes DANG_THUE (`tests/reservation-lifecycle.integration.test.js:41:1`)
- FR-167 concurrent reservations have one winner and one conflict (`tests/reservation-lifecycle.integration.test.js:48:1`)
- FR-167 reservation route is landlord-only (`tests/reservation-lifecycle.integration.test.js:54:1`)
- FR-167 reservation creation writes exactly one audit row (`tests/reservation-lifecycle.integration.test.js:62:1`)
- FR-168/169 protected history and quote reads have validation and no writes (`tests/reservation-read.integration.test.js:17:1`)
- FR-169 stale refund quote rolls back and concurrent cancellation has one winner (`tests/reservation-read.integration.test.js:49:1`)
- FR-024/026 owner sees only owned rooms and opaque 404 for foreign building or room (`tests/room-owner.integration.test.js:8:1`)
- FR-200 lists only public settings and rejects tenant or unauthenticated access (`tests/system-config-screen.integration.test.js:7:1`)
- FR-200 every setting validates, applies without restart, resets and audits exactly once (`tests/system-config-screen.integration.test.js:32:1`)
- UI-2a insights scopes two landlords, partitions bills, reconciles six cashflow months and enforces roles (`tests/zz-dashboard-insights.integration.test.js:13:1`)
- BE-1 dashboard summary partitions real rooms and periodic bills by landlord (`tests/zz-dashboard-summary.integration.test.js:13:1`)
- FR-173 overdue list and debt match dashboard across Vietnam day boundary and owners (`tests/zz-overdue-sync.integration.test.js:11:1`)

## Thông báo và snapshot cần xác minh riêng (2)

Chạy từng file trên seed sạch và kiểm tra khóa sự kiện, đích đã xác minh và dữ liệu thay đổi trong lúc chụp snapshot.

- KT13 HTTP recipient scope pagination unread read-all and read idempotency preserve foreign data (`tests/kt13-notifications.integration.test.js:36:1`)
- KT13 HTTP legacy whitelist private content verified targets and expired JWT (`tests/kt13-notifications.integration.test.js:64:1`)

## Baseline sau khi cô lập từng file

Chạy toàn bộ commit `3ac07b1` trên MySQL 8.0.46. Các file xác thực, trả phòng và hợp đồng chạy độc lập với thao tác đổi mật khẩu của KT02. Lượt kiểm thử tập trung trước code Phase 2 đạt 9/10 ca. KT10 còn thất bại vì duyệt gia hạn có thể đi qua khi đã có yêu cầu trả phòng xung đột.

| Nhóm còn lỗi ở lượt này | Ca và nguyên nhân đầu tiên quan sát được |
|---|---|
| Phiếu định kỳ | FR-073/079/164 và PHASE 1 AUTHZ cố xác nhận hoặc ghi thu khi phiếu còn nháp. |
| Lịch lập phiếu | FR-151 mong cấu hình lập phiếu tháng 7 được bật sau bước thiết lập. |
| Hồ sơ người ở cùng | FR-166 (2 ca), FR-036, UC-28 và KT11 gặp ngày vào, payload hoặc thứ tự xác thực khác kỳ vọng cũ. |
| Xác thực và đọc hợp đồng | KT02 gặp JWT chủ trọ cũ vẫn hợp lệ sau khi đổi mật khẩu. KT03 gặp DTO chi tiết hợp đồng thiếu thông tin căn. |
| Gia hạn | KT09 ban đầu dùng trạng thái sai cho bước duyệt. Sau sửa fixture, API hiện vẫn từ chối gói đã chọn nếu ngày kết thúc hợp đồng đổi sau khi gửi yêu cầu. KT10 phát hiện vấn đề hai yêu cầu xung đột. |
| OCR và chỉ số | KT07 và hai ca KT08A thiếu URL OCR giả lập tương ứng trong môi trường chạy. UC-09/10 và UC-08/17/18/19/25 gặp 409 ở bước đầu về chỉ số. |
| Thông báo | FR-159 kiểm tra khóa sự kiện nội bộ trên DTO. KT13 so sánh toàn bộ lỗi nên vướng `correlationId` ngẫu nhiên và fixture đã dùng loại TEST cho thông báo sự cố. Sau khi sửa fixture, ca về mã lỗi vẫn thấy 404 legacy của chủ trọ trả `INTERNAL_ERROR`. |
| Sự cố | KT12 dùng số bảng cố định từ trước migration. Sau khi sửa fixture, endpoint legacy `POST /api/su-co` vẫn trả 400 vì controller truyền đối tượng tùy chọn vào tham số tệp của `mutate`. Giữ lại lỗi nghiệp vụ cho luồng sự cố. |
| Cấu hình | Hai ca FR-200 dùng số khóa cũ và giả định payload cấu hình đều là số. |

Ngoài kết quả test, runner còn đối chiếu bất biến dữ liệu sau từng file. Một số file có bất biến cũ như `incidentBranches` dù mọi test của file đạt. So sánh chúng riêng với số lượng test.

## Phase 5A

Baseline 133/152 đạt và 19 ca lỗi. Phân loại theo lỗi đầu tiên quan sát được.

| Ca | Nguyên nhân quan sát được | Xử lý |
|---|---|---|
| FR-073/079/164 xác nhận thu | Phiếu fixture còn nháp, nhận BILL_NOT_SENT. | Gửi phiếu qua API. |
| Phase 1 quyền tài chính khác chủ trọ | Phiếu fixture còn nháp, ghi thu nhận BILL_NOT_SENT. | Gửi phiếu qua API. |
| FR-151 lập phiếu tự động | Cron gọi trong tiến trình test thấy due=false sau khi đổi cấu hình ở tiến trình API có cache riêng. | Cần xác minh vòng đời cache của fixture. |
| FR-166 xem đề xuất | Ngày vào của hồ sơ fixture đã qua, nhận INVALID_CO_TENANT_DATE trước bước kiểm quyền. | Cần cập nhật fixture ngày và kiểm lại kỳ vọng quyền. |
| FR-166 duyệt hồ sơ thiếu trường | Hồ sơ ban đầu dùng cùng ngày vào đã qua. | Cần cập nhật fixture ngày. |
| FR-036 thêm người ở cùng | Payload kiểu cũ nhận INVALID_CO_TENANT_PAYLOAD. | Cần đối chiếu hợp đồng API thêm người. |
| UC-28 đề xuất người ở cùng | Ngày bắt đầu ở cố định đã qua. | Cần cập nhật fixture ngày. |
| KT-03 hợp đồng và vi phạm | Response thiếu đối tượng chứa ten_can mà assertion truy cập. | Backlog KT03. |
| KT-07 ảnh chỉ số | Test thiếu OCR_BASE_URL trỏ tới stub 18087. | Cần chạy với stub của ca để kiểm tiếp. |
| KT-08A quyền chủ trọ | Test thiếu OCR_BASE_URL trỏ tới stub 18088. | Cần chạy với stub của ca để kiểm tiếp. |
| KT-08A multipart | Test thiếu OCR_BASE_URL trỏ tới stub 18089. | Cần chạy với stub của ca để kiểm tiếp. |
| KT09 gia hạn | Fixture yêu cầu duyệt gói bị trả INVALID_RENEWAL_PACKAGE. | Cần đối chiếu gói fixture với gói 6 hoặc 12 tháng. |
| KT11 đề xuất người ở | Ca quyền cần 403 nhưng kiểm payload trả 400. Response ẩn theo thiết kế test. | Cần kiểm fixture với payload hợp lệ. |
| KT12 sự cố và multipart | Ca tạo báo sự cố mong 201 nhưng nhận 400. Response ẩn theo thiết kế test. | Cần kiểm fixture của tệp và nội dung yêu cầu. |
| UC-09/10 OCR | API xem OCR trả 409 trên kỳ chỉ số fixture. | Cần xác minh điều kiện kỳ và dữ liệu đầu vào. |
| FR-159 quyền thông báo | Trang kết quả thiếu khóa sự kiện fixture mong đợi. | Cần đối chiếu kỳ hạn và phân trang thông báo. |
| UC-08/17/18/19/25 vận hành | Yêu cầu đầu trong luồng cũ nhận 409. | Cần đối chiếu seed với điều kiện nghiệp vụ. |
| FR-200 danh mục công khai | Fixture cố định 14 mục, danh mục có 16 mục. | Đối chiếu toàn bộ tập khóa với catalog và giữ ca chống lộ cấu hình. |
| FR-200 ghi cấu hình | Fixture dùng số cho boolean và thiếu đầu vào danh sách căn. | Fixture dùng giá trị theo kiểu và căn chủ trọ sở hữu. |

## Kết quả Phase 5B

Lượt cuối đạt 141/153 trên 61 file. Bảy ca cũ chuyển sang đạt sau khi cập nhật fixture hoặc môi trường chạy. Mười hai ca còn lỗi đều có trong baseline.

| Đã đạt | Thay đổi |
|---|---|
| FR-073/079/164 và Phase 1 quyền tài chính khác chủ trọ | Phát hành phiếu trước khi xác nhận hoặc ghi thu. Fixture trả phòng truyền mã hợp đồng và ngày Việt Nam theo định dạng API. |
| FR-151 lập phiếu tự động | Xóa cache cấu hình trong tiến trình test sau khi API đổi lịch, trước khi gọi service cron. |
| KT-07 ảnh chỉ số và KT-08A multipart | Runner truyền địa chỉ stub OCR loopback của từng file. |
| Hai ca FR-200 | Đối chiếu tập khóa với catalog, tạo dữ liệu theo kiểu boolean và mảng ID căn có quyền. |

KT-08A quyền chủ trọ cũng đã kết nối stub riêng. Ca này đi đến assertion so sánh lỗi 404, nhận `RESOURCE_NOT_FOUND` ở một nhánh và `ACTIVE_CONTRACT_NOT_FOUND` ở nhánh đối chiếu. Kỳ vọng kiểm quyền giữ nguyên để xác nhận chính sách phản hồi ở đợt sau. Mười một ca còn lại giữ nguyên phân loại trong bảng trên. Bất biến `incidentBranches=2` ở file quyết toán cũ tiếp tục xuất hiện như Phase 5A.
