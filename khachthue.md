# KẾ HOẠCH TRIỂN KHAI CHỨC NĂNG KHÁCH THUÊ — CODEX TASKS

> Trạng thái: **KT-00 đã được người dùng duyệt; KT-01 đã triển khai, chờ kiểm chứng integration và trình duyệt trên working tree tại HEAD `6b37e8c` ngày 27/10/2026**. Kết quả KT-00 ở §8, kết quả KT-01 ở §9. Không coi mốc test lịch sử là kết quả của HEAD này.
>
> Repository: https://github.com/HHT777/He_thong_quan_ly_chuoi_phong_tro
>
> Mục tiêu: hoàn thành chức năng `KHACH_THUE` nhất quán với kiến trúc, quy tắc nghiệp vụ và giao diện Chủ trọ; **không xây lại Chủ trọ, không tự thay đổi quy tắc tiền/schema**.

## 0. Thứ tự ưu tiên tài liệu và phạm vi

1. `AGENTS.md`: an toàn dữ liệu, quy trình test và bàn giao; đọc đầy đủ, phần cập nhật mới có ưu tiên cao hơn lịch sử cũ.
2. `SRS.md` **v0.4**: nghiệp vụ v0.3 tiếp tục hiệu lực, FR-201…210 bổ sung UI Chủ trọ; khi nghiệp vụ chưa chốt phải dừng và báo, không tự quyết định ảnh hưởng tiền/cọc/thời hạn.
3. `data2.md`: schema hiện tại **39 bảng**; kiểm tra schema runtime/model/migration thay vì suy đoán khóa ngoại và trạng thái. Chữ “37 bảng” ở tiêu đề cũ và README chưa được sửa trong KT-00.
4. `docs/HANDOFF_TENANT.md`: bản đồ frontend/API Khách thuê, **snapshot ngày 22/10/2026, không phải bằng chứng hiện trạng ngày chạy**.
5. `docs/AUTHZ_MATRIX.md`: kiểm tra phân quyền/chủ sở hữu; đọc các test authz đối ứng.
6. `chutro.md`: xem nghiệp vụ Chủ trọ đã thực hiện và test nào xác nhận; các đoạn đánh giá cũ không được ghi đè cập nhật mới.
7. `phong-tro-frontend/README.md`, `phong-tro-backend/README.md`, `docs/OCR_SETUP.md`.
8. **Source và test hiện tại trong working tree** là bằng chứng implementation, nhưng không được âm thầm sửa SRS vì code hiện tại khác SRS.

Nghiệp vụ Khách thuê trong SRS: UC-01, UC-07 (hợp đồng/cọc), UC-08 (người ở cùng), UC-09 (điện + OCR), UC-12 (phiếu/thu/nợ), UC-13 (gia hạn), UC-14 (trả phòng), UC-18 (sự cố), UC-24 (xác thực/đổi mật khẩu), UC-25 (thông báo), và UC-28 (duyệt người ở cùng — phối hợp Chủ trọ). Rà lại bảng FR tương ứng ở SRS trước khi code. Không đưa thanh toán trực tuyến, chuyển tiền, tự xác nhận khách đã thanh toán, upload giấy tờ ngoài phạm vi hoặc nhập chỉ số nước vào các task.

## 1. Hiện trạng đã tìm thấy trong tài liệu (cần Codex xác minh lại từ source)

| Nhóm | Frontend hiện được mô tả | API/nguồn hiện được mô tả | Rủi ro cần xử lý |
|---|---|---|---|
| Điều hướng | `src/main.js`, `src/core/{router,session,module-registry}.js` | vai trò `KHACH_THUE` | Menu/tab, route chéo vai trò |
| Thông tin thuê | `src/modules/tenant/rental-info.tab.js` | `GET /api/auth/profile` | Mới profile, thiếu hợp đồng/cọc/vi phạm |
| Tài chính | `src/modules/tenant/tenant-finance.tab.js` | `GET /api/khoan-phai-thu`, `GET /api/v1/debt` | Thiếu chi tiết kỳ/đợt thanh toán, nhầm chứng từ với tiền thực nhận |
| Điện | `src/modules/tenant/tenant-meter.tab.js` | `GET /api/v1/me/meter-reading-context`, `POST /api/v1/me/meter-reading-ocr-previews`, `POST /api/v1/me/meter-readings` | Cần ảnh, OCR, sửa tay, uploadToken, idempotency |
| Sự cố | `src/modules/tenant/tenant-incidents.tab.js` | `GET/POST /api/v1/incidents`, `GET /api/v1/incident-categories` | Không để khách tùy ý chọn `roomId` người khác |
| Yêu cầu | `src/modules/tenant/tenant-requests.tab.js` | `GET/POST /api/v1/requests` | Luồng gia hạn/trả phòng và lý do ngoại lệ |
| Thông báo | `src/modules/notifications/inbox.tab.js` | `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read` | Chuông trỏ nhầm `/#/tenant/notifications` |
| Ở cùng | Chưa có tab theo handoff | `GET/POST /api/v1/co-tenants` | Thiếu UI, hồ sơ bắt buộc, theo dõi duyệt |

Các đường dẫn/API trong bảng là **thông tin từ handoff cũ**, phải kiểm tra route được mount trong `src/app.js` và `src/routes/*.routes.js` cùng controller/service/test mới nhất; không tạo endpoint mới chỉ vì tên route trong handoff khác mong đợi.

## 2. Quy tắc kỹ thuật bắt buộc cho MỌI TASK

### 2.1 Không phá dữ liệu/ngữ cảnh làm việc

- Trước sửa: `git status --short`, `git branch --show-current`, `git log -5 --oneline`; ghi nhận branch/commit và thay đổi sẵn có. Không tự `git reset --hard`, `git clean`, `git checkout .`, xóa/stash thay đổi của người dùng.
- Không `git push`, merge main hay commit ngoài phạm vi task nếu chưa được người dùng cho phép. Khi được giao commit: commit nhỏ theo FR thực tế, kiểu `feat(FR-xxx): ...`, `test(FR-xxx): ...`; ghi rõ những file đã chỉnh.
- **Không đụng DB dev/thật** (`phong_tro`, `phong_tro_copy_ci`), không chạy seed/migration/sync trên các DB đó. Cổng 3306 hiện cũng có **DB test được người dùng duyệt tạo** là `ql_phong_tro_test`; không được suy từ cổng rằng mọi database ở đó là đích test. Không đổi `.env` hoặc lộ bí mật.
- Profile cục bộ `phong-tro-backend/.env.test.local` trỏ `ql_phong_tro_test` qua TCP `127.0.0.1:3306`, `DB_SYNC=false`; chỉ dùng cho kiểm tra không phá dữ liệu. `run-test-suite.js integration` và `verify-migrations.js` vẫn `DROP/CREATE DATABASE`; **không chạy trên DB test được giữ lại** cho đến khi có xác nhận và cơ chế bảo vệ. Không dùng `DB_*` làm đích ghi của runner.
- Mọi lệnh có thể xóa dữ liệu/volume hoặc ghi đè phải xin xác nhận trước. Không tạo migration/schema mới nếu chưa duyệt DDL. Nếu cần thêm cột/bảng/index: chỉ lập đề xuất, stop task đó.
- Không sửa code Chủ trọ nếu không bắt buộc để dùng chung service hoặc sửa bug ảnh hưởng Khách thuê; nếu sửa phải có regression test cả hai vai trò.

### 2.2 Backend/API

- Node.js 20+, Express/MySQL. Đọc `src/app.js` → route → middleware → controller → service → model và tests trước khi thay đổi, sử dụng helper chung nếu có; không tự chế cấu trúc API thay codebase.
- JWT/session và vai trò lấy từ **identity đã xác thực** (`req.user` hoặc abstraction hiện hành). Không tin `maKhachThue`, `roomId`, `contractId`, `tenantId` hoặc bất kỳ quan hệ sở hữu nào do client tự khai.
- Kiểm tra tài nguyên khách khác và ID không tồn tại cùng trả `404 RESOURCE_NOT_FOUND`; sai role trả 403; không lộ thông tin bằng khác biệt response, count, lỗi DB hoặc log.
- Khi đăng ký resource loại mới trong cơ chế ownership: **fail closed** cho loại chưa map (`OWNERSHIP_RESOURCE_UNMAPPED`); cập nhật route-manifest/ma trận quyền và test hai khách, hai Chủ trọ.
- Không dùng magic status: trạng thái/enum/validation theo DB và service hiện hành. Không tự định nghĩa giá tiền, cọc, cách làm tròn, kỳ thu, ngày trả phòng hoặc quyền thực hiện thu tiền.
- Nhiều bảng liên quan: một transaction cho nghiệp vụ, audit và notification; không để dữ liệu nửa chừng. Notification có `khoaSuKien` chống trùng qua unique insert; audit helper không ghi token/password/CCCD vào payload log.
- Race/retry: idempotency khi API có `Idempotency-Key`; hai request đồng thời không được tạo hai bản ghi; không đọc rồi insert thiếu khóa/transaction.
- Chỉ chủ trọ ghi nhận tiền đã thu. Minh chứng của khách (nếu API hỗ trợ) là **chờ xác nhận**, tuyệt đối không cập nhật sổ tiền/công nợ như đã nhận.
- Schema change nếu được duyệt: migration idempotent có INFORMATION_SCHEMA; đồng bộ schema/model/data2/schema contract và kiểm MySQL 8 + MariaDB theo AGENTS.md.

### 2.3 Frontend/UI

- Vite SPA hiện hành: `index.html` → `src/main.js` → `src/core/router.js`; tab ở `src/modules/**/*.tab.js`; khách dùng `roles: ['KHACH_THUE']`, route `/#/tenant/...`. **Không khôi phục `pages/`, `assets/`, `components/` nguyên mẫu**.
- Tận dụng `src/core/api.js` và `context.api`; upload ảnh theo helper `postForm` hiện hành. API client xử lý cả HTTP error lẫn response `success:false`; không hardcode hostname, Bearer token, user ID.
- Dùng `src/shared/components/view.js`, `tab-factory.js` và `src/shared/styles/`, UI token/chữ/spacing/tương tác như màn Chủ trọ; không copy CSS tùy tiện hoặc đổi global token gây regression.
- Mỗi tab có loading, empty, error, retry, success, pending; phản hồi thân thiện, trạng thái nút khi submit, chống double submit, khả dụng mobile, bàn phím, focus và lỗi form. Mọi text động đưa vào HTML phải escape theo helper hiện có; không gán `innerHTML` với dữ liệu API chưa escape.
- Không mock số tiền/số liệu/địa chỉ phòng như dữ liệu thật; không hiển thị nút giả hoặc điều hướng tới route chưa tồn tại.
- Tận dụng formatter ngày/tiền trong dự án; phân biệt số tiền phải thu, đã ghi nhận, còn thiếu; không tính lại số tiền phức tạp ở client.

### 2.4 Quy trình kiểm thử tối thiểu cho mỗi task

1. Trước sửa, chạy và ghi nhận baseline được phép: backend `npm run test:unit`; frontend `node --test tests/*.test.mjs`; kiểm tra scripts trong package.json trước khi chạy. Integration chỉ khi môi trường test được xác nhận đầy đủ.
2. Đặt test phản ánh acceptance trước hoặc cùng sửa. Unit: validation, trạng thái, response mapping; integration: authn/authz với hai KHACH_THUE và hai CHU_TRO, fixture tách biệt, snapshot DB trước/sau lỗi, cả trường hợp ID không tồn tại và cross-tenant.
3. Frontend test: roles/route, API contract/payload thực, loading/empty/error/retry, escape, form validation, race/double-click, màn mobile nếu có công cụ thích hợp.
4. Với guard dữ liệu/race/XSS quan trọng: **phép thử phủ định có kiểm soát** (tạm làm sai điều kiện, test phải đỏ; khôi phục, test xanh; không lưu lại mã sai). Không làm yếu test để pass.
5. Chạy `node --check` cho JS thay đổi nếu áp dụng, test liên quan, toàn bộ unit/frontend, `git diff --check`; `npm run build` frontend nếu môi trường cho phép. Chạy integration/invariants chỉ trên DB test đã duyệt. Không báo pass nếu chưa thực chạy; ghi lỗi nguyên văn, blocker và lệnh đã chạy.
6. Task hoàn tất khi: chức năng dùng API thật, test mới được commit/cung cấp, regression Chủ trọ không đỏ, phân quyền đúng, tài liệu cập nhật và người dùng có thể kiểm UI thực tế.

## 3. Cơ chế Codex chạy một task một lần

- Chỉ triển khai **một** task có trạng thái `TODO` mỗi lượt (task KT-00 trước tiên); task sau phụ thuộc task trước phải chờ nghiệm thu.
- Trước code: báo `task ID`, SRS FR/UC, route/API hiện có, file chính xác sẽ sửa, rủi ro DB và danh sách test. Nếu thấy khác biệt yêu cầu/implementation có ảnh hưởng tiền hoặc DDL, **dừng để hỏi**.
- Không refactor toàn bộ repo, không đổi dữ liệu mẫu, không tự động cập nhật nhiều màn Chủ trọ trong cùng task.
- Sau mỗi lượt, báo: thay đổi + đường dẫn, test trước/sau (số pass/fail/skip), phép thử phủ định, frontend build và visual check (đã/chưa), DB đã động đến hay chưa, `git status`, tồn đọng, và đề xuất task kế tiếp.
- Chỉ đánh dấu `DONE` nếu có bằng chứng đường dẫn test/commit; `BLOCKED` nếu thiếu schema/định nghĩa API/quyết định nghiệp vụ; `PENDING_VERIFY` nếu code xong nhưng chưa chạy được test có liên quan.

## 4. Backlog task theo thứ tự — giao từng task cho Codex

### KT-00 [BẮT BUỘC] Kiểm kê toàn bộ source, test, route và baseline — `DONE`
**Mục tiêu:** xác nhận sự thật trong phiên bản hiện hành trước mọi sửa đổi. Không code tính năng.

**Đọc từng file, không bỏ qua:** `AGENTS.md`, `SRS.md` (mọi UC/FR tenant và BR/SEC/AC liên quan), `data2.md`, `chutro.md` phần cập nhật mới + bằng chứng test, `docs/HANDOFF_TENANT.md`, `docs/AUTHZ_MATRIX.md`, README, `docs/OCR_SETUP.md`; `phong-tro-backend/package.json`, `src/app.js`, tất cả route/controller/service/middleware/model liên quan auth/profile/tenant/contracts/deposits/bills/debt/payment/meter/OCR/requests/co-tenants/incidents/notifications; `src/services/ownership.service.js`, `propertyAccess.service.js` (nếu đúng tên); scripts seed/invariants/test runner và file migration/schema hiện hành. Frontend: `package.json`, `src/main.js`, `src/core/*`, `src/layout/app-shell.js`, toàn bộ `src/modules/tenant/*.tab.js`, notification tab, `src/shared/components/*`, styles liên quan và toàn bộ `tests/*.test.mjs` liên quan. Backend: đọc các test unit/integration dùng cùng service và authz, không chỉ dựa vào tên file.

**Output riêng trong `khachthue.md`:** (a) bảng FR/UC → UI → route → controller → service → model → test → trạng thái `EXISTS/PARTIAL/MISSING/UNKNOWN`; (b) tất cả API thực tế + method/params/request/response/status/guard; (c) checklist tình trạng Chủ trọ ảnh hưởng tính năng; (d) baseline command/kết quả; (e) vấn đề cần chủ dự án quyết định. Ưu tiên cập nhật bảng ở §1 bằng chứng source hiện tại. Ghi rõ hash commit được đọc. Không viết hàng trăm dòng suy đoán từ tài liệu cũ.

**Nghiệm thu:** mỗi kết luận có path/test xác thực; không có dấu `CHƯA XÁC MINH` ở các route đang chuẩn bị sửa. **DỪNG SAU KT-00 để người dùng duyệt phạm vi và baseline.**

### KT-01 Nền tảng tenant: đăng nhập, session, router, shell — `DONE`
**Phụ thuộc:** KT-00. **SRS:** UC-01, UC-24, SEC-03.

- Giữ đăng nhập JWT hiện hành; dùng role `KHACH_THUE`, route mặc định `/#/tenant/rental-info` và chặn tab Chủ trọ theo cả router + server.
- Đồng bộ menu, active state, back/forward, reload route, guard khi session hết hạn, logout client hiện có; không tạo server logout khi SRS/chính sách không yêu cầu.
- Sửa route chuông tenant đang trỏ sai, `routeAllowed()` chấp nhận route không thuộc vai trò và trạng thái user còn lưu sau 401; quyền thật phải được backend kiểm tra. UC-01 quên mật khẩu chưa có API/UI, cần chốt phạm vi trước khi nghiệm thu toàn bộ UC-01.
- Dùng chung shell/tokens với Chủ trọ nhưng hiển thị menu đúng tenant; không làm ảnh hưởng điều hướng Chủ trọ.
- Test: khách xem đúng tab; chủ trọ không thấy/không truy cập tab tenant bằng route thủ công (và ngược lại); phiên hết hạn và refresh; không lưu role từ dữ liệu client làm authority.

### KT-02 Hồ sơ tài khoản, đổi mật khẩu — `DONE`
**SRS/phạm vi đã duyệt:** UC-24, FR-197–198; FR-012…019 thuộc luồng quên mật khẩu bằng SĐT tách riêng. **Phụ thuộc:** KT-01 đã DONE. Bằng chứng và giới hạn ở §10.

- Profile lấy từ endpoint thực tế đang có; không cho sửa trường SRS không cho phép.
- Form đổi mật khẩu dùng `PATCH /api/v1/account/password` nếu xác nhận vẫn mount; kiểm tra mật khẩu hiện tại, validate cùng backend, thông báo thành công/thất bại và xử lý session theo backend.
- Quên mật khẩu bằng SĐT chưa có route hoặc UI; người dùng đã tách task riêng cùng khóa đăng nhập 5 lần sai/15 phút. Không coi đổi mật khẩu khi đã đăng nhập là hoàn thành UC-01.
- Test: sai mật khẩu cũ; input thiếu/sai; không lộ password/token trong log, DOM, response; login Chủ trọ không đổi behavior.

### KT-03 Thông tin phòng thuê và hợp đồng — `DONE`
**SRS:** UC-07, FR-047–048, BR-02/13. **Phụ thuộc:** KT-01.

- Tái dùng `GET /api/hop-dong`, `/:id`, `/:id/history` đã lọc/kiểm quyền theo JWT; chỉ thêm endpoint read-only khi dữ liệu thật sự thiếu. `GET /api/v1/contracts/:id/violations` đã có, cần kiểm tra scope cả Chủ trọ trước khi dùng chung.
- Hiển thị phòng/căn, trạng thái/thời hạn, giá và điều khoản từ bản hợp đồng, thay đổi đơn giá có lịch sử, vi phạm hợp đồng (nếu backend hỗ trợ), trạng thái sắp/hết hạn theo server.
- Không dùng giá niêm yết hiện tại thay giá theo hợp đồng; không để khách sửa hợp đồng/gia hạn trực tiếp.
- Test: khách A không xem hợp đồng khách B hoặc hợp đồng khác cùng Chủ trọ; ID không tồn tại đồng nhất 404; trường hợp chưa có hợp đồng; lịch sử hợp đồng; dữ liệu null; XSS dữ liệu nhập từ hợp đồng.

### KT-04 Chi tiết cọc của khách — `TODO`
**SRS:** UC-07, FR-049. **Phụ thuộc:** KT-03.

- Hiển thị số phải cọc, đã nhận, ngày nhận, hoàn/khấu trừ và trạng thái **theo nguồn sổ cọc thực tế**, không tự suy luận cọc được nhận chỉ vì có bản ghi.
- Nếu cần API mới, dùng read-only me-scope và kiểm tra FK khách-hợp đồng-phòng-căn. Không hiển thị nghiệp vụ xác nhận nhận tiền cho Khách thuê.
- Test: không lộ cọc người khác; cọc chưa nhận/đã nhận/đã hoàn/khấu trừ, nhiều hợp đồng; sai role.

### KT-05 Khoản phải trả, phiếu và lịch sử thanh toán — `TODO`
**SRS:** UC-12, BR-12/13; tra FR-081…086, FR-144…157, FR-171…176 đúng bảng. **Phụ thuộc:** KT-03.

- Tổng quan kỳ hiện tại + lịch sử kỳ; chi tiết khoản phòng/điện/nước/dịch vụ/phát sinh/giảm trừ đúng khoản phải thu server; chi tiết đã thu/chưa xác nhận/còn thiếu/nợ cũ; lọc kỳ, xem phiếu chi tiết.
- Khách **chỉ xem**, không sửa tổng tiền, xóa khoản phải thu, đánh dấu đã thanh toán. Nếu UI có minh chứng, phân biệt rõ 'đã gửi/chờ xác nhận' với 'chủ đã ghi nhận'.
- Đọc service tính tiền từ Chủ trọ để reuse, không duplicate công thức ở client. Giữ giá lịch sử, partial payments và điều chỉnh.
- Test nhiều kỳ, partial payment, discount/adjustment, quá hạn, chưa có phiếu, hiển thị chính xác từng nguồn; cross-tenant tests; tiền hiển thị nhất quán Chủ trọ.

### KT-06 Công nợ và đối chiếu thu — `TODO`
**SRS:** UC-12, UC-23 phần quyền đọc, BR-12/13. **Phụ thuộc:** KT-05.

- Đọc `GET /api/v1/debt` theo tài khoản hiện hành; tách còn thiếu kỳ này, nợ cũ, trạng thái và các lần đã ghi nhận.
- Chỉ hiển thị số authoritative backend, không tính tiền/thu nợ client-side; không tạo quyền thay đổi công nợ.
- Test: nợ qua kỳ, thu bổ sung sau chốt, nợ 0, khoản chưa xác nhận; đối chiếu contract với màn Chủ trọ và invariant.

### KT-07 Chỉ số điện — bối cảnh và form tay — `TODO`
**SRS:** UC-09, FR-055…062, BR-04; **phụ thuộc:** KT-03.

- Dùng context me-scoped từ `GET /api/v1/me/meter-reading-context`; lấy phòng, chỉ số trước và trạng thái. Hiện `submissionWindowOpen` luôn `true`, context chưa trả hạn thực; xác định và thực thi quy tắc kỳ ở backend trước khi hiển thị hạn/mở nhập như dữ liệu thật. Không cho chọn tùy ý phòng khách khác.
- Hiển thị nhập tay khi OCR không sẵn sàng (theo fallback backend); validate giá trị/kỳ/điều kiện đã gửi; server quyết định kỳ hợp lệ.
- Test: ngoài kỳ, số nhỏ hơn trước, duplicate, chưa có hợp đồng, khách A/B, nhập lặp; không tạo bản ghi khi validation lỗi.

### KT-08 Ảnh công tơ, OCR, sửa tay và gửi an toàn — `TODO`
**SRS:** UC-09, NFR OCR; **phụ thuộc:** KT-07.

- Dùng multipart endpoint preview `POST /api/v1/me/meter-reading-ocr-previews`, hiển thị ảnh/giá trị OCR/độ không chắc chắn nếu response thực có; khách được chỉnh số sau OCR.
- Submit `POST /api/v1/me/meter-readings` bằng `uploadToken` và `Idempotency-Key` đúng contract; controller hiện chỉ kiểm tra sự hiện diện của header, service chưa gắn khóa với nội dung. Bổ sung bảo đảm idempotency ở backend trước khi cho retry an toàn; không tự suy diễn OCR là đã được Chủ trọ xác nhận.
- Xử lý ảnh sai định dạng/kích thước, OCR timeout/fail, uploadToken hết hạn, số OCR sai, double-click/concurrent; không mở URL ảnh riêng tư công khai.
- Test: happy path ảnh + sửa số; fail OCR → nhập tay; tamper token/user, duplicate ID key, hai tenant, file invalid; kiểm tra regression luồng duyệt điện Chủ trọ. Có thể dùng stub OCR trong integration, không gọi model thật để tránh flaky.

### KT-09 Yêu cầu gia hạn hợp đồng — `TODO`
**SRS:** UC-13, FR-087…090, FR-185. **Phụ thuộc:** KT-03.

- Form gói **6 hoặc 12 tháng** theo đúng hợp đồng trạng thái đủ điều kiện; hiển thị ngày hết hạn hiện tại và ngày dự kiến, không tự thay đổi hợp đồng.
- Gửi request `GIA_HAN` đúng payload thực, theo dõi `CHO_XU_LY`/kết quả/lý do; giữ dữ liệu form khi lỗi; chặn yêu cầu trùng đang chờ ở **server**.
- Test: hợp đồng chưa gần hết hạn/hết hạn, duplicate, concurrent POST, cross-tenant, Chủ trọ duyệt/từ chối và tenant thấy kết quả.

### KT-10 Yêu cầu trả phòng và ngoại lệ trả sớm — `TODO`
**SRS:** UC-14, FR-091…094, BR-45; **phụ thuộc:** KT-03.

- Form ngày trả dự kiến + nội dung; mặc định trả phòng thông thường cần mốc **ít nhất 30 ngày** theo SRS; trường hợp sớm hơn phải có lý do ngoại lệ và chờ Chủ trọ quyết định. Không ép ngày bằng logic client khác server.
- Tạo `TRA_PHONG` theo route/request schema hiện hành; hiển thị tiến độ, quyết định, ngày được duyệt và lý do từ chối; không tự thanh lý hợp đồng/cọc/phòng.
- Test boundary 29/30/31 ngày theo timezone app, yêu cầu đang chờ, đồng thời, trường hợp ngoại lệ, khách A/B, kết quả Chủ trọ.

### KT-11 Đề xuất người ở cùng — `TODO`
**SRS:** UC-08, UC-28, FR-050…054, FR-177…178. **Phụ thuộc:** KT-03.

- Thêm tab tenant đúng module registry; dùng `GET/POST /api/v1/co-tenants` hiện hành nếu còn, xác minh payload/thông tin bắt buộc (họ tên, SĐT, CCCD/giấy tờ, sinh nhật, giới tính, thường trú, quan hệ, ngày vào, ghi chú theo SRS).
- Có màn review/confirm, trạng thái đang chờ/đã duyệt/từ chối + lý do; không tự tạo account cho người ở cùng, không tự thêm người ở chính thức.
- Test: form thiếu, trùng người/SĐT, sức chứa, đồng thời, quyền phòng, reject có lý do và sau phê duyệt chủ trọ thấy đúng; ẩn/bảo vệ định danh trong logs.

### KT-12 Báo sự cố & xem tiến độ — `TODO`
**SRS:** UC-18, FR-124…131; đối chiếu FR-113…123 phía Chủ trọ. **Phụ thuộc:** KT-03.

- Danh mục từ API, lựa chọn mức ưu tiên hợp lệ `THAP`, `TRUNG_BINH`, `CAO`, `KHAN_CAP` nếu enum runtime xác nhận; mô tả, ảnh nếu contract hỗ trợ.
- Phòng được lấy từ hợp đồng current me; backend `POST /api/v1/incidents` hiện tin `roomId` client gửi nên phải kiểm quyền phòng ở service. Xem danh sách/chi tiết/trạng thái xử lý/phản hồi của sự cố thuộc mình.
- Không để Khách thuê tự đặt trạng thái hoàn tất, chỉ định chi phí hoặc đổi đối tượng chịu phí. Đối chiếu FR-129/130 để bổ sung quyền sửa/hủy sự cố của khách trong điều kiện SRS cho phép; v1 hiện chỉ cho Chủ trọ PATCH/DELETE.
- Test: cross-tenant, upload validation, trạng thái, tài nguyên không có, phản hồi owner, quyền ghi cấm, không lộ ảnh private.

### KT-13 Thông báo khách thuê — `TODO`
**SRS:** UC-25, FR-159/162. **Phụ thuộc:** KT-01.

- Sửa chuông tenant hướng về route **tồn tại** `/#/notifications/inbox` (hoặc route thực tế sau KT-00), giữ shared inbox cho cả hai vai trò.
- Danh sách thông báo, unread count theo API thật, đánh dấu đã đọc `PATCH /api/v1/notifications/:id/read`, loading/error/retry, click vào đích chỉ khi route/ID được xác minh và có quyền.
- Test: thông báo tenant A/B cách ly, unread count, mark read idempotent, chủ trọ không hồi quy, notification tạo đúng `khoaSuKien` nếu cần sửa backend.

### KT-14 Kiểm tra tích hợp end-to-end Khách thuê ↔ Chủ trọ — `TODO`
**Phụ thuộc:** KT-02…13 đã xong hoặc giải trình block.

- Scenario 1: Chủ trọ lập hợp đồng/nhận cọc/cấp tài khoản → Khách đăng nhập → xem phòng, hợp đồng, cọc.
- Scenario 2: Chủ lập khoản phải thu, ghi nhận một phần → Khách thấy hóa đơn/còn thiếu → Chủ thu tiếp → Khách thấy lịch sử/công nợ cập nhật.
- Scenario 3: Khách gửi điện ảnh/OCR/chỉnh số → Chủ xác nhận → kỳ tương ứng giữ đúng giá/chỉ số.
- Scenario 4: Khách gửi gia hạn/trả phòng/người ở cùng → Chủ xử lý → Khách theo dõi trạng thái/lý do.
- Scenario 5: Khách báo sự cố → Chủ tiếp nhận/xử lý → Khách thấy cập nhật.
- Scenario 6: Hai Chủ trọ, hai khách, chủ/phòng/hợp đồng giao chéo; tất cả ID người khác được giấu đúng luật; snapshots không đổi khi bị từ chối.
- Check invariants (trước/sau integration) chỉ trên DB test được duyệt; test frontend đầy đủ; build và thử trực quan breakpoint mobile. Không tuyên bố E2E pass khi chỉ unit pass.

### KT-15 Tối ưu mobile, accessibility, UI parity và bàn giao — `TODO`
**Phụ thuộc:** KT-14 hoặc các task UI đã nghiệm thu.

- Đối chiếu typography, spacing, token, form/table/modal/toast/skeleton với trang Chủ trọ thật. Trên mobile ưu tiên dashboard tóm tắt phòng, phiếu, công nợ, điện, yêu cầu, sự cố; không cần sao chép dashboard Chủ trọ.
- Thử viewport khoảng 360/390/768/1280, bàn phím, nhãn, focus, feedback sau submit, dài tiếng Việt, số tiền lớn, mạng chậm, loading/retry. Không sửa global CSS phá Chủ trọ.
- Cập nhật `khachthue.md` mục trạng thái + bảng minh chứng route/test và README khi thực sự cần; liệt kê cái chưa xong rõ ràng.

## 5. Acceptance checklist toàn dự án

- [x] KT-00 có inventory source/test theo HEAD, baseline và danh sách endpoint thật (§8).
- [ ] Không có route frontend tenant mồ côi, menu/role đúng, hai vai trò không đọc chéo.
- [ ] UC-07 xem hợp đồng/tiền cọc chính xác; không thay giá hợp đồng bằng niêm yết.
- [ ] UC-12 xem khoản phải trả, thanh toán đã ghi nhận, dư nợ và kỳ lịch sử chính xác.
- [ ] UC-09 bối cảnh kỳ, OCR + ảnh, sửa tay, gửi an toàn, idempotency, chủ trọ duyệt riêng.
- [ ] UC-13/14 gia hạn, trả phòng, ngoại lệ trả sớm, duyệt/phản hồi đồng bộ.
- [ ] UC-08 người ở cùng đầy đủ hồ sơ + kiểm trạng thái, không tự tăng người ở.
- [ ] UC-18 sự cố đúng phòng/ảnh/quyền, tiến độ theo backend.
- [ ] UC-24/25 đổi mật khẩu/thông báo đúng API và route.
- [x] Unit/integration/frontend tests bổ sung có tên rõ; authz 2 tenant + 2 chủ; negative tests đỏ→xanh; regression Chủ trọ không giảm (§11).
- [x] `git diff --check`, frontend build và kiểm tra trình duyệt có kết quả trung thực (§11; trình duyệt do người dùng tự kiểm).
- [x] Không migration/schema/seed trên DB thật, không push/merge (§11).

## 6. Bảng theo dõi và tiêu chuẩn bằng chứng

| Task | Trạng thái | Bằng chứng source/test | Commit | Ghi chú |
|---|---|---|---|---|
| KT-00 | DONE | §8; backend unit 141/154, frontend 59 đạt/1 skip, schema 39/39 | Commit tài liệu này (hash xem `git log`) | Dừng để người dùng duyệt trước KT-01 |
| KT-01 | DONE | §9.1–§9.7; `kt01-auth-session.test.js`, `kt01-session-routing.test.mjs`, hai fixture integration và test guard; xác minh cuối: backend 149/162 (đúng 13 lỗi cũ), frontend 66 đạt/1 skip, build đạt, integration chọn lọc 2/2 + 2/2 trên DB disposable, 28 nhóm bất biến sau mỗi lượt bằng 0; người dùng báo checklist trình duyệt 12/12 đạt | `c37eacf` (guard), `af10907` (backend auth), `d653411` (frontend/session + harness), `76c4bd9` (fixture); commit tài liệu này (hash xem `git log`) | Kết quả trình duyệt do **người dùng tự kiểm tra**, không phải tác nhân; tên trình duyệt và trạng thái mobile chưa được cung cấp. Modal 401 chuyển task sau; 13 lỗi Chủ trọ và quên mật khẩu UC-01 vẫn là tồn đọng riêng. Không mở KT-02 |
| KT-02 | DONE | §10; `kt02-password-session.test.js` 4/4, `kt02-profile-password.test.mjs` 6/6, integration `kt02-password-session.integration.test.js` 1/1 trên DB disposable, 28 nhóm bất biến sau test bằng 0; backend unit 153/166 với đúng 13 lỗi cũ, frontend 72 đạt/1 skip, build đạt; người dùng xác nhận checklist trình duyệt 13/13 đạt | `a7691ff` (backend), `c11e84c` (frontend), `573ac80` (tài liệu); commit tài liệu xác minh sau cùng (hash xem `git log`) | Kết quả trình duyệt do **người dùng tự kiểm tra**; tên trình duyệt chưa cung cấp, mobile **chưa thử**. Bốn tồn đọng bảo mật/UI tách riêng ở §10; không mở KT-03 |
| KT-03 | DONE | §11; `kt03-contract-read.integration.test.js` 1/1 trên DB disposable, 28 nhóm bất biến sau test bằng 0; `kt03-rental-contract.test.mjs` 5/5; backend unit 153/166 đúng 13 lỗi cũ, frontend 77 đạt/1 skip, build đạt; ba phép thử phủ định đỏ rồi khôi phục xanh; người dùng báo checklist trình duyệt **14/14 đạt** | `688ff1c` (backend), `099a007` (frontend), `8845efc` (tài liệu); commit xác minh cuối (hash xem `git log`) | Kiểm tra trình duyệt do **người dùng tự thực hiện**; tên trình duyệt và phương thức/trạng thái mobile chưa cung cấp. Không làm KT-04; ngưỡng 30 ngày hay một tháng lịch còn chờ quyết định; `co-tenants` list và chore `test.env.template` tách task |
| KT-04 | TODO | — | — | |
| KT-05 | TODO | — | — | |
| KT-06 | TODO | — | — | |
| KT-07 | TODO | — | — | |
| KT-08 | TODO | — | — | |
| KT-09 | TODO | — | — | |
| KT-10 | TODO | — | — | |
| KT-11 | TODO | — | — | |
| KT-12 | TODO | — | — | |
| KT-13 | TODO | — | — | |
| KT-14 | TODO | — | — | |
| KT-15 | TODO | — | — | |

**Báo cáo cuối mỗi task — template**

```text
Task / FR / UC:
HEAD / branch trước và sau:
Source + test đã đọc (đường dẫn):
Hiện trạng đã xác minh và khoảng trống:
Danh sách file sửa, vì sao sửa:
Backend unit: lệnh + pass/fail/skip:
Integration: DB test đã xác nhận + lệnh + pass/fail/skip (hoặc CHƯA CHẠY):
Invariants: trước/sau (hoặc CHƯA CHẠY):
Frontend test: lệnh + pass/fail/skip:
Build frontend: PASS/FAIL/CHƯA CHẠY:
Phép thử phủ định: điều kiện tạm vô hiệu hóa, test đỏ, khôi phục xanh:
Kiểm tra UI thực tế/mobile: ĐÃ/CHƯA:
Regression Chủ trọ:
Git diff/check/status:
DB dev/thật có đụng đến? (phải là KHÔNG):
Điểm chưa rõ, quyết định cần xin:
Trạng thái: DONE / PENDING_VERIFY / BLOCKED:
Task kế tiếp đề xuất:
```

## 7. Prompt đầu tiên để giao Codex

```text
Hãy đọc AGENTS.md và khachthue.md trong repository hiện tại. Chỉ thực hiện KT-00, TUYỆT ĐỐI chưa code tính năng.
Đọc thực tế từng file nguồn/test theo danh sách KT-00; không lấy docs cũ làm bằng chứng hiện trạng. Đối chiếu SRS v0.4, data2.md, handoff, authz và Chủ trọ với app.js/routes/controllers/services/models/tests và frontend SPA.
Lập inventory route/API/request/response/owner checks/test + ma trận UC/FR→UI/API/test, chỉ ra những chỗ đã có và thiếu. Ghi baseline test đã chạy hoặc lỗi/chưa chạy trung thực. Không seed/migrate/reset database, không push/merge/xóa hay sửa file người dùng. Chỉ được cập nhật tài liệu khachthue.md để chốt bảng kiểm kê, và dừng xin duyệt trước KT-01.
```

## 8. Kết quả KT-00 tại HEAD `6b37e8c` (27/10/2026)

**Phạm vi và an toàn.** Branch `main`, HEAD `6b37e8c`; lúc bắt đầu `khachthue.md` đã untracked, không có thay đổi tracked. Đã đối chiếu SRS v0.4, `AGENTS.md`, `data2.md`, `chutro.md` (ưu tiên cập nhật mới), `docs/HANDOFF_TENANT.md`, `docs/AUTHZ_MATRIX.md`, README hai app, `docs/OCR_SETUP.md`; `src/app.js`, route/controller/service/middleware/model liên quan, scripts test/seed/invariant và test unit/integration liên quan; SPA `src/main.js`, `src/core/*`, shell, 5 tab tenant, inbox, shared view/form và test frontend. Source/test ở HEAD là bằng chứng hiện trạng; handoff và phần đầu `chutro.md` là lịch sử. **Không chạy integration, seed, migration, sync hoặc ghi DB trong KT-00.** `ql_phong_tro_test` là DB test MariaDB 10.4.32 cổng 3306 được người dùng cho phép tạo ở lượt trước; schema đã được đối chiếu 39/39 qua `schemaReadiness.service.js`. `phong_tro` không được truy cập trong KT-00.

### 8.1 Chỉnh các giả định của backlog theo source

| Mục kế hoạch cũ | Kết quả kiểm kê và cách hiểu cho task sau |
|---|---|
| `data2.md`/README/AGENTS ghi 37 bảng, migrations 004–016 | `data2.md` hiện có **39** `CREATE TABLE`; model registry `src/models/schema.js` có 39 bảng; migration mới nhất là `017_bill_drafts_schedule.sql` (thêm `NhatKyLapPhieu`, `ChiTietNhatKyLapPhieu`). `schema-contract.test.js` đạt. Không tự sửa tài liệu khác trong KT-00. |
| Cổng 3306 bị cấm toàn bộ trong kế hoạch cũ | Chỉ cấm DB dev/thật. `ql_phong_tro_test` trên 3306 là DB test riêng. `.env.test.local` dùng `DB_*`, **không phải** allowlist `TEST_DB_*` cho runner; `run-test-suite.js` có `DROP DATABASE` đầu lượt và cuối lượt, `verify-migrations.js` cũng drop/create. `TEST_KEEP_DATABASE=true` chỉ bỏ drop cuối, không bảo vệ đầu lượt. |
| KT-01 có thể dùng role lưu ở frontend để chặn chức năng | `core/session.js` lưu user/role ở `localStorage`, `module-registry.js` chỉ lọc tab; authority thực là JWT ở `middleware/auth.js` và `authorize.js`. `router.routeAllowed()` hiện trả true khi người dùng còn bất kỳ tab hợp lệ, dù route đang hỏi không hợp lệ; `renderRoute()` âm thầm chuyển về tab mặc định. Cần test cả điều hướng lẫn 403/404 server. |
| KT-02 chỉ hồ sơ và đổi mật khẩu | UC-01/FR-012…019 còn luồng **quên mật khẩu bằng SĐT**; `auth.routes.js` chưa có endpoint tương ứng, login screen chưa có UI. `PATCH /api/v1/account/password` có thật nhưng không thay thế UC-01. Cần bổ sung vào phạm vi task sau bằng quyết định rõ, không lặng lẽ bỏ UC-01. |
| KT-03 cần thêm endpoint me-scoped nếu thiếu | `GET /api/hop-dong` đã ghi đè filter `ma_khach_thue` từ JWT; `GET /api/hop-dong/:id` và `/:id/history` dùng `assertOwned`. Tái dùng các route này trước khi đề xuất route mới. `GET /api/v1/contracts/:id/violations` cũng có nhưng guard Chủ trọ chưa scoped theo căn trong chính route. |
| KT-07/08 form tay hiện có thể coi đủ UC-09 | Tab `tenant-meter.tab.js` chỉ POST kỳ/số, không gọi context/preview; backend `submit()` nhận `uploadToken` tùy chọn và có thể lưu không ảnh. SRS UC-09/FR-055…062 yêu cầu ảnh/OCR, xem trước và thông báo. `getContext()` hiện trả `submissionWindowOpen: true` cố định; không diễn giải là cửa sổ kỳ đã được kiểm tra. `docs/OCR_SETUP.md` còn mô tả token giữ trong bộ nhớ, trong khi service dùng HMAC stateless. |
| KT-12 chỉ cần thay form sự cố khách | `POST /api/v1/incidents` trong `incident.service.js` chưa kiểm `roomId` khách gửi có thuộc hợp đồng hiệu lực; list chỉ lọc người gửi. `POST /api/su-co` cũ lấy phòng từ hợp đồng nhưng không có đầy đủ contract v1. Cần vá guard server với test hai khách, không chỉ thay selector UI. Backend hiện cũng chỉ cho Chủ trọ PATCH/DELETE v1; FR-129/130 của khách còn thiếu. |
| KT-13 chuông khách trỏ inbox | `inbox.tab.js` thật là `/#/notifications/inbox` cho hai vai trò; `app-shell.js` lại đưa khách tới `/#/tenant/notifications` không có tab, sau đó router fallback về trang mặc định. |

### 8.2 Ma trận FR/UC → UI/API/model/test

`BE` là `phong-tro-backend/src`, `FE` là `phong-tro-frontend/src`. `EXISTS` chỉ có nghĩa là phần được nêu có thật trong source, không phải đã nghiệm thu end-to-end; integration nêu dưới đây là **test có trong repo, chưa chạy lượt này**.

| UC/FR | UI hiện tại | Route → controller/service → model chính | Test chứng cứ / trạng thái |
|---|---|---|---|
| UC-24, FR-011/197/198; UC-01, FR-012…019 | `FE/main.js`, `core/session.js`, shell profile modal; chưa có quên mật khẩu/đổi mật khẩu tenant | `/api/auth/login`, `/profile` → `auth.controller`/`auth.service` → `TaiKhoan`, `KhachThue`; `/api/v1/account/password` inline trong `mvp.routes.js` → `TaiKhoan` | `authz-ownership-policy.test.js`, `authz-route-manifest.test.js`; login **PARTIAL**, UC-01 **MISSING**. `auth.service.login` không có bộ đếm 5 lần sai, `auth.js` verify JWT nhưng không đọc trạng thái account mỗi request. |
| UC-07, FR-047/048/199 | `FE/modules/tenant/rental-info.tab.js` chỉ profile | `/api/hop-dong`, `/:id`, `/:id/history` → `hopDong.controller`/`hopDong.service` → `HopDong`, `PhongTro`, `LichSuSuaHopDong`, `LichSuGiaHanHopDong`; `/api/v1/contracts/:id/violations` → `contractViolation.service`/`ViPhamHopDong` | `contract-lifecycle-transfer.integration.test.js`, `authz-phase1.integration.test.js` (chưa chạy); API **EXISTS**, UI **PARTIAL**. |
| UC-07, FR-049 | Chưa có phần cọc tenant | `/api/dat-coc` role Chủ trọ; `HopDong.hasOne(TienCoc)` trong `models/index.js`, nhưng `getHopDongById` chưa include cọc | `authz-phase1.integration.test.js` chỉ guard Chủ trọ; tenant cọc **MISSING**. Không dùng route Chủ trọ làm API tenant. |
| UC-12, FR-081…086/174, BR-25/33 | `tenant-finance.tab.js` chỉ bảng kỳ/tổng/đã trả/còn nợ | `/api/khoan-phai-thu`, `/:id`, `/payment/list`, `/payment/:id` → `khoanPhaiThu.controller`/`khoanPhaiThu.service`, `thanhToan.service` → `ThanhToan`, `ChiTietThanhToan`, `GiaoDichThanhToan`, `KhoanThu`; `/api/v1/debt` → `debtLifecycle.service` | `billing-lifecycle.integration.test.js`, `authz-phase1.integration.test.js`, `frontend-bills-contract.test.js` (integration chưa chạy); API đọc **EXISTS**, UI chi tiết/lịch sử/nợ cũ **PARTIAL**, upload minh chứng khách **MISSING**. |
| UC-09, FR-055…062 | `tenant-meter.tab.js` chỉ form kỳ/số | `/api/v1/me/meter-reading-context`, `/me/meter-reading-ocr-previews`, `/me/meter-readings` → `meterReading.controller`/`.service` → `HopDong`, `ChiSoDien`; ảnh có `uploadToken` | `meter-reading.integration.test.js`, `frontend-f5g3-meter.test.js` (integration chưa chạy); API **PARTIAL** vì cửa sổ kỳ/cờ sửa tay/thông báo, UI **PARTIAL**. |
| UC-13/14, FR-087…112 | `tenant-requests.tab.js` chỉ tạo yêu cầu cơ bản | `/api/v1/requests` GET/POST → inline `mvp.routes.js`, `coTenant.service`, `moveOutRequest.service`, `contractLifecycle.service` → `YeuCau`, `YeuCauGiaHan`, `YeuCauTraPhong`, `HopDong` | `move-out-request-lifecycle.integration.test.js`, `contract-lifecycle-transfer.integration.test.js` (chưa chạy); API **PARTIAL**, UI theo dõi/validation 6/12 tháng/ngày trả **PARTIAL**. Direct renew trả 409 `DIRECT_RENEWAL_LOCKED`. |
| UC-08/28, FR-050…054/177…179 | Chưa có tab đề xuất tenant; Chủ trọ có `co-tenants.tab.js` và `requests.tab.js` | `/api/v1/co-tenants` GET/POST, `/co-tenant-proposals/:id` GET → `coTenant.service` → `YeuCau`, `DeXuatBanCungPhong`, `ThanhVienPhong` | `co-tenant-detail.integration.test.js`, `co-tenant-detail.test.js`, `frontend-f5g3-cotenants.test.js` (integration chưa chạy); API **PARTIAL**, UI tenant **MISSING**. |
| UC-18, FR-124…131 | `tenant-incidents.tab.js` form nhập `roomId`, chưa có list | `/api/v1/incident-categories` GET, `/incidents` GET/POST → `incident.service` → `SuCo`, `PhongTro`, `HopDong`; `/api/su-co` cũ → `tenant.controller` | `incident-link.integration.test.js`, `incident-form.test.mjs` chỉ phủ Chủ trọ/chọn form; API tenant **PARTIAL** (thiếu guard phòng, sửa/hủy), UI **PARTIAL**. |
| UC-25, FR-159/162 | `notifications/inbox.tab.js` dùng chung, chuông sai route | `/api/v1/notifications` GET, `/:id/read` PATCH → inline `mvp.routes.js` → `ThongBao`; `/api/thong-bao` cũ → `tenant.controller` | `notification-integrity.integration.test.js`, `notification-ownership.integration.test.js`, `ui2-shell.test.mjs` (integration chưa chạy); inbox **EXISTS**, chuông **PARTIAL**. |

### 8.3 API tenant thực tế và hợp đồng HTTP

Mọi route dưới `/api/v1` chạy qua `auth.js`; `mvp.routes.js` dùng `authorize(CHU_TRO/KHACH_THUE)` ở chỗ cần role. Route legacy chạy `auth.js` + `authorize(permission)` theo `config/roleAccess.js`. Legacy trả `{success,data,message}` và list có `pagination`; v1 thành công trả `{success,data}` hoặc `apiSuccess` thêm `meta,correlationId`. Joi lỗi 400; nghiệp vụ thường 400/409/422; auth thiếu/hết hạn 401; sai role 403; `assertOwned` trả 404 `RESOURCE_NOT_FOUND` cho ID không tồn tại/khác chủ. `errorHandler.js` bọc lỗi DB thành 500. **Không giả định tất cả route inline v1 đã dùng `assertOwned` hoặc cùng mã lỗi.**

| Method + route | Query/body/header chính → response | Guard thực tế / file |
|---|---|---|
| POST `/api/auth/login`; GET `/api/auth/profile` | `{ten_dang_nhap,mat_khau}` → `data:{token,user}`; profile → `data:TaiKhoan` kèm `khachThue` | Login public, profile JWT; `auth.routes.js`, `auth.controller.js`, `auth.service.js`. |
| PATCH `/api/v1/account/password` | `{currentPassword,newPassword}` → `{changed:true}`; sai mật khẩu/quy tắc 422 | JWT cả hai vai trò; `mvp.routes.js`. |
| GET `/api/hop-dong`, `/:id`, `/:id/history`; GET `/api/v1/contracts/:id/violations` | List `page,limit,ma_phong,trang_thai` → hợp đồng của principal; detail/history/violations theo `id` | List tenant ép `ma_khach_thue` từ JWT; detail/history `assertOwned`; violations tenant kiểm ID thuộc mình, Chủ trọ cần rà scope; `hopDong.controller/service`, `mvp.routes.js`. |
| GET `/api/khoan-phai-thu`, `/:id`, `/khach-thue/:khachThueId`; GET `/api/khoan-phai-thu/payment/list`, `/payment/:id` | List lọc `ky,page,limit` và query hợp lệ → phiếu đã gửi; detail có dòng tiền; payment list/detail theo bill | Controller tenant ép ID; service bill detail/payment detail `assertOwned`, phiếu nháp ẩn; `khoanPhaiThu.controller/service`, `thanhToan.service`. |
| GET `/api/v1/debt` | Không nhận filter tùy ý; `data[]` có `isOverdue`, `debtAgeDays`, `debtGroup` | Tenant ID từ JWT, Chủ trọ theo căn; `mvp.routes.js`, `debtLifecycle.service.js`. |
| GET `/api/v1/me/meter-reading-context?period=YYYY-MM` | `data:{room,previousReading,current,imagePolicy,submissionWindowOpen}` | Context suy hợp đồng tenant; `meterReading.controller/service`. |
| POST `/api/v1/me/meter-reading-ocr-previews` | multipart `file`, `period` (client không nên truyền `roomId`) → `uploadToken,ocrStatus,suggestedReading,warnings`; 400/413/415 | JPEG/PNG, max cấu hình; actor từ JWT; `meterReading.routes/controller/service`. |
| POST `/api/v1/me/meter-readings` | JSON `{period,readingValue,uploadToken?}` + `Idempotency-Key` → 201 DTO chỉ số `CHO_XAC_NHAN`; 422 dưới kỳ trước, 409 đã chốt | Hợp đồng tenant từ JWT; controller đòi header, service không đọc header trong `submit()` nên cần kiểm lại ngữ nghĩa idempotency; `meterReading.controller/service`. |
| GET `/api/v1/meter-readings[?period,status,page,pageSize]`, `/:readingId`; GET `/api/v1/private-files/:id` | List `data[]` + `meta` phân trang; detail DTO; file ảnh riêng | List tenant theo phòng các hợp đồng; detail/file qua `canRead`; cần test lịch sử phòng khác khách; `meterReading.controller.js`. |
| POST/GET `/api/v1/requests` | POST `{type:GIA_HAN|TRA_PHONG|DE_XUAT_BAN_CUNG_PHONG,content,requestedEndDate?,date?,earlyReturnReason?}` → 201 request; GET `data[]` | POST tenant only, hợp đồng từ JWT; GET tenant lọc `ma_khach_thue`; `mvp.routes.js` + các service nghiệp vụ. |
| POST/GET `/api/v1/co-tenants`; GET `/api/v1/co-tenant-proposals/:id` | POST `{name,phone,identity,birthDate,gender,address,relationship,startDate,note?}` → 201 `{request,proposal}`; GET list `ThanhVienPhong[]`; detail đề xuất | POST tenant; `coTenant.service` khóa phòng/kiểm sức chứa; detail hiện trả 403 cho khách khác thay vì 404 chuẩn; `mvp.routes.js`. |
| GET `/api/v1/incident-categories`; GET/POST `/api/v1/incidents` | GET danh mục đang hoạt động và list sự cố do mình gửi; POST `{roomId,type,priority,description,imageUrl?}` → 201 sự cố | POST có JWT nhưng tenant `roomId` chưa được đối chiếu hợp đồng; `incident.service.js`. PATCH/DELETE `/incidents/:id` chỉ Chủ trọ. |
| GET `/api/v1/notifications`; PATCH `/api/v1/notifications/:id/read` | `data:ThongBao[]`; PATCH → bản ghi đã đọc hoặc 404 | Lọc `ma_tai_khoan` từ JWT; `mvp.routes.js`. Legacy GET `/api/thong-bao` tương tự. |

**Nguồn tái sử dụng từ Chủ trọ:** `core/api.js` xử lý JWT, `success:false`, 401 và `postForm`; `module-registry.js`, `app-shell.js`, `shared/components/view.js`, `tab-factory.js`, `toast.js`, `idempotency.js` và token CSS. Backend dùng `ownership.service.js` (fail closed, 404), `propertyAccess.service.js`, audit/notification trong transaction, `billingPeriod.util.js`, `debtLifecycle.service.js`, `meterReading.service.js`, `coTenant.service.js`, `incident.service.js`. Tái dùng cấu trúc và response từ API; **không sao chép tính tiền/cọc/nước vào frontend**. `renderFormPage()` hiện thiếu trạng thái nút submit khi đang gửi; nên KT sau không dựa vào nó như bảo đảm chống gửi đôi.

### 8.4 Baseline và nguyên nhân lỗi

| Lệnh/kiểm tra tại HEAD | Kết quả |
|---|---|
| `node --env-file=.env.test.local scripts/run-test-suite.js unit` (backend) | **141 pass / 154, 13 fail, 0 skip**. Không chạy integration. |
| `node --test --test-concurrency=1 tests/*.test.mjs` (frontend) | **59 pass, 0 fail, 1 skip** (`dashboard-live.contract.test.mjs` cần live DB). Không build hoặc xem UI thực tế trong KT-00. |
| `db-write-guard.test.js` + `schema-contract.test.js` chạy riêng | **7/7 pass**. |
| Read-only schema check qua profile | MariaDB 10.4.32, `ql_phong_tro_test` tại 3306, **39/39 bảng**, `schemaReady=true`; xác nhận ở lượt tạo DB ngay trước KT-00. |

**13 lỗi unit đều là kiểm tra source frontend Chủ trọ, chưa chứng minh lỗi backend hay DB.** Danh sách theo file: `frontend-debts-contract.test.js` (2: regex nhóm nợ và câu chữ tài khoản khóa), `frontend-f5g3-cotenants.test.js` (1: link route người ở cùng cũ), `frontend-loading-errors.test.js` (1: markup lỗi cũ), `frontend-reports-screen.test.js` (5: test còn giả định toàn bộ logic trong `reports.tab.js`/`report.view.mjs`, trong khi màn hiện dùng `report.data/filter/screen/charts.mjs`), `incident-link-frontend.test.js` (1: form Chủ trọ hiện **thiếu** trường `previousIncidentId` dù API hỗ trợ), `stage6-spa-actions.test.js` (3: regex thanh toán/sự cố đặt logic ở tab thay vì helper, cùng regex Báo cáo cũ). Nhiều assertion cũ bị lệch cấu trúc sau tách module; **không tự sửa/nới test để xanh trong KT-00**. Riêng liên kết sự cố là khoảng trống chức năng nhìn thấy từ `incidents.tab.js` + `incident-form.mjs`; câu chữ tài khoản khóa và một số giả định nợ cần acceptance riêng trước khi kết luận regression. Frontend test 59/59 có chạy không phủ được 13 trường hợp này.

### 8.5 Checklist Chủ trọ, quyết định và cổng KT-01

- [x] Xác thực/API client/shell/tab factory, hợp đồng, phiếu, nợ, điện, yêu cầu, người ở cùng, sự cố và thông báo có thành phần dùng chung; các route Chủ trọ ghi tiền/cọc vẫn chỉ cho `CHU_TRO` (`roleAccess.js`, `mvp.routes.js`).
- [x] Phiếu nháp không hiện cho khách trước khi gửi (`khoanPhaiThu.service.js`, test `billing-lifecycle.integration.test.js` có trong repo); tiền đã thu và minh chứng chờ xác nhận là hai trạng thái khác nhau (`thanhToan.service.js`, `paymentConfirmation.service.js`).
- [ ] Chưa chạy integration/invariants trên 3306; runner còn drop/create. `verify-migrations.js` cũng phá DB đích. Muốn chạy cần cơ chế không phá DB giữ lại hoặc DB disposable khác được duyệt riêng.
- [ ] KT-01 cần xử lý route chuông không tồn tại, reload/back-forward, 401 giữ user cũ trong `localStorage`, `routeAllowed()` trả true quá rộng, và kiểm server 403/404. UI role lưu ở localStorage không phải phân quyền.
- [ ] Cần chủ dự án chốt phạm vi UC-01 quên mật khẩu và thứ tự xử lý 13 test Chủ trọ đỏ trước khi đặt mốc regression cho KT-01. Có thể hoàn tất KT-01 phần nền tảng với test mới riêng, nhưng **không được báo toàn bộ unit xanh** cho đến khi phân loại/xử lý đủ 13 lỗi.
- [ ] Các lỗ hổng cần test khi task tương ứng đến lượt: incident `roomId` khách tự khai; meter idempotency header chưa gắn khóa lưu; `co-tenant-proposals/:id` trả 403 thay vì 404 cho khách khác; `contracts/:id/violations` chưa scope Chủ trọ; `co-tenants` list Chủ trọ toàn hệ thống. Đây là phát hiện kiểm kê source, chưa xác nhận động vì integration chưa chạy.

**Kết luận cổng:** KT-00 hoàn tất mức kiểm kê tĩnh và baseline được phép. KT-01 **sẵn sàng về bản đồ mã và test**, nhưng còn cần người dùng duyệt phạm vi/baseline theo yêu cầu dừng ở KT-00. Chưa triển khai KT-01, chưa có commit, chưa có phép thử phủ định vì KT-00 không sửa mã. Các `EXISTS/PARTIAL/MISSING` trên đây phải được kiểm chứng động ở task triển khai tương ứng.

## 9. Kết quả KT-01 tại HEAD `6b37e8c` (27–28/10/2026) — `DONE` sau xác minh §9.7

Người dùng đã duyệt baseline KT-00, cho phép triển khai riêng KT-01 và tách quên mật khẩu UC-01 thành task khác. Không triển khai KT-02. Không tạo route, schema, migration, seed hay hệ thống đăng nhập mới. Không commit/push. `ql_phong_tro_test` trên MariaDB `127.0.0.1:3306` chỉ được dùng cho một phép thử **đọc** tài khoản và middleware JWT; `phong_tro` không được truy cập. Integration/invariants chưa chạy vì `run-test-suite.js` vẫn `DROP/CREATE` database đích.

### 9.1 File và hành vi đã đổi

| FR/phạm vi | File | Thay đổi | Test |
|---|---|---|---|
| UC-01 phần đăng nhập, UC-24; xác thực | `phong-tro-backend/src/middleware/auth.js`, `src/services/auth.service.js` | JWT hợp lệ còn phải khớp tài khoản đang `HOAT_DONG`, vai trò hiện tại và ID hồ sơ Khách thuê; tài khoản mất hiệu lực/đổi vai trò trả 401, sai vai trò trên route trả 403 qua `authorize.js`. Lỗi truy vấn DB chuyển `next(error)`, không giả thành 401. `/auth/profile` chỉ chọn các trường cần cho phiên, không đưa `mat_khau`/hash ra response. | `tests/kt01-auth-session.test.js` (6 ca), probe DB test chỉ đọc. |
| UC-01 phần session, SEC-03 | `phong-tro-frontend/src/core/api.js`, `session.js`, `main.js`, `session-draft.mjs` | Sau reload, gọi `/auth/profile` trước khi dựng shell; role hiển thị lấy từ response server. 401 của JSON/HTML/blob xóa cả token + user, phát một sự kiện hết phiên rồi về đăng nhập; 401 do đăng nhập sai không xóa form. Response 401 của request cũ không xóa phiên mới; 403/5xx không xóa phiên. Lưu tạm các trường form thường trong bộ nhớ khi 401 và chỉ khôi phục sau đăng nhập lại cùng tài khoản, không lưu mật khẩu/file; lỗi không phải 401 không dựng lại form. Khi profile lỗi mạng/5xx, hiển thị nút thử lại thay vì cho vào shell từ localStorage. | `tests/kt01-session-routing.test.mjs` (7 ca). |
| UC-24 điều hướng hai vai trò | `phong-tro-frontend/src/core/route-policy.mjs`, `module-registry.js`, `router.js`, `layout/app-shell.js` | Route chỉ hợp lệ khi có đúng tab cho vai trò đã xác minh; URL trái quyền/không tồn tại được thay bằng route mặc định qua `history.replaceState`, không thêm mục lịch sử gây vòng lặp Back. Chuông cả hai vai trò và logo Khách thuê dẫn tới route thực có. Khi thoát phiên, tháo listener `window`/`document` của shell để không nhân đôi callback khi đăng nhập lại. | `tests/kt01-session-routing.test.mjs`, frontend suite 66/67. |
| Hồi quy test Chủ trọ | `phong-tro-backend/tests/frontend-authz-errors.test.js`, `frontend-contract-print.test.js` | Cập nhật harness để đọc API client có helper `export` mới; test in hợp đồng kiểm tra request Bearer và URL thật bằng mock fetch, giữ nguyên điều kiện bảo vệ. | Hai test đạt. |
| Fixture kiểm tra quyền | `phong-tro-backend/tests/co-tenant-detail.integration.test.js`, `reservation-read.integration.test.js` | Tài khoản Chủ trọ B hoạt động khi kiểm tra 404 tài nguyên của A, sau đó khóa để kiểm 401 token cũ. Token `ADMIN` không gắn tài khoản hợp lệ được xem là chưa xác thực (401); ca Khách thuê thật sai vai trò vẫn kiểm 403. | Đã chạy riêng từng fixture trên DB disposable: 2/2 và 2/2; bất biến sau mỗi lượt đều 0. |

**Authority:** `localStorage` chỉ giữ phiên/gợi ý UI. Middleware server kiểm JWT cùng trạng thái/vai trò tài khoản trước các route bảo vệ; `authorize.js` và `ownership.service.js` tiếp tục thực thi quyền vai trò và phạm vi tài nguyên. KT-01 không tự sửa những route inline đã được ghi là có lỗ hổng riêng ở §8.5; các route đó thuộc task nghiệp vụ tương ứng.

### 9.2 Baseline trước/sau và phép thử phủ định

| Kiểm chứng | KT-00 trước | KT-01 sau |
|---|---:|---:|
| Backend unit `node --env-file=.env.test.local scripts/run-test-suite.js unit` | 141/154 đạt, **13 lỗi** | 149/162 đạt sau guard, **đúng 13 lỗi cũ**, 0 skip |
| Frontend `node --test --test-concurrency=1 tests/*.test.mjs` | 59 đạt, 1 skip | 66 đạt, 1 skip, 0 lỗi |
| Frontend `npm run build` | Chưa chạy | **Đạt và đã chạy lại khi đóng KT-01:** Vite 5.4.21, 86 module; `npm ci` trước build đã đạt |
| Middleware thật + DB test chỉ đọc | Chưa chạy | **Đạt:** JWT Khách thuê và Chủ trọ khớp tài khoản/hồ sơ ở `ql_phong_tro_test` cổng 3306 |
| Integration, invariants, kiểm tra trình duyệt | Chưa chạy | Hai fixture chọn lọc: **2/2 + 2/2 đạt**; 28 nhóm bất biến sau mỗi lượt đều 0. **Người dùng báo checklist trình duyệt 12/12 đạt**; tác nhân không trực tiếp chạy. Toàn bộ integration **CHƯA CHẠY**. |
| `git diff --check` | Không có patch tracked | **Đạt** |

Phép thử phủ định KT-01: tạm bỏ lọc vai trò ở `route-policy.mjs` làm test route đỏ 1/6, khôi phục xanh; tạm bỏ đối chiếu vai trò JWT/tài khoản ở `auth.js` làm test middleware đỏ 1/3, khôi phục xanh. Không giữ thay đổi phủ định trong working tree. `npm ci` báo 3 cảnh báo audit hiện hữu (1 moderate, 2 high); không chạy `npm audit fix` vì ngoài KT-01.

### 9.3 Phân loại chính xác 13 lỗi baseline được chấp thuận

| Nhóm lỗi cũ | Số | Kết luận từ assertion và source hiện tại |
|---|---:|---|
| `frontend-reports-screen.test.js` | 5 | **Test đọc cấu trúc cũ.** Màn Báo cáo đã tách logic sang `report.data/filter/screen/charts.mjs`; 5 test còn đòi event/biến/chuỗi cũ trong `reports.tab.js`, `report.view.mjs`. Bộ test Báo cáo frontend mới đạt, nhưng chưa kiểm UI thật. |
| `frontend-f5g3-cotenants.test.js`, `frontend-loading-errors.test.js`, `stage6-spa-actions.test.js` | 5 | **Assertion cũ theo vị trí/markup.** Đường tới người ở cùng hiện qua toolbar Cư dân; lỗi tải có UI retry nhưng markup khác; thanh toán/sự cố dùng helper và Báo cáo dùng `readCashflow(response)` sau refactor. Cần chuyển những test này sang hành vi khi đến task sửa Chủ trọ, không sửa trong KT-01. |
| `frontend-debts-contract.test.js` | 2 | **Hỗn hợp, chưa được nghiệm thu.** Test đòi `debtGroup.roomId/tenantId` và câu giải thích nợ sau thanh lý; UI hiện sắp theo phòng/khách từ `hopDong` và đánh dấu “Sau thanh lý”, nhưng không hiện câu đó. Test thứ hai có idempotency/disable submit thật, song thiếu câu “tài khoản khách đã khóa”. Cần xác nhận yêu cầu hiển thị/nhóm nợ trước khi sửa code hoặc cập nhật test; không coi tự động là test sai. |
| `incident-link-frontend.test.js` | 1 | **Lỗi chức năng thật:** form tạo sự cố Chủ trọ thiếu `previousIncidentId` dù backend đã hỗ trợ. Ngoài phạm vi nền tảng KT-01; giữ đỏ và đưa vào task Chủ trọ tương ứng. |

13 lỗi trên vẫn xuất hiện với **cùng tên test** sau KT-01; không nới assertion để xóa lỗi. Hai test `frontend-authz-errors`/`frontend-contract-print` phát sinh đỏ do cách harness đọc source API client sau thay đổi, đã được cập nhật để kiểm cùng hành vi hoặc mạnh hơn; chúng không thuộc 13 lỗi baseline.

### 9.4 Tiêu chí nghiệm thu và giới hạn

- [x] Đăng nhập dùng endpoint cũ; hai vai trò có route mặc định/chuông/inbox đúng; route trái vai trò chuyển về route hợp lệ.
- [x] Reload xác minh `/auth/profile` trước khi dựng shell; JWT/tài khoản/hồ sơ được so khớp ở server; 401 xóa phiên, 403 không xóa; không chuyển vòng lặp khi token hết hạn. Form thường chỉ khôi phục cho cùng tài khoản, mật khẩu/file không được lưu.
- [x] Test KT-01 mới và frontend test xanh; backend unit vẫn đúng 13 lỗi cũ; build frontend đã chạy lại đạt; phép thử phủ định đỏ rồi xanh.
- [x] Runner từ chối DB đích đã tồn tại, chỉ cho phép `ql_phong_tro_tmp_kt01_ci` với cờ disposable, allowlist, host/cổng chính xác; chỉ dọn DB do chính lượt tạo. Hai fixture integration đã kiểm động riêng và đạt 2/2 mỗi file, bất biến sau mỗi lượt đều 0; DB disposable được dọn, `ql_phong_tro_test` vẫn 39 bảng.
- [x] **Người dùng tự kiểm tra checklist trình duyệt và báo 12/12 đạt**; tác nhân không trực tiếp chạy trình duyệt. Tên trình duyệt và kết quả mobile chưa được cung cấp; không suy diễn là mobile đã đạt.
- [x] Đã ghi nhận tồn đọng có chủ ý: form modal bị đóng khi 401 và nội dung **chưa tự khôi phục**, chuyển sang task sau theo quyết định người dùng. 13 lỗi Chủ trọ ở §9.3 vẫn đỏ, gồm lỗi chức năng thật `previousIncidentId`; quên mật khẩu UC-01 là task riêng. Các tồn đọng này không nằm trong nghiệm thu KT-01, không mở KT-02 trong lượt này.

**Kiểm tra thủ công:** người dùng báo đã kiểm tra **12/12 đạt** cho checklist trình duyệt KT-01, gồm hai vai trò, logo/chuông, route chéo vai trò, Back/Forward/Refresh, token hết hiệu lực khi nhập form, đăng nhập lại cùng/khác tài khoản, sai mật khẩu, 403 và lỗi mạng. Đây là kết quả do **người dùng cung cấp**, không phải tác nhân tự chạy. Tên trình duyệt và trạng thái kiểm tra mobile vẫn chưa rõ. Giới hạn modal 401 nêu trên đã được tách khỏi KT-01.

### 9.5 Lượt xác minh KT-01 ngày 28/10/2026 — chỉ đọc/test/build

**Git trước và sau:** branch `main`, HEAD `6b37e8c` (`feat: complete owner interface updates`). `git status --short`, `git branch --show-current`, `git log -5 --oneline` đã chạy trước việc khác. Lúc bắt đầu còn 12 file tracked đang sửa và 5 đường dẫn untracked của KT-01 (kể cả `khachthue.md`); kiểm tra lại sau test/build vẫn đúng danh sách đó. Lượt này chỉ cập nhật `khachthue.md`, không sửa mã/test, không commit/push/reset/clean/checkout/stash.

| Kiểm tra đã chạy lại | Kết quả ngày 28/10/2026 | Đối chiếu §9.2 |
|---|---|---|
| `node --env-file=.env.test.local scripts/run-test-suite.js unit` trong backend | 160 test: **147 đạt, 13 lỗi, 0 skip**, exit 1 do đúng 13 lỗi đã duyệt | **Không đổi**; trùng toàn bộ tên test ở §9.3, không có lỗi mới. |
| `node --test --test-concurrency=1 tests/*.test.mjs` trong frontend | 67 test: **66 đạt, 0 lỗi, 1 skip**, exit 0 | **Không đổi**. |
| `npm run build` trong frontend | **PASS**, Vite 5.4.21, 86 module, exit 0 | **Không đổi**. |
| `git diff --check` | **PASS**, exit 0 | **Không đổi**. |
| Integration / invariants | **CHƯA CHẠY** | Runner `scripts/run-test-suite.js` còn `DROP DATABASE IF EXISTS` ở đầu và cuối; `scripts/verify-migrations.js` cũng `DROP/CREATE`. `TEST_KEEP_DATABASE=true` chỉ bỏ lần DROP cuối. |
| Trình duyệt / mobile | **CHƯA CHẠY** | Phiên này không có công cụ trình duyệt để kiểm UI localhost. |

**Phép thử phủ định:** không lặp lại trong lượt chỉ xác minh; bằng chứng đỏ rồi xanh của KT-01 nằm ở §9.2. **Regression Chủ trọ:** 13 lỗi unit cũ vẫn đúng nhóm/tên ở §9.3; chưa có bằng chứng integration hoặc UI thật. **DB:** không kết nối/ghi bất kỳ DB nào trong lượt này; `phong_tro`, `phong_tro_copy_ci`, schema 39 bảng và `.env` không thay đổi.

**Đề xuất duy nhất cho integration, CHƯA THỰC HIỆN — phương án (b): DB disposable riêng trên XAMPP 3306.** Tên đề xuất `ql_phong_tro_tmp_kt01_ci` (kết thúc `_ci`, khác DB giữ lại `ql_phong_tro_test`; tên ví dụ `ql_phong_tro_ci_tmp` không đạt regex `_test|_ci` hiện hành). Trước khi tạo, runner phải đọc `INFORMATION_SCHEMA.SCHEMATA` và **từ chối nếu DB đích đã tồn tại**; không được `DROP IF EXISTS` ở đầu. Chỉ sau khi xác nhận tên/host/port, cờ `TEST_DB_DISPOSABLE=true`, `TEST_DB_ALLOWED_NAME` khớp chính xác và runner ghi nhận DB do chính lượt đó tạo, cleanup mới được DROP đúng DB disposable. Nếu process chết trước cleanup, DB còn lại phải được giữ nguyên và lần sau từ chối chạy cho đến khi có quyết định riêng. `ql_phong_tro_test` phải luôn bị từ chối trong nhánh destructive.

| File dự kiến sửa **sau khi được duyệt** | Mục đích |
|---|---|
| `phong-tro-backend/scripts/run-test-suite.js` | Thêm preflight DB chưa tồn tại, ghi nhận DB do lượt này tạo, bỏ DROP đầu lượt và khóa cleanup theo đúng target/cờ; không lấy `DB_*` làm đích ghi. |
| `phong-tro-backend/src/config/testDatabaseSafety.js` | Chỉ cho phép cổng 3306 khi là tên disposable riêng, cờ xác nhận đúng và allowlist khớp; giữ guard 3307/DB dev hiện có. |
| `phong-tro-backend/tests/db-write-guard.test.js`, `tests/authz-runner-filter.test.js` | Test phủ định cho DB tồn tại, sai tên/cổng/cờ, DB chính/DB test giữ lại, crash trước cleanup; test đúng target được tạo/xóa một lần. |

**Rủi ro:** runner sẽ seed/ghi/xóa toàn bộ **DB disposable mới** và file upload tạm; lỗi guard hoặc cấu hình sai có thể xóa dữ liệu không chủ ý. Chưa xác nhận quyền `CREATE/DROP` của tài khoản MySQL test hoặc trạng thái không tồn tại của tên đề xuất; phải kiểm tra trước khi chạy. Không sửa `.env` hiện tại; các biến `TEST_*` fixture và thông tin đăng nhập phải được cung cấp riêng trong môi trường test, không in ra log/tài liệu.

**Lệnh dự kiến sau khi guard/test đã được duyệt và kiểm chứng (chưa chạy):** trong `phong-tro-backend`, đặt `TEST_DB_HOST=127.0.0.1`, `TEST_DB_PORT=3306`, `TEST_DB_NAME=TEST_DB_ALLOWED_NAME=ql_phong_tro_tmp_kt01_ci`, `TEST_DB_DISPOSABLE=true` và các `TEST_*` fixture từ profile test được duyệt; kiểm DB đích chưa tồn tại bằng truy vấn chỉ đọc; chạy `node --env-file=.env.test.local --test --experimental-test-isolation=none --test-concurrency=1 tests/db-write-guard.test.js tests/authz-runner-filter.test.js`, sau đó `node --env-file=.env.test.local scripts/run-test-suite.js integration co-tenant-detail`, `node --env-file=.env.test.local scripts/run-test-suite.js integration reservation-read` và toàn bộ integration/invariants nếu hai ca đầu đạt. `co-tenant-detail.integration.test.js` và `reservation-read.integration.test.js` đã sửa fixture trong KT-01 nhưng **chưa kiểm động**. Không chạy lệnh này trên `ql_phong_tro_test`.

**Checklist trình duyệt để người dùng tự kiểm:** đăng nhập Khách thuê và Chủ trọ; thử logo/chuông, dán route chéo vai trò và Back/Forward/Refresh; thay token đang dùng bằng token vô hiệu khi đang nhập form rồi gửi request, đăng nhập lại cùng tài khoản và tài khoản khác; thử sai mật khẩu, 403 và mất mạng. Kết quả của tất cả bước này là **CHƯA CHẠY**. Khi 401 xảy ra trong form modal, modal bị đóng và nội dung **chưa tự khôi phục**; cần người dùng quyết định xử lý ngay trong KT-01 hay chuyển task sau.

**Trạng thái:** KT-01 giữ `PENDING_VERIFY` đến khi có bằng chứng integration an toàn và kiểm tra trình duyệt. Dừng trước mọi thay đổi runner, DB disposable, modal và KT-02 để chờ quyết định người dùng.

### 9.6 Guard và integration KT-01 ngày 28/10/2026 — kết quả sau phê duyệt

**Phạm vi và Git:** người dùng duyệt tạo/xóa duy nhất `ql_phong_tro_tmp_kt01_ci` trên MariaDB `127.0.0.1:3306` và chuyển việc giữ nội dung form modal qua 401 sang task sau. Trước sửa đã chạy `git status --short`, `git branch --show-current`, `git log -5 --oneline`: nhánh `main`, HEAD `6b37e8c`; 12 file tracked KT-01 đang sửa và 5 đường dẫn untracked có chủ ý như §9.5. Không reset/clean/checkout/stash/commit/push, không đổi `.env`.

| File sửa trong lượt | Lý do |
|---|---|
| `phong-tro-backend/scripts/run-test-suite.js` | Kiểm tra `INFORMATION_SCHEMA.SCHEMATA` và từ chối nếu DB đã có; bỏ DROP đầu lượt; `CREATE DATABASE` không dùng `IF NOT EXISTS`; chỉ cleanup khi cờ `createdThisRun` được đặt sau CREATE thành công. Process dừng đột ngột để lại DB thì lần chạy sau sẽ từ chối, không xóa dữ liệu còn lại. |
| `phong-tro-backend/src/config/testDatabaseSafety.js` | Guard riêng cho runner chỉ nhận đúng tên `ql_phong_tro_tmp_kt01_ci`, `TEST_DB_DISPOSABLE=true`, `TEST_DB_ALLOWED_NAME` khớp, host `127.0.0.1`, port `3306`. `ql_phong_tro_test`, `phong_tro`, `phong_tro_copy_ci` và tên khác đều bị từ chối làm đích destructive. |
| `phong-tro-backend/tests/db-write-guard.test.js`, `tests/authz-runner-filter.test.js` | Test từ chối DB đã tồn tại, sai tên/allowlist/cờ/host/cổng và DB giữ lại; kiểm tra truy vấn preflight trước CREATE. |
| `khachthue.md` | Ghi mốc test, giới hạn và trạng thái KT-01 sau integration. Hai fixture `co-tenant-detail.integration.test.js` và `reservation-read.integration.test.js` là sửa đổi KT-01 đã có từ trước; lượt này chỉ chạy, không sửa fixture. |

| Kiểm chứng | Kết quả |
|---|---|
| Backend unit `node --env-file=.env.test.local scripts/run-test-suite.js unit` | **149/162 đạt, 13 lỗi, 0 skip**; exit 1 chỉ do đúng 13 tên test cũ ở §9.3. Trước guard là 147/160, cùng 13 lỗi. Không nới assertion, không sửa lỗi Chủ trọ. |
| Frontend `node --test --test-concurrency=1 tests/*.test.mjs` | **66/67 đạt, 0 lỗi, 1 skip**. |
| Guard chọn lọc | `db-write-guard.test.js`, `authz-runner-filter.test.js`: **10/10 đạt**; cùng hai test legacy liên quan runner: **17/17 đạt**. |
| Phép thử phủ định guard | Tạm bỏ điều kiện từ chối DB đã tồn tại: `authz-runner-filter` đỏ đúng ca “pre-existing disposable database” (thiếu rejection); khôi phục xanh. Tạm bỏ allowlist tên: `db-write-guard` đỏ đúng ca `ql_phong_tro_test` được chấp nhận; khôi phục xanh. Không giữ mã đột biến. |
| Integration `co-tenant-detail` | **2/2 đạt**, exit 0; 28 nhóm bất biến sau integration bằng 0. |
| Integration `reservation-read` | **2/2 đạt**, exit 0; 28 nhóm bất biến sau integration bằng 0. |
| DB trước/sau từng lượt | Preflight chỉ đọc thấy MariaDB `10.4.32`, `@@port=3306`; DB disposable chưa tồn tại. Sau mỗi lệnh, DB disposable không còn; `ql_phong_tro_test` vẫn **39 bảng**. `phong_tro` và `phong_tro_copy_ci` không xuất hiện trên server này, không kết nối/ghi vào hai DB đó. |
| Invariants trước seed; toàn bộ integration; verify-migrations; trình duyệt/mobile | **CHƯA CHẠY** trong lượt này. Chỉ chạy invariants tự động sau từng fixture; không chạy migration/seed riêng hoặc runner trên DB khác. |
| Frontend build | **CHƯA CHẠY LẠI** trong lượt này; kết quả PASS của §9.5 vẫn là mốc gần nhất. |
| `git diff --check` | **PASS** trước integration và sau các sửa mã; kiểm tra cuối lượt ghi bên dưới. |

**Lệnh integration:** trong `phong-tro-backend`, truyền qua môi trường của từng lệnh `TEST_DB_NAME=TEST_DB_ALLOWED_NAME=ql_phong_tro_tmp_kt01_ci`, `TEST_DB_HOST=127.0.0.1`, `TEST_DB_PORT=3306`, `TEST_DB_DISPOSABLE=true`; nạp fixture từ `test.env.template` và thông tin kết nối hiện có từ `.env.test.local` bằng `node --env-file=test.env.template --env-file=.env.test.local scripts/run-test-suite.js integration co-tenant-detail`, rồi cùng lệnh với filter `reservation-read`. Không ghi giá trị bí mật vào tài liệu/log. Kiểm tra chỉ đọc trước và sau mỗi lần; không chạy toàn bộ integration.

**Giới hạn:** việc giữ nội dung form modal qua 401 đã được người dùng chủ động chuyển sang task sau. Chưa có bằng chứng thao tác trình duyệt cho đăng nhập hai vai trò, logo/chuông, route chéo vai trò, Back/Forward/Refresh, token hết hạn khi nhập form, đăng nhập lại cùng/khác tài khoản, sai mật khẩu, 403 và lỗi mạng. 13 lỗi baseline Chủ trọ vẫn giữ nguyên, trong đó thiếu trường liên kết sự cố là lỗi chức năng đã biết. Toàn bộ integration và kiểm tra UI thật chưa chạy; kết quả hai fixture không đại diện cho toàn bộ hệ thống.

**Nợ test cũ:** `stage7-integration-fixture.test.js` vẫn dò chuỗi `DROP DATABASE IF EXISTS` bằng regex trên source, nay chỉ khớp dòng chú thích giải thích lệnh bị cấm; test đó không chứng minh hành vi guard mới. Bằng chứng từ chối DB tồn tại nằm ở test mock `authz-runner-filter.test.js` và hai phép thử phủ định nêu trên. Không sửa test legacy này vì ngoài danh sách file được phép trong lượt này.

**Trạng thái:** KT-01 tiếp tục `PENDING_VERIFY` đến khi người dùng gửi kết quả kiểm tra trình duyệt. Không mở KT-02. Không có quyết định mới cần xin trong lượt này; việc còn lại là checklist trình duyệt §9.4 và xử lý phần modal ở task sau theo quyết định đã duyệt.

### 9.7 Đóng KT-01 ngày 28/10/2026 — xác minh cuối

**Git:** đã chạy `git status --short`, `git branch --show-current`, `git log -5 --oneline` trước khi làm. Nhánh `main`, HEAD `6b37e8c` không đổi; các file KT-01 vẫn chưa commit. Lượt này chỉ sửa `khachthue.md`, không sửa mã, test, `.env` hoặc kết nối DB; không commit/push.

| Bước xác minh cuối | Kết quả |
|---|---|
| `npm run build` trong `phong-tro-frontend` | **PASS**, Vite 5.4.21, 86 module, exit 0. |
| `node --test --test-concurrency=1 tests/*.test.mjs` trong `phong-tro-frontend` | **66 đạt, 0 lỗi, 1 skip**, exit 0. |
| `node --env-file=.env.test.local scripts/run-test-suite.js unit` trong `phong-tro-backend` | **149 đạt/162, đúng 13 lỗi cũ, 0 skip**; exit 1 do baseline đã duyệt. Đối chiếu tên 13 lỗi với lượt trước: trùng hoàn toàn, không có lỗi mới. |
| `git diff --check` | **PASS** trước cập nhật tài liệu; kiểm tra cuối sau cập nhật tài liệu ghi ở báo cáo. |
| Integration/invariants | Kế thừa bằng chứng chạy thật ở §9.6: `co-tenant-detail` **2/2**, `reservation-read` **2/2**, 28 nhóm bất biến sau mỗi lượt bằng 0 trên DB disposable `ql_phong_tro_tmp_kt01_ci` MariaDB `127.0.0.1:3306`. Lượt đóng KT-01 không kết nối DB. |
| Phép thử phủ định | Kế thừa §9.2 và §9.6: bỏ guard vai trò, đối chiếu JWT/tài khoản, từ chối DB tồn tại và allowlist đều làm test tương ứng đỏ; khôi phục xanh. Không lặp mutation trong lượt chỉ đóng task. |
| UI thực tế/mobile | **Người dùng báo checklist trình duyệt 12/12 đạt**. Tác nhân không tự chạy trình duyệt. Tên trình duyệt và trạng thái mobile chưa được cung cấp; không ghi nhận mobile đạt. |

**Tồn đọng đã chấp thuận:** khôi phục nội dung form modal sau 401 chuyển task sau; 13 lỗi unit Chủ trọ còn đỏ, trong đó form sự cố thiếu `previousIncidentId` là lỗi chức năng thật; quên mật khẩu UC-01 là task riêng. Toàn bộ integration và invariants trước seed không chạy trong phạm vi KT-01. Các giới hạn này không được ghi thành đã hoàn tất.

**Trạng thái:** KT-01 `DONE` với bằng chứng test và kết quả trình duyệt do người dùng báo. KT-02 vẫn `TODO`; lượt này dừng ở việc đề xuất nhóm commit, chờ người dùng duyệt trước mọi commit.

## 10. KT-02 Hồ sơ tài khoản và đổi mật khẩu (28/10/2026) — `DONE`

**Task / FR / UC:** Chỉ KT-02, UC-24 và FR-197–198. Profile Khách thuê chỉ đọc từ `GET /api/auth/profile`, không suy tạo email. Đổi mật khẩu qua `PATCH /api/v1/account/password`. Không thực hiện KT-03 hay quên mật khẩu qua SĐT.

**HEAD / branch trước và sau:** trước `9d18071` / `main`; mã backend `a7691ff`, frontend `c11e84c`, tài liệu trong commit riêng sau đó. Không push/merge. Trước sửa working tree sạch; chỉ các file KT-02 liệt kê dưới đây được commit.

**Source và test đã đọc:** `src/app.js`, `src/routes/auth.routes.js`, `src/routes/mvp.routes.js`, `src/controllers/auth.controller.js`, `src/services/auth.service.js`, `src/middleware/auth.js`, `src/middleware/authorize.js`, model `TaiKhoan`/`KhachThue`/`ChuTro`, `src/core/api.js`, `src/core/session.js`, `src/layout/modals.js`, `src/main.js`, tab hồ sơ Khách thuê, test KT-01 và các test auth hiện hành. Cả hai endpoint đã được mount tại HEAD trước sửa; không cần DDL.

**File sửa và lý do:** backend `src/services/auth.service.js` phát hành JWT có claim vân tay HMAC ngắn của hash mật khẩu, tạo token mới sau đổi mật khẩu và ghi audit không chứa bí mật; `src/middleware/auth.js` đối chiếu claim với DB, từ chối token cũ/thiếu claim bằng 401 và chặn route Khách thuê cần đổi mật khẩu bằng 403 `PASSWORD_CHANGE_REQUIRED`; `src/routes/mvp.routes.js` nối route PATCH với service; `src/controllers/auth.controller.js` trả trạng thái cần đổi trong profile. Frontend `src/core/session.js` thay token phiên sau đổi; `src/layout/modals.js` lấy profile thật, chỉ hiển thị trường đọc, validate form và chống gửi đôi; `src/main.js` mở form bắt buộc và tải lại phiên sau đổi; `src/modules/tenant/rental-info.tab.js` ghi rõ hồ sơ chỉ đọc. Test mới: `tests/kt02-password-session.test.js`, `tests/kt02-password-session.integration.test.js`, `tests/kt02-profile-password.test.mjs`; cập nhật fixture token trong `tests/kt01-auth-session.test.js` để phản ánh claim mới. Không đổi `src/app.js`, `authorize.js`, schema, `.env` hay API client chung.

**Quy tắc bảo mật:** claim vân tay được tính từ HMAC-SHA-256 với khóa JWT và password hash, cắt còn 16 ký tự; middleware đọc hash từ DB mỗi request và so khớp. Claim chỉ nằm trong payload JWT, không có trường vân tay/hash riêng trong JSON user/profile, log hay DOM. JWT là chuỗi có thể giải mã payload; không xem claim là bí mật. Token cũ thiếu claim bị 401 và cần đăng nhập lại một lần. Với Khách thuê đăng nhập bằng mật khẩu khởi tạo `1`, token mang `mustChangePassword`; chỉ GET profile và PATCH password được qua guard, route khác nhận 403 nên phiên không bị xóa. Chủ trọ không bị áp quy tắc mật khẩu `1`. Sau đổi thành công frontend lưu token mới, người dùng tiếp tục phiên.

| Kiểm chứng | Kết quả |
|---|---|
| Backend unit: `node --env-file=.env.test.local scripts/run-test-suite.js unit` | **153/166 đạt, 13 lỗi cũ, 0 skip**; tên 13 lỗi so với baseline trước sửa trùng hoàn toàn, không có lỗi mới. KT-02 unit **4/4**. Lỗi `previousIncidentId` trong baseline Chủ trọ vẫn là lỗi chức năng thật, không sửa/nới assertion. |
| Frontend: `node --test --test-concurrency=1 tests/*.test.mjs` | **72 đạt, 0 lỗi, 1 skip**; KT-02 **6/6**. |
| Build: `npm run build` | **PASS**, Vite 5.4.21, 86 modules. |
| Integration chọn lọc: `node --env-file=test.env.template --env-file=.env.test.local scripts/run-test-suite.js integration kt02-password-session` | **1/1 đạt** trên duy nhất DB disposable `ql_phong_tro_tmp_kt01_ci`, MariaDB `127.0.0.1:3306`. Biến môi trường riêng của lệnh: `TEST_DB_NAME=TEST_DB_ALLOWED_NAME=ql_phong_tro_tmp_kt01_ci`, `TEST_DB_HOST=127.0.0.1`, `TEST_DB_PORT=3306`, `TEST_DB_DISPOSABLE=true`, `TEST_KEEP_DATABASE=false`. Guard kiểm tra DB chưa tồn tại; runner tạo và dọn đúng DB này. |
| Invariants/DB | 28 nhóm bất biến **sau integration bằng 0**; invariants trước seed không chạy riêng. Trước và sau lượt, `ql_phong_tro_tmp_kt01_ci` không tồn tại, `ql_phong_tro_test` còn 39 bảng; không ghi hoặc kết nối vào `phong_tro`/`phong_tro_copy_ci`. Không chạy migration/seed riêng hay toàn bộ integration. |
| Phép thử phủ định | Tạm bỏ kiểm mật khẩu hiện tại: test sai mật khẩu cũ đỏ; khôi phục xanh. Tạm bỏ so khớp vân tay: test token cũ 401 đỏ; khôi phục xanh. Tạm bỏ chặn `mustChangePassword`: test 403 đỏ; khôi phục xanh. Không giữ mã đột biến. |
| `git diff --check`, `node --check` | PASS trên mã và test sau sửa; `git diff --check` sau commit tài liệu `573ac80` cũng PASS. |
| Trình duyệt/mobile | **Người dùng xác nhận checklist trình duyệt KT-02 13/13 đạt, không có mục lỗi**. Tên trình duyệt chưa được cung cấp. Mobile **chưa thử**; tác nhân không tự chạy trình duyệt. |

**Checklist người dùng tự kiểm:** (1) Khách thuê mật khẩu `1` đăng nhập được nhưng chỉ vào profile/form đổi mật khẩu; route khác trả 403 và không mất phiên. (2) Nhập sai mật khẩu cũ, mật khẩu mới thiếu/sai quy tắc, nhấn gửi liên tiếp và lỗi mạng: lỗi rõ, không gửi đôi, dữ liệu form không lộ. (3) Đổi đúng: nhận token mới, vào được chức năng Khách thuê; token cũ ở tab khác nhận 401 và về đăng nhập. (4) Khách thuê dùng mật khẩu khác `1` và Chủ trọ đăng nhập/điều hướng như cũ. (5) Kiểm tra trên mobile và trường hợp refresh/back.

**Tồn đọng đã tách task:** (1) khóa đăng nhập sau 5 lần sai/15 phút cùng quên mật khẩu SĐT; (2) hết phiên sau 30 phút không hoạt động và đổi TTL JWT theo SEC-08; (3) buộc Chủ trọ đổi mật khẩu khởi tạo `1`; (4) giữ nội dung form modal sau HTTP 401. 13 lỗi baseline Chủ trọ còn nguyên. Không có DDL trong KT-02.

**Trạng thái:** `DONE` dựa trên kết quả test tự động và checklist trình duyệt **do người dùng thực hiện**. Mobile chưa thử, tên trình duyệt chưa cung cấp. Đã commit theo nhóm được duyệt, không push/merge, không mở KT-03.

**Xác minh sau commit `573ac80`:** backend unit 153/166, đúng 13 tên lỗi cũ ở §9.3; frontend 72 đạt/1 skip; build PASS; `git diff --check` PASS. Không chạy lại integration hoặc kết nối DB trong lượt đóng task.

## 11. KT-03 Phòng thuê và hợp đồng (28/10/2026) — `DONE`

**Task / FR / UC:** KT-03, UC-07, FR-047–048, BR-02/13. Chỉ đọc hợp đồng của Khách thuê; không làm cọc KT-04, không đổi ngưỡng cron, không thêm endpoint/DDL.

**HEAD / branch:** trước `4395111` / `main`; sau mã/tài liệu `8845efc`, rồi commit xác minh cuối (hash xem `git log`); các commit KT-03 ghi ở §6. Không push/merge. Working tree sạch trước sửa; các thay đổi dưới đây chỉ thuộc KT-03.

**Source và test đã đọc:** `src/app.js`, `routes/hopDong.routes.js`, `routes/mvp.routes.js`, `controllers/hopDong.controller.js`, `services/hopDong.service.js`, `contractViolation.service.js`, `contractLifecycle.service.js`, `ownership.service.js`, `propertyAccess.service.js`, `middleware/auth.js`, `authorize.js`, model `HopDong`, `PhongTro`, `CanTro`, `LichSuSuaHopDong`, `LichSuGiaHanHopDong`, `LichSuChuyenPhong`, `ViPhamHopDong`; frontend `core/api.js`, `shared/components/view.js`, `tab-factory.js`, `modules/tenant/rental-info.tab.js`, tab hợp đồng Chủ trọ và test quyền/hợp đồng hiện có.

**File sửa:** `routes/hopDong.routes.js` chỉ cho Chủ trọ gọi `/expiring`; `routes/mvp.routes.js` dùng `assertOwned` khi đọc vi phạm; `services/contractViolation.service.js` kiểm sở hữu trong transaction trước mọi ghi/audit; `services/hopDong.service.js` kèm `CanTro.ten_can` trong detail đã được kiểm quyền; `docs/AUTHZ_MATRIX.md` ghi phạm vi thực tế. `modules/tenant/rental-info.tab.js` hiển thị danh sách hiện hành/lịch sử và modal chi tiết đọc ba API; `modules/tenant/rental-contract.model.mjs` định dạng dữ liệu và escape; `shared/components/tab-factory.js` thêm factory chỉ đọc với loading/error/retry, không đổi hành vi factory Chủ trọ. Test mới: `tests/kt03-contract-read.integration.test.js`, `tests/kt03-rental-contract.test.mjs`.

**API và quy tắc:** list `/api/hop-dong` đã ép `ma_khach_thue` theo JWT; detail/history dùng `assertOwned`. GET/POST `/api/v1/contracts/:id/violations` nay cùng kiểm chủ sở hữu; khách khác/Chủ trọ khác/ID thiếu cùng 404 `RESOURCE_NOT_FOUND`, Khách thuê POST 403, POST từ chối không đổi `ViPhamHopDong` hoặc `AuditLog`. `/api/hop-dong/expiring` chỉ Chủ trọ, vẫn lọc căn. UI không gọi `/expiring`, không suy trạng thái theo ngày, không cho khách sửa/gia hạn. Giá hiển thị lấy `HopDong.gia_thue` và các đơn giá trong hợp đồng, không lấy `PhongTro.gia_thue`; trường null hiển thị `—`. Lịch sử giá/gia hạn/chuyển phòng và vi phạm đọc từ API thật. Không có hợp đồng hiển thị empty state rõ ràng.

| Kiểm chứng | Kết quả |
|---|---|
| Backend unit: `node --env-file=.env.test.local scripts/run-test-suite.js unit` | **153/166 đạt, đúng 13 lỗi baseline §9.3, 0 skip**; không có lỗi mới. |
| Frontend: `node --test --test-concurrency=1 tests/*.test.mjs` | **77 đạt, 0 lỗi, 1 skip**; KT-03 **5/5**, đã chạy lại sau chỉnh listener phiên. |
| Build: `npm run build` | **PASS**, Vite 5.4.21, 87 modules, đã chạy lại sau chỉnh listener phiên. |
| Integration chọn lọc | **1/1 đạt**: `run-test-suite.js integration kt03-contract-read` với `TEST_DB_NAME=TEST_DB_ALLOWED_NAME=ql_phong_tro_tmp_kt01_ci`, `TEST_DB_HOST=127.0.0.1`, `TEST_DB_PORT=3306`, `TEST_DB_DISPOSABLE=true`, `TEST_KEEP_DATABASE=false`, `TEST_DB_USER/PASSWORD` từ `.env.test.local` chỉ trong môi trường lệnh. Guard từ chối DB tồn tại; kiểm tra trước thấy DB disposable chưa có. |
| Invariants và DB | **28 nhóm sau integration bằng 0**; không chạy invariants trước seed riêng. Sau mỗi lượt runner dọn DB disposable; truy vấn chỉ đọc sau cùng thấy `ql_phong_tro_test` vẫn 39 bảng và DB disposable không còn. Không ghi/kết nối vào `phong_tro` hoặc `phong_tro_copy_ci`. |
| Phép thử phủ định | Tạm bỏ lần lượt guard GET vi phạm, guard POST vi phạm và quyền Chủ trọ `/expiring`: mỗi lần fixture KT-03 **đỏ 0/1**; khôi phục toàn bộ guard rồi chạy lại **xanh 1/1**, bất biến 0. Không giữ mã sai. |
| Theo dõi file tracked | `git status --short` trước/sau từng test và runner không thấy file tracked nào bị xóa/sửa ngoài KT-03; `test.env.template` không mất trong lượt này. |
| `node --check`, `git diff --check`; trình duyệt/mobile | `node --check` **PASS** cho 9 file JS thay đổi; `git diff --check` **PASS** sau cập nhật tài liệu. **Người dùng tự báo 14/14 mục trình duyệt đạt**, không có mục lỗi/chưa kiểm; tác nhân không tự chạy trình duyệt. Tên trình duyệt và phương thức/trạng thái mobile chưa được cung cấp. |

**Tồn đọng/điểm quyết định:** SRS nói cảnh báo trước “một tháng lịch”, runtime `contractWarningDays` mặc định 30 ngày; người dùng đã yêu cầu **không đổi trong KT-03**, cần Chủ dự án chốt ở task riêng. `GET /api/v1/co-tenants` vẫn trả danh sách toàn hệ thống cho Chủ trọ, để task người ở cùng; không gọi trong KT-03. Nguyên nhân `test.env.template` từng mất chưa chứng minh, **không tái hiện trong KT-03**; chore điều tra tác nhân/cleanup tracked-file riêng sau KT-03. Không sửa 13 lỗi baseline Chủ trọ, gồm thiếu `previousIncidentId` là lỗi chức năng thật. Bốn việc tách từ KT-02 (§10) vẫn trong backlog: khóa đăng nhập 5 lần sai/15 phút cùng quên mật khẩu SĐT, hết phiên 30 phút không hoạt động và TTL JWT, buộc Chủ trọ đổi mật khẩu khởi tạo `1`, giữ nội dung form modal qua 401.

**Checklist trình duyệt người dùng tự kiểm:** Khách có hợp đồng xem đúng hợp đồng hiện hành và hợp đồng trước đây; khách chưa có hợp đồng thấy empty state; khách A thử ID hợp đồng khách B qua URL/API nhận 404 ở detail/history/violations; kiểm lịch sử đổi giá, gia hạn, chuyển phòng và ghi chú vi phạm; thử retry khi lỗi mạng, mobile và đăng nhập Chủ trọ để xác nhận màn hợp đồng cũ vẫn hoạt động. **Người dùng xác nhận 14/14 mục đều đạt, không báo mục lỗi/chưa kiểm; KT-03 DONE.** Tên trình duyệt và phương thức/trạng thái mobile chưa được cung cấp, nên không ghi nhận kiểm mobile riêng là đã đạt.
