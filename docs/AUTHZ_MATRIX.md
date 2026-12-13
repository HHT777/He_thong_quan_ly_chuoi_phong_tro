# Ma trận quyền sở hữu API — mốc Giai đoạn 1

Nguồn route là `src/app.js` và `src/routes/*.routes.js`. Manifest kiểm 180 khai báo, gồm 103 đường ghi. `management.routes.js` được mount thêm bí danh `/api`. Loại phạm vi của mỗi đường ghi được kiểm tự động theo D67.

Mô hình: nhiều Chủ trọ độc lập; `CanTro.maChuTro` là gốc sở hữu. Phòng → căn; hợp đồng → phòng → căn; phiếu/cọc/thu/điều chỉnh/biên bản → hợp đồng → phòng → căn. ID người khác và ID không tồn tại cùng trả `404 RESOURCE_NOT_FOUND`; sai vai trò trả 403. Tài nguyên chưa ánh xạ bị chặn theo mặc định bằng `OWNERSHIP_RESOURCE_UNMAPPED`. Kiểm tra phân quyền nằm ở `ownership.service.js`/`propertyAccess.service.js` và được gọi trong service/controller tương ứng.

Cột **Phạm vi ghi** dùng `owner` cho đối tượng do chủ trọ quản lý, `self` cho người gọi, `public` cho điểm vào công khai có cơ chế xác thực riêng nếu cần, và `global` cho cấu hình/danh mục dùng chung. Các đường hỗn hợp xử lý sự cố hoặc người ở cùng dùng loại `owner` cho nhánh chủ trọ và kiểm người gọi ở nhánh khách thuê.

## Giai đoạn 1 — đã vá và có test chéo Chủ trọ

Đường dẫn dưới đây là đường dẫn đã mount; `:id` luôn là mã nội bộ, không phải tên phòng. Mọi route ghi trong bảng được test bằng đối tượng A/B và ID không tồn tại; test so sánh phản hồi và snapshot DB trước/sau. Chi tiết: `tests/authz-phase1.integration.test.js`. Các route danh sách/đọc liên quan được kiểm riêng trong cùng test.

| Nhóm/FR | Route ghi/đọc nhạy cảm | Số route manifest | Kiểm tra sở hữu | Test |
| --- | --- | ---: | --- | --- |
| Hợp đồng FR-035/041 | `POST /api/hop-dong`, `GET/PUT /api/hop-dong/:id`, `POST /api/hop-dong/:id/transfers` | 4 | Hợp đồng/phòng nguồn và phòng đích thuộc A | `authz-phase1.integration.test.js`, nhóm `contract` |
| Cọc FR-043/044 | `POST /api/dat-coc`, `POST /api/dat-coc/:id/confirm`, `POST /api/dat-coc/:id/cancel` | 3 | Cọc → hợp đồng thuộc A | cùng test, `deposit` |
| Phiếu thu FR-144 | `POST /api/khoan-phai-thu`, `POST /api/v1/bills/preview`, `POST /api/v1/bills/generate` | 3 | Mọi hợp đồng đầu vào thuộc A; trộn A+B từ chối toàn bộ | cùng test, `bill` |
| Thanh toán FR-073/079 | `POST /api/khoan-phai-thu/payment/create`, `POST /api/khoan-phai-thu/payment/:id/confirm`, `GET /api/khoan-phai-thu/payment/stats`, `POST /api/v1/bills/:id/mark-paid`, `POST /api/v1/bills/mark-all-paid`, `POST /api/v1/payments/:id/cancel` | 6 | Lần thu/phiếu/căn thuộc A; stats giới hạn theo A | cùng test, `payment` |
| Điều chỉnh FR-164/175 | `POST /api/v1/discounts`, `POST /api/v1/bills/:id/adjustments`, `POST/PATCH /api/v1/billing-adjustments[/:id]`, `POST /api/v1/billing-adjustments/:id/toggle` | 5 | Phiếu/định nghĩa điều chỉnh → hợp đồng thuộc A | cùng test, `adjustment` |
| Tài khoản khách FR-002/007 | `POST /api/v1/accounts`, `PATCH /api/v1/accounts/:id/status`, `POST /api/v1/accounts/reset-password` | 3 | Khách/tài khoản gắn khách thuộc A | cùng test, `account` |
| Quyết toán FR-096/187 | `GET /api/v1/move-outs/:contractId/context`, `POST /api/v1/move-outs/:contractId/settle` | 1 ghi + 1 đọc | Hợp đồng thuộc A, kiểm tra trong transaction của settle | cùng test, `settlement` |
| Hoàn cọc FR-188 | `POST /api/v1/move-outs/:id/deposit-refunds` | 1 | Biên bản → hợp đồng thuộc A, trước lookup idempotency | cùng test, `refund` |

26 route manifest = 25 dòng bảng kiểm tra chéo trực tiếp + 1 route stats tổng hợp. Hai phép thử khách A truy cập hợp đồng/phiếu khách B cũng nằm trong test. Nhóm route đọc/list bổ sung gồm `GET /api/hop-dong`, `GET /api/dat-coc[/:id]`, `GET /api/khoan-phai-thu[/:id]`, `GET /api/khoan-phai-thu/payment/list|:id`, `GET /api/v1/billing-adjustments[?contractId]`, `GET /api/v1/move-outs/:contractId/context`. Chỉ các route ghi ở bảng và các route đọc vừa nêu mới được xác nhận bởi test này; không suy rộng sang route khác.

## Giai đoạn 2 — chưa khai báo/kiểm chứng đầy đủ quyền sở hữu

Danh sách còn lại theo khai báo route, ghi rõ phương thức; route bí danh `management` có cả `/api/management` và `/api`. Các route này cần test A/B trước khi đánh dấu an toàn:

| Tệp | Route còn chờ rà soát (path tương đối mount) | Rủi ro chính |
| --- | --- | --- |
| `phong.routes.js` | `POST /`, `PUT/DELETE /:id` | Phòng/căn của B; `GET /` và `GET /:id` đã vá BE-1 FR-024/026 |
| `management.routes.js` | `GET/POST /can-tro`, `GET/PUT/DELETE /can-tro/:id`; `GET/POST /khach-thue`, `GET/PUT/DELETE /khach-thue/:id`; `GET/POST /thu-chi`, `PUT/DELETE /thu-chi/:id` | Căn, khách, thu chi của B; alias mount kép |
| `mvp.routes.js` | `GET/POST /reservations`, `GET /reservations/:id/extension-history`, `GET /reservations/:id/cancellation-quote`, `PATCH /reservations/:id/extend`, `POST /reservations/:id/cancel`; `GET/POST /assets`, `PUT/DELETE /assets/:id` | Giữ phòng, tài sản của B; producer cron thông báo quá hạn đã vá riêng ở FR-159 |
| `mvp.routes.js` | `POST /requests`, `GET /requests`, `PATCH /requests/:id`, `POST /requests/:id/revoke`; `POST /incidents` từ khách; `GET /co-tenant-proposals/:id`, `POST/GET /co-tenants`, `PATCH /co-tenants/:id` | Yêu cầu và người ở cùng chéo chủ/khách; sự cố Chủ trọ đã được khoanh phạm vi ở G2, báo sự cố từ khách còn P2-2; `GET /move-outs` đã vá G1 |
| `mvp.routes.js` | `GET/POST /contracts/:id/violations`; `GET /notifications`, `PATCH /notifications/:id/read` | Vi phạm/thông báo; cashflow, `GET /debt` và broadcast đã vá phạm vi chủ sở hữu |
| `meterReading.routes.js` | `GET /meter-readings`, `GET/PATCH/DELETE /meter-readings/:readingId`, `POST /meter-readings/:readingId/confirmations|correction-requests`, `POST /meter-readings/manual`, `POST /meter-readings/ocr-previews|ocr-submit`, `GET /private-files/:id` | Chỉ số/ảnh/file của B; đường dẫn file riêng tư |

## Giai đoạn 3 — route nền tảng/khách, chưa có ma trận A/B toàn diện

| Tệp | Route còn chờ rà soát | Ghi chú |
| --- | --- | --- |
| `auth.routes.js` | `POST /login`, `POST /password-reset-requests`, `POST /register-khach-thue`, `GET /profile` | Public/self; yêu cầu đặt lại mật khẩu kiểm tra SĐT và trạng thái tài khoản |
| `tenant.routes.js` | `GET /thong-bao`, `POST /su-co` | Chỉ chủ thể đăng nhập |
| `hopDong.routes.js` | `GET /expiring`, `GET /:id/history`, `POST /:id/renew` | List đã vá G1; lịch sử/renew khóa cần test riêng |
| `datCoc.routes.js` | `PUT /:id` | List/detail đã vá G1; update có guard qua `getDatCocById` nhưng chưa có test A/B riêng |
| `khoanPhaiThu.routes.js` | `GET /khach-thue/:khachThueId` | KT-05: JWT tenant / căn thuộc Chủ trọ; cùng khách ở hai Chủ trọ được kiểm tách phạm vi |
| `meterReading.routes.js` | `GET /me/meter-reading-context`, `POST /me/meter-reading-ocr-previews`, `POST /me/meter-readings` | Khách tự phục vụ |
| `mvp.routes.js` | `PATCH /account/password`; `GET/PUT /system-config[/:key]`, `GET/POST /incident-categories`; `POST /jobs/debt-lifecycle|close-overdue-debt|remind-due-bills|billing`; `GET/POST /notifications` được liệt kê ở Giai đoạn 2 | Global/system/self, phải quyết định phạm vi vận hành nhiều Chủ trọ |

Giai đoạn 2/3 là tồn đọng, **không** được coi là đã an toàn chỉ vì có RBAC vai trò. Lý do hoãn: SRS giai đoạn đầu vận hành một Chủ trọ; phải mở lại toàn bộ phần P2 **trước khi bật nhiều Chủ trọ**. Khi triển khai, bổ sung từng route vào test manifest theo chủ sở hữu thực tế và phép thử phủ định. Các bảng nhóm phía trên là ghi chú lịch sử; bảng kiểm kê dưới đây là trạng thái mới nhất và có ưu tiên khi hai chỗ khác nhau.

## Kiểm kê route-theo-route (120 khai báo, không nhân đôi bí danh mount)

`G1` = đã vá/kiểm chứng ở lượt authz; `P2-2`/`P2-3` = tồn đọng Giai đoạn 2/3, cần test A/B trước nhiều Chủ trọ; `N/A` = không áp dụng kiểm tra sở hữu đối tượng (nêu lý do). Đường dẫn tương đối với mount trong `app.js`: `management.routes.js` có hai mount `/api/management` và `/api`. Mỗi dòng là một khai báo `router.METHOD(path)`; bảng được đối chiếu bằng `authz-route-manifest.test.js`. `G1` không có nghĩa mọi tổ hợp dữ liệu đã có phép thử phủ định *riêng*; trạng thái bằng chứng chi tiết ở bảng kế tiếp.

| Tệp | Method | Path | Phân loại / commit hoặc lý do | Phạm vi ghi |
| --- | --- | --- | --- | --- |
| auth.routes.js | POST | /login | N/A: xác thực public, chưa có đối tượng sở hữu | public |
| auth.routes.js | POST | /password-reset-requests | N/A: public; chỉ tạo yêu cầu cho tài khoản khách hoạt động | public |
| auth.routes.js | POST | /register-khach-thue | P2-3: đăng ký/quan hệ chủ | public |
| auth.routes.js | GET | /profile | P2-3: self profile | — |
| datCoc.routes.js | POST | / | G1 `3745649` | owner |
| datCoc.routes.js | GET | / | G1 `3745649` | — |
| datCoc.routes.js | GET | /:id | G1 `3745649` | — |
| datCoc.routes.js | PUT | /:id | P2-3: cập nhật cọc chưa có test riêng | owner |
| datCoc.routes.js | POST | /:id/confirm | G1 `3745649` | owner |
| datCoc.routes.js | POST | /:id/cancel | G1 `3745649` | owner |
| hopDong.routes.js | POST | / | G1 `60c7962` | owner |
| hopDong.routes.js | GET | / | G1 `60c7962` | — |
| hopDong.routes.js | GET | /expiring | KT-03: chỉ CHU_TRO; lọc căn sở hữu, Khách thuê 403; `kt03-contract-read.integration.test.js` | — |
| hopDong.routes.js | GET | /:id/history | P2-3: lịch sử đã có guard, thiếu test A/B riêng | — |
| hopDong.routes.js | GET | /:id/print | G1 FR-184: Chủ trọ sở hữu căn; Khách 403; A/B 404; `contract-print.integration.test.js` | — |
| hopDong.routes.js | POST | /:id/transfers | G1 `60c7962` | owner |
| hopDong.routes.js | GET | /:id | G1 `60c7962` | — |
| hopDong.routes.js | PUT | /:id | G1 `60c7962` | owner |
| hopDong.routes.js | POST | /:id/renew | N/A: luôn 409, gia hạn trực tiếp bị khóa | owner |
| khoanPhaiThu.routes.js | POST | / | G1 `3bf4ae6` | owner |
| khoanPhaiThu.routes.js | GET | / | G1 `3bf4ae6`; KT-05: JWT tenant, ẩn nháp trước phân trang, whitelist tenant | — |
| khoanPhaiThu.routes.js | GET | /list/overdue | BE-1c FR-173: lọc SQL theo kỳ đến hạn, phạm vi Chủ trọ/Khách; test A/B | — |
| khoanPhaiThu.routes.js | GET | /:id | G1 `3bf4ae6`; KT-05: tenant whitelist; nháp, khác khách và không tồn tại cùng 404 | — |
| khoanPhaiThu.routes.js | GET | /khach-thue/:khachThueId | KT-05: assertOwned tenant và căn sở hữu của Chủ trọ; tenant ẩn nháp/kỳ tương lai, whitelist | — |
| khoanPhaiThu.routes.js | POST | /payment/create | G1 `2223786` | owner |
| khoanPhaiThu.routes.js | GET | /payment/list | G1 `2223786`; KT-05: JWT tenant và parent không nháp trước phân trang, whitelist | — |
| khoanPhaiThu.routes.js | GET | /payment/stats | G1 `2223786` | — |
| khoanPhaiThu.routes.js | POST | /payment/:id/confirm | G1 `2223786` | owner |
| khoanPhaiThu.routes.js | GET | /payment/:id | G1 `2223786`; KT-05: tenant parent nháp trả 404, whitelist | — |
| management.routes.js | GET | /can-tro | P2-2: danh sách căn | — |
| management.routes.js | POST | /can-tro | P2-2: tạo căn | owner |
| management.routes.js | GET | /can-tro/:id | P2-2: chi tiết căn | — |
| management.routes.js | PUT | /can-tro/:id | P2-2: sửa căn | owner |
| management.routes.js | DELETE | /can-tro/:id | P2-2: xóa căn | owner |
| management.routes.js | GET | /khach-thue | P2-2: danh sách khách | — |
| management.routes.js | POST | /khach-thue | P2-2: tạo khách | owner |
| management.routes.js | GET | /khach-thue/:id | P2-2: chi tiết khách | — |
| management.routes.js | PUT | /khach-thue/:id | P2-2: sửa khách | owner |
| management.routes.js | DELETE | /khach-thue/:id | P2-2: xóa khách | owner |
| management.routes.js | GET | /thu-chi | FIX-04: các căn sở hữu, kèm khoản Toàn chuỗi khi chỉ có một Chủ trọ. | — |
| management.routes.js | POST | /thu-chi | FIX-04: kiểm sở hữu căn hoặc cấu hình một Chủ trọ khi ghi Toàn chuỗi. Khóa tạo tùy chọn gắn người gửi và nội dung. | owner |
| management.routes.js | PUT | /thu-chi/:id | FIX-03/04: kiểm sở hữu khoản cũ và căn mới, khóa khoản sự cố/đã hủy. Toàn chuỗi chỉ khi có một Chủ trọ. | owner |
| management.routes.js | DELETE | /thu-chi/:id | FIX-03/04: kiểm sở hữu, chặn khoản gắn sự cố hoặc đã hủy, xóa mềm kèm lý do. Toàn chuỗi chỉ khi có một Chủ trọ. | owner |
| meterReading.routes.js | GET | /me/meter-reading-context | KT-07: KHACH_THUE; JWT contract/room, oldest eligible period, M+1 bill locks including draft; no deadline fiction | — |
| meterReading.routes.js | POST | /me/meter-reading-ocr-previews | KT-07: KHACH_THUE; reject client scope, signed recognized OCR bound actor/tenant/contract/room/period/value | self |
| meterReading.routes.js | POST | /meter-readings/ocr-previews | KT-08A: CHU_TRO; buffer multipart then assert owned room before disk/OCR/token; service rechecks room; cleanup retains referenced evidence | owner |
| meterReading.routes.js | POST | /me/meter-readings | KT-07: KHACH_THUE image-only; reject manual value, token/period/scope checks, contract lock serializes submissions; owner routes unchanged | self |
| meterReading.routes.js | POST | /meter-readings/ocr-submit | KT-08A: CHU_TRO controller guard; signed room ownership preflight and inside transaction, manual OCR fallback unchanged | owner |
| meterReading.routes.js | POST | /meter-replacements | UC-10: CHU_TRO; assertOwned room in transaction; one replacement per room/period; block if following bill exists | owner |
| meterReading.routes.js | GET | /meter-replacements | UC-10: CHU_TRO; assertOwned building before listing replacement records | — |
| meterReading.routes.js | GET | /meter-replacements/:id/images/:kind | UC-10: CHU_TRO; assertOwned replacement room before sending private image | — |
| meterReading.routes.js | GET | /meter-readings | KT-08A: owner building scope always applied; foreign/missing buildingId or roomId filter 404; tenant KT-07 scope unchanged | — |
| meterReading.routes.js | GET | /meter-readings/:readingId | KT-08A: owner assertOwned meterReading; foreign/missing opaque 404; tenant KT-07 scope unchanged | — |
| meterReading.routes.js | GET | /meter-readings/:readingId/history | Lịch sử trong phạm vi bản ghi chỉ số | — |
| meterReading.routes.js | GET | /meter-readings/:readingId/water | Tiền nước trong phạm vi bản ghi chỉ số | — |
| meterReading.routes.js | POST | /utility-rates | Chủ trọ của căn và phòng | owner |
| meterReading.routes.js | PATCH | /meter-readings/:readingId | KT-08A: CHU_TRO + assertOwned meterReading before writes and in transaction | owner |
| meterReading.routes.js | DELETE | /meter-readings/:readingId | KT-08A: CHU_TRO + assertOwned meterReading before soft-delete and in transaction | owner |
| meterReading.routes.js | POST | /meter-readings/:readingId/confirmations | KT-08A: CHU_TRO + assertOwned meterReading before confirmation and in transaction | owner |
| meterReading.routes.js | POST | /meter-readings/:readingId/correction-requests | KT-08A: owner assertOwned; own request retains existing schema-not-supported 409, no new feature | owner |
| meterReading.routes.js | POST | /meter-readings/manual | KT-08A: CHU_TRO; active tenant contract and room must be owned, before create and in transaction | owner |
| meterReading.routes.js | GET | /private-files/:id | KT-08A: JWT; owner assertOwned meterReading before evidence path/file; tenant KT-07 scope unchanged | — |
| mvp.routes.js | PATCH | /account/password | P2-3: tự đổi mật khẩu | self |
| mvp.routes.js | POST | /accounts | G1 `5041074` | owner |
| mvp.routes.js | PATCH | /accounts/:id/status | G1 `5041074` | owner |
| mvp.routes.js | POST | /accounts/reset-password | G1 `5041074` | owner |
| mvp.routes.js | GET | /reservations | FINAL QA: lọc danh sách theo căn sở hữu | — |
| mvp.routes.js | POST | /reservations | FINAL QA: quyền phòng trong transaction | owner |
| mvp.routes.js | GET | /reservations/:id/extension-history | FINAL QA: quyền hồ sơ giữ phòng, GUID phiên bản hợp lệ | — |
| mvp.routes.js | GET | /reservations/:id/cancellation-quote | FINAL QA: quyền hồ sơ giữ phòng, GUID phiên bản hợp lệ | — |
| mvp.routes.js | PATCH | /reservations/:id/extend | FINAL QA: quyền hồ sơ trước khi gia hạn | owner |
| mvp.routes.js | POST | /reservations/:id/cancel | FINAL QA: quyền hồ sơ trước khi hủy | owner |
| mvp.routes.js | GET | /system-config | FR-200: Chủ trọ xem danh mục 13 khóa số và múi giờ; P2-3: cấu hình toàn hệ thống cần quyết định phạm vi nhiều Chủ trọ | — |
| mvp.routes.js | PUT | /system-config/:key | FR-200: Chủ trọ sửa khóa thuộc danh mục, kiểm miền và audit; P2-3: cần quyết định phạm vi nhiều Chủ trọ | global |
| mvp.routes.js | POST | /system-config/:key/reset | FR-200: Chủ trọ khôi phục mặc định một khóa cấu hình toàn hệ thống; P2-3 vẫn cần quyết định khi có nhiều Chủ trọ | global |
| mvp.routes.js | GET | /incident-categories | P2-3: danh mục chung | — |
| mvp.routes.js | POST | /incident-categories | P2-3: danh mục chung | global |
| mvp.routes.js | GET | /contracts/:id/violations | KT-03: CHU_TRO/KHACH_THUE đọc hợp đồng thuộc mình; khác chủ/ID thiếu cùng 404 `RESOURCE_NOT_FOUND`; `kt03-contract-read.integration.test.js` | — |
| mvp.routes.js | POST | /contracts/:id/violations | KT-03: chỉ CHU_TRO sở hữu hợp đồng; khác chủ/ID thiếu 404 `RESOURCE_NOT_FOUND`, Khách thuê 403; `kt03-contract-read.integration.test.js` | owner |
| mvp.routes.js | POST | /discounts | G1 `71ee3fe` | owner |
| mvp.routes.js | POST | /bills/:id/adjustments | G1 `71ee3fe` | owner |
| mvp.routes.js | GET | /billing-adjustments | G1 `71ee3fe` | — |
| mvp.routes.js | POST | /billing-adjustments | G1 `71ee3fe` | owner |
| mvp.routes.js | PATCH | /billing-adjustments/:id | G1 `71ee3fe` | owner |
| mvp.routes.js | POST | /billing-adjustments/:id/toggle | G1 `71ee3fe` | owner |
| mvp.routes.js | POST | /bills/preview | G1 `3bf4ae6` | owner |
| mvp.routes.js | GET | /bills/summary | G1: chỉ tổng hợp phiếu trên căn sở hữu | — |
| mvp.routes.js | POST | /bills/send-preview | G1: kiểm tra sở hữu từng phiếu trước khi xem người nhận | owner |
| mvp.routes.js | POST | /bills/send | G1: kiểm tra sở hữu từng phiếu trong transaction | owner |
| mvp.routes.js | GET | /bills/schedule | G1: chỉ Chủ trọ; lịch chung toàn chuỗi | — |
| mvp.routes.js | PUT | /bills/schedule | G1: kiểm tra căn sở hữu và audit trong transaction | global |
| mvp.routes.js | POST | /bills/generate | G1 `3bf4ae6` | owner |
| mvp.routes.js | GET | /debt | G1 `aa0acf6`; KT-05: tenant whitelist, loại nháp/kỳ tương lai, giữ loại nợ | — |
| mvp.routes.js | GET | /dashboard/summary | BE-1 FR-024/144: Chủ trọ; tổng hợp phòng và phiếu DINH_KY chỉ trong căn sở hữu | — |
| mvp.routes.js | GET | /dashboard/insights | UI-2a FR-132/158: chỉ Chủ trọ; mọi bộ đếm và báo cáo theo căn sở hữu, buildingId khác chủ/không tồn tại trả 404; chỉ đọc | — |
| mvp.routes.js | POST | /bills/:id/mark-paid | G1 `2223786` | owner |
| mvp.routes.js | POST | /bills/mark-all-paid | G1 `2223786` | owner |
| mvp.routes.js | POST | /payments/:id/cancel | G1 `2223786` | owner |
| mvp.routes.js | POST | /payments/:id/reject | Chủ trọ sở hữu giao dịch chờ xác nhận. | owner |
| mvp.routes.js | POST | /payments/:id/replace | Chủ trọ sở hữu giao dịch đã hủy và phiếu gốc. | owner |
| mvp.routes.js | POST | /payments/:id/surplus/resolve | Chủ trọ sở hữu giao dịch nguồn và phiếu đích nếu bù. Phiếu đích thuộc cùng khách thuê. | owner |
| mvp.routes.js | GET | /payments/reconciliation | Chủ trọ chỉ đọc phiếu và giao dịch trong các căn thuộc phạm vi quản lý. | — |
| mvp.routes.js | POST | /jobs/debt-lifecycle | FINAL QA: chỉ xử lý phiếu thuộc căn của Chủ trọ gọi HTTP | owner |
| mvp.routes.js | POST | /jobs/close-overdue-debt | FINAL QA: chỉ xử lý phiếu thuộc căn của Chủ trọ gọi HTTP | owner |
| mvp.routes.js | POST | /jobs/remind-due-bills | FINAL QA: chỉ xử lý phiếu thuộc căn của Chủ trọ gọi HTTP | owner |
| mvp.routes.js | POST | /jobs/billing | P2-3: job toàn hệ thống | owner |
| mvp.routes.js | GET | /assets | FINAL QA: danh sách giới hạn qua phòng và căn sở hữu | — |
| mvp.routes.js | POST | /assets | FINAL QA: quyền phòng trước khi tạo | owner |
| mvp.routes.js | PUT | /assets/:id | FINAL QA: quyền tài sản và phòng đích trong transaction | owner |
| mvp.routes.js | DELETE | /assets/:id | FINAL QA: quyền tài sản trong transaction và giữ ràng buộc liên kết | owner |
| mvp.routes.js | GET | /me/renewal-context | KT-09: KHACH_THUE; contracts from JWT only, read-only server eligibility and calendar packages; no client scope | — |
| mvp.routes.js | POST | /requests | KT-09/KT-10: KHACH_THUE; assert owned contract; server package/date; contract lock, duplicate and bidirectional renewal/move-out conflicts; proposal unchanged | self |
| mvp.routes.js | GET | /me/move-out-context | KT-10 UC-14: KHACH_THUE JWT contracts only; server Vietnam day/minimum notice and eligibility; no client scope; whitelist | — |
| mvp.routes.js | GET | /requests | KT-09: JWT tenant scope or landlord owned building/room scope for all request types; tenant whitelist | — |
| mvp.routes.js | PATCH | /requests/:id | KT-09: CHU_TRO assertOwned request before state/write; foreign/missing RESOURCE_NOT_FOUND; revalidate renewal and legacy package | owner |
| mvp.routes.js | POST | /requests/:id/revoke | KT-10: CHU_TRO assertOwned request in transaction before reads/writes; foreign/missing RESOURCE_NOT_FOUND; no tenant revoke | owner |
| mvp.routes.js | GET | /move-outs | G1 `282d06b` | — |
| mvp.routes.js | GET | /me/billing-summary | KT-05 UC-12: KHACH_THUE only; JWT tenant scope, published periodic bills only; safe response whitelist, cash/deposit offsets distinct; no client scope IDs | — |
| mvp.routes.js | POST | /me/bills/:id/evidence | FIX-05 UC-12, JWT khách đứng tên hợp đồng của phiếu, phiếu định kỳ đã gửi và còn số phải trả, khóa gửi lặp theo tài khoản | self |
| mvp.routes.js | GET | /payments/:id/evidence | FIX-05 UC-11/12, quyền qua giao dịch → phiếu → hợp đồng → phòng → căn đối với Chủ trọ, hợp đồng và phiếu hiển thị của chính Khách thuê | — |
| mvp.routes.js | GET | /me/contracts/:contractId/deposit | KT-04 FR-049: chỉ KHACH_THUE; assertOwned(contract), FK khách/phòng/căn và cọc/biên bản/khấu trừ/hoàn cùng hợp đồng; response whitelist chỉ đọc; khác khách/ID thiếu cùng 404 RESOURCE_NOT_FOUND, sai vai trò 403 | — |
| mvp.routes.js | POST | /move-outs/:contractId/settle | G1 `481a9e9` | owner |
| mvp.routes.js | GET | /move-outs/:contractId/context | G1 `481a9e9` | — |
| mvp.routes.js | POST | /move-outs/:id/deposit-refunds | G1 `354b895` | owner |
| mvp.routes.js | POST | /incidents | FIX-01/02: chỉ Khách thuê gửi theo contractId hiện hành đúng JWT; Chủ trọ nhận 403. Khóa gửi theo tài khoản, cảnh báo mô tả trùng trong phòng chỉ trả ID của báo cáo do chính Khách gửi. Tạo báo cáo, audit và thông báo trong một transaction. | self |
| mvp.routes.js | GET | /incidents | KT-12: tenant chỉ reporter JWT, DTO whitelist kể cả sau hết hợp đồng; owner theo căn, ẩn DA_HUY mặc định, status=DA_HUY chỉ mở lịch sử hủy đúng căn. | — |
| mvp.routes.js | PATCH | /incidents/:id | KT-12: tenant assertOwned + hợp đồng hiện hành + CHO_TIEP_NHAN dưới khóa, whitelist; owner giữ scope và tiền, cấm mở lại DA_HUY. | owner |
| mvp.routes.js | DELETE | /incidents/:id | KT-12: tenant hủy DA_HUY khi còn hợp đồng và CHO_TIEP_NHAN; owner soft-delete cũ; foreign/missing404. | owner |
| mvp.routes.js | GET | /me/incident-context | KT-12: KHACH_THUE, hợp đồng/ngày hiện hành theo JWT, danh mục active/enum/policy ảnh server; owner403. | — |
| mvp.routes.js | GET | /incidents/:id | KT-12: owner sở hữu căn hoặc đúng reporter tenant, không phụ thuộc hợp đồng còn hiệu lực để xem; DTO tenant không tiền/staff. | — |
| mvp.routes.js | GET | /incidents/:id/image | KT-12: owner sở hữu căn hoặc đúng reporter, ảnh dưới upload context incidents; foreign/missing404, không public URL. | — |
| mvp.routes.js | DELETE | /incidents/:id/previous | G2 FR-192: Chủ trọ sở hữu sự cố mới; 404 nếu không tồn tại/khác chủ, 403 sai vai trò | owner |
| mvp.routes.js | GET | /co-tenant-proposals/:id | KT-11: assertOwned request; tenant own proposal masked; owner own building full detail; foreign/missing RESOURCE_NOT_FOUND | — |
| mvp.routes.js | GET | /me/co-tenant-context | KT-11: KHACH_THUE current JWT contracts, server capacity, own masked proposals/members; no client scope | — |
| mvp.routes.js | POST | /co-tenants | KT-11: KHACH_THUE current owned contract; contract/room locks, normalized duplicate and capacity guards; atomic proposal/audit, optional notice after commit | owner |
| mvp.routes.js | GET | /co-tenants | KT-11: landlord owned buildings; tenant current contracts only; whitelist and masked documents | — |
| mvp.routes.js | GET | /co-tenants/:id | KT-11: CHU_TRO assertOwned coTenant; full detail only within own building; foreign/missing RESOURCE_NOT_FOUND | — |
| mvp.routes.js | PATCH | /co-tenants/:id | KT-11: CHU_TRO assertOwned before writes/audit; validated departure; masked response | owner |
| mvp.routes.js | GET | /notifications | KT-13 FR-159/162: JWT hai vai trò; principal-only, whitelist, phân trang tối đa100 | — |
| mvp.routes.js | GET | /notifications/unread-count | KT-13 FR-162: số chưa đọc chỉ của principal JWT | — |
| mvp.routes.js | PATCH | /notifications/read-all | KT-13 FR-162: chỉ cập nhật thông báo chưa đọc của principal | self |
| mvp.routes.js | PATCH | /notifications/read | KT-13 FR-162: ID thiếu trả404 RESOURCE_NOT_FOUND cùng cấu trúc | self |
| mvp.routes.js | PATCH | /notifications/:id/read | KT-13 FR-162: assertOwned notification + recipient predicate; idempotent; cross/missing404 | self |
| mvp.routes.js | DELETE | /notifications/:id | FR-162: chỉ Chủ trọ ẩn thông báo của mình; assertOwned và recipient predicate; giữ khóa sự kiện | self |
| mvp.routes.js | POST | /notifications/broadcast | G1 `1bb2fc7`: chỉ khách trong căn của chủ | owner |
| mvp.routes.js | GET | /reports/cashflow | G3 FR-194: tổng hợp chỉ căn sở hữu; buildingId lạ/khác chủ 404 | — |
| mvp.routes.js | GET | /reports/cashflow.xlsx | G3 FR-194: xuất cùng dữ liệu cashflow của căn sở hữu; chỉ Chủ trọ | — |
| phong.routes.js | POST | / | P2-2: tạo phòng | owner |
| phong.routes.js | GET | / | BE-1 FR-024: chỉ phòng thuộc căn của Chủ trọ; lọc căn khác/không tồn tại 404 | — |
| phong.routes.js | GET | /:id | BE-1 FR-026: phòng khác chủ/không tồn tại 404 | — |
| phong.routes.js | PUT | /:id | P2-2: sửa phòng | owner |
| phong.routes.js | DELETE | /:id | P2-2: xóa phòng | owner |
| tenant.routes.js | GET | /thong-bao | KT-13 FR-162: legacy dùng chung list principal-only, whitelist/phân trang | — |
| tenant.routes.js | POST | /su-co | KT-12: KHACH_THUE, legacy aliases qua cùng tenantIncident.mutate; reject roomId/URL/finance, kiểm contractId hiện hành JWT; owner403. | self |

## Rà producer thông báo (FR-159)

`notification.service.createIdempotent` chỉ INSERT, khóa DB `UNIQUE(maTaiKhoan,khoaSuKien)` là tầng chống trùng. Bảng này kiểm tra **người nhận** chứ không thay đổi nội dung/sự kiện. Các producer dùng `khoaSuKien` sẵn có; không backfill thông báo cũ.

| Producer | Người nhận hiện tại | Có thể gửi nhầm Chủ trọ khác? | Xử lý |
| --- | --- | --- | --- |
| `reservation.service.notifyExpired` | Chủ trọ sở hữu `DatGiuPhong.maPhong → PhongTro.maCan → CanTro.maChuTro` | Trước vá: **có** (mọi Chủ trọ hoạt động) | Đã sửa FR-159 `1bb2fc7`; test hai chủ, chạy hai lần, mutation đỏ |
| `cron.jobs.updateContractStates` | Khách hợp đồng và Chủ trọ sở hữu phòng hợp đồng | Trước vá: **có** (Chủ trọ đầu tiên) | Đã sửa FR-159 `1bb2fc7`; mutation đỏ |
| `mvp.routes.js` broadcast | Chỉ tài khoản khách có hợp đồng tại căn của Chủ trọ gửi; explicit recipient ngoài phạm vi bị 404 toàn bộ | Trước vá: gửi khách toàn hệ thống, **có rò dữ liệu chéo chủ** | Đã sửa FR-159 `1bb2fc7`; mutation đỏ |
| `billingCron.service` phát hành phiếu | Khách của hợp đồng phiếu | Không thấy đường gửi Chủ trọ khác | Giữ nguyên; cần test P2 nếu khách có nhiều chủ |
| `debtLifecycle.service` nhắc/chốt nợ | Khách của hợp đồng phiếu | Không thấy | Giữ nguyên; `actorId` cron toàn cục là rủi ro audit P2, không phải người nhận thông báo |
| `hopDong.service` tạo hợp đồng | Khách đứng tên hợp đồng | Không thấy | Giữ nguyên |
| `thanhToan.service` ghi nhận thu | Khách của phiếu | Không thấy | Giữ nguyên |
| `paymentConfirmation.service` xác nhận minh chứng | Khách của phiếu | Không thấy | Giữ nguyên |
| `roomTransfer.service` chuyển phòng | Khách của hợp đồng chuyển | Không thấy | Giữ nguyên |
| `moveOutRequest.service` rút duyệt / đến ngày trả | Khách gắn yêu cầu | Không gửi Chủ trọ khác | Giữ nguyên; FR-186 yêu cầu thông báo Chủ trọ lúc đến ngày trả, cần đối chiếu riêng P2 |
| `moveOut.service` thanh lý | Khách của hợp đồng | Không thấy | Giữ nguyên |
| `incident.service` kết thúc sự cố | Tài khoản người báo | Không thấy | Giữ nguyên |
| `mvp.routes.js` duyệt/từ chối yêu cầu | Khách gắn yêu cầu | Không thấy | Giữ nguyên |

Test `notification-ownership.integration.test.js` tạo hai Chủ trọ có cùng `soPhong` ở hai căn, xác minh mỗi Chủ trọ chỉ thấy khóa sự kiện của mình ở `GET /notifications`, cron lần hai tạo 0 bản ghi, broadcast A không thể chọn khách B. Phép thử phủ định: thay lookup sở hữu trong reservation hoặc contract bằng Chủ trọ toàn cục, hoặc bỏ preflight recipient broadcast, đều làm đúng test này đỏ; mã đã khôi phục.

**Giới hạn mô hình số hợp đồng:** `HopDong` hiện chỉ có khóa nội bộ UUID `maHopDong`; không có cột số hợp đồng hiển thị độc lập để tạo hai số trùng nhau. Không thể tạo hai `maHopDong` trùng mà vẫn giữ PK. Test trùng `soPhong` có thật; tra cứu hợp đồng được kiểm bằng UUID nội bộ. Nếu sản phẩm cần số hợp đồng hiển thị có thể trùng giữa các Chủ trọ thì phải thiết kế trường riêng (DDL, chưa được duyệt), không mô phỏng bằng sửa PK.

## Bằng chứng phủ định riêng 26 route Giai đoạn 1

Chạy `AUTHZ_ROUTE=<tên route>` cùng `AUTHZ_MUTATION_ROUTE=<tên route>` và preloader **chỉ trong tiến trình test** trên `qlpt_authz_test`. Header chỉ gắn vào một HTTP request; preloader vô hiệu hóa `assertOwned`/`getOwnedBuildingIds` trong ngữ cảnh request đó, không sửa production. Test route được chọn phải đỏ và request đối chứng không gắn header vẫn 404 `RESOURCE_NOT_FOUND`. Sau mỗi lần test runner tạo lại DB test; không có mã vô hiệu hóa nào còn trong ứng dụng. Bảng ghi status **thực tế khi tắt guard**, không phải status của bản đã vá. Một số nghiệp vụ vẫn chặn 400/409 sau guard, nhưng khác 404 nên test vẫn bắt được việc bỏ lớp phân quyền.

| Route | Guard tại mã nguồn | Khi tắt riêng guard: status / kết quả | Test đối chứng |
| --- | --- | --- | --- |
| `POST /api/hop-dong` | `hopDong.service.js:31-32` | 400, trùng hợp đồng phòng B; đỏ | GET hợp đồng B: 404 |
| `GET /api/hop-dong/:id` | `hopDong.service.js:165` | 200, lộ hợp đồng B; đỏ | GET hợp đồng B không đột biến: 404 |
| `PUT /api/hop-dong/:id` | `hopDong.service.js:193` | 200, đổi `HopDong`/audit B; đỏ | 404 |
| `POST /api/hop-dong/:id/transfers` | `roomTransfer.service.js:59-60` | 201, đổi phòng/hợp đồng B; đỏ | 404 |
| `POST /api/dat-coc` | `datCoc.service.js:7` | 409, B đã có cọc; đỏ | 404 |
| `POST /api/dat-coc/:id/confirm` | `datCoc.service.js:33` | 200; đỏ | 404 |
| `POST /api/dat-coc/:id/cancel` | `datCoc.service.js:33` | 200, đổi cọc B; đỏ | 404 |
| `POST /api/khoan-phai-thu` | `khoanPhaiThu.service.js:28` | 201, tạo phiếu B; đỏ | 404 |
| `POST /api/khoan-phai-thu/payment/create` | `thanhToan.service.js:20,35` | 201, thu tiền B; đỏ | 404 |
| `POST /api/khoan-phai-thu/payment/:id/confirm` | `paymentConfirmation.service.js:11` | 409, minh chứng không chờ; đỏ | 404 |
| `GET /api/khoan-phai-thu/payment/stats` | `thanhToan.service.js:100` | 200, tổng B lọt vào A (500000); đỏ | GET hợp đồng B: 404 |
| `POST /api/v1/accounts` | `tenantAccount.service.js:57` | 409, B đã có tài khoản; đỏ | 404 |
| `PATCH /api/v1/accounts/:id/status` | `tenantAccount.service.js:113` | 200, khóa tài khoản B; đỏ | 404 |
| `POST /api/v1/accounts/reset-password` | `tenantAccount.service.js:127` | 200, reset B; đỏ | 404 |
| `POST /api/v1/discounts` | `billAdjustment.service.js:23` | 201, giảm trừ phiếu B; đỏ | 404 |
| `POST /api/v1/bills/:id/adjustments` | `billAdjustment.service.js:23` | 201, điều chỉnh phiếu B; đỏ | 404 |
| `POST /api/v1/billing-adjustments` | `billingAdjustmentDefinition.service.js:33` | 201, định nghĩa của B; đỏ | 404 |
| `PATCH /api/v1/billing-adjustments/:id` | `billingAdjustmentDefinition.service.js:48` | 200, sửa B; đỏ | 404 |
| `POST /api/v1/billing-adjustments/:id/toggle` | `billingAdjustmentDefinition.service.js:62` | 200, đổi B; đỏ | 404 |
| `POST /api/v1/bills/preview` | `billGeneration.service.js:60-64` | 200 với danh sách A+B; đỏ | 404 |
| `POST /api/v1/bills/generate` | `billGeneration.service.js:60-64` | 201 với danh sách A+B; đỏ | 404 |
| `POST /api/v1/bills/:id/mark-paid` | `paymentLifecycle.service.js:26` | 201, thu phiếu B; đỏ | 404 |
| `POST /api/v1/bills/mark-all-paid` | `paymentLifecycle.service.js:32` | 201, thu căn B; đỏ | 404 |
| `POST /api/v1/payments/:id/cancel` | `paymentLifecycle.service.js:42` | 200, hủy lần thu B; đỏ | 404 |
| `POST /api/v1/move-outs/:contractId/settle` | `moveOut.service.js:50` | 200, thanh lý B; đỏ | 404 |
| `POST /api/v1/move-outs/:id/deposit-refunds` | `moveOut.service.js:114` | 201, hoàn cọc B; đỏ | 404 |

**Kết quả:** 26/26 route đỏ khi tắt guard riêng; 0 route thiếu phép thử riêng. Bản không đột biến cần trở lại xanh ở toàn bộ integration. Các route đọc/list mở rộng được kiểm bằng `authz-phase1.integration.test.js` và các test tích hợp nghiệp vụ; `GET /debt`, `GET /move-outs`, `GET /reports/cashflow` và bản xuất có test riêng sau vá. Các route P2-2/P2-3 khác vẫn cần rà trước khi bật nhiều Chủ trọ.

**G3 chưa làm:** xuất Excel công nợ UC-23 và các báo cáo RPT-01…06 ngoài màn cashflow UC-19; chỉ bản xuất cashflow UC-19 được triển khai theo quyết định phạm vi G3.

**Chi phí chưa phân căn (quyết định G3/P2):** `GET /reports/cashflow` và bản `.xlsx` giữ `KhoanChi.maCan IS NULL` trong `totalExpenses`/`profit` khi hệ thống có đúng một `ChuTro` và không lọc riêng một căn. Khi có ít nhất hai `ChuTro`, không gán khoản này cho bất kỳ chủ nào; JSON, Excel và màn hình công khai `unassignedExpenses: {count,total}`. Trước khi bật nhiều Chủ trọ P2 phải quyết định phân bổ/xử lý các khoản chưa phân căn; không được âm thầm loại khỏi đối soát toàn hệ thống. Test: `01-cashflow-unassigned.integration.test.js`, `cashflow-export.integration.test.js`.

**BE-1 tổng quan chỉ-đọc:** `GET /api/v1/dashboard/summary?period=YYYY-MM` chỉ cho `CHU_TRO`; không truyền kỳ thì lấy tháng theo `Asia/Ho_Chi_Minh`. `rooms.total` là mọi phòng thuộc căn sở hữu, `rooms.byStatus` gồm năm trạng thái chuẩn và `KHAC` cho trạng thái chưa biết. `bills` chỉ đếm phiếu `DINH_KY` trong kỳ, không trộn nợ `SAU_THANH_LY`: `daThu` khi dư nợ bằng 0; `conNo` khi dư nợ dương và chưa đến hạn; `quaHan` khi dư nợ dương và đã đến hạn. Ngày hạn được suy ra bằng hàm thuần `actionDue` dùng chung với cron, từ ngày nghiệp vụ Việt Nam và `overdueDay` trong cấu hình DB (mặc định ngày 06/T), không đọc cờ lịch sử `ThanhToan.quaHan`. Các nhóm loại trừ nhau và cộng bằng `total`. BE-1c đồng bộ `/api/v1/debt` và `/api/khoan-phai-thu/list/overdue` với cùng quy tắc; route overdue lọc tại DB trước khi lấy danh sách, trả mảng không phân trang như trước. Test: `dashboard-summary.test.js`, `zz-dashboard-summary.integration.test.js`, `zz-overdue-sync.integration.test.js`.

## Phase 2 — Trả phòng và khóa tài khoản

| File | HTTP | Route | Quyền và phạm vi | Phạm vi ghi |
| --- | --- | --- | --- | --- |
| mvp.routes.js | POST | /move-outs/requests/:id/start-today | Chủ trọ của căn chứa hợp đồng và yêu cầu đã duyệt | owner |
| mvp.routes.js | POST | /me/move-out-requests/:id/withdraw | Khách đứng tên hợp đồng còn hiệu lực, ngoài D12, yêu cầu đang chờ | self |
| mvp.routes.js | POST | /me/move-out-requests/:id/cancellation-proposals | Khách đứng tên hợp đồng còn hiệu lực, ngoài D12, đã duyệt và chưa bắt đầu xử lý | self |
| mvp.routes.js | GET | /move-outs/cancellation-proposals | Chủ trọ chỉ xem các đề nghị thuộc căn đang quản lý | — |
| mvp.routes.js | PATCH | /move-outs/cancellation-proposals/:id | Chủ trọ đúng căn, đề nghị đang mở và phòng chưa bắt đầu xử lý | owner |
| mvp.routes.js | GET | /notifications/:id | Người nhận thông báo, gồm quyền đọc D12. Kiểm quyền bản ghi đích tại thời điểm đọc | — |
| mvp.routes.js | GET | /accounts/lock-tasks | Chủ trọ của căn chứa biên bản thanh lý tạo tác vụ | — |
| mvp.routes.js | GET | /accounts/:id/lock-preview | Chủ trọ có quyền với tài khoản và biên bản của tác vụ đang mở, nếu có | — |
| mvp.routes.js | GET | /me/move-out-settlements | Khách thuê đứng tên hợp đồng đã thanh lý | — |
| mvp.routes.js | GET | /move-outs/:contractId/print | Chủ trọ của căn chứa hợp đồng đã thanh lý và có biên bản | — |

Danh sách trắng của khách đã thanh lý và hết hợp đồng hiệu lực

| HTTP | Đường dẫn | Giới hạn dữ liệu |
| --- | --- | --- |
| GET | /api/auth/profile | Hồ sơ phiên của chính tài khoản, dùng để mở giao diện giới hạn |
| PATCH | /api/v1/account/password | Chỉ hoàn tất khôi phục phiên khi tài khoản đang bị bắt buộc đổi mật khẩu tạm |
| GET | /api/v1/me/move-out-settlements | Biên bản, chi tiết quyết toán, hoàn cọc và công nợ sau thanh lý của khách đứng tên |
| POST | /api/v1/me/bills/:id/evidence | Minh chứng cho khoản SAU_THANH_LY của hợp đồng DA_THANH_LY đứng tên khách |
| GET | /api/v1/notifications, /api/v1/notifications/unread-count, /api/v1/notifications/:id | Thông báo của chính tài khoản. Đích hồ sơ thanh lý và nợ sau thanh lý dùng GET /api/v1/me/move-out-settlements |
| PATCH | /api/v1/notifications/read, /api/v1/notifications/read-all, /api/v1/notifications/:id/read | Chỉ đánh dấu đọc thông báo của chính tài khoản |

Guard xác thực kiểm tra trạng thái theo dữ liệu hiện tại trong MySQL. Các route xác thực còn lại trả 403 SETTLED_TENANT_READ_ONLY. Khảo sát mã nguồn chưa tìm thấy luồng khiếu nại.


## Phase 3A — Chi phí nhà cung cấp và khóa kỳ

| File | HTTP | Route | Quyền và phạm vi | Phạm vi ghi |
| --- | --- | --- | --- | --- |
| mvp.routes.js | GET | /supplier-costs/:buildingId/:period | Chủ trọ sở hữu căn theo buildingId. | — |
| mvp.routes.js | GET | /supplier-costs/:buildingId/:period/electricity-suggestion | Chỉ chủ trọ sở hữu căn. Chỉ đọc, kể cả kỳ đã khóa. | — |
| mvp.routes.js | GET | /supplier-costs/:buildingId/:period/:type/history | Chủ trọ sở hữu căn theo buildingId. | — |
| mvp.routes.js | POST | /supplier-costs/:buildingId/:period/:type | Chủ trọ sở hữu căn theo buildingId. | owner |
| mvp.routes.js | PUT | /supplier-costs/:buildingId/:period/:type | Chủ trọ sở hữu căn theo buildingId. | owner |
| mvp.routes.js | POST | /supplier-costs/:buildingId/:period/:type/cancel | Chủ trọ sở hữu căn theo buildingId. | owner |
| mvp.routes.js | POST | /supplier-costs/:buildingId/:period/:type/pay | Chủ trọ sở hữu căn theo buildingId. | owner |
| mvp.routes.js | POST | /period-locks/:buildingId/:period/lock | Chủ trọ sở hữu căn theo buildingId. | owner |
| mvp.routes.js | POST | /period-locks/:buildingId/:period/unlock | Chủ trọ sở hữu căn theo buildingId. | owner |

### A2 — Phạm vi phiên khách sau thanh lý

Đối chiếu quyền trong `roleAccess.js` và các route có kiểm tra vai trò ở handler. Bên dưới là các route có thể đi tới kiểm tra quyền hoặc phạm vi khách khi phiên bình thường còn hiệu lực. Với phiên đã thanh lý, các nhóm này bị chặn ở middleware, trừ các mục có trong danh sách trắng Phase 2 ở trên.

| Nhóm | Route đã rà |
| --- | --- |
| Xác thực phiên | GET /api/auth/profile, PATCH /api/v1/account/password |
| Hợp đồng và cọc | GET /api/hop-dong, /api/hop-dong/:id, /api/hop-dong/:id/history, /api/v1/contracts/:id/violations, /api/v1/me/contracts/:contractId/deposit, /api/v1/me/move-out-settlements |
| Phiếu và thanh toán | GET /api/khoan-phai-thu, /api/khoan-phai-thu/list/overdue, /api/khoan-phai-thu/:id, /api/khoan-phai-thu/khach-thue/:khachThueId, /api/khoan-phai-thu/payment/list, /api/khoan-phai-thu/payment/:id, /api/v1/debt, /api/v1/me/billing-summary, /api/v1/payments/:id/evidence. POST /api/v1/me/bills/:id/evidence |
| Yêu cầu | GET /api/v1/requests, /api/v1/me/renewal-context, /api/v1/me/move-out-context. POST /api/v1/requests |
| Người ở cùng | GET /api/v1/co-tenant-proposals/:id, /api/v1/me/co-tenant-context, /api/v1/co-tenants, /api/v1/co-tenants/:id. POST /api/v1/co-tenants |
| Sự cố | GET /api/v1/incident-categories, /api/v1/me/incident-context, /api/v1/incidents, /api/v1/incidents/:id, /api/v1/incidents/:id/image. POST /api/v1/incidents và /api/su-co. PATCH/DELETE /api/v1/incidents/:id |
| Chỉ số | GET /api/v1/me/meter-reading-context. POST /api/v1/me/meter-reading-ocr-previews và /api/v1/me/meter-readings. Nhóm dùng quyền dienNuoc còn gồm GET /api/v1/meter-readings, /api/v1/meter-readings/:readingId, /api/v1/meter-readings/:readingId/history, /api/v1/meter-readings/:readingId/water, /api/v1/meter-replacements, /api/v1/meter-replacements/:id/images/:kind. POST /api/v1/meter-readings/ocr-previews, /api/v1/meter-readings/ocr-submit, /api/v1/meter-readings/:readingId/confirmations, /api/v1/meter-readings/:readingId/correction-requests, /api/v1/meter-readings/manual, /api/v1/meter-replacements, /api/v1/utility-rates. PATCH/DELETE /api/v1/meter-readings/:readingId. Guard chặn cả nhóm trước khi tới kiểm tra vai trò/phạm vi ở controller |
| Thông báo | GET /api/thong-bao, /api/v1/notifications, /api/v1/notifications/unread-count. PATCH /api/v1/notifications/read, /api/v1/notifications/read-all, /api/v1/notifications/:id/read |

Ba route auth công khai dùng cho đăng nhập, khôi phục quyền truy cập và đăng ký. Chúng không dùng phiên thu hẹp để truy cập tài nguyên của khách khác. Route NCC/khóa kỳ mới yêu cầu CHU_TRO ở lớp route và kiểm tra căn trước khi đọc/ghi. Các ca A2 kiểm tra DTO hồ sơ của chính khách, hồ sơ của khách khác bị loại, nợ sau thanh lý và ảnh minh chứng, phiếu thường bị chặn, yêu cầu/sự cố bị chặn và phiên có hợp đồng khác vẫn dùng được. Chưa thấy route tài nguyên bị lọt qua guard.

## Phase 5A — MOCKPAY

Các route dùng tiền tố `/api/v1/payment-simulator`. Chúng chỉ được gắn khi `PAYMENT_SIMULATOR_ENABLED=true` và môi trường ngoài production hoặc có `APP_PROFILE=demo`. Khi tắt, toàn bộ tiền tố trả 404. D12 cho phép khách ở chế độ chỉ xem mở và xem phiên dành cho phiếu nợ sau thanh lý của chính mình.

| Tệp | Phương thức | Đường dẫn | Quyền |
| --- | --- | --- | --- |
| paymentSimulator.routes.js | GET | /status | Khách thuê, gồm D12 | — |
| paymentSimulator.routes.js | POST | /bills/:id/sessions | Khách thuê sở hữu phiếu đủ điều kiện | self |
| paymentSimulator.routes.js | GET | /sessions/:id | Khách thuê sở hữu phiên và phiếu đủ điều kiện | — |
| paymentSimulator.routes.js | POST | /webhook | Công khai, xác thực HMAC trên raw body trước khi xử lý | public |
| paymentSimulator.routes.js | POST | /sessions/:id/events | Khách thuê sở hữu phiên, ký phía máy chủ và xác thực qua cùng webhook | self |
| paymentSimulator.routes.js | GET | /events | Chủ trọ, chỉ sự kiện của căn sở hữu | — |
| paymentSimulator.routes.js | PATCH | /events/:id | Chủ trọ sở hữu căn của phiên, có lý do và audit | owner |
