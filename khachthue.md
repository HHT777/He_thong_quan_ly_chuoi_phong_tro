# KẾ HOẠCH TRIỂN KHAI CHỨC NĂNG KHÁCH THUÊ — CODEX TASKS

> Cập nhật hiện hành: **KT-00…KT-11 DONE**, giới hạn nghiệm thu xem §6 và các mục kết quả; chore padding đã commit tại §23. **KT-12 đã kiểm động trên MariaDB: case KT-12/migration/28 invariants đạt, đã vá deadlock; BLOCKED vì quét47 file integration còn29 lỗi (§24.12).** Uploads2 file/hash đã duyệt không đổi. Trình duyệt/mobile chờ người dùng. KT-13 PENDING_VERIFY ở §25 do kiểm chứng DB bị chặn; không làm KT-14.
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
- **Quyết định chủ dự án 29/10/2026, KT-07:** Khách thuê không nhập tay/sửa số điện, kể cả OCR lỗi; chỉ gửi qua ảnh/OCR, server lấy giá trị từ kết quả OCR đã ký và gắn đúng JWT/phòng/kỳ. OCR không sẵn sàng/không đọc được thì báo liên hệ Chủ trọ, không có fallback nhập số. Chủ trọ giữ luồng nhập tay hiện hành. Đây là thay đổi đã được người dùng chỉ định so với SRS UC-09 A2/FR-060/Q-09; không tự sửa SRS hoặc đổi kỳ/hạn/giá điện.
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

### KT-04 Chi tiết cọc của khách — `DONE`
**SRS:** UC-07, FR-049. **Phụ thuộc:** KT-03.

- Hiển thị số phải cọc, đã nhận, ngày nhận, hoàn/khấu trừ và trạng thái **theo nguồn sổ cọc thực tế**, không tự suy luận cọc được nhận chỉ vì có bản ghi.
- Nếu cần API mới, dùng read-only me-scope và kiểm tra FK khách-hợp đồng-phòng-căn. Không hiển thị nghiệp vụ xác nhận nhận tiền cho Khách thuê.
- Test: không lộ cọc người khác; cọc chưa nhận/đã nhận/đã hoàn/khấu trừ, nhiều hợp đồng; sai role.

### KT-05 Khoản phải trả, phiếu và lịch sử thanh toán — `DONE`
**SRS:** UC-12, BR-12/13; tra FR-081…086, FR-144…157, FR-171…176 đúng bảng. **Phụ thuộc:** KT-03.

- Tổng quan kỳ hiện tại + lịch sử kỳ; chi tiết khoản phòng/điện/nước/dịch vụ/phát sinh/giảm trừ đúng khoản phải thu server; chi tiết đã thu/chưa xác nhận/còn thiếu/nợ cũ; lọc kỳ, xem phiếu chi tiết.
- Khách **chỉ xem**, không sửa tổng tiền, xóa khoản phải thu, đánh dấu đã thanh toán. Nếu UI có minh chứng, phân biệt rõ 'đã gửi/chờ xác nhận' với 'chủ đã ghi nhận'.
- Đọc service tính tiền từ Chủ trọ để reuse, không duplicate công thức ở client. Giữ giá lịch sử, partial payments và điều chỉnh.
- Test nhiều kỳ, partial payment, discount/adjustment, quá hạn, chưa có phiếu, hiển thị chính xác từng nguồn; cross-tenant tests; tiền hiển thị nhất quán Chủ trọ.

### KT-06 Công nợ và đối chiếu thu — `DONE`
**SRS:** UC-12, UC-23 phần quyền đọc, BR-12/13. **Phụ thuộc:** KT-05.

- Đọc `GET /api/v1/debt` theo tài khoản hiện hành; tách còn thiếu kỳ này, nợ cũ, trạng thái và các lần đã ghi nhận.
- Chỉ hiển thị số authoritative backend, không tính tiền/thu nợ client-side; không tạo quyền thay đổi công nợ.
- Test: nợ qua kỳ, thu bổ sung sau chốt, nợ 0, khoản chưa xác nhận; đối chiếu contract với màn Chủ trọ và invariant.

### KT-07 Chỉ số điện — bối cảnh và gửi bằng ảnh/OCR — `DONE`
**SRS:** UC-09, FR-055…062, BR-04; **phụ thuộc:** KT-03.

- Dùng context me-scoped từ `GET /api/v1/me/meter-reading-context`; lấy phòng, chỉ số trước và trạng thái. Server chọn kỳ cũ nhất còn hợp lệ theo giờ Việt Nam; `submissionWindowOpen` tính từ dữ liệu thật, không deadline giả. Không cho chọn tùy ý phòng khách khác.
- Theo quyết định chủ dự án ngày 29/10/2026: **không có nhập tay/sửa số cho Khách thuê**, kể cả fallback; chỉ nhận ảnh/OCR. Khi không đọc được hoặc OCR không sẵn sàng, báo “Hiện chưa gửi được chỉ số, vui lòng liên hệ Chủ trọ”, không lưu chỉ số bằng số tự gõ. Luồng Chủ trọ giữ nguyên.
- Pha A và ánh xạ kỳ ở §18.1–§18.6 là lịch sử xác minh trước code; các quyết định đã được duyệt và triển khai ở §18.7. Chỉ số kỳ M bị khóa bởi phiếu M+1 kể cả Nháp hoặc chỉ số đã xác nhận; không đổi công thức tiền.
- Test: ngoài kỳ, số nhỏ hơn trước, duplicate, chưa có hợp đồng, khách A/B, nhập lặp; không tạo bản ghi khi validation lỗi.

### KT-08 An toàn meter còn lại sau KT-07 — KT-08A `PENDING_VERIFY`, KT-08B `TODO`
**SRS:** UC-09/UC-10, FR-055…070, BR-04/11, SEC-09/NFR-019; **phụ thuộc:** KT-07 DONE. Người dùng đã duyệt **chỉ KT-08A**, kết quả và sự cố kiểm thử tại §19.9; KT-08B chưa triển khai.

- Không làm lại preview/submit hoặc mở nhập tay Khách thuê. Quyết định chủ dự án 29/10/2026 vẫn áp dụng: số từ OCR đã ký, lỗi OCR chỉ tải lại ảnh/liên hệ Chủ trọ; Chủ trọ giữ nhập tay. Kiểm kê từng phần trùng KT-07 ở §19.1.
- **Đề xuất KT-08A (ưu tiên cao):** scope căn cho tất cả đường meter Chủ trọ, gồm list/detail/private-files/PATCH/DELETE/confirm và cả OCR preview/submit/manual; foreign/missing cùng 404 RESOURCE_NOT_FOUND, sai vai trò 403. Kiểm trước tác dụng phụ, snapshot từ chối không ghi; hồi quy Chủ trọ hợp lệ. Không đổi kỳ/giá/công thức điện.
- **Đề xuất KT-08B:** bảo toàn ảnh đã gửi khỏi cleanup TTL; bảo vệ ảnh tenant theo người/hợp đồng khi phòng tái sử dụng; xem lại ảnh đã lưu bằng API blob có JWT; idempotency gắn nội dung và vòng đời token/replay theo hợp đồng được duyệt. Không nhầm unique phòng/kỳ với Idempotency-Key.
- Đã chốt tại §19.9: ảnh Khách thuê theo thời hạn hợp đồng; giữ vĩnh viễn ảnh đã tham chiếu; không replay sau hết hạn/xác nhận/thay ảnh; không dùng audit_log làm sổ key, cần ledger phải trình DDL riêng. Chỉ guard giữ ảnh tham chiếu thuộc 08A; phần còn lại để 08B, không tự tạo DDL.
- Test kế thừa KT-07, bổ sung hai Chủ trọ, hai khách/tái sử dụng phòng, ảnh đã lưu sau TTL, restart/replay/cùng key khác nội dung, snapshot và phép thử phủ định. Fixture meter cũ cần chỉnh acceptance theo không nhập tay, không nới assertion; OCR thật vẫn cần nghiệm thu riêng.

### KT-09 Yêu cầu gia hạn hợp đồng — `DONE`
**SRS:** UC-13, FR-087…090, FR-185. **Phụ thuộc:** KT-03.

- Form gói **6 hoặc 12 tháng** theo đúng hợp đồng trạng thái đủ điều kiện; hiển thị ngày hết hạn hiện tại và ngày dự kiến, không tự thay đổi hợp đồng.
- Gửi request `GIA_HAN` đúng payload thực, theo dõi `CHO_XU_LY`/kết quả/lý do; giữ dữ liệu form khi lỗi; chặn yêu cầu trùng đang chờ ở **server**.
- Test: hợp đồng chưa gần hết hạn/hết hạn, duplicate, concurrent POST, cross-tenant, Chủ trọ duyệt/từ chối và tenant thấy kết quả.

### KT-10 Yêu cầu trả phòng và ngoại lệ trả sớm — `DONE`
**SRS:** UC-14, FR-091…094, BR-45; **phụ thuộc:** KT-03.

- Form ngày trả dự kiến + nội dung; mặc định trả phòng thông thường cần mốc **ít nhất 30 ngày** theo SRS; trường hợp sớm hơn phải có lý do ngoại lệ và chờ Chủ trọ quyết định. Không ép ngày bằng logic client khác server.
- Tạo `TRA_PHONG` theo route/request schema hiện hành; hiển thị tiến độ, quyết định, ngày được duyệt và lý do từ chối; không tự thanh lý hợp đồng/cọc/phòng.
- Test boundary 29/30/31 ngày theo timezone app, yêu cầu đang chờ, đồng thời, trường hợp ngoại lệ, khách A/B, kết quả Chủ trọ.

### KT-11 Đề xuất người ở cùng — `DONE`
**SRS:** UC-08, UC-28, FR-050…054, FR-177…178. **Phụ thuộc:** KT-03.

- Thêm tab tenant đúng module registry; dùng `GET/POST /api/v1/co-tenants` hiện hành nếu còn, xác minh payload/thông tin bắt buộc (họ tên, SĐT, CCCD/giấy tờ, sinh nhật, giới tính, thường trú, quan hệ, ngày vào, ghi chú theo SRS).
- Có màn review/confirm, trạng thái đang chờ/đã duyệt/từ chối + lý do; không tự tạo account cho người ở cùng, không tự thêm người ở chính thức.
- Test: form thiếu, trùng người/SĐT, sức chứa, đồng thời, quyền phòng, reject có lý do và sau phê duyệt chủ trọ thấy đúng; ẩn/bảo vệ định danh trong logs.

### KT-12 Báo sự cố & xem tiến độ — `BLOCKED`
**SRS:** UC-18, FR-124…131; đối chiếu FR-113…123 phía Chủ trọ. **Phụ thuộc:** KT-03.

- Danh mục từ API, lựa chọn mức ưu tiên hợp lệ `THAP`, `TRUNG_BINH`, `CAO`, `KHAN_CAP` nếu enum runtime xác nhận; mô tả, ảnh nếu contract hỗ trợ.
- Phòng lấy từ hợp đồng hiệu lực theo JWT qua contractId; POST v1 và legacy đã dùng chung luồng tenant, không tin roomId client. Scope/phòng của khách khác được kiểm HTTP tại §24.12; xem danh sách/chi tiết/phản hồi chỉ của chính khách.
- Không để Khách thuê tự đặt trạng thái hoàn tất, chi phí hoặc đối tượng chịu phí. PATCH/DELETE kiểm hợp đồng hiện hành và CHO_TIEP_NHAN; hủy DA_HUY qua migration019 đã kiểm trên disposable. Chỉ Chủ trọ xử lý tài chính. Case KT-12/28 invariants đã đạt; toàn bộ integration còn lỗi và trình duyệt chờ người dùng (§24.12).
- Test: cross-tenant, upload validation, trạng thái, tài nguyên không có, phản hồi owner, quyền ghi cấm, không lộ ảnh private.

### KT-13 Thông báo khách thuê — `PENDING_VERIFY`
**SRS:** UC-25, FR-159/162. **Phụ thuộc:** KT-01.

- Sửa chuông tenant hướng về route **tồn tại** `/#/notifications/inbox` (hoặc route thực tế sau KT-00), giữ shared inbox cho cả hai vai trò.
- Danh sách thông báo, unread count theo API thật, đánh dấu đã đọc `PATCH /api/v1/notifications/:id/read`, loading/error/retry, click vào đích chỉ khi route/ID được xác minh và có quyền.
- Test: thông báo tenant A/B cách ly, unread count, mark read idempotent, chủ trọ không hồi quy, notification tạo đúng `khoaSuKien` nếu cần sửa backend.

### KT-13B Cô lập lỗi thông báo khỏi transaction nghiệp vụ — `TODO`

**Bước1 xác minh trước:** phân tích billingCron.service.js/sendOne và các producer tương tự, chống trùng/gửi lại, da_gui, số lần gửi/audit và ranh giới transaction. Không triển khai trong KT-13; lỗi tạo thông báo hiện vẫn có thể ảnh hưởng nghiệp vụ ở các producer trong transaction.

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
- [ ] UC-09 bối cảnh kỳ, OCR + ảnh, Khách thuê không nhập/sửa số tay theo quyết định 29/10/2026, gửi an toàn, idempotency, Chủ trọ duyệt/nhập tay riêng.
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
| KT-03 | DONE | §11; `kt03-contract-read.integration.test.js` 1/1 trên DB disposable, 28 nhóm bất biến sau test bằng 0; `kt03-rental-contract.test.mjs` 5/5; backend unit 153/166 đúng 13 lỗi cũ, frontend 77 đạt/1 skip, build đạt; ba phép thử phủ định đỏ rồi khôi phục xanh; người dùng báo checklist trình duyệt **14/14 đạt** | `688ff1c` (backend), `099a007` (frontend), `8845efc` (tài liệu); commit xác minh cuối (hash xem `git log`) | Kiểm tra trình duyệt do **người dùng tự thực hiện**; tên trình duyệt và phương thức/trạng thái mobile chưa cung cấp. Ngưỡng 30 ngày hay một tháng lịch còn chờ quyết định; `co-tenants` list tách task. Mục điều tra `test.env.template` đã đóng theo xác nhận người dùng (§12) |
| KT-04 | DONE | §12 kiểm kê; §13–§13.1: unit KT-04 7/7, toàn unit 160/173 đúng 13 lỗi cũ; frontend 85 đạt/1 skip (KT-04 8/8), build đạt; integration KT-04 9/9 trên disposable, 28 nhóm bất biến trước/sau bằng 0; 3 phép thử phủ định đỏ rồi khôi phục xanh; người dùng báo trình duyệt **17/17 đạt** | `1780c8d` (backend + ma trận quyền), `bdd1660` (frontend), `7bf5eb8` (tài liệu KT-04 và §14 kiểm kê KT-05); commit ghi hash/xác minh cuối (hash xem git log) | Trình duyệt do **người dùng tự kiểm**, tên trình duyệt/phương thức và trạng thái mobile chưa cung cấp; số liệu bất thường cụ thể chưa được người dùng cung cấp. Không triển khai mã KT-05. Hoàn vượt cọc vs CHECK và cọc > 0 vs ≥ 0 chờ chủ dự án chốt ở task riêng |
| KT-05 | DONE | §14–§15.6: unit 169/182 đúng 13 lỗi cũ, KT-05 unit 9/9; frontend 93 đạt/1 skip (KT-05 8/8), build PASS; integration 8/8 và 28 nhóm bất biến 0 trước/sau (§15.5); 4 phép thử phủ định đỏ → xanh, alias SQL/HTTP đỏ trước vá → xanh sau vá; người dùng xác nhận checklist 23/23 đạt | `689edf1` (backend + fix alias + ma trận quyền), `7c49783` (frontend), `a4cd997` (tài liệu); commit docs ghi hash/xác minh cuối xem git log | Trình duyệt do người dùng tự kiểm; tên trình duyệt, trạng thái mobile và kết quả tách từng tab chưa cung cấp. Alias ORDER BY là LỖI CÓ SẴN trước KT-05, phát hiện qua trình duyệt, test ban đầu bỏ sót list phân trang Chủ trọ. Backlog §15.3 giữ nguyên; không mở KT-06 |
| KT-06 | DONE | §16–§17; 4 unit mới, 3 frontend mới; integration trước lượt đóng 1/1, 28 nhóm bất biến 0 trước/sau, 3 phủ định đỏ → xanh. Xác minh chung §18.10: unit 184/197 đúng 13 lỗi cũ; frontend 108 đạt/1 skip, build PASS. Người dùng xác nhận đạt KT-06 | `8384d9c` (test backend), `e565af5` (frontend); `4d8e3f9` (docs chung); commit docs hash cuối xem git log | Chore nhỏ, không API/màn/debt list mới; nghiệm thu trình duyệt do người dùng thực hiện, không cung cấp số dòng/tên trình duyệt/mobile. Nợ sau thanh lý riêng; backlog giữ nguyên |
| KT-07 | DONE | §18.7–§18.10; 11 unit KT-07, 12 frontend KT-07; integration trước lượt đóng 1/1 với OCR giả lập, 28 nhóm bất biến 0 trước/sau; 4 phủ định backend, XSS và contain frontend đỏ → xanh. Unit chung 184/197 đúng 13 lỗi cũ; frontend 108 đạt/1 skip, build PASS. Người dùng xác nhận đạt KT-07 | `e197d77` (backend + manifest + ma trận), `1dde125` (frontend + phần A); `4d8e3f9` (docs chung); commit docs hash cuối xem git log | Người dùng tự nghiệm thu; chưa cung cấp số dòng/browser/mobile/kết quả OCR thật. Phần A ảnh/phóng to mới chỉ kiểm tự động, chưa có kiểm lại trình duyệt riêng. Giữ backlog bảo mật Chủ trọ, fixture cũ và khóa phiếu M+1; không KT-08 |
| KT-08 | TODO (phần 08B) | §19 kiểm kê; phần 08A có bằng chứng §19.9, chưa nghiệm thu toàn KT-08 | Chưa commit | Thứ tự 08A → 08B đã chốt; không KT-09 |
| KT-08A | PENDING_VERIFY | §19.9.5.1: 4 lượt integration chọn lọc đạt, mỗi lượt 28 bất biến trước/sau bằng 0; 5/5 phép thử phủ định (§19.9); unit 201/214 đúng 13 lỗi cũ; frontend 108 đạt/1 skip, build/syntax/diff PASS. Uploads thật và DB test 39 bảng không đổi. §19.9.6: người dùng kiểm trình duyệt **4/6 đạt (dòng 1, 2, 3, 6)** | `026c093` (backend/test/guard); docs: git log | **Dòng 4 và 5 CHƯA kiểm chéo thật** vì DB dev chỉ có một Chủ trọ sở hữu mọi căn; chỉ có bằng chứng tự động, không ghi đạt browser hai dòng này. Tên trình duyệt/mobile chưa cung cấp. Đóng tồn đọng bốn ảnh thử mất, không cần khôi phục/SELECT; giữ backlog chuyển upload ra ngoài repo |
| KT-08B | TODO | Quyết định mới §19.9 thay các đề xuất chờ cũ ở §19.8 | — | Ảnh tenant theo thời hạn hợp đồng; ảnh tham chiếu giữ vĩnh viễn; không replay sau hết hạn/xác nhận/thay ảnh; không dùng audit làm sổ key, cần ledger thì đề xuất DDL riêng |
| KT-09 | DONE | §20.11: người dùng xác nhận DB đã kết nối lại và test đạt, yêu cầu đóng/commit; bằng chứng migration018/rollback2 lần, CHECK6/12/NULL,39 bảng, ca gia hạn/28 bất biến tại §20.10. Sau commit d455de0: unit210/223 đúng13 lỗi cũ, frontend121 đạt/1skip, build/diff PASS | `4705f0e` (migration/schema), `3df13c9` (backend/test/quyền), `5f208bf` (frontend/test), `d455de0` (tài liệu); commit hash cuối xem git log | Browser do người dùng kiểm; legacy NULL và chéo Chủ trọ chưa kiểm thật, chỉ bằng chứng tự động; N/browser/mobile chưa cung cấp rõ. Người dùng tự áp018 dev có Export. Trả phòng placeholder, chưa KT-10 |
| KT-10 | DONE | §21.8–21.11: 12 unit KT-10; kiểm đóng trước/sau commit unit222/235 đúng tên13 lỗi cũ, frontend128 đạt/1skip, build/diff PASS; integration trước lượt đóng KT-10 1/1, KT-09 1/1, thanh lý5/5,28 bất biến0;4 phủ định đỏ→xanh; người dùng xác nhận các test đã đạt | `7954bd7` (Bước1), `0708742` (backend/test/quyền/fixture), `44ba4e8` (frontend/test), `35f0a18` (tài liệu đóng); commit docs hash cuối xem git log | Browser do người dùng kiểm; chéo Chủ trọ chưa kiểm thật (chỉ một tài khoản), có bằng chứng tự động; N/16/browser/mobile chưa cung cấp rõ, không tự ghi16/16 hay mobile đạt. Quy tắc không vượt hết hạn cần đối chiếu SRS; backlog giữ nguyên |
| KT-11 | DONE | §22.9–22.12; unit231/244 đúng13 lỗi cũ, frontend134 đạt/1skip, build PASS; integration KT-11 1/1,28 nhóm bất biến0 trước/sau;5 phép thử phủ định đỏ→xanh; người dùng xác nhận kiểm trình duyệt/test đạt | `1e03128` (Bước1), `127d8d8` (backend), `365cceb` (frontend + bộ quét HTML), `494b6bb` (docs đóng); commit docs hậu kiểm xem git log | Chéo Chủ trọ chưa kiểm thật, chỉ bằng chứng tự động; chưa cung cấp N/17, tên trình duyệt/mobile. Không DDL/sửa công thức nước; ngày hiệu lực người ở giữ backlog. List toàn hệ thống đã vá và đóng |
| KT-12 | BLOCKED — hồi quy integration | §24.12: KT-12 HTTP1/1, migration019 áp2 lần/rollback/CHECK/39 bảng PASS;28 invariants trước/sau0;4 phủ định HTTP đỏ→xanh. Unit239/252 đúng13 lỗi cũ;frontend146 đạt/1skip,build/syntax/diff PASS. Quét47 file:82/111 đạt,29 lỗi | `d2800e0`, `b030e46`, `399e024`, `d1d0b5b`, `162ba15`, `57263b1`; vá `fce86f7`, test `f78f9ce`; docs cuối xem git log | Uploads2 file/hash25311f4d…cb8864 không đổi;47/47 lượt dọn DB. Chưa áp019 lên dev. Trình duyệt/mobile chờ người dùng; không DONE vì còn29 lỗi integration và23 lượt thiếu hậu kiểm |
| KT-13 | PENDING_VERIFY — DB | §25: unit242/255 đúng13 lỗi cũ;frontend156 đạt/1skip,DOM10/10,build/syntax/diff PASS;4 phủ định đỏ→xanh. HTTP/invariants/snapshot DB chưa chạy đủ | Chưa commit — chỉ khi đủ tiêu chí tự động | READ ONLY timeout/Opening tables; producer/transaction giữ nguyên; chưa kiểm trình duyệt/mobile/OCR thật |
| KT-13B | TODO — Bước1 xác minh | Phân tích cô lập lỗi producer; bắt đầu billingCron/sendOne | — | Không làm trong KT-13; lỗi tạo thông báo vẫn có thể ảnh hưởng transaction nghiệp vụ |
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

**Tồn đọng/điểm quyết định:** SRS nói cảnh báo trước “một tháng lịch”, runtime `contractWarningDays` mặc định 30 ngày; người dùng đã yêu cầu **không đổi trong KT-03**, cần Chủ dự án chốt ở task riêng. `GET /api/v1/co-tenants` vẫn trả danh sách toàn hệ thống cho Chủ trọ, để task người ở cùng; không gọi trong KT-03. **ĐÃ ĐÓNG mục điều tra `test.env.template`: người dùng xác nhận đã tự xóa nhầm ở lượt đóng KT-02 rồi khôi phục; không phải bằng chứng runner xóa file, không điều tra thêm.** KT-03 không tái hiện mất file. Không sửa 13 lỗi baseline Chủ trọ, gồm thiếu `previousIncidentId` là lỗi chức năng thật. Bốn việc tách từ KT-02 (§10) vẫn trong backlog: khóa đăng nhập 5 lần sai/15 phút cùng quên mật khẩu SĐT, hết phiên 30 phút không hoạt động và TTL JWT, buộc Chủ trọ đổi mật khẩu khởi tạo `1`, giữ nội dung form modal qua 401.

**Checklist trình duyệt người dùng tự kiểm:** Khách có hợp đồng xem đúng hợp đồng hiện hành và hợp đồng trước đây; khách chưa có hợp đồng thấy empty state; khách A thử ID hợp đồng khách B qua URL/API nhận 404 ở detail/history/violations; kiểm lịch sử đổi giá, gia hạn, chuyển phòng và ghi chú vi phạm; thử retry khi lỗi mạng, mobile và đăng nhập Chủ trọ để xác nhận màn hợp đồng cũ vẫn hoạt động. **Người dùng xác nhận 14/14 mục đều đạt, không báo mục lỗi/chưa kiểm; KT-03 DONE.** Tên trình duyệt và phương thức/trạng thái mobile chưa được cung cấp, nên không ghi nhận kiểm mobile riêng là đã đạt.

## 12. KT-04 Bước 1 — kiểm kê và kế hoạch chi tiết cọc (28/10/2026)

**Task / FR / UC:** KT-04, UC-07 A1, FR-049; đối chiếu FR-043/044/188/208, SM-11, BR-13/17/24/39/41/48. Chỉ xác minh tĩnh và lập kế hoạch; KT-04 vẫn `TODO`, chưa triển khai Bước 2, không mở KT-05.

**HEAD / branch trước và sau:** `faab693` / `main`; ban đầu `git status --short` sạch, `git log -5 --oneline` đúng chuỗi `faab693`, `8845efc`, `099a007`, `688ff1c`, `4395111`. Lượt này chỉ sửa `khachthue.md`, không commit/push/merge.

**Đóng tồn đọng theo thông tin người dùng:** `test.env.template` mất ở lượt đóng KT-02 do chính người dùng xóa nhầm rồi đã khôi phục. Mục điều tra tác nhân/runner **ĐÃ ĐÓNG**, không điều tra tiếp hoặc đề xuất chore cleanup vì sự kiện này.

### 12.1 Source/test đã đọc và hiện trạng UI

- Backend: `src/app.js`; `routes/datCoc.routes.js`, `hopDong.routes.js`, `mvp.routes.js`, các route/controller tenant/management liên quan; `controllers/datCoc.controller.js`, `hopDong.controller.js`; `services/datCoc.service.js`, `hopDong.service.js`, `ownership.service.js`, `propertyAccess.service.js`, `moveOut.service.js`, `contractLifecycle.service.js`, `contractPrint.service.js`, `tenantAccount.service.js`, phần liên quan `reservation.service.js`; `middleware/auth.js`, `authorize.js`, `errorHandler.js`; `config/roleAccess.js`; `validations/datCoc.validation.js`; `models/schema.js`, `models/index.js`, `models/DatCoc.js`; `data2.md`, migration `012_move_out_settlement.sql`.
- Test đối ứng: `authz-phase1.integration.test.js` nhóm deposit/refund/settlement và snapshot, `authz-owner-regression.integration.test.js`, `authz-ownership-policy.test.js`, `authz-route-manifest.test.js`, `move-out-settlement.integration.test.js`, `reservation-lifecycle.integration.test.js`, `kt03-contract-read.integration.test.js`, `kt03-rental-contract.test.mjs`. Đây là source test, **không phải kết quả chạy mới**.
- Frontend: `modules/tenant/rental-info.tab.js`, `rental-contract.model.mjs`, `tenant-finance.tab.js`; `modules/residents-contracts/contracts.tab.js`, `deposits.tab.js`; các helper view/tab factory và cơ chế phiên đã kiểm ở KT-01/02/03. Tenant hiện chưa hiển thị cọc trong detail/modal hoặc tab tài chính. Chủ trọ có phần cọc trong modal hợp đồng, gọi `/dat-coc?ma_hop_dong=...&limit=1`; `deposits.tab.js` chỉ chuyển bookmark cũ về màn hợp đồng.
- Model runtime là `TienCoc` từ `models/schema.js`, export alias `DatCoc: TienCoc` trong `models/index.js`. File `models/DatCoc.js` định nghĩa bảng `dat_coc`/ID số/trạng thái giữ phòng là model cũ, không phải nguồn sổ cọc runtime hiện hành; không dùng nó cho KT-04.

### 12.2 Endpoint hiện có: guard và phạm vi

Mọi endpoint dưới đây đều qua JWT middleware KT-01/02: kiểm account hoạt động, vai trò/hồ sơ và fingerprint; thiếu/hết hiệu lực trả 401. Khách buộc đổi mật khẩu khởi tạo nhận 403 `PASSWORD_CHANGE_REQUIRED` trước chức năng cọc. Các kết luận còn lại áp dụng cho phiên hợp lệ đã đổi mật khẩu.

| Endpoint hiện hành | Guard và scope từ JWT | ID không tồn tại / dữ liệu người khác / sai vai trò |
|---|---|---|
| `GET /api/dat-coc` | `authorize(datCoc.read)` chỉ CHU_TRO; `getOwnedBuildingIds` → join bắt buộc `TienCoc → HopDong → PhongTro.ma_can IN căn sở hữu`; có phân trang | Tenant luôn 403, không có list toàn hệ thống cho tenant. Chủ trọ chỉ thấy căn mình. Filter `ma_hop_dong` lạ hoặc của chủ khác trả **200 mảng rỗng**, không assert ID/404; đây là hành vi list hiện tại cần giữ để không đổi màn Chủ trọ |
| `GET /api/dat-coc/:id` | CHU_TRO; `assertOwned(user, deposit, id)` → hợp đồng/phòng/căn | Chủ khác và ID cọc thiếu cùng 404 `RESOURCE_NOT_FOUND`; tenant kể cả cọc chính mình đều 403 |
| `POST /api/dat-coc` | CHU_TRO; validation rồi `assertOwned(user, contract, body.ma_hop_dong)` | Với body hợp lệ: hợp đồng chủ khác/thiếu cùng 404 `RESOURCE_NOT_FOUND`; tenant 403; hợp đồng đã có cọc 409 |
| `PUT /api/dat-coc/:id`, `POST /:id/confirm`, `POST /:id/cancel` | CHU_TRO; `getDatCocById` gọi assert deposit trước ghi | Chủ khác/ID thiếu cùng 404 `RESOURCE_NOT_FOUND`; tenant 403; không được đưa các thao tác này lên UI Khách thuê |
| `GET /api/hop-dong`, `GET /:id`, `GET /:id/history` | Hai vai trò; list tenant bị ép `ma_khach_thue` từ JWT; detail/history assert contract | List chỉ hợp đồng của khách. Detail/history khách khác (kể cả cùng Chủ trọ), chủ khác và ID thiếu cùng 404. **Chưa include cọc** trong list/detail; history không phải sổ nhận/hoàn cọc |
| `GET /api/hop-dong/:id/print` | CHU_TRO + assert contract; print service include TienCoc | Tenant 403; chủ khác/ID thiếu 404; không tái sử dụng bản in Chủ trọ làm API tenant |
| `GET /api/v1/move-outs/:contractId/context` | CHU_TRO; assert contract | Tenant 403; chủ khác/ID thiếu 404. Đây là context trước thanh lý; chính hợp đồng đã thanh lý bị 409, không phải API lịch sử hoàn |
| `POST /api/v1/move-outs/:contractId/settle` | CHU_TRO; assert contract trong transaction | Với checklist đầu vào hợp lệ: chủ khác/ID thiếu 404; tenant 403. Sinh quyết toán, khấu trừ, không đồng nghĩa đã hoàn tiền |
| `POST /api/v1/move-outs/:id/deposit-refunds` | CHU_TRO; assert `moveOut` trước tra khóa idempotency, kiểm biên bản → hợp đồng → phòng/căn | Chủ khác/ID thiếu cùng 404 `RESOURCE_NOT_FOUND`; tenant 403; ghi nhận hoàn thực tế, không phải đọc lịch sử |

Legacy error guard: `{success:false,code:"RESOURCE_NOT_FOUND",message:"Không tìm thấy tài nguyên yêu cầu"}`; v1 có error envelope qua middleware hiện hành. Cần so sánh cùng cấu trúc response **trong cùng endpoint**, không đổi hàng loạt envelope legacy/v1. Validation đầu vào sai có thể trả 400/422 trước ownership, không được nhầm với kiểm ID hợp lệ không tồn tại.

**Kiểm rò rỉ tĩnh:** không tìm thấy đường tenant đọc cọc người khác hoặc list cọc toàn hệ thống trong các endpoint cọc đã kiểm: role hiện chặn toàn bộ `/dat-coc`, print và move-out. Tuy nhiên chỉ mở `datCoc.read` cho tenant là **không đủ**: list dùng ownedBuildings của Chủ trọ (tenant nhận []), còn `assertOwned(deposit)` hiện cố ý từ chối tenant; `authz-ownership-policy.test.js` khóa hành vi này. Không gỡ các guard này để làm UI. Chưa kiểm động nên không khẳng định hệ thống đã qua penetration test.

**FK:** schema có `TienCoc.maHopDong UNIQUE → HopDong`, `HopDong.maKhachThue → KhachThue`, `HopDong.maPhong → PhongTro`, `PhongTro.maCan → CanTro`, `CanTro.maChuTro → ChuTro`. Ownership Chủ trọ đi theo căn; tenant contract so sánh **đúng ma_khach_thue từ req.user**, không chỉ cùng căn/Chủ trọ/phòng. `propertyAccess.service.js` chỉ hỗ trợ Chủ trọ sở hữu phòng, không phải guard tenant. Giao dịch hoàn có hai FK độc lập tới biên bản và cọc, vì vậy API đề xuất phải kiểm chúng cùng thuộc một hợp đồng; không chỉ tin một ID từ client.

### 12.3 Nguồn tiền và giới hạn dữ liệu thật

| Ý nghĩa cần hiển thị | Nguồn hiện có | Cách hiểu/giới hạn |
|---|---|---|
| Số phải cọc theo hợp đồng | `TienCoc.so_tien_coc`, một bản ghi/hợp đồng | `HopDong` runtime không có cột `tien_coc`; trường request `tien_coc` được tách và tạo `TienCoc` trong transaction. Không dùng giá phòng, tiền thuê hoặc số giữ phòng để thay số này |
| Đã nhận và ngày nhận | `TienCoc.trang_thai`, `ngay_nhan_coc` | Create có ngày → DA_NHAN, thiếu ngày → CHUA_NHAN; `/confirm` ghi DA_NHAN/ngày. **Bản ghi tồn tại không chứng minh đã nhận**. Không có cột số đã nhận riêng, không có sổ từng lần thu cọc/thu một phần; chỉ có xác nhận nhận theo trạng thái/ngày, không có chứng từ chuyển tiền |
| Đã khấu trừ từ cọc | `TienCoc.so_tien_da_khau_tru` | `settle` ghi `min(cọc, tổng khoản khấu trừ)`. Đây không phải toàn bộ tổng nghĩa vụ quyết toán khi tổng vượt cọc |
| Chi tiết khoản khấu trừ | `KhoanKhauTru` theo `BienBanTraPhong.ma_hop_dong` | Có loại/lý do/số tiền/ghi chú, liên kết vi phạm/tài sản/sự cố. `ChiPhiSuCoKhachThue.CHO_KHAU_TRU` và `ViPhamHopDong.muc_phat` chưa tự trở thành khoản đã trừ; không tự cộng chúng vào cọc |
| Số được hoàn theo quyết toán | `BienBanTraPhong.so_tien_coc_duoc_hoan`, cùng snapshot `tien_coc_ban_dau`, `tien_phong_tra_truoc_duoc_hoan`, `tong_khoan_khau_tru`, `gia_tri_quyet_toan_rong`, `so_tien_no_sau_thanh_ly`, ngày quyết toán | Theo BR-39 có cả tiền phòng trả trước cần hoàn, **khác tiền thực tế đã hoàn**. Không tính lại từ các trường này ở client |
| Tổng đã hoàn được ghi trên sổ | `TienCoc.so_tien_da_hoan` | Có thể do `/cancel` hoặc PUT legacy ghi trực tiếp, nên không bảo đảm có các lần hoàn tương ứng |
| Các lần hoàn thực tế được ghi nhận | `GiaoDichHoanCoc.ngay_hoan`, `so_tien`, FK tới biên bản và cọc | `recordDepositRefund` tạo trong transaction/idempotency và cập nhật tổng sổ. Không có bảng này cho mọi hồ sơ legacy; mảng rỗng **không đủ để kết luận chưa từng hoàn** nếu tổng sổ khác 0 |
| Thanh toán phiếu bằng cọc | `GiaoDichThanhToan.nguon_thanh_toan = KHAU_TRU_COC` | Là bù công nợ khi quyết toán, không phải giao dịch nhận cọc hoặc tiền mới khách nộp; không cộng lại với `TienCoc.so_tien_da_khau_tru` |
| Trạng thái | CHUA_NHAN, DA_NHAN, DA_HOAN, DA_KHAU_TRU_MOT_PHAN, DA_KHAU_TRU_TOAN_BO | Trả nguyên trạng thái server, hiển thị nhãn; không suy trạng thái từ số dư phía client. DA_HOAN có thể kèm khấu trừ, không có nghĩa toàn bộ cọc ban đầu trả lại |

**Có sẵn:** số cọc, ngày/trạng thái nhận, tổng hoàn/khấu trừ, chi tiết hoàn hiện đại, quyết toán, chi tiết khấu trừ, cờ legacy, FK để giới hạn hợp đồng. **Thiếu thật:** số nhận một phần và lịch sử các lần nhận cọc; chi tiết/ngày hoàn cho số legacy ghi trực tiếp mà không có giao dịch; liên kết FK riêng từ tiền giữ phòng chuyển đổi sang hợp đồng/cọc để truy nguyên khoản trừ (chuyển đổi hiện ghi vào ghi chú `DatGiuPhong`). Không bịa ngày, giao dịch, số đã nhận hay phân bổ để lấp khoảng trống. Trường null/không có nguồn dùng “Chưa có dữ liệu”, không tự đổi thành 0.

### 12.4 Khác biệt ảnh hưởng tiền/quyền cần chủ dự án chốt

1. **Cách hiển thị nhận cọc:** đề xuất “Số phải cọc theo hồ sơ” và “Chưa nhận / Đã ghi nhận nhận cọc”, ngày nhận theo sổ; nếu cần số “đã nhận” thì chỉ diễn giải **nhận đủ số trên hồ sơ khi trạng thái/ngày hợp lệ**, không hỗ trợ nhận một phần, không suy từ việc có bản ghi. Hồ sơ bất nhất/thiếu ngày hiển thị chưa đủ dữ liệu, không tự xác nhận. Cần duyệt cách diễn giải này; muốn sổ nhận từng lần phải thành phạm vi thiết kế riêng, chưa đề xuất/chạy DDL.
2. **Hoàn legacy và đường ghi cũ:** `datCoc.service.js:39–55` cho PUT tổng hoàn/khấu trừ và `/cancel` đánh DA_HOAN mà không tạo `GiaoDichHoanCoc`; không có ngày hoàn riêng. Đề xuất hiển thị “Tổng đã hoàn theo sổ” tách “Các lần hoàn có chi tiết”; nếu không đủ chi tiết thì nói rõ, không ghi “chưa hoàn”, không tạo giao dịch bù. Giữ các đường ghi Chủ trọ ở task riêng.
3. **Hoàn theo BR-39 và ràng buộc sổ:** `moveOut.service.js:92–122` tính số được hoàn có cả tiền phòng trả trước, nhưng cập nhật toàn bộ số thực hoàn vào `TienCoc.so_tien_da_hoan`; `data2.md:163` ràng buộc hoàn + khấu trừ ≤ cọc. Ví dụ cọc 2 triệu + tiền phòng hoàn 500 nghìn − khấu trừ 100 nghìn cho quyết toán hoàn 2,4 triệu; ghi hết số đó vào sổ cọc sẽ vượt CHECK. Đây là **xung đột tĩnh chưa tái hiện bằng test/DB lượt này**, cần task nghiệp vụ riêng nếu sửa. KT-04 đề xuất chỉ đọc nguyên các số và đặt nhãn “Số được hoàn theo quyết toán (có thể gồm tiền phòng trả trước)”, không gọi nó là “cọc còn lại” và không thay công thức/DDL.
4. **Tiền giữ phòng:** UC06-AC5 yêu cầu giữ 2 triệu/cọc 5 triệu → còn thu 3 triệu. `hopDong.service.js:87–101` tạo hồ sơ cọc 5 triệu với trạng thái chỉ theo ngày nhận, rồi ghi phần trừ vào ghi chú giữ phòng; không lưu riêng số cọc đã nhận 2 triệu/còn thu 3 triệu. KT-04 không được tái dựng số còn thu từ ghi chú hoặc SĐT; đề xuất ghi giới hạn nguồn, không thêm tính tiền/đổi luồng tạo hợp đồng.
5. **Quyền xem sau thanh lý:** `moveOut.service.js:106` khóa tài khoản khi khách không còn hợp đồng hiệu lực khác; middleware KT-01/02 trả 401 với tài khoản đã khóa, đúng BR-17. Vì vậy khách đã trả phòng cuối cùng không thể đăng nhập xem hoàn sau đó. Đề xuất giữ chính sách này; kiểm lịch sử cọc đã hoàn bằng khách còn hợp đồng khác hoạt động. Muốn mở cổng xem sau thanh lý cần phạm vi xác thực riêng, không tự nới trong KT-04.
6. **Cọc bằng 0:** từ điển dữ liệu SRS §13 ghi số cọc > 0, nhưng `datCoc.validation.js` cho `min(0)` và CHECK `TienCoc` cho ≥ 0. KT-04 chỉ đọc nên đề xuất hiển thị đúng 0 nếu đã lưu, không đổi validation/DB, không tự diễn giải là miễn cọc hay đã nhận; sửa quy tắc nhập tiền phải chốt riêng.

**Không phát hiện nhu cầu DDL cho màn chỉ đọc được đề xuất.** Dừng trước sửa mã để chờ duyệt các giới hạn/nhãn và API. Không sửa code Chủ trọ hoặc nghiệp vụ tiền ở Bước 1.

### 12.5 API chỉ đọc đề xuất — chưa triển khai

Đề xuất **một** route `GET /api/v1/me/contracts/:contractId/deposit` trong `mvp.routes.js` (đã mount `/api/v1` tại `app.js`). Chỉ KHACH_THUE; không query/body `tenantId`, `roomId` hay `depositId`, không list hệ thống. ID hợp đồng lấy từ list JWT-scoped KT-03; đọc cả hiện hành/lịch sử thuộc cùng khách, không giới hạn chỉ hợp đồng đầu tiên.

**Lý do:** API `/dat-coc` và move-out hiện chỉ CHU_TRO; detail hợp đồng tenant chưa có cọc, cũng không có quyết toán/lần hoàn. Có thể mở rộng detail bằng dữ liệu whitelist nhưng sẽ đổi response dùng chung Chủ trọ. Route me-scope riêng giữ hợp đồng API và policy `deposit`/`moveOut` hiện hành; dùng lại `assertOwned(user, "contract", contractId)` thay vì mở quyền deposit toàn cục. Chưa sửa `app.js`, roleAccess hoặc ownership để thực hiện đề xuất này.

**Request/response đề xuất:** GET theo ID hợp đồng, không body/query. 200 `{success:true,data:{ma_hop_dong,deposit,settlement,deductions,refunds,dataWarnings}}`, trong đó:

- `deposit`: null nếu hợp đồng của mình hợp lệ nhưng chưa có hồ sơ; hoặc whitelist `so_tien_coc`, `ngay_nhan_coc`, `trang_thai`, `so_tien_da_hoan`, `so_tien_da_khau_tru`.
- `settlement`: null nếu chưa có biên bản; hoặc whitelist `ngay_quyet_toan`, `la_du_lieu_legacy`, `tien_coc_ban_dau`, `tien_phong_tra_truoc_duoc_hoan`, `tong_khoan_khau_tru`, `so_tien_coc_duoc_hoan`, `gia_tri_quyet_toan_rong`, `so_tien_no_sau_thanh_ly`. Giữ null thật, không tính thay cho legacy.
- `deductions`: các dòng thuộc đúng biên bản của hợp đồng; chỉ `loai_khau_tru`, `ly_do`, `so_tien`, `ghi_chu`. Nhãn đây là **các khoản trong quyết toán**, không coi mọi dòng đều đã khấu trừ hết từ cọc.
- `refunds`: chỉ các dòng có cả đúng biên bản **và** đúng hồ sơ cọc của hợp đồng; chỉ `ngay_hoan`, `so_tien`. Không trả người ghi nhận, khóa idempotency, snapshot JSON toàn bộ, thông tin khách khác.
- `dataWarnings`: mã mô tả dữ liệu thiếu/không đủ đối chiếu (ví dụ thiếu chi tiết hoàn hoặc thông tin nhận không nhất quán), do server xác định; không tạo dòng tiền và không thay số sổ. Tên mã cụ thể chốt cùng acceptance Bước 2; UI ánh xạ nhãn, không đưa dữ liệu kỹ thuật thô ra màn.

**Guard:** JWT → `authorize("KHACH_THUE")` → kiểm contract đúng `req.user.ma_khach_thue` qua `assertOwned` → join bắt buộc phòng/căn hợp lệ → chỉ truy vấn cọc và biên bản bằng ID hợp đồng đã xác minh. Kiểm FK lần hoàn với cả cọc lẫn biên bản; dữ liệu FK mâu thuẫn không được trả nhầm. ID không tồn tại/khách khác cùng Chủ trọ/khác Chủ trọ cùng 404 `RESOURCE_NOT_FOUND`, cùng message và envelope v1; Chủ trọ gọi route me-scope trả 403. Không có hồ sơ cọc là 200 `deposit:null`, khác hợp đồng không tồn tại. Dùng snapshot đọc nhất quán cho nhiều bảng nếu cần, không khóa ghi hay thay dữ liệu.

### 12.6 File dự kiến sửa nếu duyệt Bước 2 và test

| FR | File dự kiến | Mục đích / test | Trạng thái |
|---|---|---|---|
| FR-049 | `phong-tro-backend/src/routes/mvp.routes.js` | Khai báo GET me-scope, role tenant, chuyển lỗi qua middleware chung | Đề xuất |
| FR-049 | **mới** `phong-tro-backend/src/services/tenantDeposit.service.js` | Guard hợp đồng, FK phòng/căn/cọc/biên bản, DTO whitelist và cảnh báo; không gọi đường ghi Chủ trọ | Đề xuất |
| FR-049 | **mới** `phong-tro-backend/tests/kt04-tenant-deposit.test.js`, **mới** `kt04-tenant-deposit.integration.test.js` | Mapping/thiếu dữ liệu, 2 tenant cùng Chủ trọ + tenant Chủ trọ khác, 2 Chủ trọ, ID thiếu, role, snapshot DB trước/sau các GET và request bị chặn | Đề xuất |
| FR-049 | `phong-tro-backend/tests/authz-route-manifest.test.js`, `docs/AUTHZ_MATRIX.md` | Thêm đúng một chữ ký route và scope; giữ assertion tenant không có quyền `deposit` trực tiếp | Đề xuất |
| FR-049 | `phong-tro-frontend/src/modules/tenant/rental-info.tab.js` | Thêm phần cọc đọc riêng trong detail từng hợp đồng, loading/error/retry và 401 theo KT-01 | Đề xuất |
| FR-049 | **mới** `phong-tro-frontend/src/modules/tenant/rental-deposit.model.mjs`, **mới** `phong-tro-frontend/tests/kt04-rental-deposit.test.mjs` | Formatter view.js, nhãn/escape/null/empty và kiểm retry, không có nút nhận/hoàn/khấu trừ; giữ test KT-03 | Đề xuất |
| FR-049 | `khachthue.md` | Quyết định duyệt, bằng chứng test, checklist trình duyệt, trạng thái task | Chỉ file này đã sửa ở Bước 1 |

Không dự kiến sửa `app.js` (mount đã có), `roleAccess.js`, `ownership.service.js`, `propertyAccess.service.js`, model/schema/migration, `datCoc.service.js`, `moveOut.service.js`, màn Chủ trọ hoặc `tenant-finance.tab.js`. Nếu cần vượt danh sách hay sửa quy tắc tiền/DDL phải dừng trình lại.

**Test dự kiến Bước 2:**

1. Khách A xem đúng từng hợp đồng của mình; B cùng Chủ trọ/căn không xem được; khách Chủ trọ khác không xem được. ID thiếu và ID người khác cùng 404 `RESOURCE_NOT_FOUND`, so message/envelope/keys, không rò count/PII.
2. Không JWT/claim cũ/tài khoản khóa 401 theo KT-01/02; Chủ trọ gọi me-route 403; tenant vẫn 403 với `/dat-coc`, confirm/cancel/PUT và hoàn Chủ trọ. Chủ trọ đọc/list/thao tác chính mình giữ nguyên, chủ khác vẫn 404; filter list lạ vẫn 200 rỗng.
3. CHUA_NHAN có bản ghi không thành tiền đã nhận; DA_NHAN có ngày, đã hoàn, hoàn một phần, khấu trừ một phần/toàn bộ; null/không hồ sơ, không hợp đồng, nhiều hợp đồng và lịch sử. Không coi giao dịch KHAU_TRU_COC là tiền nhận; không cộng trùng.
4. Quyết toán khác tổng khấu trừ từ cọc; có tiền phòng trả trước; tổng hoàn legacy có nhưng không có giao dịch; null snapshot; ngày hoàn không được bịa; chỉ render dữ liệu đã lưu. Cách xử lý bản ghi FK mâu thuẫn phải fail closed, không leak.
5. XSS ở tên căn/phòng, lý do/ghi chú khấu trừ, text lỗi; loading/empty/error/retry, phiên 401 đóng modal theo cơ chế hiện tại; keyboard/Escape/mobile. Không thêm thao tác ghi hoặc nút giả.
6. Phép thử phủ định có kiểm soát: tạm bỏ guard scope contract trong service mới → đúng test A đọc cọc B phải đỏ; tạm bỏ điều kiện FK của truy vấn con → test không trả dữ liệu biên bản/cọc khác phải đỏ; khôi phục xanh, không giữ mã sai. Snapshot các bảng tiền/audit trước/sau GET và denied request chứng minh không ghi.
7. Sau duyệt triển khai: unit `node --env-file=.env.test.local scripts/run-test-suite.js unit` (đúng 13 tên lỗi cũ §9.3), frontend `node --test --test-concurrency=1 tests/*.test.mjs`, `npm run build`, `git diff --check`. Integration chỉ fixture KT-04 qua runner guard trên `ql_phong_tro_tmp_kt01_ci`, kiểm chưa tồn tại và dọn sau; bất biến theo runner. Không chạy những lệnh này trong Bước 1; việc chạy DB vẫn theo phạm vi được người dùng duyệt khi giao Bước 2.

**Kết quả lượt Bước 1 theo §6:** Backend unit / integration / invariants / frontend test / build / phép thử phủ định / UI-mobile: **CHƯA CHẠY theo yêu cầu**. Không kết nối bất kỳ DB nào, không schema/seed/migration, không sửa `.env`, mã hoặc test; chỉ sửa `khachthue.md`. Baseline gần nhất vẫn là bằng chứng KT-03: unit 153/166 với 13 lỗi cũ, frontend 77 đạt/1 skip, build đạt; không gọi đó là kết quả KT-04. Regression Chủ trọ mới chưa chạy. KT-04 `TODO`, Bước 1 hoàn tất; chờ duyệt API và 6 quyết định ở §12.4, dừng trước Bước 2 và KT-05.

## 13. KT-04 Bước 2 — Chi tiết cọc Khách thuê (28/10/2026) — `DONE` sau xác minh §13.1

**Task / FR / UC:** KT-04, UC-07 A1, FR-049. Người dùng đã duyệt sáu quyết định sau Bước 1 (§12): một GET me-scope tenant; nhận cọc theo trạng thái/ngày; tách tổng hoàn với lần hoàn; quyết toán chỉ đọc nguyên số lưu và tách tiền phòng trả trước; không tính phần cọc còn thu từ giữ phòng, giữ khóa account sau thanh lý; hiển thị cả cọc 0, không sửa validation. Không làm KT-05.

**HEAD / branch trước và sau:** `faab693` / `main`, không commit/push/merge. Trước sửa có đúng `khachthue.md` chưa commit từ Bước 1. Sau lượt có đúng 10 file KT-04 liệt kê dưới đây; không file ngoài phạm vi, không xóa tracked file.

**Source/test đã đọc:** các file đã kiểm ở §12.1; đọc lại `AGENTS.md`, §2/3/6/12, runner `scripts/run-test-suite.js`, `src/config/testDatabaseSafety.js`, `scripts/check-invariants.js`, `models/schema.js`/`index.js`, middleware/role/ownership hiện hành, `tests/helpers/integration-api.js`, test KT-02/KT-03 và manifest; frontend `rental-info.tab.js`, `rental-contract.model.mjs`, `view.js`, test KT-03 và package scripts hai app. Không dùng model cọc nguyên mẫu hoặc handoff cũ làm nguồn dữ liệu.

| FR | File đã sửa/thêm | Thay đổi và bằng chứng |
|---|---|---|
| FR-049 | `phong-tro-backend/src/routes/mvp.routes.js` | GET `/api/v1/me/contracts/:contractId/deposit` sau JWT, role KHACH_THUE; không nhận query/body để giả tenant/room; lỗi qua middleware chung |
| FR-049 | **mới** `phong-tro-backend/src/services/tenantDeposit.service.js` | Giao dịch đọc snapshot, `assertOwned(contract)`, kiểm FK khách/phòng/căn, cọc/biên bản theo hợp đồng, khấu trừ theo biên bản, lần hoàn phải khớp cả biên bản và cọc; SELECT + response whitelist; không ghi, không tính lại tiền |
| FR-049 | **mới** `phong-tro-backend/tests/kt04-tenant-deposit.test.js` | 7 test: guard trước đọc, role/ID, FK, không lộ child sai, whitelist, null/0/chưa nhận, legacy; có số hoàn vượt cọc trong mock để bảo đảm DTO không chặn/che số bất thường |
| FR-049 | **mới** `phong-tro-backend/tests/kt04-tenant-deposit.integration.test.js` | 8 ca con + ca tổng = 9/9; 2 tenant cùng Chủ trọ + tenant Chủ trọ khác, 2 Chủ trọ, ID thiếu, role, nhiều hợp đồng, cọc null/0/chưa nhận/đã nhận/hoàn một phần/hoàn đủ/khấu trừ, legacy, hai FK hoàn độc lập, snapshot trước/sau GET và denied request |
| FR-049 | `phong-tro-backend/tests/authz-route-manifest.test.js`, `docs/AUTHZ_MATRIX.md` | 128 → 129 chữ ký; thêm đúng route GET mới, digest kiểm kê mới; không nới ownership policy cọc Chủ trọ |
| FR-049 | `phong-tro-frontend/src/modules/tenant/rental-info.tab.js` | Khối “Tiền cọc” trong modal từng hợp đồng hiện hành/trước đây; dùng API client/401 hiện có; giữ Escape/đóng modal/chuyển route như KT-03 |
| FR-049 | **mới** `phong-tro-frontend/src/modules/tenant/rental-deposit.model.mjs` | Formatter tiền/ngày và escape từ view.js; tách sổ/chi tiết hoàn/quyết toán/tiền phòng trả trước; null không biến thành 0, cọc 0 vẫn hiển thị; loading/empty/error/retry; dữ liệu về sau khi modal đóng bị bỏ qua |
| FR-049 | **mới** `phong-tro-frontend/tests/kt04-rental-deposit.test.mjs` | 8 test: trạng thái/ngày nhận, 0/null/empty, số lưu không tính lại, legacy, XSS, mạng/retry, đóng modal/401, wiring từng hợp đồng và entry point cọc Chủ trọ |
| FR-049 | `khachthue.md` | Giữ lịch sử Bước 1, ghi sáu quyết định đã duyệt, kết quả thật và checklist nghiệm thu |

**API / scope:** response `{success:true,data:{ma_hop_dong,deposit,settlement,deductions,refunds,dataWarnings}}` theo whitelist §12.5. Đúng hợp đồng của mình chưa có cọc → 200 `deposit:null`. Khách A xem B cùng Chủ trọ/khác Chủ trọ và ID thiếu cùng 404 `RESOURCE_NOT_FOUND`, message/envelope/keys đồng nhất. Chủ trọ gọi me-route → 403. Query tùy ý như `tenantId` → 400 `INVALID_DEPOSIT_QUERY`; không dùng query để đổi scope. Thông tin người ghi nhận, khóa chống trùng, snapshot JSON, ID liên kết nội bộ không ra DTO.

**Nhận cọc / cảnh báo:** UI chỉ ghi “Đã ghi nhận nhận cọc” khi server trả trạng thái đã nhận/đã hoàn/đã khấu trừ cùng ngày nhận; CHUA_NHAN và không ngày là “Chưa nhận”; thiếu/bất nhất là chưa đủ dữ liệu. Không có số đã nhận một phần hoặc cọc còn thu tự tính. Cảnh báo server: `RECEIPT_DATA_INCOMPLETE`, `REFUND_DETAILS_UNAVAILABLE`, `LEGACY_SETTLEMENT`, `SETTLEMENT_DATA_INCOMPLETE`, `RELATED_RECORDS_UNAVAILABLE`; UI ánh xạ thành lời giải thích, không lộ mã thô. Tổng hoàn có trên sổ nhưng không có sự kiện vẫn hiện số và “chưa có chi tiết từng lần hoàn”. Dữ liệu số bất thường vẫn hiển thị theo hồ sơ; không clamp, chia hoặc tự cân đối.

| Kiểm chứng | Trước KT-04 | Sau KT-04 |
|---|---|---|
| Backend unit: `node --env-file=.env.test.local scripts/run-test-suite.js unit` | **153/166 đạt, 13 lỗi cũ, 0 skip** | **160/173 đạt, đúng 13 tên lỗi cũ §9.3, 0 skip**; exit 1 vì baseline đã duyệt, không sửa/nới assertion Chủ trọ. KT-04 unit 7/7 |
| Frontend: `node --test --test-concurrency=1 tests/*.test.mjs` | **77 đạt, 0 lỗi, 1 skip** | **85 đạt, 0 lỗi, 1 skip**; KT-04 8/8, test KT-03 5/5 giữ xanh |
| Frontend `npm run build` | Bằng chứng KT-03 đã đạt | **PASS** thực chạy, Vite 5.4.21, 88 modules |
| `node --check` | — | **PASS** 8 file JS/MJS sửa/thêm (route, service, 3 test backend/manifest, tab, module và test frontend) |
| Manifest và unit mới chọn lọc | — | **8/8** (KT-04 unit 7 + manifest 1) |
| Integration KT-04 qua runner guard | Chưa có | Lượt cuối **9/9**, 0 fail/skip; chỉ fixture `kt04-tenant-deposit` trên DB disposable đã duyệt |
| Invariants qua runner | Lượt đầu: **28 nhóm seed bằng 0**, post không chạy vì fixture đỏ | Lượt cuối: **28 nhóm seed bằng 0 và 28 nhóm post-integration bằng 0** |
| Snapshot không ghi | — | So snapshot hash mọi model đã đăng ký trước/sau từng GET và denied confirm/cancel: **không bảng nào đổi**. Setup/cleanup fixture là các thao tác riêng trên DB disposable |
| Git và file ngoài ý muốn | Chỉ `khachthue.md` từ Bước 1 | `git status --short` trước/sau test/runner không phát sinh file ngoài phạm vi hoặc mất `test.env.template`; `git diff --check` đạt |
| Trình duyệt/mobile | — | **Người dùng tự báo checklist 17/17 đạt** (§13.1). Tác nhân không tự chạy; tên trình duyệt và trạng thái/phương thức mobile chưa được cung cấp |

**Lệnh integration và DB:** `node --env-file=test.env.template --env-file=.env.test.local scripts/run-test-suite.js integration kt04-tenant-deposit`, chạy bằng wrapper truyền môi trường riêng của process: `TEST_DB_NAME=TEST_DB_ALLOWED_NAME=ql_phong_tro_tmp_kt01_ci`, `TEST_DB_HOST=127.0.0.1`, `TEST_DB_PORT=3306`, `TEST_DB_DISPOSABLE=true`, `TEST_KEEP_DATABASE=false`, `TEST_CHECK_SEED_INVARIANTS=true`; thông tin đăng nhập lấy từ `.env.test.local` trong bộ nhớ, không in/ghi lại file. Kiểm chỉ đọc trước lượt đầu xác nhận MariaDB 10.4.32 cổng 3306 và DB disposable chưa tồn tại. Runner tự kiểm lại không tồn tại trước mỗi CREATE, bootstrap fixture chuẩn và chỉ DROP đúng DB chính lượt tạo; sau **cả hai lượt** truy vấn INFORMATION_SCHEMA xác nhận disposable không còn. Không chạy seed/migration/sync riêng, không thay schema hay `.env`; runner ghi schema/fixture chuẩn chỉ trong disposable. Không kết nối/ghi `ql_phong_tro_test`, `phong_tro`, `phong_tro_copy_ci`; không suy từ không truy cập rằng đã đối chiếu snapshot các DB đó.

**Lỗi lượt integration đầu và xử lý:** 3/9 đạt, 6 fail (gồm ca tổng). Lỗi fixture mới KT-04, không phải lỗi baseline Chủ trọ: (1) nguyên văn ``CONSTRAINT `ck_HopDong_6` failed for `ql_phong_tro_tmp_kt01_ci`.`hopdong` `` do tạo hợp đồng DA_THANH_LY thiếu `ngay_thanh_ly`; thêm đúng ngày fixture. (2) `deposit.get({plain:true})` trả object dùng chung với dataValues, nên ca thử cọc 0 làm đổi cả object “ban đầu”; restore vẫn 0, gây ``CONSTRAINT `ck_TienCoc_5` failed for `ql_phong_tro_tmp_kt01_ci`.`tiencoc` `` khi tạo khấu trừ/hoàn, rồi các assertion dây chuyền `0 !== 2`, `0 !== 2400000`, `0 !== 2500000`. Sửa bằng `structuredClone` snapshot cọc trước thử. Không đổi assertion, schema, service ghi hoặc số kỳ vọng. Runner vẫn dọn DB khi đỏ; sau sửa fixture chạy lại 9/9 và bất biến 0.

**Phép thử phủ định:** thực chạy bằng unit mới, không dùng DB. Lần lượt (1) bỏ lệnh `ownership.assertOwned(...contract...)` → test `KT-04 scope guard runs before deposit reads and rejects another contract` đỏ; (2) làm helper kiểm FK luôn true → test `KT-04 child relationships exclude mismatched refund and deduction rows` đỏ; (3) thay pick whitelist bằng trả toàn row → test `KT-04 response whitelist preserves stored amounts including abnormal refunds without internal fields` đỏ. Mỗi test chỉ định có lỗi assertion khi mã sai, khôi phục rồi chạy chính test đó xanh. Đối chiếu byte file service sau ba lượt bằng bản ban đầu, không giữ mã sai. `git status` được kiểm trước/sau mỗi lần chạy.

**Regression Chủ trọ:** không sửa `datCoc.service.js`, `moveOut.service.js`, roleAccess/ownership, schema, modal hợp đồng Chủ trọ hoặc tab tài chính. Fixture kiểm Chủ trọ đọc đúng list/detail và dữ liệu modal `/dat-coc?ma_hop_dong=...&limit=1`, không thấy cọc căn khác; chủ khác/ID thiếu 404 đồng nhất. Tenant vẫn 403 khi list cọc hoặc confirm/cancel; snapshot không đổi. Frontend test giữ entry point/field cọc Chủ trọ; kiểm UI thật của hai vai trò vẫn do người dùng thực hiện. Giữ đúng 13 lỗi §9.3, gồm thiếu `previousIncidentId` là lỗi chức năng thật.

**Giới hạn/tồn đọng có chủ ý:** hoàn vượt cọc theo BR-39 so với CHECK hoàn + khấu trừ ≤ cọc chuyển **task Chủ trọ riêng, chờ chủ dự án chốt**; KT-04 không sửa luồng ghi và không che dữ liệu. Mâu thuẫn SRS cọc > 0 với validation/schema ≥ 0 tiếp tục chờ quyết định, chỉ hiển thị 0 đã lưu. Không tính phần cọc còn thu từ tiền giữ phòng; tài khoản sau thanh lý cuối vẫn bị khóa theo chính sách cũ. Giữ backlog 30 ngày vs một tháng lịch, co-tenants list toàn hệ thống, 13 lỗi baseline, bốn việc tách KT-02 (§10); mục điều tra `test.env.template` đã đóng theo xác nhận người dùng ở §12.

**Checklist trình duyệt — người dùng tự kiểm; đã báo 17/17 đạt ở lượt đóng (§13.1):**

1. Khách có cọc CHUA_NHAN: số phải cọc hiện đúng, không hiện đã nhận; ngày thiếu không biến thành ngày hôm nay.
2. Cọc đã nhận: trạng thái/ngày nhận đúng hồ sơ; cọc bằng 0 vẫn hiện `0 đ`.
3. Hoàn một phần/đủ: tổng hoàn theo sổ tách khỏi các lần hoàn; legacy thiếu chi tiết có thông báo rõ, không bịa ngày hoặc giao dịch.
4. Có khấu trừ/quyết toán: lý do/ghi chú được hiển thị an toàn; số lưu hiển thị nguyên trạng, tiền phòng trả trước ở dòng riêng.
5. Nhiều hợp đồng hiện hành/trước đây: mở từng hợp đồng, khối cọc đúng hợp đồng đang chọn; đóng/mở nhanh không trộn dữ liệu.
6. Hợp đồng chưa có cọc: empty state “Chưa có cọc”, không hiển thị như đã nhận 0 đồng.
7. Dùng phiên khách A gọi API với contractId khách B cùng Chủ trọ và Chủ trọ khác: cùng 404 `RESOURCE_NOT_FOUND` như ID thiếu; Chủ trọ gọi me-route 403; màn cọc Chủ trọ cũ vẫn hoạt động.
8. Lỗi mạng/retry: có thông báo và Thử lại, không hiện dữ liệu giả; Escape/đóng modal hoạt động; 401 đi theo phiên KT-01.
9. Kiểm trên mobile thật hoặc DevTools, ghi rõ phương thức, trình duyệt và mục nào chưa kiểm/lỗi.

**Trạng thái:** KT-04 `DONE` sau kết quả tự động và xác nhận trình duyệt 17/17 **do người dùng thực hiện**; chi tiết lượt đóng ở §13.1. Không triển khai KT-05.

### 13.1 Xác minh đóng KT-04 (28/10/2026)

**Task / FR / UC:** KT-04 / FR-049 / UC-07. HEAD đầu lượt `faab693`, branch `main`, đúng 10 file KT-04 chưa commit như §13; không có file ngoài phạm vi. Chỉ sửa tài liệu nghiệm thu trong lượt này, không sửa mã/test/`.env` và không truy cập bất kỳ DB nào.

**Kiểm tra trình duyệt:** người dùng trả lời **“đạt 17/17”**. Đây là xác nhận do người dùng tự kiểm, không phải tác nhân chạy trình duyệt. Không có mục lỗi hoặc chưa kiểm nào được người dùng báo; tên trình duyệt, trạng thái/phương thức kiểm mobile chưa được cung cấp, vì vậy không ghi mobile đạt riêng. Số liệu bất thường cụ thể cũng chưa được người dùng cung cấp; không suy thành “không có dữ liệu bất thường”.

| Kiểm chứng thực chạy lại trước commit | Kết quả |
|---|---|
| Backend `node --env-file=.env.test.local scripts/run-test-suite.js unit` | **160 đạt/173, đúng 13 tên lỗi cũ §9.3, 0 skip**, exit 1 do baseline đã duyệt; không có lỗi mới |
| Frontend `node --test --test-concurrency=1 tests/*.test.mjs` | **85 đạt, 0 lỗi, 1 skip** |
| Frontend `npm run build` | **PASS**, Vite 5.4.21, 88 modules |
| `git diff --check`, theo dõi working tree | **PASS**; không mất `test.env.template`, không file sửa/xóa ngoài KT-04 |
| Integration / invariants / phép thử phủ định | **Không chạy lại trong lượt đóng** vì không được động DB hoặc sửa mã. Giữ bằng chứng §13: integration 9/9, 28 nhóm seed/post bằng 0, ba phép thử phủ định đỏ rồi khôi phục xanh |

**Backlog giữ nguyên:** hoàn vượt cọc so với CHECK hoàn + khấu trừ ≤ cọc là task Chủ trọ riêng chờ chủ dự án chốt; SRS cọc > 0 so với schema/validation ≥ 0; cảnh báo 30 ngày so với một tháng lịch; co-tenants list toàn hệ thống; 13 lỗi Chủ trọ (gồm `previousIncidentId` là lỗi chức năng thật); bốn việc tách KT-02: khóa 5 lần sai/15 phút cùng quên mật khẩu SĐT, hết phiên 30 phút không hoạt động/TTL JWT, buộc Chủ trọ đổi mật khẩu khởi tạo `1`, giữ nội dung modal qua 401. Mục điều tra `test.env.template` vẫn đóng do người dùng đã xác nhận xóa nhầm rồi khôi phục.

**Trạng thái:** KT-04 `DONE`; KT-05 chưa triển khai. Người dùng đã duyệt đưa `docs/AUTHZ_MATRIX.md` cùng manifest vào nhóm backend để commit không phát sinh test đỏ; frontend là nhóm riêng; `khachthue.md` gồm §14 kiểm kê KT-05 đi trong nhóm docs. Hash ghi ở §6 và kết quả sau commit ghi bổ sung khi hoàn tất; không push/merge.

**Hoàn tất commit KT-04:** từ `faab693` / `main` → backend `1780c8d`, frontend `bdd1660`, docs `7bf5eb8`, sau đó commit tài liệu nhỏ ghi hash này (xem git log). Đã stage theo đúng đường dẫn từng nhóm, kiểm cached stat/name/check trước mỗi commit; không sửa mã/test/`.env`. Sau `7bf5eb8` thực chạy lại backend unit **160/173 đạt, đúng 13 tên lỗi cũ §9.3, 0 skip** (exit 1 baseline), frontend **85 đạt, 0 fail, 1 skip**, build **PASS** (Vite 5.4.21, 88 modules), `git diff --check` **PASS**. Working tree sạch trước/sau mỗi bộ kiểm chứng, không mất file tracked; không truy cập DB, không lặp integration/invariants/phép thử phủ định. KT-04 vẫn DONE; không push/merge hoặc triển khai KT-05.

## 14. KT-05 Bước 1 — Khoản phải trả, phiếu và lịch sử thanh toán (28/10/2026)

**Task / FR / UC:** KT-05, UC-12, BR-12/13, FR-081…086, FR-144…157, FR-171…176; đối chiếu thêm BR-11/19/23/25/27/33/34/38/47 và SM-07/09. Phạm vi dự kiến chỉ đọc khoản phải trả/lịch sử, không mở chức năng thanh toán, upload minh chứng hoặc KT-06.

**HEAD / branch trước và sau:** `faab693` / `main`. Kết quả ba lệnh mở lượt không khớp kỳ vọng sạch/commit docs KT-04: vẫn đúng 10 file KT-04 chưa commit (5 tracked sửa, 5 file mới). Chuỗi 5 commit: `faab693`, `8845efc`, `099a007`, `688ff1c`, `4395111`. KT-04 đã DONE theo nghiệm thu nhưng chưa commit vì điểm dừng duyệt đưa `docs/AUTHZ_MATRIX.md` vào nhóm backend cùng manifest chưa có phản hồi. Lượt này không tự tiếp tục commit KT-04; kiểm kê trên source working tree hiện tại, chỉ cập nhật `khachthue.md` vốn đã sửa. Không reset/clean/checkout/stash/commit/push/merge.

### 14.1 Source và test đã đối chiếu

**Backend:** `src/app.js`, `routes/khoanPhaiThu.routes.js`, `mvp.routes.js`, `tenant.routes.js`, `controllers/khoanPhaiThu.controller.js`, `config/roleAccess.js`, `middleware/authorize.js`; `services/khoanPhaiThu.service.js`, `thanhToan.service.js`, `paymentConfirmation.service.js`, `paymentLifecycle.service.js`, `billGeneration.service.js`, `billAdjustment.service.js`, `billingAdjustmentDefinition.service.js`, `debtLifecycle.service.js`, `receiptSnapshot.service.js`, `ownership.service.js`; `models/schema.js`, `models/index.js`, model nguyên mẫu `KhoanPhaiThu.js`/`ThanhToan.js`; `domain/billing.constants.js`, `utils/billLine.util.js`, `billingPeriod.util.js`, `pagination.util.js`; `validations/khoanPhaiThu.validation.js`; schema trong `data2.md`.

**Frontend:** `modules/tenant/tenant-finance.tab.js`, `modules/finance/bills-v2.js`, `billPresentation.js`, `payments.tab.js`, `debts.tab.js`; shared `view.js`/`tab-factory.js`, API/session đã nghiệm thu KT-01/02. Hiện tab tenant chỉ gọi `/khoan-phai-thu?limit=100`, hiển thị kỳ/tổng/đã trả/còn nợ/trạng thái; **chưa gọi `/v1/debt`**, chưa có lọc kỳ/chi tiết/lịch sử giao dịch, chưa bật `loadAllPages` nên không thể coi 100 dòng đầu là toàn bộ lịch sử.

**Test có trong repo, chỉ đọc:** `billing-lifecycle.integration.test.js`, `finance.integration.test.js`, `authz-phase1.integration.test.js` (bill/payment và tenant cross-access), `authz-owner-regression.integration.test.js`, `focused-business-branches.integration.test.js` phần giảm trừ, `stage4-finance-rules.test.js`, `receipt-snapshot.test.js`, `frontend-bills-contract.test.js`, `frontend-bills-v2.test.js`, `frontend-debts-contract.test.js`, manifest; các test UI/session/định dạng hiện có. Không dùng test cũ như bằng chứng đã chạy ở lượt KT-05 này.

**Model thật:** `KhoanPhaiThu` runtime là alias của **ThanhToan** trong `models/index.js:124`; mỗi hàng là một phiếu/khoản phải thu. Dòng tiền phải trả ở **ChiTietThanhToan**; mỗi lần trả ở **GiaoDichThanhToan**; sổ tiền thu ở **KhoanThu**. Model rời `models/KhoanPhaiThu.js` và `models/ThanhToan.js` với ID số/bảng snake_case là nguyên mẫu, không dùng cho KT-05. FK chuẩn: dòng/lần trả → phiếu → hợp đồng → khách/phòng → căn/Chủ trọ; KhoanThu gắn unique tới giao dịch; KhoanDieuChinh là định nghĩa phí/giảm trừ, không phải lần thanh toán.

### 14.2 Bảng endpoint hiện có và hành vi quyền

Tất cả route tài chính đã kiểm đều được mount trong app.js và đi qua JWT KT-01/02. Tài khoản/token mất hiệu lực → 401; tenant còn bắt buộc đổi mật khẩu → 403 `PASSWORD_CHANGE_REQUIRED`. Bảng dưới áp dụng cho phiên hợp lệ đã đổi mật khẩu; request ghi có đầu vào hợp lệ để kiểm scope.

| Endpoint thực tế | Guard/scope theo JWT | ID thiếu, khác khách/Chủ trọ, vai trò và khoảng trống |
|---|---|---|
| `GET /api/khoan-phai-thu` | `khoanPhaiThu.read`: CHU_TRO + KHACH_THUE. Controller ép ma_khach_thue tenant; service thêm `da_gui=true`, chỉ `DINH_KY`; Chủ trọ join căn sở hữu | Không thấy tenant list toàn hệ thống qua HTTP. Tenant gửi filter ID khách khác vẫn bị ép lại; filter phòng/căn khác không vượt scope, thường 200 rỗng. `issuance=DRAFT` bị ghi đè thành chỉ phiếu đã gửi, không lộ nháp |
| `GET /api/khoan-phai-thu/:id` | Hai vai trò; `assertOwned(bill)` kiểm hợp đồng/khách hoặc căn | ID thiếu và phiếu khách khác (cùng/khác Chủ trọ), Chủ trọ khác cùng 404 `RESOURCE_NOT_FOUND`. Tenant xem nháp của mình cũng 404. **Đang ẩn mọi hàng da_gui=false, kể cả nợ SAU_THANH_LY**, khác /debt |
| `GET /api/khoan-phai-thu/list/overdue` | Hai vai trò; tenant ép qua hợp đồng của mình, Chủ trọ căn sở hữu; DINH_KY đã gửi, dư nợ > 0; dùng actionDue/cấu hình/ngày nghiệp vụ | Trả mảng đầy đủ không phân trang; chỉ phiếu đang quá hạn. Không có ID tài nguyên đầu vào để yêu cầu 404; không dùng cờ qua_han lịch sử làm authority hiện tại |
| `GET /api/khoan-phai-thu/khach-thue/:khachThueId` | Hai vai trò; `assertOwned(tenant)`, chỉ dư nợ và da_gui=true | Tenant khác/ID thiếu 404; tenant của mình 200. **Chủ trọ có thể đọc quá phạm vi khi một hồ sơ khách có hợp đồng ở cả hai chủ**: assert tenant chỉ cần sở hữu một căn, truy vấn sau không lọc căn; cần test/sửa read scope nếu duyệt. Chưa xác minh động điều kiện này |
| `GET /api/khoan-phai-thu/payment/list` | `thanhToan.read`: hai vai trò. Controller ép tenant; service join giao dịch → phiếu → hợp đồng đúng tenant; Chủ trọ lọc căn | List ID phiếu khác/thiếu là 200 rỗng, không assert riêng filter. **Thiếu lọc ẩn phiếu DINH_KY nháp**: có thể trả giao dịch và trường phiếu nháp của chính tenant nếu dữ liệu tồn tại |
| `GET /api/khoan-phai-thu/payment/:id` | Hai vai trò; `assertOwned(payment)` theo FK hợp đồng/khách/căn | Khác khách/chủ và ID giao dịch thiếu cùng 404. **Không kiểm da_gui của phiếu**, tenant có ID giao dịch trên nháp của mình vẫn đọc được phiếu qua include thanhToan |
| `GET /api/khoan-phai-thu/payment/stats?startDate&endDate` | Chỉ CHU_TRO; aggregate theo căn sở hữu | Tenant 403; không dùng stats Chủ trọ làm API tenant |
| `GET /api/v1/debt` | JWT hai vai trò; route lấy tenantId từ req.user, từ chối query lạ; Chủ trọ lọc căn. Dư nợ > 0, DINH_KY đã gửi **hoặc loại khác DINH_KY** | Không list toàn hệ thống cho tenant. Trả cả kỳ tương lai nếu có dư nợ và cả nợ sau thanh lý; **không có nghĩa toàn bộ mảng là nợ cũ/quá hạn**. SAU_THANH_LY có thể hiện dù da_gui=false |
| `GET /api/v1/bills/summary`, GET lịch gửi, GET định nghĩa `/billing-adjustments` | Chỉ CHU_TRO, theo căn/hợp đồng sở hữu | Tenant 403. Summary Chủ trọ không có hợp đồng tổng hợp tenant cần, không được đổi role ở client để gọi |
| POST `/api/khoan-phai-thu`, `/payment/create`, `/payment/:id/confirm`; POST `/api/v1/bills/:id/mark-paid`, `/bills/mark-all-paid`, `/payments/:id/cancel` | Chỉ CHU_TRO; scope bill/payment/building trước ghi/idempotency; transaction/audit | Tenant 403 trước handler. Không tìm thấy API cho tenant tự ghi tiền hoặc đánh dấu đã trả. Với input hợp lệ, tài nguyên chủ khác/thiếu đi qua ownership → 404; lỗi validation/key có thể trả 400/422 trước đó |
| POST `/api/v1/bills/:id/adjustments`, `/discounts`, tạo/sửa/tắt định nghĩa, generate/preview/send, jobs billing/debt | Chỉ CHU_TRO | Tenant 403; KT-05 chỉ đọc kết quả đã lưu, không gọi các route ghi này |

Response list legacy là `{success,data,pagination,message}`, detail `{success,data,message}`. Các 404 ownership dùng cùng code/message `RESOURCE_NOT_FOUND`; v1 có error envelope khác legacy, so cấu trúc **trong cùng endpoint**, không ép cả hệ thống đổi response. List lọc không có kết quả giữ 200 rỗng; không gọi đó là sai 404. Không có quyền truy cập của actor khác ngoài hai vai trò hợp lệ.

### 14.3 Mỗi con số lấy từ đâu

| Con số/dữ liệu khách xem | Nguồn chuẩn hiện có | Có sẵn hay cần bổ sung đọc |
|---|---|---|
| Tổng phải thu một kỳ/một phiếu | `ThanhToan.tong_phai_tra` sau điều chỉnh, `thang`, `nam`, `loai_thanh_toan` | Đã lưu và API trả; không cộng giá hợp đồng ở client. Tổng của nhiều hợp đồng trong kỳ chưa có summary tenant |
| Phòng/điện/nước/dịch vụ/phát sinh/giảm trừ/sửa sai | `ChiTietThanhToan` qua `chiTiets[]`: loại, số tiền có dấu, diễn giải, thời điểm tạo | Đã có ở list/detail; GIAM_TRU/DIEU_CHINH_GIAM là âm. Giữ dòng gốc + dòng bổ sung, không áp lại định nghĩa phí hiện tại. Dòng thiếu không tự sinh 0 |
| Đã thanh toán chính thức | `ThanhToan.tong_da_thanh_toan`; updateBillStatus tổng hợp GiaoDichThanhToan chỉ DA_XAC_NHAN | **Có cả THU_TIEN và KHAU_TRU_COC**, không được gắn nhãn toàn bộ là tiền mới đã thu. Không cộng CHO_XAC_NHAN/TU_CHOI/DA_HUY |
| Tiền đã thu thực tế cho phiếu | GiaoDichThanhToan DA_XAC_NHAN, nguồn THU_TIEN; KhoanThu HIEU_LUC là sổ thu tương ứng | Có hàng gốc, chưa có tổng tenant/bill riêng cho tiền thu và bù cọc. Nếu cần số gộp, server tổng hợp sau chốt nhãn/phạm vi, không làm client reduce |
| Bù nợ bằng cọc | GiaoDichThanhToan DA_XAC_NHAN, nguồn KHAU_TRU_COC | Không phải lần khách nộp tiền mới; không cộng lặp với số đã thanh toán. Không phải khoản phải thu cộng thêm |
| Chưa xác nhận | GiaoDichThanhToan.trang_thai_xac_nhan=CHO_XAC_NHAN, minh_chung_url, so_tien có thể NULL | Có hàng legacy/fixture, chưa có summary count/amount. Không phải tiền đã thu hoặc một khoản nợ mới; không lấy NULL làm 0. Đề xuất hiển thị trạng thái/số bản ghi, không tạo chỉ tiêu “tiền chờ xác nhận” chính thức |
| Còn thiếu | `ThanhToan.so_tien_con_no` cập nhật server theo số phải thu và các lần trả còn hiệu lực | Đã lưu; dùng nguyên số trả về, không tự trừ tiền đã trả ở client |
| Nợ cũ | Các phiếu DINH_KY đã gửi của chính khách, dư nợ hiện tại thuộc kỳ trước kỳ hiện tại | Có hàng /debt, **chưa có tổng tenant**; không cộng toàn bộ /debt vì có cả hiện tại/tương lai/nợ thanh lý |
| Tổng cần thanh toán | Chưa có field tenant authoritative cho phép cộng kỳ này/nợ cũ theo BR-33 | Cần chốt ý nghĩa sau partial payment và nợ sau thanh lý rồi bổ sung aggregate server; không tự ghép tổng ở client |
| Quá hạn hiện tại | `isOverdue` do /debt hoặc /list/overdue trả, dùng actionDue/ngày nghiệp vụ/cấu hình | Có sẵn cho hàng còn dư nợ. `qua_han` lưu dấu cron lịch sử, không phải cờ đang quá hạn khi đã trả hết. Không suy trạng thái từ ngày trình duyệt |
| Tuổi nợ/snapshot chốt | /debt `debtAgeDays` tính từ ngày 01 của tháng kỳ; `so_tien_chot_cong_no` là snapshot chốt | Tuổi kỳ không phải số ngày trễ hạn. Snapshot chốt không phải số dư hiện tại sau thu thêm; không cộng hai lần hoặc lấy snapshot thay còn thiếu |
| Lịch sử kỳ/lần trả | Bill list phân trang theo kỳ; `giaoDichs[]`/payment list/detail có ngày, số tiền, nguồn, trạng thái, ngày xác nhận/hủy, lý do | Có sẵn, cần UI phân trang/lọc/xem chi tiết. Thể hiện các lần hủy riêng, không xóa lịch sử hay tính vào đã thanh toán |
| Hạn/ngày nghiệp vụ/kỳ hiện tại | actionDue, businessDate, cấu hình dueReminderDay/overdueDay/debtCloseDay | Chưa có field kỳ hiện tại/ngày đến hạn trong DTO tenant; trường `han_thanh_toan` của model nguyên mẫu không phải cột runtime. Không tự bịa hạn từ model cũ |

**Minh chứng và tiền chính thức:** service createThanhToan chỉ cho Chủ trọ, tạo giao dịch DA_XAC_NHAN nguồn THU_TIEN và KhoanThu, cập nhật tổng trong một transaction. Hàng CHO_XAC_NHAN không tạo số đã thu; paymentConfirmation.confirm (chỉ Chủ trọ) hiện chuyển hàng đó thành DA_XAC_NHAN, tạo KhoanThu rồi cập nhật phiếu. Schema còn TU_CHOI; SRS SM-09/FR-086/CON-10/11 lại yêu cầu minh chứng độc lập, không có luồng xác nhận/từ chối riêng, tự “Đã đối chiếu” khi Chủ trọ lưu thanh toán. **Không tìm thấy API/UI tenant upload minh chứng thanh toán**; minh_chung_url trong request create chỉ là URL Chủ trọ nhập. Ghi nhận khác biệt, không đề xuất xây upload/đối chiếu trong phạm vi chỉ xem KT-05. Không đổi luồng confirm đang hoạt động.

### 14.4 Lịch sử và các phát hiện cần bảo vệ

- **Giá lịch sử:** phiếu lưu số tiền từng dòng khi lập; sửa giá HopDong hoặc định nghĩa KhoanDieuChinh không đổi những dòng đã có. billGeneration dùng giá hợp đồng, điện T−1 theo đơn giá chỉ số đã xác nhận, nước theo số người/tỷ lệ ngày, kỳ đầu không tính điện; các công thức này chỉ là nguồn để hiểu, không chạy lại ở UI hoặc read API. ChiTietThanhToan không có cột snapshot sản lượng/đơn giá riêng, nên không dùng giá hợp đồng/phòng hiện tại để mô tả như đơn giá lịch sử của phiếu. Phòng join qua HopDong là **phòng hiện tại của hợp đồng**, không bảo đảm là phòng cũ khi đã chuyển phòng; không suy lịch sử phòng từ join này.
- **Partial và điều chỉnh:** mỗi lần trả là một GiaoDichThanhToan, không ghi đè kỳ gốc; lần hủy giữ hàng và lý do. billAdjustment thêm dòng DIEU_CHINH_TANG/GIAM có lý do/audit, cập nhật tổng và còn thiếu, không xóa dòng gốc; giảm vượt còn thiếu bị 409. Định nghĩa cố định/theo kỳ chỉ là nguồn tạo các phiếu chưa lập, không phải số phải trả của phiếu cũ. Không đọc định nghĩa mới rồi áp lại cho kỳ cũ.
- **Nháp qua giao dịch:** `thanhToan.service.js:64–109` không có điều kiện chặn nháp khi đọc list/detail. Phiếu mới thông thường bị chặn ghi nhận tiền khi chưa gửi, nhưng dữ liệu legacy/fixture có thể vẫn có GiaoDichThanhToan gắn phiếu da_gui=false. Vì include thanhToan nên tenant biết ID giao dịch của mình có thể lấy dữ liệu phiếu chưa gửi qua hai route payment. Không phải rò tiền khách khác; là đường vòng qua guard nháp. Cần phủ cả list/count/detail/summary/lịch sử, không chỉ ẩn nút frontend.
- **Scope ở service:** HTTP list bills/payments an toàn nhờ controller ép ma_khach_thue; các service getList vẫn lấy filter này từ đối số, chưa tự ép lại từ requester. Read API mới phải ép principal ngay service, tránh tái dùng sai dẫn đến list quá rộng. Detail dùng assertOwned; ownership bill/payment chỉ kiểm khách/căn, **không kiểm trạng thái gửi**.
- **Dữ liệu trả thừa:** billInclude trả nguyên KhachThue và HopDong (có giấy tờ/địa chỉ của chính khách), chi tiết chứa ID người thực hiện và các link nội bộ; payment detail/list có trường nội bộ hủy/xác nhận/URL minh chứng. Chưa thấy rò hồ sơ khách khác qua scope HTTP đã kiểm; vẫn nên whitelist response tenant thay vì đẩy toàn model rồi chỉ ẩn DOM. Không tự mở URL ảnh legacy không rõ nguồn/phân quyền.
- **Nợ sau thanh lý:** /debt cho thấy SAU_THANH_LY dù da_gui=false, nhưng bill detail/outstanding hiện ẩn chúng do kiểm da_gui toàn bộ loại. Cần chốt cách đọc thống nhất, không gọi nợ thanh lý là phiếu DINH_KY nháp hoặc tự đặt cờ đã gửi để lách. Account khách đã thanh lý cuối vẫn bị khóa; chỉ khách còn tài khoản hợp lệ (ví dụ còn hợp đồng khác) mới xem lịch sử, giữ chính sách KT-04.
- **Scope Chủ trọ theo hồ sơ khách:** `khoanPhaiThu.service.js:143–145` + `ownership.service.js` nhánh tenant cho phép A qua assert nếu khách có bất kỳ hợp đồng thuộc A, sau đó lấy mọi dư nợ của tenantId mà không ràng căn. Nếu dữ liệu có cùng một KhachThue gắn hợp đồng ở A và B, có thể lộ phiếu của B cho A. Đây là phát hiện tĩnh có điều kiện, chưa chứng minh động; muốn vá phải duyệt guard đọc tối thiểu/hồi quy hai Chủ trọ hoặc tách task Chủ trọ.
- **Không tự nâng mốc test:** `billing-lifecycle.integration.test.js` có ca ẩn nháp list/detail và debt, nhưng chưa phủ đường vòng payment nháp. `finance.integration.test.js:119…` tạo bill mặc định chưa gửi rồi mong ghi nhận thu 201; `authz-owner-regression.integration.test.js:41…` tạo bill chưa gửi rồi mong confirm 200 — theo source hiện tại có nguy cơ nhận BILL_NOT_SENT/409. Đây là lệch fixture cũ nhìn từ source, **chưa chạy nên không báo test đã fail**, không thuộc 13 lỗi unit cũ §9.3 và không tự sửa fixture trong lượt kiểm kê.

### 14.5 Các quyết định cần duyệt trước Bước 2

1. **Đã thanh toán và đã thu:** đề xuất nhãn `tong_da_thanh_toan` là “Đã thanh toán (gồm bù cọc nếu có)”; lịch sử phân biệt nguồn THU_TIEN/KHAU_TRU_COC, trạng thái chờ/hủy. Nếu cần KPI tiền đã thu thực tế, backend trả field riêng chỉ từ tiền thu còn hiệu lực. Không đổi updateBillStatus hay nghĩa các cột hiện có.
2. **Tổng cần thanh toán sau trả một phần:** FR-174/BR-33 ví dụ không có partial nên chưa phân biệt tổng gốc với số còn phải nộp. Đề xuất hiển thị riêng tổng kỳ hiện tại, đã thanh toán, còn thiếu kỳ hiện tại, nợ cũ còn thiếu; “Tổng còn cần thanh toán” = **còn thiếu kỳ hiện tại + nợ cũ còn thiếu**, tổng hợp trên server. Không cộng lại tổng kỳ đầy đủ sau khi khách đã trả một phần. Cần chủ dự án chốt tên và công thức aggregate trước code.
3. **Nợ cũ và phạm vi KT-06:** đề xuất KT-05 chỉ hiển thị tổng nợ cũ theo BR-33 và lịch sử các kỳ/phiếu; không làm màn đối chiếu/thu nợ KT-06. Nợ cũ ở đây là dư nợ các kỳ DINH_KY trước **kỳ hiện tại do server xác định**, không phải snapshot so_tien_chot_cong_no, không gồm kỳ tương lai. Lọc xem kỳ trước chỉ hiển thị dữ liệu phiếu/số dư **hiện tại** của kỳ đó, không giả là số dư tại một thời điểm quá khứ. SAU_THANH_LY đề xuất tách riêng, chưa tự cộng vào KPI Tổng còn cần thanh toán đến khi được chốt.
4. **Guard đọc tối thiểu:** duyệt chặn nháp ở payment list/detail và ép tenant scope ở service, whitelist response tenant. Chốt visibility SAU_THANH_LY để không vô tình giấu khoản /debt đã công khai cho đúng khách. Phần scope Chủ trọ theo tenantId dùng chung hai chủ ở §14.4: cần duyệt sửa read guard trong getOutstandingBills cùng regression, hoặc tách task riêng; không tự sửa Chủ trọ ngoài phạm vi được duyệt.
5. **Giới hạn dữ liệu lịch sử:** hiển thị số tiền dòng đã lưu, không tái dựng đơn giá/sản lượng hoặc phòng cũ; nếu muốn bảng chi tiết các đại lượng lịch sử không có snapshot thì cần thiết kế riêng, chưa đề xuất DDL. CHO_XAC_NHAN chỉ đọc trạng thái/số bản ghi/giá trị đã có (NULL là chưa có dữ liệu), không coi là tiền đã nhận; không thêm upload/confirm/từ chối theo tenant.

Không cần DDL cho màn chỉ đọc và aggregate từ số đã lưu. Nếu yêu cầu snapshot đơn giá/sản lượng hoặc sổ minh chứng độc lập đầy đủ vượt dữ liệu hiện có, dừng trình thiết kế riêng. Khác biệt luồng đối chiếu minh chứng với SRS giữ ở backlog Chủ trọ; KT-05 không sửa service tính tiền, cron, giao dịch nhận/hủy/confirm, hạn, cách làm tròn hoặc kỳ thu.

### 14.6 API đọc mới đề xuất và tái sử dụng

**Ưu tiên tái dùng:** `/api/khoan-phai-thu?ky=YYYY-MM&page=N&limit=N` cho danh sách/lịch sử kỳ; `/:id` cho dòng chi tiết/lần trả của phiếu; payment list/detail nếu cần phân trang lịch sử nhiều giao dịch, sau khi đã vá visibility nháp; `/api/v1/debt` giữ vai trò nguồn cờ quá hạn/số dư theo scope. Không dùng `/v1/bills/summary` của Chủ trọ vì guard chỉ cho Chủ trọ và getSummary lọc căn của chủ.

**Chỉ đề xuất thêm một route:** `GET /api/v1/me/billing-summary`, authorize KHACH_THUE, không body/query/tenantId/roomId. Kỳ hiện tại và ngày nghiệp vụ do server xác định bằng helper hiện hành; đổi bộ lọc lịch sử không đổi kỳ của KPI tổng quan. Lý do: chưa có endpoint trả tổng tenant hiện tại + nợ cũ/tiền thu/bù cọc/trạng thái chờ để frontend hiển thị mà không duplicate phép tính tiền hoặc cộng dữ liệu bị cắt trang.

**Response đề xuất, chưa triển khai:** `{success:true,data:{businessDate,currentPeriod,current,oldDebt,postLiquidationDebt,totalRemainingDue}}`:

- `current`: số phiếu kỳ hiện tại đã gửi, `totalDue`, `settledAmount`, `remainingAmount`; nếu duyệt nhãn tiền thu thì thêm `cashReceived`, `depositOffset`; `pendingCount` chỉ là số hồ sơ chờ, không phải tiền đã trả.
- `oldDebt`: count và remainingAmount từ DINH_KY đã gửi kỳ trước hiện tại; `postLiquidationDebt`: count và remainingAmount nhóm riêng theo quyết định duyệt. `totalRemainingDue` chỉ được tính sau chốt §14.5. Không dùng dữ liệu kỳ tương lai, bản nháp hoặc snapshot chốt nợ thay số dư.
- Các field tổng hợp là server aggregate số đang lưu, không sinh lại tiền điện/nước/phòng/điều chỉnh. Empty thực sự trả count/tổng 0; lỗi query không biến thành 0, nguồn NULL/thiếu thì phản ánh chưa đủ dữ liệu. Không trả nguyên model KhachThue/actor/audit hoặc URL minh chứng chưa có chính sách đọc an toàn.

**Kiểm scope/FK:** user đã xác thực → bắt buộc ma_khach_thue từ req.user → join hợp đồng đúng khách → phòng/căn tồn tại. Mỗi dòng chi tiết/giao dịch phải gắn đúng billId đã xác minh, KhoanThu gắn đúng giao dịch; không tin filter khách/phòng client. List/count/tổng chỉ chạy trên cùng scope và visibility. Route summary không có resourceId nên actor hợp lệ chưa có phiếu nhận 200 empty; Chủ trọ gọi me-route 403. Detail/payment ID người khác, ID thiếu và nháp tenant không được thấy cùng 404 RESOURCE_NOT_FOUND, cùng message/envelope trong route đó. API mới không thay thế việc vá đường vòng nháp ở các route cũ còn mount.

**Response tenant của route đọc cũ đề xuất whitelist:** giữ ID phiếu/kỳ/loại, tên phòng/căn theo liên kết hiện tại, ngày lập/gửi, tổng/đã thanh toán/còn thiếu, trạng thái và dữ liệu quá hạn server; các dòng chỉ loại/số tiền/diễn giải/thời điểm, các lần trả chỉ ngày/số tiền/nguồn/trạng thái/ngày xác nhận/hủy/lý do cần thiết. Không lộ CCCD, địa chỉ hồ sơ đầy đủ, người thực hiện, FK định nghĩa/actor hoặc trường nội bộ thừa. Quyền và response Chủ trọ đang hoạt động phải giữ nguyên ngoài guard đọc được duyệt riêng.

### 14.7 File dự kiến nếu duyệt Bước 2

| FR / phạm vi | File chính xác dự kiến | Mục đích |
|---|---|---|
| FR-081/082/083, guard ẩn nháp | `phong-tro-backend/src/services/khoanPhaiThu.service.js` | Chỉ nhánh đọc: principal tenant tại service, whitelist/visibility thống nhất đã duyệt; getOutstandingBills scope Chủ trọ chỉ nếu được duyệt riêng; không sửa create/updateBillStatus |
| FR-082, guard ẩn nháp | `phong-tro-backend/src/services/thanhToan.service.js` | Chỉ getThanhToanList/getThanhToanById: ẩn payment của phiếu nháp, scope tại service, whitelist tenant; không sửa create/stats hoặc công thức |
| FR-081/174 | **mới** `phong-tro-backend/src/services/tenantBilling.service.js` | Read aggregate từ số dư/lần trả đã lưu, ngày/kỳ server, DTO tenant; dùng ownership/actionDue/dữ liệu debt hiện hành, không gọi đường ghi hay tính lại tiền kỳ |
| FR-174 | `phong-tro-backend/src/routes/mvp.routes.js` | Thêm GET me/billing-summary và guard tenant; app.js đã mount, không cần đổi mount |
| Phân quyền/API | `phong-tro-backend/tests/authz-route-manifest.test.js`, `docs/AUTHZ_MATRIX.md` | Khai báo đúng một route mới trên inventory thực tế đã có KT-04; không dùng mốc digest/count trước KT-04 |
| Acceptance backend | **mới** `phong-tro-backend/tests/kt05-tenant-billing.test.js`, **mới** `phong-tro-backend/tests/kt05-tenant-billing.integration.test.js` | Mapping/aggregate sau chốt, hai tenant cùng chủ + khác chủ, role, nháp, partial, âm giảm trừ, FK, snapshot không ghi, Chủ trọ regression |
| FR-081/082/083/174 | `phong-tro-frontend/src/modules/tenant/tenant-finance.tab.js` | Tổng quan chỉ đọc từ API thật, filter kỳ, phân trang lịch sử, detail phiếu và từng lần trả, không có nút ghi tiền/upload |
| UI/formatter | **mới** `phong-tro-frontend/src/modules/tenant/tenant-billing.model.mjs`, **mới** `phong-tro-frontend/tests/kt05-tenant-billing.test.mjs` | Chuẩn hóa dữ liệu đọc/escape, formatter view.js, test dùng nguyên số server, loading/empty/error/retry/phiên 401/mobile |
| Bàn giao | `khachthue.md` | Kết quả/giới hạn/quyết định và checklist trình duyệt; chỉ file này đã cập nhật ở Bước 1 |

Không dự kiến sửa model/schema/migration, cấu hình môi trường, `paymentConfirmation.service.js`, `paymentLifecycle.service.js`, `billGeneration.service.js`, `billAdjustment.service.js`, `billingAdjustmentDefinition.service.js`, `debtLifecycle.service.js`, cron hoặc màn Chủ trọ. Nếu cần thay đổi các đường tính/ghi tiền hoặc mở rộng danh sách, dừng xin duyệt trước. Fixture cũ nghi lệch ở §14.4 không nằm trong danh sách sửa mặc định; ưu tiên fixture KT-05 mới phản ánh đúng quy trình gửi phiếu, không nới assertion cũ.

### 14.8 Test dự kiến và điểm dừng

1. Hai khách cùng Chủ trọ/cùng căn không xem phiếu/giao dịch của nhau; khách khác Chủ trọ cũng không; detail/payment ID thiếu so response 404 cùng code/message/keys. List filter khách giả không thay principal, list/count/summary không lộ dữ liệu ngoài scope.
2. Phiếu DINH_KY nháp của chính khách bị ẩn ở list/detail, outstanding/debt, payment list/detail và summary; dựng giao dịch CHO_XAC_NHAN trên nháp để chứng minh chặn cả đường vòng, không dựa vào “thường chưa có payment”. Query issuance=DRAFT không vượt guard. SAU_THANH_LY kiểm đúng policy đã duyệt, không gán da_gui giả.
3. Nhiều kỳ/nhiều hợp đồng, >100 phiếu và >1 trang giao dịch, kỳ tương lai, kỳ đầu không điện, phiếu tổng 0/đã trả hết, chưa có phiếu hoặc chưa có hợp đồng: không mất lịch sử/cộng trùng; tổng KPI không lấy từ trang hiện tại.
4. Partial trả nhiều lần, một lần bị hủy, bù cọc, CHO_XAC_NHAN/TU_CHOI legacy với so_tien NULL: đúng số đã thanh toán/chờ/còn thiếu theo server; không tự xác nhận, không cộng chờ hoặc lần hủy vào tiền thu. Tenant gọi mọi đường ghi/generate/send/mark-paid/confirm/cancel/adjust trả 403 và snapshot tiền/audit không đổi.
5. Dòng GIAM_TRU/DIEU_CHINH_GIAM âm, tăng/giảm sau trả một phần, đổi giá hợp đồng/định nghĩa điều chỉnh về sau: UI dùng ChiTiet đã lưu và tổng server, không tái tính theo giá mới. Test hiển thị cùng phiếu với màn Chủ trọ, không dùng tổng doanh thu/receipt snapshot thay nghĩa vụ phải trả.
6. Ranh giới tháng/năm và giờ Việt Nam, ngày 05/06/10/11, cờ qua_han cron cũ nhưng số dư đã 0: dùng actionDue/isOverdue server, snapshot chốt không bị hiểu là nợ hiện tại; không tính trễ hạn từ debtAgeDays hoặc đồng hồ browser.
7. Giấy tờ/actor/FK nội bộ/URL không được phép không ra DTO; child trỏ bill khác không lộ. XSS trong diễn giải phí/giảm trừ, tên phòng/khách, ghi chú/lý do hủy và thông báo lỗi; loading/empty/error/retry, chuyển kỳ nhanh không trộn response, 401 theo KT-01, Escape/focus/mobile.
8. Hồi quy Chủ trọ: list/detail nháp của chính chủ vẫn đọc được, scope căn/list/payment và các luồng ghi hiện hành không đổi. Nếu duyệt sửa outstanding tenantId dùng chung hai chủ, fixture phải có đúng một hồ sơ khách với hợp đồng A+B và chứng minh A không nhận phiếu B, không chỉ hai khách riêng biệt.
9. Phép thử phủ định: tạm bỏ principal filter/guard scope → đúng ca A đọc B và count/summary đỏ; tạm bỏ chặn nháp ở list/detail/payment/summary → đúng ca nháp đỏ; khôi phục xanh, không giữ mã sai. Snapshot DB trước/sau mọi GET/denied requests chứng minh chỉ đọc.
10. Chỉ sau duyệt Bước 2: backend unit giữ đúng 13 tên lỗi §9.3, frontend test, build, cú pháp, diff check. Integration chọn lọc fixture mới qua guard trên DB disposable được duyệt và chưa tồn tại; invariants trước/sau theo quy trình. Không thực hiện các lệnh này trong Bước 1.

**Báo cáo theo §6:** Backend unit, frontend test, build, integration, invariants, phép thử phủ định, UI/mobile: **CHƯA CHẠY theo yêu cầu**. Regression Chủ trọ chỉ đối chiếu source/test, chưa kiểm động. Không kết nối bất kỳ DB nào; không sửa mã/test/`.env`, không schema/seed/migration/commit/push. Chỉ `khachthue.md` có chỉnh sửa mới của lượt này, 9 file KT-04 khác giữ nguyên. Baseline gần nhất ở §13.1 là 160/173 unit với 13 lỗi cũ, frontend 85 đạt/1 skip/build đạt — là bằng chứng KT-04, không phải kết quả chạy KT-05.

**Trạng thái:** KT-05 `TODO`, Bước 1 hoàn tất. Dừng chờ duyệt năm quyết định §14.5, API summary và phạm vi read guards/file ở §14.7; đồng thời cần chốt việc commit KT-04 nếu muốn mốc sạch trước Bước 2. Chưa làm KT-06, chưa sửa dịch vụ tính tiền hoặc code Chủ trọ.

**Ghi chú sau kiểm kê:** người dùng đã duyệt và hoàn tất commit KT-04 theo §13.1/§6; điểm chờ commit KT-04 nêu trong kết quả Bước 1 ở trên đã được giải quyết. Các quyết định/phạm vi Bước 2 KT-05 vẫn chưa duyệt, không triển khai trong lượt commit.

## 15. KT-05 Bước 2 — Khoản phải trả, phiếu và lịch sử thanh toán

**Task / FR / UC:** KT-05, UC-12, BR-12/13; FR-081…086, FR-144…157, FR-171…176 trong phạm vi chỉ đọc đã duyệt. Ghi chú chờ duyệt ở cuối §14 là lịch sử Bước 1; người dùng đã duyệt Bước 2 trong lượt này. Không triển khai thanh toán, gửi minh chứng hoặc KT-06.

**HEAD / branch trước và sau:** `2cf935e` / `main`, không đổi. Ba lệnh mở lượt xác nhận working tree sạch; log đầu lượt: `2cf935e`, `7bf5eb8`, `bdd1660`, `1780c8d`, `faab693`. Không commit, push hoặc merge. Cuối lượt đúng 12 file trong §14.7 (7 tracked sửa, 5 file mới); không đổi `.env`, `test.env.template`, schema hoặc các service ghi tiền.

**Source + test đã đọc:** `src/app.js`, các route/controller phiếu, `khoanPhaiThu.service.js`, `thanhToan.service.js`, `paymentConfirmation.service.js`, `paymentLifecycle.service.js`, `debtLifecycle.service.js`, `billAdjustment.service.js`, `billLine.util.js`, `businessDate.util.js`, `systemConfig.service.js`, ownership/propertyAccess/authorize, models/schema và các bài kiểm kê §14. Đối chiếu UI Chủ trọ, `tenant-finance.tab.js`, view/formatter, session KT-01, tab factory; test lifecycle/finance/manifest và fixture KT-04. Test KT-05 mới là bằng chứng động cho thay đổi dưới đây.

### 15.1 Thay đổi theo §6

| FR / phạm vi | File sửa/thêm | Thay đổi / bằng chứng | Trạng thái |
|---|---|---|---|
| FR-081/174 | `phong-tro-backend/src/services/tenantBilling.service.js` (mới), `src/routes/mvp.routes.js` | GET `/api/v1/me/billing-summary` chỉ tenant, từ chối mọi query/body; scope JWT qua hợp đồng → phòng → căn. Transaction chỉ đọc, snapshot nhất quán. Cộng các số đã lưu bằng helper tiền hiện có; tái dùng `actionDue`, cấu hình và ngày nghiệp vụ Việt Nam, không lập lại tiền kỳ. `/debt` chỉ nhánh tenant được whitelist và loại kỳ tương lai | Đã kiểm tự động |
| FR-081/082/083 | `phong-tro-backend/src/services/khoanPhaiThu.service.js`, `src/services/thanhToan.service.js` | Tenant scope tại service, ẩn nháp trước phân trang; detail nháp/khác khách/không tồn tại cùng 404 RESOURCE_NOT_FOUND. Whitelist bỏ actor, ghi chú Chủ trọ, CCCD, URL minh chứng, snapshot/cron nội bộ. Dòng chi tiết/giao dịch kiểm FK về đúng phiếu. Nợ SAU_THANH_LY không bị nhầm thành phiếu định kỳ nháp. Outstanding của Chủ trọ lọc thêm căn sở hữu | Đã kiểm tự động |
| Quyền/API | `phong-tro-backend/tests/authz-route-manifest.test.js`, `docs/AUTHZ_MATRIX.md` | Inventory 129 → 130, thêm route summary và cập nhật scope các đường đọc; hai file phải đi cùng route trong nhóm commit backend khi được duyệt | Manifest PASS |
| Acceptance backend | `phong-tro-backend/tests/kt05-tenant-billing.test.js` (mới), `tests/kt05-tenant-billing.integration.test.js` (mới) | 8 unit; integration 6 nhóm con + ca tổng: hai khách cùng chủ/khác chủ, khách có hợp đồng ở hai chủ, 404/403, tiền/null/nháp/multiple periods, phân trang và snapshot mọi bảng trước/sau mỗi GET, POST tenant bị chặn không ghi | Unit 8/8, integration 7/7 |
| FR-081/082/083/174 | `phong-tro-frontend/src/modules/tenant/tenant-finance.tab.js`, `tenant-billing.model.mjs` (mới cùng thư mục) | Tổng quan kỳ hiện tại, lọc lịch sử theo kỳ/tất cả kỳ, phân trang 20 hàng; modal chi tiết dòng đã lưu và lịch sử lần trả có phân trang. Nhóm nợ sau thanh lý riêng; loading/empty/error/retry, chống click trùng, bỏ response cũ, Escape/đóng khi đổi route hoặc hết phiên KT-01. Escape động, formatter dự án, CSS/token hợp đồng hiện có. Chỉ GET, không nút thanh toán/upload/xác nhận | Chờ UI người dùng |
| Acceptance frontend | `phong-tro-frontend/tests/kt05-tenant-billing.test.mjs` (mới) | 8 ca dùng số server độc lập, dòng âm/null, XSS, phân trang/filter, double click/race, lỗi mạng/retry và 401 đóng màn | 8/8 |
| Bàn giao | `khachthue.md` | §6/§15 trạng thái, bằng chứng, giới hạn và checklist | PENDING_VERIFY |

**Hợp đồng số liệu:** `currentPeriod`, `businessDate`; `current.{count,totalDue,cashReceived,depositOffset,settledAmount,remainingAmount,pendingCount,isOverdue}`; `oldDebt.{count,remainingAmount,isOverdue}`; `postLiquidationDebt.{count,remainingAmount,bills}`; `totalRemainingDue`, `isOverdue`. `cashReceived` chỉ giao dịch DA_XAC_NHAN nguồn THU_TIEN; `depositOffset` chỉ DA_XAC_NHAN nguồn KHAU_TRU_COC; DA_HUY/CHO_XAC_NHAN không vào hai số này. `settledAmount` là tổng đã thanh toán lưu ở phiếu, có thể gồm bù cọc, được gắn nhãn riêng. Số tiền pending null giữ null, UI ghi “Chưa có số tiền”. Tổng chính = dư kỳ hiện tại + dư DINH_KY kỳ trước, không gồm tương lai hoặc SAU_THANH_LY. Client chỉ định dạng, không cộng/trừ/làm tròn hoặc dựng lại đơn giá.

### 15.2 Kết quả kiểm chứng thực chạy

| Kiểm chứng | Lệnh / kết quả |
|---|---|
| Baseline trước sửa | Backend `node --env-file=.env.test.local scripts/run-test-suite.js unit`: **160/173 pass, 13 fail, 0 skip**, đúng §9.3. Frontend `node --test --test-concurrency=1 tests/*.test.mjs`: **85 pass, 0 fail, 1 skip** |
| Backend sau sửa | Cùng lệnh unit: **168/181 pass, 13 fail, 0 skip**, exit 1 do baseline. Đối chiếu đủ đúng 13 tên §9.3, không nới assertion hoặc sửa lỗi Chủ trọ; lỗi chức năng `previousIncidentId` vẫn tồn tại. Test KT-05 8/8 |
| Frontend sau sửa | Cùng lệnh frontend: **93 pass, 0 fail, 1 skip**, KT-05 8/8. Skip live DB như baseline |
| Frontend build | `npm run build`: **PASS**, Vite 5.4.21, 89 modules |
| Integration | Qua runner guard: `node scripts/run-test-suite.js integration kt05-tenant-billing`, **7 pass, 0 fail, 0 skip** trên `ql_phong_tro_tmp_kt01_ci`, MariaDB 10.4.32, TCP `127.0.0.1:3306`. Lượt cuối có cả pending số tiền 125 và null; cash vẫn 300, bù cọc 50, đã thanh toán 350, dư hiện tại 650, nợ cũ 7400, tổng chính 8050, post 200 riêng |
| Invariants | **28 nhóm, 0 vi phạm** trước fixture và sau integration. Snapshot mọi model trước/sau từng GET và sau POST tenant bị 403 bằng nhau |
| Syntax/diff/status | `node --check` 10 file JS/MJS đổi/thêm, `git diff --check`: **PASS**. Theo dõi status trước/sau test/runner: không mất `test.env.template`, không sửa/xóa file tracked ngoài phạm vi |
| UI/mobile | **CHƯA CHẠY** bởi tác nhân. Người dùng kiểm §15.4; không suy từ build/test rằng UI đã đạt |

**Biến môi trường riêng lệnh integration:** nạp `test.env.template` rồi `.env.test.local`; không sửa hai file. Wrapper truyền `TEST_DB_NAME=TEST_DB_ALLOWED_NAME=ql_phong_tro_tmp_kt01_ci`, `TEST_DB_HOST=127.0.0.1`, `TEST_DB_PORT=3306`, `TEST_DB_DISPOSABLE=true`, `TEST_KEEP_DATABASE=false`, `TEST_CHECK_SEED_INVARIANTS=true`, user/password lấy từ môi trường, không in bí mật. Kiểm INFORMATION_SCHEMA không gắn database trước runner: đích chưa tồn tại; runner tự CREATE, bootstrap fixture chuẩn chỉ trong DB disposable, rồi DROP. Kiểm lại đích không tồn tại sau runner. Không chạy seed/migration độc lập, không nối/ghi `ql_phong_tro_test`, `phong_tro`, `phong_tro_copy_ci`, không đổi schema 39 bảng. Không chạy toàn integration hoặc verify-migrations.

**Lỗi trong lượt đầu:** fixture KT-05 tạo hợp đồng lịch sử `HET_HAN` trên phòng đang có hợp đồng gây nguyên văn `SequelizeUniqueConstraintError: uq_HopDong_maPhongDangThue must be unique` / `Duplicate entry '…' for key 'uq_HopDong_maPhongDangThue'`. Đây là lỗi fixture mới, chưa vào nhóm assertion; sửa fixture sang `DA_THANH_LY` cùng `ngay_thanh_ly` hợp lệ, giữ nguyên assertion/source nghiệp vụ. Runner đã dọn DB khi đỏ. Hai lượt sau đều 7/7, bất biến 0; lượt cuối thêm pending không null. Một wrapper PowerShell ban đầu bị SyntaxError do ký tự regex Unicode qua pipe, xảy ra trước runner/CREATE; chạy lại wrapper ASCII, không phải lỗi ứng dụng.

**Phép thử phủ định:** thực chạy unit không dùng DB, lần lượt (1) `isVisible` bỏ ẩn nháp → `KT-05 draft bill and draft payment detail…` đỏ; (2) `tenantScope` trả `{}` → `KT-05 summary scope and draft guard…` đỏ; (3) `pick` trả nguyên row → `KT-05 response whitelist…` đỏ; (4) `cashPayment` nhận mọi trạng thái/nguồn → `KT-05 received cash excludes…` đỏ. Mỗi ca phải lỗi ERR_ASSERTION, khôi phục rồi chạy cùng test xanh; so byte file service với bản ban đầu sau từng phép thử. Không giữ mã sai.

**Regression Chủ trọ:** integration xác nhận owner còn đọc phiếu nháp/giao dịch nháp của mình, tiền chi tiết giữ nguyên tổng 1000/đã thanh toán 350 và dòng âm. Cùng khách có hợp đồng ở hai chủ: outstanding A chỉ chứa phiếu thuộc A, B chỉ chứa phiếu thuộc B; số dư/phiếu hợp lệ của mỗi chủ giữ nguyên. Tenant không đọc phiếu/giao dịch khách khác cùng chủ hoặc khác chủ; ID không tồn tại cùng cấu trúc 404. Owner gọi me-summary 403; không sửa luồng nhận/hủy/confirm tiền hoặc UI Chủ trọ.

### 15.3 Giới hạn và quyết định còn chờ

- Phiếu không lưu snapshot đơn giá/sản lượng đầy đủ; chỉ hiển thị ChiTietThanhToan đã lưu. Không dựng lại từ giá hợp đồng hiện tại. Phiếu kỳ trước thể hiện số dư hiện tại, không giả lập số dư tại thời điểm quá khứ.
- Có gộp **nợ sau thanh lý vào tổng chính** hay không vẫn chờ chủ dự án; hiện tách nhóm theo phê duyệt. Cờ cron `qua_han` và snapshot chốt nợ là lịch sử, không thay số dư hiện tại hoặc cờ quá hạn do server tính.
- Account sau thanh lý cuối vẫn bị khóa theo chính sách cũ; không mở quyền vào lịch sử cho account mất hiệu lực. Chưa có API/UI tenant gửi minh chứng; không mở rộng KT-05. Khác biệt quy trình minh chứng SRS/source ở §14 vẫn thuộc task riêng.
- Giữ backlog cũ: hoàn vượt cọc vs CHECK hoàn + khấu trừ ≤ cọc (task Chủ trọ riêng), cọc > 0 vs ≥ 0, 30 ngày vs một tháng lịch, co-tenants list toàn hệ thống, 13 lỗi baseline Chủ trọ; bốn việc tách KT-02 (khóa sai mật khẩu/quên SĐT; idle 30 phút/TTL; mật khẩu khởi tạo Chủ trọ; giữ nội dung modal qua 401). Điều tra mất `test.env.template` đã đóng do người dùng xóa nhầm rồi khôi phục (§12), không mở lại.
- Không sửa công thức tiền, DDL hoặc service ghi. Summary đọc các hàng đã lưu trong transaction; chưa benchmark tải lớn. Trình duyệt/mobile và đối chiếu dữ liệu thật là phần nghiệm thu còn lại của người dùng.

### 15.4 Checklist nghiệm thu trình duyệt — người dùng thực hiện

1. Khách có nhiều kỳ: tổng quan luôn là kỳ hiện tại của server; đổi bộ lọc chỉ đổi lịch sử, phân trang không mất kỳ chọn.
2. Partial payment: đối chiếu tổng/đã thanh toán/còn thiếu với phiếu Chủ trọ. Tiền thực nhận và bù cọc là hai số riêng; tổng chính loại post và kỳ tương lai.
3. Pending có tiền/null hiện “Chờ xác nhận”/“Chưa có số tiền”, không tăng tiền đã thu. Giao dịch hủy không được tính.
4. Chi tiết phòng/điện/nước/dịch vụ/phát sinh/giảm trừ/điều chỉnh âm giữ đúng dòng đã lưu; không lấy giá hợp đồng mới dựng lại lịch sử.
5. Dữ liệu quá hạn, nợ cũ và nợ sau thanh lý hiển thị đúng nhóm; cờ/snapshot cron không làm đổi dư nợ hiện tại.
6. Khách chưa có phiếu có empty state; phiếu nháp không xuất hiện qua list/detail/payment list/payment detail/overdue/debt/summary.
7. Khách A thử ID phiếu/giao dịch B cùng chủ hoặc khác chủ và ID không tồn tại qua API → cùng 404 RESOURCE_NOT_FOUND; Chủ trọ gọi me-summary → 403.
8. Lỗi mạng có Thử lại thật, không hiện tổng 0 giả; click đôi/đổi kỳ nhanh không ghi đè response mới. Escape đóng modal; hết phiên theo cơ chế KT-01.
9. Chuỗi HTML trong diễn giải/tên phòng được hiển thị thành chữ, không thực thi; không nút thanh toán/xác nhận/upload. Tài khoản có hợp đồng ở hai chủ xem đúng của mình, mỗi Chủ trọ chỉ thấy dữ liệu thuộc căn mình.
10. Kiểm layout trên trình duyệt/mobile và đối chiếu với màn Chủ trọ. Gửi số mục đạt/lỗi/chưa kiểm, tên trình duyệt và mobile thật/DevTools/chưa thử; không tự ghi mobile đạt nếu chưa kiểm.

**Trạng thái:** `PENDING_VERIFY`, chờ nghiệm thu trình duyệt từ người dùng. DB dev/thật: **KHÔNG tác động**. Chưa commit/push; dừng, không triển khai KT-06.

### 15.5 Chẩn đoán và vá lỗi 500 danh sách Phiếu thu Chủ trọ

**Task / FR / UC:** KT-05 / UC-12, FR-081/082/144; sửa tối thiểu trong service đọc đã thuộc phạm vi KT-05, không đổi tiền hoặc luồng ghi. HEAD/branch đầu và cuối `2cf935e` / `main`; đúng 12 file KT-05 chưa commit như §15. Không có file ngoài phạm vi. Kết quả §15.2 là lượt Bước 2 ban đầu; kết quả mới nhất sau vá ở dưới.

**Bằng chứng từ người dùng:** SQL và access log của `GET /api/khoan-phai-thu?ky=2026-10&page=1&limit=20` trả 500; `/api/v1/bills/summary?ky=2026-10` trả 304. Chưa có xác nhận đã khởi động lại backend. Không kết nối hoặc truy vấn DB dev để điều tra, không cần người dùng chạy SELECT vì SQL cung cấp đủ tái hiện cấu trúc lỗi. Không sao chép ID/dữ liệu cá nhân trong log vào tài liệu.

**Nguyên nhân gốc:** `phong-tro-backend/src/services/khoanPhaiThu.service.js`, `getKhoanPhaiThuList`, phần `order` khoảng dòng 114. `findAndCountAll` có LIMIT và has-many `chiTiets`/`giaoDichs` nên Sequelize sinh SELECT con phân trang phiếu. JOIN `hopDong->phongTro` bắt buộc để scope căn Chủ trọ nằm trong SELECT con, nhưng association order cũ sinh `ORDER BY hopDong->phongTro.soPhong` ở SELECT ngoài. Alias bảng đó không tồn tại ở lớp ngoài; chỉ cột đã chiếu `hopDong.phongTro.so_phong` tồn tại. DB disposable tái hiện nguyên văn **`Unknown column 'hopDong->phongTro.soPhong' in 'order clause'`**, HTTP 500. Đây là lỗi phạm vi alias, không phải bằng chứng thiếu cột/schema dev; không DDL.

**Nguồn gốc so với KT-05:** dùng `git show HEAD:.../khoanPhaiThu.service.js` biên dịch module trong bộ nhớ, thay transport DB bằng mock, so SQL nhánh Chủ trọ cùng tham số trên HEAD và working tree trước vá: **giống hệt**. Order lỗi đã tồn tại ở HEAD `2cf935e`, không do whitelist tenant mới. Việc kiểm hồi quy KT-05 chưa đầy đủ đã để sót lỗi này; không kết luận lỗi do dữ liệu dev hoặc đổ cho người dùng.

**Vì sao test cũ không bắt được:** unit KT-05 ban đầu mock `ThanhToan.findAndCountAll`, không chạy SQL generator. Integration KT-05 ban đầu chỉ gọi list dưới vai trò tenant (không có bộ lọc căn, room JOIN ngoài), còn Chủ trọ chỉ detail/outstanding/payment detail. Chưa gọi đúng endpoint list phân trang của màn `finance/bills`; summary và detail không sinh cùng cấu trúc LIMIT/JOIN/order. Frontend build/test không thực thi SQL.

**Vá tối thiểu và file lượt này:**

| File | Thay đổi / bằng chứng |
|---|---|
| `phong-tro-backend/src/services/khoanPhaiThu.service.js` | Chỉ order trong `getKhoanPhaiThuList`: khi room bị scope bởi căn/Chủ trọ, dùng literal cố định, được quote toàn bộ **alias cột** `hopDong.phongTro.so_phong`. Không nội suy input. Sequelize dùng alias có hiệu lực cả trước LIMIT và ngoài subquery. Giữ `distinct`, LIMIT/OFFSET theo phiếu, thứ tự năm/tháng/ID, ownership, tổng và response Chủ trọ. Không dùng `subQuery:false` làm LIMIT rơi lên dòng chi tiết |
| `phong-tro-backend/tests/kt05-tenant-billing.test.js` | Thêm `KT-05 landlord paginated bill SQL orders by the projected room alias inside and outside the limit`: giữ nguyên Sequelize SQL generator, chỉ mock transport để tuyệt đối không nối DB. Đỏ do đúng alias ngoài phạm vi trước vá; xanh sau vá; kiểm cả sort trước LIMIT và alias ngoài |
| `phong-tro-backend/tests/kt05-tenant-billing.integration.test.js` | Thêm nhóm hồi quy đúng hai request list/summary mà màn Chủ trọ gọi; list limit=20 và limit=1 page 1/2, thứ tự phòng đảo so với thứ tự tạo, 3 dòng/5 giao dịch một phiếu vẫn đủ sau phân trang, lọc căn, nháp và hai Chủ trọ. Fixture A/B là Chủ trọ mới riêng, không trộn phiếu có sẵn của runner. Snapshot trước/sau mọi GET giữ nguyên |
| `khachthue.md` | §6 cập nhật bằng chứng mới, §15.5 nguyên nhân/tái hiện/vá/giới hạn và việc người dùng kiểm lại |

**Phạm vi ảnh hưởng:** cùng API list được `src/modules/finance/bills-v2.js:105` dùng khi tải Phiếu thu, và `:244` khi lấy phiếu nháp để gửi hàng loạt; `finance/payments.tab.js:23` lấy danh sách phiếu đã gửi; `finance/adjustments.tab.js:79` lấy phiếu để điều chỉnh. Các màn/hộp thoại này có thể cùng gặp 500. Bill detail, overdue, outstanding, payment/list và summary không dùng association room order có LIMIT này, không cần sửa chúng để xử lý lỗi đang xét. Tenant nếu truyền bộ lọc căn cũng đi vào nhánh room JOIN trong nên được cùng bản vá; tenant không lọc căn giữ đường hiện hành. Null/thiếu liên kết không gây lỗi mới ở nhánh map tenant cho Chủ trọ vì nhánh này không chạy; room/contract thiếu bị JOIN scope loại bỏ như trước. Không phát hiện cột/alias mới do KT-05 trong SELECT Chủ trọ trước vá.

**Test trước/sau, không nới assertion:**

- Unit SQL mới: trước vá **0/1**, ERR_ASSERTION `room table alias belongs to the inner SELECT and is unavailable outside it`; sau vá **1/1**. Toàn KT-05 unit sau vá **9/9**.
- Integration thêm regression trước vá: **6 pass, 2 fail** (nhóm list + ca tổng), đúng HTTP 500/Unknown column; runner dọn DB sau lỗi. Lượt sau vá đầu tiên hết 500 nhưng fixture đòi tổng 2 trong khi Chủ trọ runner có sẵn 16 phiếu, nhận `18 !== 2`. Sửa cách cô lập fixture bằng Chủ trọ A mới, **giữ nguyên kỳ vọng 2 và các assertion thứ tự/số tiền**. Không xóa dữ liệu seed hoặc sửa schema.
- Integration cuối qua `node scripts/run-test-suite.js integration kt05-tenant-billing`: **8/8 pass, 0 fail, 0 skip**. Chỉ `ql_phong_tro_tmp_kt01_ci` trên `127.0.0.1:3306`, cùng bộ biến disposable ở §15.2; kiểm chưa tồn tại trước mỗi lượt, runner tạo/dọn và kiểm không còn DB sau mỗi lượt. **28 nhóm bất biến bằng 0** trước/sau lượt xanh. Không chạy toàn integration, seed/migration độc lập hoặc truy cập DB được bảo vệ.
- Backend `node --env-file=.env.test.local scripts/run-test-suite.js unit`: **169/182 pass, đúng 13 lỗi cũ, 0 skip**, exit 1 baseline; trước lượt này 168/181. Không sửa 13 lỗi Chủ trọ.
- Frontend `node --test --test-concurrency=1 tests/*.test.mjs`: **93 pass, 0 fail, 1 skip**; `npm run build` **PASS**, 89 modules. Không sửa frontend trong lượt này.
- `node --check` các file JS đổi, `git diff --check` **PASS**. Status trước/sau test/runner: đúng phạm vi, không file tracked bị mất/sửa ngoài ý muốn; `.env` và `test.env.template` giữ nguyên. Không commit/push/merge.

**UI thực tế/mobile:** tác nhân **CHƯA CHẠY**, không dùng kết quả HTTP fixture thay nghiệm thu trình duyệt. Người dùng khởi động lại backend để nạp bản vá rồi mở `/#/finance/bills`, đổi kỳ/căn, chuyển trang, xem nháp; kiểm thêm màn Thu tiền/Điều chỉnh và lấy phiếu nháp để gửi (chỉ kiểm việc tải, không cần ghi tiền). Kiểm lại khách thuê theo §15.4. Backend còn chưa được người dùng xác nhận restart ở thời điểm báo lỗi.

**DB dev/thật có đụng đến:** **KHÔNG**, kể cả truy vấn chỉ đọc. Không sửa quy tắc tiền, DDL, môi trường hoặc luồng ghi. Các quyết định/backlog §15.3 giữ nguyên. **Trạng thái KT-05: PENDING_VERIFY**; dừng chờ người dùng kiểm lại trình duyệt, không KT-06.

### 15.6 Đóng KT-05 và commit theo nhóm (29/10/2026)

**Task / FR / UC:** KT-05 / FR-081…086, FR-144…157, FR-171…176 trong phạm vi chỉ đọc / UC-12, BR-12/13. Chỉ đóng task; không triển khai KT-06, không sửa mã/test/`.env`, không kết nối DB nào.

**HEAD / branch đầu lượt:** `2cf935e` / `main`; status đúng 12 đường dẫn KT-05 (7 tracked sửa, 5 mới), không file ngoài phạm vi, index trống. Log mở lượt: `2cf935e`, `7bf5eb8`, `bdd1660`, `1780c8d`, `faab693`. Không reset/clean/checkout/stash, push hoặc merge.

**Nghiệm thu do người dùng thực hiện:** người dùng cho biết đã khởi động lại backend và kiểm lại; câu trả lời xác nhận thực tế: **“dat 23/23”**. Ghi nhận checklist KT-05 **23/23 đạt**, không có dòng lỗi/chưa kiểm hoặc số liệu lệch cụ thể nào được báo trong phản hồi này. Không suy diễn thành kết quả riêng từng tab: trạng thái tách riêng Phiếu thu/Thanh toán/Điều chỉnh/Công nợ/Thu chi/Báo cáo, tên trình duyệt và trạng thái mobile **chưa được cung cấp**; không ghi mobile đạt hoặc tác nhân tự kiểm UI. Không có quyết định mới về gộp nợ sau thanh lý, nên tiếp tục tách riêng và giữ mục chờ chủ dự án ở backlog.

**Lỗi có sẵn, không gán thành hồi quy KT-05:** alias SQL ORDER BY trong list phân trang Chủ trọ là **LỖI CÓ SẴN từ trước KT-05**, đã được chứng minh SQL HEAD và working tree trước vá giống nhau (§15.5). Phát hiện nhờ người dùng kiểm trình duyệt; test KT-05 ban đầu chưa gọi danh sách phân trang bằng vai trò Chủ trọ, nên bỏ sót. Đã có test SQL generator và integration đỏ trước vá/xanh sau vá; không sửa schema hoặc công thức tiền.

**Source/test đã rà:** AGENTS.md; §2.1/§3/§6/§14–§15, diff `khoanPhaiThu.service.js`, hai test `kt05-tenant-billing`, manifest/ma trận quyền. File triển khai giữ nguyên; lượt này chỉ cập nhật `khachthue.md` và commit đúng đường dẫn được duyệt.

| Kiểm chứng đầu lượt đóng | Kết quả thực chạy |
|---|---|
| Backend `node --env-file=.env.test.local scripts/run-test-suite.js unit` | **169/182 pass, 13 fail, 0 skip**, exit 1 baseline. Đối chiếu đủ đúng 13 tên lỗi §9.3, không lỗi mới; không sửa assertion |
| Frontend `node --test --test-concurrency=1 tests/*.test.mjs` | **93 pass, 0 fail, 1 skip** |
| Frontend `npm run build` | **PASS**, Vite 5.4.21, 89 modules |
| `git diff --check`, status trước/sau test/build | **PASS**; không mất/sửa file ngoài phạm vi, `.env` và `test.env.template` giữ nguyên |
| Integration / invariants / phép thử phủ định | **KHÔNG chạy lại** vì lượt này cấm động DB/sửa mã; dùng bằng chứng thật §15.2/§15.5: integration 8/8, 28 nhóm bất biến 0, guard đỏ → xanh, alias đỏ → xanh |
| UI/mobile tác nhân | **CHƯA CHẠY**; kết quả 23/23 là do người dùng thực hiện |

**Phân nhóm commit:** áp dụng ngoại lệ người dùng đã duyệt, gộp fix alias vào nhóm backend KT-05. Hai file test alias đang lẫn với KT-05; unit có top-level require `tenantBilling.service.js` mới, integration dùng chung fixture và assertion read API mới. Stage riêng nguyên file làm commit fix phụ thuộc code chưa commit; tách fixture/test riêng cần sửa mã/test, bị cấm trong lượt này. Không tạo commit fix thiếu test hoặc commit có test mới đỏ. Backend gồm route, ba service, hai test KT-05, manifest và `docs/AUTHZ_MATRIX.md` **cùng commit**; frontend gồm ba file; `khachthue.md` là commit docs riêng. Hash/kết quả sau commit được bổ sung dưới đây khi hoàn tất.

**Backlog giữ nguyên:** gộp nợ sau thanh lý vào tổng chính chờ chủ dự án; thiếu snapshot đơn giá/sản lượng lịch sử; cờ cron `qua_han` và snapshot chốt nợ không thay số dư hiện tại; hoàn vượt cọc vs CHECK; cọc > 0 vs ≥ 0; 30 ngày vs một tháng lịch; co-tenants list toàn hệ thống; 13 lỗi Chủ trọ (có lỗi chức năng `previousIncidentId`); bốn mục tách KT-02 (§15.3). Không mở rộng phạm vi hoặc tự chốt quy tắc tiền.

**Trạng thái:** **KT-05 DONE** theo test và xác nhận checklist 23/23 của người dùng. Không động DB dev/thật hoặc DB test. Dừng chờ lệnh KT-06; không tự triển khai task tiếp theo.

**Hoàn tất commit và kiểm chứng sau commit:** `689edf1` — `feat(FR-081): tenant billing read APIs and scope guards` (8 file backend/quyền, gồm fix alias theo ngoại lệ gộp); `7c49783` — `feat(FR-081): tenant finance view` (3 file frontend); `a4cd997` — `docs: close KT-05 and record verification results`. Đã `git add` theo từng đường dẫn cụ thể và kiểm cached stat/name/check trước mỗi commit. Sau `a4cd997` chạy lại đúng lệnh unit/frontend/build ở bảng trên: **169/182 unit, đúng 13 tên lỗi cũ, 0 skip**; frontend **93 pass, 0 fail, 1 skip**; build **PASS** (89 modules); `git diff --check` **PASS**. Working tree sạch trước/sau toàn bộ kiểm chứng, không file tracked bị mất/sửa; không kết nối DB hoặc chạy integration/invariants trong lượt đóng. Commit docs nhỏ tiếp theo chỉ ghi các hash/kết quả này; hash tự thân xem git log. KT-05 vẫn **DONE**, chưa làm KT-06, không push/merge.

## 16. KT-06 Bước 1 — Công nợ và đối chiếu thu (29/10/2026)

**Task / FR / UC:** KT-06, UC-12 và UC-23 phần đọc dữ liệu của chính khách, BR-12/13; đối chiếu FR-076/079/081–083/165/171–174/189/196, BR-19/25/33/34/46/47. UC-23 trong SRS có actor **Chủ trọ**; không sao chép quyền thu nợ, nhắc nợ, xuất báo cáo hoặc quản lý khách sang Khách thuê. Lượt này chỉ xác minh/lập kế hoạch, không KT-07.

**HEAD / branch trước và sau:** `dc8be6d` / `main`; ba lệnh mở lượt xác nhận **working tree sạch**. Log: `dc8be6d`, `a4cd997`, `7c49783`, `689edf1`, `2cf935e`. KT-00…KT-05 DONE, mã KT-05 và fix alias đã commit. Chỉ `khachthue.md` được cập nhật trong Bước 1 này, không commit/push/merge.

**Ý kiến về gộp nợ sau thanh lý:** prompt còn chỗ điền, chưa có quyết định mới thực tế. **Giữ hiện trạng tách riêng**, không coi mẫu prompt là phê duyệt cộng vào tổng chính. Không sửa quy tắc tiền.

### 16.1 Source thật đã đọc và đường dữ liệu

- `AGENTS.md`; `khachthue.md` §2/§3/§6/§8/§9/§14–§15 và KT-06; SRS UC-12/UC-23, FR/BR nêu trên. Các ghi nhận thiếu sót trong §8/§14 là lịch sử trước KT-05, không dùng thay source hiện tại.
- `src/app.js` mount `/api/v1` → `src/routes/mvp.routes.js` (router.use auth); `middleware/auth.js`, `authorize.js`, `config/roleAccess.js`, `utils/queryValidation.js`; scope trong `ownership.service.js`/đường FK đã xác minh KT-05.
- `services/debtLifecycle.service.js`, `tenantBilling.service.js`, `khoanPhaiThu.service.js`, `thanhToan.service.js`, `paymentConfirmation.service.js`, `paymentLifecycle.service.js`, `billAdjustment.service.js`; `jobs/cron.jobs.js`, model/schema và CHECK ThanhToan trong `data2.md`; chỉ đọc tệp, không thực thi module kết nối DB.
- Frontend `modules/tenant/tenant-finance.tab.js`, `tenant-billing.model.mjs`; Chủ trọ `modules/finance/debts.tab.js`, `bills-v2.js`, payment/stat và adjustment read paths đã đối chiếu KT-05. UI tenant hiện gọi summary + danh sách/chi tiết phiếu + payment/list; **không gọi `/v1/debt`**. Màn Chủ trọ Công nợ gọi `/v1/debt` rồi lấy tên căn; ghi thu qua API chính thức, không phải read API tổng hợp mới.
- Test đọc: `kt05-tenant-billing.test.js`/`.integration.test.js`, frontend `kt05-tenant-billing.test.mjs`, `billing-lifecycle.integration.test.js`, `finance.integration.test.js`, `zz-overdue-sync.integration.test.js`, `stage4-finance-rules.test.js`, manifest; `scripts/check-invariants.js`. **Không chạy các test/script này trong lượt Bước 1.**

### 16.2 Bảng đối chiếu yêu cầu KT-06 với KT-05

| Yêu cầu KT-06 | Đã có ở KT-05 / source | Còn thiếu hoặc giới hạn thật |
|---|---|---|
| Đọc `/debt` theo tài khoản hiện hành | Route lấy `req.user.ma_khach_thue`, listDebt lọc HopDong, debtViews kiểm lại JWT/visibility/whitelist. Integration KT-05 gọi `/debt` và kiểm không lộ nháp/khác khách/tương lai | Tab tenant hiện **không gọi `/debt`**, dùng summary + lịch sử phiếu. Nếu bắt buộc hiển thị trực tiếp endpoint này, cần duyệt bổ sung nhỏ vào tab; không thể ghi đã có lời gọi UI |
| Tách còn thiếu kỳ này, nợ cũ và tổng cần trả | Summary `current.remainingAmount`, `oldDebt.remainingAmount`, `totalRemainingDue`; UI summaryMarkup định dạng nguyên số server. BR-33 không nhập nợ cũ thành dòng tiền của kỳ mới | Không thiếu KPI; không tạo một tổng client thứ hai |
| Trạng thái/đang quá hạn | `ThanhToan.trang_thai`; `isOverdue` dùng actionDue + ngày VN/cấu hình, không dùng cờ cron làm kết luận. Bill history/detail có nhãn | `/debt` tenant không có debtAgeDays/debtGroup sau whitelist; không tự suy tuổi nợ/ngày đến hạn ở client. UC-23 tuổi nợ là yêu cầu Chủ trọ, chưa có yêu cầu tenant mới |
| Các lần đã ghi nhận | Bill detail và `/payment/list` đọc từng GiaoDichThanhToan, nguồn THU_TIEN/KHAU_TRU_COC, trạng thái/ngày; UI có lịch sử và phân trang | `/debt` không include giao dịch nên DTO `giaoDichs:[]` không có nghĩa chưa từng trả. Phải dùng API lịch sử có sẵn |
| Nợ qua kỳ | Summary phân loại kỳ cũ/current theo ngày server, giữ dư kỳ gốc; lịch sử chọn kỳ. KT-05 có old/future/multiple contracts | Chưa có một ca nối thời gian chuyển kỳ rồi đối chiếu cùng phiếu ở `/debt` + summary + Chủ trọ |
| Thu bổ sung sau chốt | createThanhToan → giao dịch DA_XAC_NHAN + KhoanThu → updateBillStatus trong transaction; không chặn da_chot_cong_no. Không ghi đè snapshot. Mark/cancel/adjust cũng cập nhật số dư hiện hành | KT-05 fixture tiền chủ yếu đặt trực tiếp số lưu, chưa có ca **chốt → thu partial → thu hết → đối chiếu cả ba nguồn**. Test lifecycle có chốt và thu/hủy riêng, chưa thay thế ca này |
| Nợ bằng 0 | listDebt chỉ `so_tien_con_no>0`, phiếu hết nợ rời danh sách; summary có 0; lịch sử/detail vẫn đọc phiếu DA_THANH_TOAN. KT-05 có khách không phiếu/empty | Khách chưa có phiếu khác khách đã trả hết; cần test “trả hết sau chốt” vẫn còn lịch sử và snapshot không đổi |
| Khoản chưa xác nhận/null/hủy/bù cọc | Summary cash/deposit chỉ DA_XAC_NHAN, pendingCount riêng kỳ hiện tại; history ghi CHO_XAC_NHAN/null. KT-05 đã test 125 và null không vào cash, hủy không tính | Cần test lại cùng ca nợ cũ sau chốt; không lấy pendingCount kỳ hiện tại đại diện toàn bộ lịch sử |
| Nợ sau thanh lý | Summary nhóm riêng, `/debt` tenant giữ SAU_THANH_LY còn dư đến kỳ hiện tại; detail đọc được dù da_gui=false | Chưa quyết định gộp vào tổng chính. Sau thanh lý cuối account khóa vẫn không được đọc; giữ chính sách cũ |
| Đối chiếu Chủ trọ và invariant | Chung nguồn ThanhToan/GiaoDichThanhToan; KT-05 test hai chủ, cùng khách có hợp đồng ở hai chủ, số phiếu detail/list/summary; 28 nhóm invariant của lượt KT-05 bằng 0 | Chưa có equality xuyên endpoint sau giao dịch thật/khép nợ. Không được suy “28 nhóm bằng 0” là đã so hết số dư phiếu với sổ giao dịch |
| Màn đang mở khi Chủ trọ thu thêm | GET tiếp theo đọc số dư mới, requestLoader có chống trùng và bỏ response cũ | Tab chỉ load summary khi render; lọc lịch sử không reload summary. Không có push/polling/cập nhật tự động. Đề xuất nút “Cập nhật số liệu” để tải lại summary + lịch sử đang chọn, không hứa realtime |

### 16.3 Định nghĩa response và điều kiện đối chiếu

| API/field | Nguồn/nghĩa thực tế | Không được hiểu thành |
|---|---|---|
| GET `/api/v1/debt` tenant, `data[]` | Chỉ phiếu dư dương của JWT tenant, DINH_KY đã gửi hoặc SAU_THANH_LY, loại kỳ tương lai qua debtViews; mảng không phân trang | Toàn bộ phiếu kỳ/lịch sử hoặc sổ giao dịch |
| DTO tenant của `/debt` | Whitelist các ID phiếu/hợp đồng, kỳ/loại, tổng/đã thanh toán/còn nợ/trạng thái, ngày lập/gửi, isOverdue; hopDong chỉ ID và phòng {ma_phong,so_phong,ma_can}; chiTiets/giaoDichs trả [] do query không nạp chúng | DTO Chủ trọ có khách/actor/snapshot/debtGroup/debtAgeDays; [] không chứng minh không có dòng hay lần thu |
| Summary `currentPeriod`, `businessDate` | Ngày VN từ businessDate, kỳ hiện tại server | Kỳ bộ lọc lịch sử của người dùng hoặc ngày đồng hồ client |
| `current.totalDue`, `settledAmount`, `remainingAmount` | Tổng các cột tương ứng đã lưu trên **mọi DINH_KY đã gửi trong kỳ hiện tại**, kể cả phiếu dư 0; server dùng helper roundedMoney hiện có | Tổng của chỉ các phiếu còn nợ, hoặc “đã thu tiền mới” |
| `current.cashReceived`, `depositOffset`, `pendingCount` | Lần trả thuộc phiếu kỳ hiện tại: DA_XAC_NHAN/THU_TIEN, DA_XAC_NHAN/KHAU_TRU_COC, và đếm CHO_XAC_NHAN riêng | Tiền thực nhận trong tháng theo ngày ghi nhận của mọi kỳ; snapshot chốt nợ; tiền pending |
| `oldDebt` | Dư dương DINH_KY các kỳ trước hiện tại: count/remainingAmount/isOverdue | Chỉ nợ đã chạy cron hoặc tổng snapshot so_tien_chot_cong_no |
| `postLiquidationDebt` | Dư dương SAU_THANH_LY đến kỳ hiện tại, count/remainingAmount/bills; tách tổng chính | Nợ tương lai, chi phí/tiền cọc hoặc tiền được cộng thêm vào kỳ mới |
| `totalRemainingDue`, `isOverdue` | Tổng dư current + old DINH_KY; quá hạn từ nhóm current/old còn dư | Tổng của mọi hàng `/debt` khi chưa loại post, hoặc gồm toàn bộ kỳ tương lai |
| `/debt` Chủ trọ | ThanhToan dư dương trong căn sở hữu; có snapshot/khách và debtAgeDays/debtGroup; **không loại kỳ tương lai** ở listDebt | Cùng tập dữ liệu mặc định với tenant hoặc ageDays là số ngày trễ hạn chính xác; ageDays đang tính từ 01/tháng kỳ theo UTC |
| `/v1/bills/summary` Chủ trọ | Lọc kỳ/căn/search/issuance, DINH_KY: totalDue/totalPaid gồm các phiếu trong filter; totalDebt chỉ hàng đã gửi; `totalPaid` là đã thanh toán có thể gồm bù cọc | Summary tổng toàn tenant, hoặc totalPaid = tiền mặt/thực nhận tách bù cọc |
| Payment stats / cashflow Chủ trọ | Stats nhóm giao dịch xác nhận theo **thời điểm ghi nhận** và scope căn; cashflow dùng KhoanThu hiệu lực + nguồn khấu trừ quyết toán theo quy tắc báo cáo | Cùng trục kỳ phiếu với current.cashReceived; không lấy tổng doanh thu toàn căn so trực tiếp một khách |

**Hai endpoint không trả cùng số trong mọi tình huống.** Không thể khẳng định bằng source rằng mọi GET riêng luôn cùng snapshot. Các khác biệt:

1. Phiếu kỳ hiện tại 1.000 đã trả hết: summary vẫn totalDue=1.000/settled=1.000/remaining=0, `/debt` không có hàng. Đây là khác nghĩa/tập phiếu, không phải sai tiền.
2. Còn thiếu kỳ này 650 + cũ 400 + post 200: tổng chính summary=1.050; tổng mọi hàng `/debt`=1.250. Muốn đối chiếu tổng chính phải **loại post**, không sửa công thức thành 1.250. Phép cộng đối chiếu chỉ nằm trong test/backend, không sản phẩm client.
3. Chủ trọ `/debt` có thể chứa kỳ tương lai mà tenant đã loại. Chủ trọ summary có thể chứa nháp và nhiều khách; phải lọc cùng khách/hợp đồng, loại/issuance, kỳ và căn trước so từng phiếu/số hợp lệ. Khách có hợp đồng ở hai chủ có tổng của mình lớn hơn phần mà một chủ được xem: đúng scope.
4. Thu hôm nay cho phiếu kỳ cũ: remaining của phiếu/nợ cũ giảm, nhưng current.cashReceived cho phiếu kỳ hiện tại không tăng; báo cáo tiền thực nhận theo ngày thu có tăng. Không đồng nhất hai trục kỳ.
5. Summary dùng transaction REPEATABLE_READ cho phiếu/giao dịch; `/debt` lấy rows rồi chiếu/context riêng, hai HTTP GET không có asOf/revision chung. Có thể lệch tạm khi thu/hủy/điều chỉnh xen giữa hoặc qua 00:00 VN/chuyển kỳ; đối chiếu test phải cố định thời điểm, cấu hình và không có ghi xen kẽ.
6. Summary bắt buộc chuỗi HopDong → PhongTro → CanTro; `/debt` tenant chỉ bắt buộc HopDong, phòng là optional. Dữ liệu hỏng FK/legacy bị tắt ràng buộc có thể làm lệch tập. Schema/FK chuẩn + nhóm invariant billBuilding/contractBuilding phải bảo đảm; không tự sửa/che dữ liệu thật.
7. Trong dữ liệu hợp lệ, số còn nợ cùng một phiếu là **cùng ThanhToan.so_tien_con_no**, không có công thức nợ thứ hai. Cột tong_da_thanh_toan là bản tổng lưu, giao dịch là nguồn sổ chi tiết; dữ liệu ghi ngoài quy trình có thể làm chúng không khớp. Đây là vấn đề toàn vẹn cần phát hiện, không để UI tự sửa số.

**Nguồn authoritative đề xuất duy nhất:** giữ `ThanhToan` (phiếu kỳ gốc) cho tổng phải thu/đã thanh toán/còn nợ/trạng thái đã lưu, cập nhật bởi service ghi chính thức; `GiaoDichThanhToan` cho từng lần trả/nguồn/trạng thái. Trong **UI tenant**, dùng duy nhất `tenantBilling.getSummary` cho KPI; `/debt` là tập hàng dư nợ để đối chiếu hoặc danh sách, không tạo KPI/công thức client thứ hai. Không thay số dư bằng snapshot/cờ cron, không ép báo cáo theo ngày thu thành tiền kỳ phiếu. Không đề nghị đổi công thức tiền hoặc service tính/ghi.

### 16.4 Scope, rò rỉ và HTTP

| Đường đọc/ghi liên quan | Guard/scope thật | Kết luận tĩnh / test dự kiến |
|---|---|---|
| `/api/v1/debt` | `router.use(auth)`; cả hai vai trò hợp lệ được đọc. Route chỉ nhận query rỗng (query khác → 400), tenantId lấy JWT, không lấy client. debtViews ép lại đúng tenant, ẩn nháp/tương lai, whitelist | Chưa thấy đường HTTP trả nợ khách khác hoặc ghi chú Chủ trọ. Collection không nhận ID nên không áp 404-resource cho query; tenantId client bị 400. Cần bổ sung cross-tenant cụ thể và đối chiếu từng hàng |
| `/api/v1/me/billing-summary` | authorize KHACH_THUE; tenantScope; query/body bất kỳ → 400; scope HopDong/room/building | Chủ trọ → 403 đúng vai trò; không kỳ vọng `/debt` Chủ trọ là 403 vì đó là API dùng chung. Không thiếu claim/fingerprint/khóa account nào được bỏ qua |
| Bill/payment detail, outstanding theo tenantId | assertOwned từ JWT/căn, ẩn nháp, whitelist; outstanding Chủ trọ đã scope căn KT-05 | Khách khác cùng chủ/khác chủ và ID không tồn tại cùng 404 RESOURCE_NOT_FOUND; sai quyền ghi → 403. Giao dịch nháp cũng 404. Không đề xuất đổi hợp đồng này |
| `/v1/bills/summary`, payment/stats, reports/cashflow, GET billing-adjustments | Guard Chủ trọ; từng service scope hiện hành | Tenant → 403; không dùng để dựng UI tenant bằng mở quyền. Giữ hồi quy Chủ trọ; không sửa 13 lỗi baseline |
| POST payment/create/confirm, mark-paid, cancel, adjustment, jobs/debt | Guard Chủ trọ | Tenant không được ghi công nợ; test snapshot trước/sau request bị chặn. Không thêm nút gửi minh chứng/thu nợ |

Auth kiểm JWT chữ ký/hết hạn, account tồn tại/hoạt động, vai trò khớp DB, fingerprint và tenant liên kết; tenant thiếu profile/claim sai không tới query nợ mà 401. Must-change password vẫn chặn bằng 403 PASSWORD_CHANGE_REQUIRED theo KT-02. `listDebt` service nội bộ còn phụ thuộc **đối số tenantId**; chỉ truyền requester tenant mà bỏ tenantId không tự scope. Route HTTP hiện truyền đúng và DTO kiểm lại, nên chưa phải đường rò HTTP được chứng minh. Không tái dùng service sai đối số. Nếu muốn ép principal ngay listDebt, phải duyệt sửa shared service cùng regression, chưa nằm trong đề xuất nhỏ mặc định.

### 16.5 Chốt nợ và tiền — điều gì đã rõ, điều gì cần quyết định

- **Đã rõ theo BR-19/47 và source, không cần sáng tác quy tắc mới:** qua kỳ không tạo bản nợ trùng; khoản nợ gắn phiếu gốc. Cron `processOne` chỉ cập nhật cờ/ngày/snapshot một lần, trong transaction/audit/named lock; không đóng băng phiếu. `so_tien_chot_cong_no` là ảnh số dư lúc chốt. Sau đó thu partial/thu hết/hủy/điều chỉnh hợp lệ cập nhật số dư hiện hành, không ghi đè snapshot chốt. Schema CHECK bảo đảm `remaining = total - paid` và trạng thái phù hợp trong một hàng; không bảo đảm cross-table tổng paid bằng sổ giao dịch.
- **Ví dụ test đề xuất, không phải số liệu thật:** phiếu cũ chốt 900; Chủ trọ thu bổ sung 200 thì snapshot vẫn 900, dư 700; thu nốt 700 thì dư 0, `/debt` mất hàng, lịch sử hai lần thu còn. Pending/null không giảm 700; hủy lần thu hiệu lực làm dư tăng lại theo service cũ. Test phải assert số dư và snapshot riêng, không sửa service ghi để đạt số kỳ vọng.
- **Cần người dùng chốt:** có gộp post vào tổng chính không? Chưa có ý kiến mới → giữ riêng theo KT-05. Nếu đổi, là thay quyết định tiền, cần phạm vi riêng, không tự làm ở KT-06.
- “Nợ qua kỳ/chốt nợ/thu thêm sau chốt” đã có nghĩa rõ ở trên; đề nghị xác nhận tiếp tục áp dụng, không đặt thêm freeze, phí/phạt, chuyển nợ thành dòng kỳ mới hoặc quy tắc làm tròn. Nếu muốn thay, dừng xin phạm vi tiền riêng.
- Tuổi nợ/ngày ghi nợ chính xác cho tenant, snapshot số dư theo thời điểm quá khứ, đồng bộ tức thời giữa các tab/tài khoản đều chưa có hợp đồng UI tenant; không tự mở rộng. Chưa đề nghị DDL. Tài khoản thanh lý cuối bị khóa vẫn không xem lịch sử; Chủ trọ có thể thu nợ kỳ gốc theo quyền cũ.

### 16.6 Kết luận phạm vi và file đề xuất — chờ duyệt

**Khuyến nghị (e)(i): KT-06 chỉ còn bổ sung nhỏ/test đối chiếu**, tái dùng tab tài chính KT-05 theo hướng (iii), **không cần màn Công nợ tenant riêng (ii)**. SRS UC-12 đã đặt nợ cũ/tổng cần trả/lịch sử cùng màn; một tab mới dễ trùng KPI và nhầm quyền UC-23 vốn của Chủ trọ.

Phương án khuyến nghị nếu vẫn giữ KT-06: thêm test hợp đồng xuyên `/debt` → summary → số Chủ trọ sau chốt/thu bổ sung/trả hết; tùy phê duyệt thêm nút chỉ đọc **Cập nhật số liệu** trên tab hiện tại để tải lại summary và lịch sử đang chọn. Không đổi công thức, service tiền, cron hoặc UI Chủ trọ. Không thêm filter hoặc tổng tiền client-side.

**Điểm cần duyệt về literal “Đọc GET /debt” trong backlog KT-06:** hiện chỉ test/API có đọc, UI dùng summary. Nếu chấp nhận tái dùng UI KT-05, đổi tiêu chí thành `/debt` là contract đối chiếu, không thêm request/UI trùng. Nếu yêu cầu UI phải trực tiếp đọc `/debt`, phương án bổ sung nhỏ là danh sách “Các phiếu còn nợ” ngay tab tài chính, dùng DTO của `/debt`, mở chi tiết/lần thu bằng API hiện có và **không cộng tổng ở client**; không màn/endpoint mới. Phải chốt trước code, không âm thầm bỏ tiêu chí hoặc tự thêm danh sách.

| Nhóm | File dự kiến khi được duyệt | Lý do / giới hạn |
|---|---|---|
| Contract unit | Mới `phong-tro-backend/tests/kt06-debt-reconciliation.test.js` | Đối chiếu các projection cùng dữ liệu, kỳ/ngày/cấu hình cố định; không thay implementation để phản chiếu test |
| Contract integration | Mới `phong-tro-backend/tests/kt06-debt-reconciliation.integration.test.js` | Giao dịch thật trên disposable trong phạm vi fixture: sau chốt/thu thêm/trả hết/hủy, snapshot các GET và quyền hai chủ/khách. Không seed/migrate DB thật |
| UI nhỏ nếu duyệt | `phong-tro-frontend/src/modules/tenant/tenant-finance.tab.js`; mới `phong-tro-frontend/tests/kt06-debt-reconciliation.test.mjs` | Nút tải lại đồng thời summary + lịch sử hiện chọn; nếu duyệt literal `/debt` thì thêm list chỉ đọc tại đây. Tái dùng tenant-billing.model.mjs; **chỉ đề xuất sửa thêm module này nếu list cần renderer mới**, không tự đổi danh sách file |
| Tài liệu | `khachthue.md` | Tiêu chí KT-06 sau chốt, kết quả, dữ liệu đối chiếu và giới hạn |

Không dự kiến sửa backend service/route/schema/model/.env/runner/ma trận quyền (không route mới), không DDL, không màn Chủ trọ. Nếu test phát hiện lỗi phải sửa shared service tiền/Chủ trọ ngoài bắt buộc, **dừng nêu lỗi/phạm vi rồi hỏi**, không sửa lén để xanh. API mới: **không đề xuất**, do dữ liệu đọc đủ ở summary, debt, bill detail, payment/list; không cần request/response mới. Nếu sau này yêu cầu một snapshot chung có revision/asOf hoặc tuổi nợ mới thì phải duyệt thiết kế riêng trước.

**Lựa chọn của người dùng:** (A) giữ KT-06 thành chore nhỏ về test đối chiếu + cập nhật số liệu (khuyến nghị); (B) coi phần hiển thị đã được KT-05 đáp ứng, điều chỉnh tiêu chí gọi `/debt`, chấp nhận khoảng trống test sau chốt để đóng KT-06 bằng tài liệu; hoặc (C) yêu cầu list dư nợ đọc `/debt` tích hợp vào tab hiện tại. **Chưa tự đóng KT-06**, chưa triển khai phương án nào.

### 16.7 Test dự kiến và điểm dừng

1. Fixture hai tenant cùng chủ, khác chủ, tenant có nhiều hợp đồng/hai chủ; gọi `/debt`, summary, bill detail, payment/list và Chủ trọ với cùng tập phiếu/thời điểm, normalize DECIMAL string vs JSON number trong test. Không so tổng toàn chủ với một khách hoặc so ngày thu với kỳ phiếu.
2. Phiếu kỳ trước chuyển thành nợ cũ, kỳ hiện tại partial, future bỏ khỏi tổng tenant, post riêng; nháp ẩn mọi đường; đổi qua 00:00 VN và tháng/năm; cấu hình overdueDay khác mặc định. Cùng bill ID/cùng trạng thái đọc thì dư và isOverdue phải khớp các projection.
3. Chốt thật/fixture chốt hợp lệ → thu bổ sung bằng API Chủ trọ vào kỳ gốc → trả hết. Assert snapshot vẫn số chốt, remaining/paid/trạng thái cập nhật, `/debt` rời hàng khi 0, summary còn phiếu paid trong tổng kỳ, history không mất; hủy thu/điều chỉnh hợp lệ đối chiếu lại. Không dựa vào fixture chỉ đặt sẵn paid để tuyên bố luồng đã được kiểm.
4. Pending 125/null, giao dịch hủy, bù cọc: không lẫn tiền thực nhận/đã thanh toán; pending cũ vẫn chỉ là lịch sử. Receipt/GiaoDich/ThanhToan nhất quán; null không suy thành tiền đã trả.
5. 401 account/token sai/khóa; Chủ trọ me-summary 403; tenant route ghi/stats/owner summary/report 403. Cross-tenant bill/payment detail và ID thiếu cùng 404 RESOURCE_NOT_FOUND; query scope giả tới debt/summary 400; collection chỉ đúng JWT, không count/ID/owner note lộ. Không biến `/debt` Chủ trọ hợp lệ thành 403.
6. Assertions invariant trong test: tổng signed lines = total, paid = tổng giao dịch DA_XAC_NHAN còn hiệu lực gồm bù cọc, remaining = total − paid; so cashReceipt/offset theo **đúng nguồn**. `check-invariants.js` có billDetailTotals/receipt/FK/report 28 nhóm nhưng chưa có check tổng paid cross-table đầy đủ; **không tự đổi script** ngoài phạm vi, bổ sung assertion cục bộ. Chạy script chuẩn trước/sau khi được phép integration, snapshot mọi GET không ghi DB; POST tenant bị chặn không ghi.
7. Nếu UI nhỏ được duyệt: loading/error/retry/empty, tải lại nhận số mới sau thu mà không mất kỳ/trang đang xem, click đôi/response cũ/401, escape XSS; không tính tổng và không nút thu nợ. Hồi quy Chủ trọ Phiếu thu/Thanh toán/Điều chỉnh/Công nợ; giữ test alias phân trang, không sửa 13 lỗi §9.3.
8. Phép thử phủ định khi được duyệt Bước 2: tạm bỏ scope/ẩn nháp/whitelist làm đúng ca đỏ; thay projection dư bằng snapshot sau chốt hoặc trộn pending/bù cọc vào cash phải đỏ; bỏ loại future/tách post phải đỏ. Khôi phục byte/mã xanh; không sửa luồng tiền Chủ trọ để làm phủ định. Lượt Bước 1 này **không thực hiện mutation**.

**Kết quả theo template §6:** chỉ đọc và sửa tài liệu Bước 1. Backend unit/frontend/integration/build/invariants/phủ định/UI-mobile: **CHƯA CHẠY theo yêu cầu**. Không kết nối bất kỳ DB nào; không schema/seed/migration, không sửa mã/test/`.env`, không commit/push. Baseline KT-05 gần nhất **169/182 unit đúng 13 lỗi cũ, frontend 93 đạt/1 skip, build đạt; integration 8/8 và 28 nhóm bất biến 0** là bằng chứng lịch sử §15.5/§15.6, không phải test chạy lại KT-06. KT-06 **TODO, Bước 1 hoàn tất**, chờ duyệt phương án/phạm vi; dừng, không KT-07. Backlog KT-05 và các quyết định tiền khác giữ nguyên.

## 17. KT-06 Bước 2 — Chore đối chiếu và cập nhật số liệu (29/10/2026)

**Task / FR / UC:** KT-06 / UC-12, UC-23 phần đọc / BR-12/13, đối chiếu FR-076/079/081–083/174/196. Người dùng đã duyệt chore nhỏ: không màn Công nợ riêng, không API/danh sách `/debt` ở UI, không sửa service tiền/route/schema/Chủ trọ. Không KT-07.

**HEAD / branch trước và sau:** `dc8be6d` / `main`, không đổi. Đầu lượt chỉ `khachthue.md` đang sửa từ Bước 1 (§16), giữ nguyên phần này rồi bổ sung kết quả; các tệp khác sạch. Năm file đúng phạm vi dưới đây, không commit/push/merge, không reset/clean/checkout/stash.

**Source + test đã đọc:** quy định AGENTS.md, §2/§3/§6/§14–§16; mvp.routes.js `/debt`/me-summary, debtLifecycle/tenantBilling/khoanPhaiThu/thanhToan/paymentLifecycle/cron và schema/ownership đã xác minh ở Bước 1; KT-05 unit/integration, integration-api helper, guarded run-test-suite; tenant-finance.tab.js và tenant-billing.model.mjs/requestLoader. Không thêm một nguồn KPI hoặc công thức nợ khác.

### 17.1 File và thay đổi

| FR / phạm vi | File sửa/thêm | Bằng chứng / mục đích |
|---|---|---|
| Scope/contract đọc | Mới `phong-tro-backend/tests/kt06-debt-reconciliation.test.js` | 4 test: route `/debt` chuyển scope JWT, query giả bị chặn trước service, body/header không chọn khách; projection/current/old/post/paid/future ở ranh giới tháng; nháp/tương lai/khách khác bị loại. Gọi handler thật và service thật với transport/model mock; không DB trong unit |
| Đối chiếu luồng ghi hiện có | Mới `phong-tro-backend/tests/kt06-debt-reconciliation.integration.test.js` | Một test xuyên suốt nhiều checkpoint; bất kỳ assertion lệch số nào làm dừng luồng. Hai Chủ trọ riêng, hai khách cùng chủ/khác chủ, khách có hợp đồng lịch sử ở chủ thứ hai. Chốt bằng debt.run và thu/hủy bằng API Chủ trọ thật, không chỉ đặt sẵn paid rồi tuyên bố đã kiểm luồng |
| FR-081/083/174 UI nhỏ | `phong-tro-frontend/src/modules/tenant/tenant-finance.tab.js` | Nút “Cập nhật số liệu” tải lại summary + danh sách API cũ, giữ kỳ và trang đang chọn; disabled/aria-busy/nhãn đang cập nhật chống click đôi. Dùng loading/error/retry và stale-response guard hiện có; không tính tiền, không thêm `/debt`, không đổi cấu trúc màn hoặc module renderer |
| Acceptance frontend | Mới `phong-tro-frontend/tests/kt06-debt-reconciliation.test.mjs` | 3 test chạy tab/renderer thật với DOM transport tối thiểu (bỏ CSS import trong harness): reload hai nguồn đọc đúng kỳ/trang, không gửi trùng, số mới sau thu, lỗi mạng/retry/escape thông báo, giữ một nguồn KPI và không có đường ghi tiền |
| Bàn giao | `khachthue.md` | §6/§17 bằng chứng mới, khác biệt có chủ ý, checklist và PENDING_VERIFY; giữ kết quả Bước 1 và backlog |

Không sửa backend service/route, shared money logic, schema/model/migration, `.env`, test.env.template, AUTHZ_MATRIX/manifest, module KT-05 hoặc màn Chủ trọ. Các lần vô hiệu hóa guard chỉ là phép thử tạm có khôi phục byte (§17.3).

### 17.2 Số đối chiếu thật trong fixture disposable

Đơn vị tiền theo số lưu trong fixture, **không phải dữ liệu dev/thật**. Phiếu cũ của khách A: tổng 900, snapshot chốt 900; có hai hàng CHO_XAC_NHAN số tiền 125/null. Phiếu hiện tại tổng 1.000, offset cọc 50, dư 950; pending 125/null không vào đã thu. Cọc offset là fixture ledger lưu đúng nguồn rồi gọi updateBillStatus, không tuyên bố đã kiểm cả nghiệp vụ quyết toán trả phòng. Khách A còn phiếu cũ 300 ở Chủ trọ B, post 200 riêng; future 777, nháp 888 phải bị ẩn khỏi nợ tenant.

| Checkpoint phiếu cũ A | Snapshot chốt | Đã thanh toán hiệu lực | Dư kỳ gốc (tenant/Chủ trọ) | Tổng chính summary A |
|---|---:|---:|---:|---:|
| Sau chốt | 900 | 0 | 900 | 2.150 = 950 + 900 + 300 |
| Chủ trọ thu bổ sung 200 | 900 | 200 | 700 | 1.950 |
| Thu nốt 700 | 900 | 900 | 0, phiếu rời `/debt` | 1.250; lịch sử 2 thu + 2 pending còn |
| Hủy lần thu 200 | 900 | 700 | 200 | 1.450; KhoanThu tương ứng DA_HUY |

Mỗi checkpoint đọc `/debt` tenant/Chủ trọ, me-summary, bill detail hai vai trò, payment/list; kiểm paid bằng tổng giao dịch hiệu lực, signed lines bằng tổng 900, remaining + paid bằng tổng, snapshot không đổi. Payment detail trả đúng lần thu 200. Chủ trọ chỉ thấy các phiếu trong căn mình; A có tổng nợ qua hai chủ nhưng mỗi chủ không thấy phần của chủ kia. Summary post vẫn 200 riêng; cash kỳ hiện tại=0, depositOffset=50, pendingCount=2.

Khách B được Chủ trọ thu đủ 5.000 bằng API: summary totalRemainingDue=0, current.count=1, `/debt` rỗng nhưng detail DA_THANH_TOAN và payment history còn (một thu + một pending). Không đánh đồng khách hết nợ với chưa có phiếu.

Ranh giới 00:00 VN tháng sau được cố định qua đối số service nội bộ, không mở query thời gian cho client: trước đổi kỳ current.remaining=950/old=500, sau đổi kỳ current=777/old=1.450; tổng DINH_KY còn dư từ projection `/debt` khớp summary. Snapshot tất cả model trước/sau mỗi GET và các service đọc đều không đổi. Không phát hiện chênh lệch thật cần sửa service tiền hoặc xin quyết định ngoài post đã tách.

**Rủi ro tenantId:** route hiện hữu reject query `tenantId`, `khachThueId`, `ma_khach_thue` bằng **400**, nên giữ assert fail-closed, không nới thành 200 để đáp ứng câu “vẫn chỉ trả dữ liệu của mình”. `/debt` với GET body/header giả vẫn trả đúng JWT; me-summary từ chối body bằng 400, header giả không đổi tổng của A. Integration dùng HTTP transport cho GET body vì fetch không cho phép body ở GET. Phạm vi me được kiểm ở KT-06 là **me/billing-summary**, không suy thành đã kiểm mọi endpoint me của các task khác. Token hết hạn → 401; Chủ trọ gọi me-summary → 403; bill của khách khác cùng chủ/khác chủ hoặc ID không tồn tại cùng 404 RESOURCE_NOT_FOUND; payment detail khác khách/không tồn tại cùng cấu trúc 404.

### 17.3 Kết quả kiểm chứng và phép thử phủ định

| Kiểm chứng | Lệnh / kết quả thực chạy |
|---|---|
| Baseline đối chiếu | Mốc KT-05 đã commit: unit 169/182 đúng 13 lỗi cũ; frontend 93 đạt/1 skip. So đủ tên lỗi unit mới với log baseline KT-05, không chỉ so số lượng |
| Backend unit | `node --env-file=.env.test.local scripts/run-test-suite.js unit`: **173/186 pass, đúng 13 fail cũ, 0 skip**, exit 1 baseline; KT-06 mới **4/4**. Không sửa assertion/lỗi Chủ trọ |
| Frontend test | `node --test --test-concurrency=1 tests/*.test.mjs`: **96 pass, 0 fail, 1 skip**, KT-06 mới **3/3** |
| Build | `npm run build`: **PASS**, Vite 5.4.21, 89 modules |
| Integration | Guarded `node scripts/run-test-suite.js integration kt06-debt-reconciliation`: **1/1 pass, 0 fail, 0 skip**, toàn bộ checkpoint §17.2 và scope/HTTP trong cùng một ca; không chạy toàn integration |
| Invariants | Runner chạy check-invariants ở fixture chuẩn và sau integration: **28 nhóm, 0 vi phạm** trước/sau; thêm assertion cross-table/history riêng trong test. Không sửa script invariant |
| Syntax / diff / status | `node --check` 4 file JS/MJS sửa/thêm và `git diff --check`: **PASS**. Status trước/sau test/runner đúng 5 đường dẫn, không file ngoài phạm vi, không mất test.env.template. Backend src không có diff sau khôi phục phép thử |
| UI thực tế / mobile | **CHƯA CHẠY bởi tác nhân**. DOM harness không phải bằng chứng trình duyệt; chờ người dùng kiểm §17.5 |

**Đích DB:** chỉ disposable `ql_phong_tro_tmp_kt01_ci`, TCP `127.0.0.1:3306`. Admin chỉ đọc INFORMATION_SCHEMA để kiểm đích chưa tồn tại, không gắn DB được bảo vệ. Wrapper nạp test.env.template rồi .env.test.local nhưng không sửa tệp; truyền `TEST_DB_NAME=TEST_DB_ALLOWED_NAME=ql_phong_tro_tmp_kt01_ci`, host 127.0.0.1, port 3306, `TEST_DB_DISPOSABLE=true`, `TEST_KEEP_DATABASE=false`, `TEST_CHECK_SEED_INVARIANTS=true`; user/password từ môi trường không in bí mật. Runner tự tạo/bootstrap fixture chuẩn và dọn DB do lượt đó tạo; kiểm lại DB đã không còn. Không seed/migration/sync độc lập hoặc sửa schema; không truy cập/ghi `ql_phong_tro_test`, `phong_tro`, `phong_tro_copy_ci` hay DB dev khác.

**Ba phép thử phủ định thực chạy unit, không DB:** (1) route `/debt` bỏ tenantId JWT trước truy vấn → `KT-06 debt route always forwards JWT tenant scope…` đỏ, phát hiện query không scope ngay cả khi projection còn lọc. (2) route chấp nhận query tenantId thay vì reject → `KT-06 scope query hints are rejected…` đỏ trước service. (3) debtViews bỏ visibility + loại future → `KT-06 debt projection excludes hidden drafts…` đỏ. Mỗi lần có ERR_ASSERTION đúng test, khôi phục byte gốc rồi chạy cùng test xanh. Tệp route/service sau cùng không diff so HEAD; không giữ mã sai. Đây là ngoại lệ mutation đã được người dùng yêu cầu, không phải sửa backend triển khai.

### 17.4 Bốn khác biệt có chủ ý và nguồn authoritative

1. **Trả hết:** phiếu dư 0 bị loại khỏi `/debt`, nhưng vẫn nằm trong totalDue/settledAmount kỳ tương ứng của summary và lịch sử.
2. **Post:** `/debt` tenant có nợ sau thanh lý; summary tách postLiquidationDebt, **không cộng totalRemainingDue**. Không cộng mọi hàng debt rồi dùng làm tổng chính ở client.
3. **Future:** `/debt` Chủ trọ có thể có kỳ tương lai; tenant `/debt` và KPI nợ summary loại tương lai. Khi đổi kỳ, phiếu tương lai trở thành kỳ hiện tại theo ngày server.
4. **Thời điểm:** hai HTTP GET độc lập không có revision/asOf chung; thu/hủy xen giữa hoặc chuyển ngày/kỳ có thể gây lệch tạm. Đối chiếu test cố định thời điểm và thứ tự, không tự “sửa” số từ response khác.

UI tenant chỉ có **billing-summary** làm KPI; **ThanhToan của kỳ gốc** là số dư, **GiaoDichThanhToan** là từng lần trả, trạng thái/nguồn. Snapshot chốt và qua_han cron không thay số dư hiện tại. **Báo cáo theo ngày thu không so trực tiếp với tiền theo kỳ phiếu**: thu hôm nay cho kỳ cũ tăng báo cáo ngày thu nhưng không tăng cashReceived của phiếu kỳ hiện tại. Không thay công thức/làm tròn/kỳ thu hoặc quyền ghi tiền.

Giữ backlog §15.3: quyết định gộp post vào tổng chính; thiếu snapshot giá/sản lượng; hoàn vượt cọc vs CHECK; cọc >0 vs ≥0; 30 ngày vs một tháng; co-tenants list; 13 lỗi Chủ trọ; bốn việc tách KT-02. Không thêm quyền gửi minh chứng hoặc mở lại account sau thanh lý cuối.

### 17.5 Checklist trình duyệt — người dùng thực hiện

1. Sau khi Chủ trọ thu một phần cho phiếu đã chốt, khách bấm **Cập nhật số liệu**: dư kỳ gốc/nợ cũ/tổng chính khớp phiếu Chủ trọ, tiền thực nhận tách bù cọc; snapshot chốt không bị dùng thay dư.
2. Thu đủ sau chốt: khách cập nhật thấy nợ phiếu đó bằng 0, còn lịch sử từng lần trả; khách đã trả hết mọi phiếu có tổng 0 và lịch sử vẫn còn.
3. Chọn một kỳ/trang lịch sử, bấm cập nhật và click đôi: giữ lựa chọn, nút có loading/disabled, không tải trùng; không xuất hiện danh sách Công nợ hoặc nút thu/ghi tiền mới.
4. Pending/null/hủy và nợ sau thanh lý vẫn đúng nhãn, không cộng pending vào đã thu hoặc post vào tổng chính; kỳ tương lai không thành nợ hiện tại.
5. Mất mạng rồi cập nhật: lỗi và Thử lại hoạt động, không hiện tổng 0 giả; có mạng lại cập nhật được; hết phiên xử lý theo KT-01.
6. Kiểm bố cục trên trình duyệt/mobile, báo tên trình duyệt và mobile thật/DevTools/chưa. Kiểm lại màn Chủ trọ liên quan; không ghi mobile/trình duyệt đạt từ kết quả test tự động.

**Báo cáo §6 / trạng thái:** KT-06 **PENDING_VERIFY**, chờ người dùng kiểm trình duyệt; không tự DONE. Git chưa commit/push; DB dev/thật **KHÔNG tác động**. Regression tự động hai vai trò trong test mới, 13 lỗi baseline giữ nguyên. Dừng, không KT-07.

## 18. KT-07 Pha A — Xác minh ảnh/OCR không nhập tay (29/10/2026)

**Task / FR / UC:** KT-07 / UC-09, FR-055…062, BR-04. Quyết định mới chỉ cho Khách thuê gửi ảnh/OCR đã được chủ dự án chỉ định, ưu tiên hơn dòng fallback nhập tay cũ; không coi mâu thuẫn FR-060 về sửa tay là lý do hỏi lại quyết định này. **Có cổng chặn kỳ/hạn thực tế, nên dừng trước Pha B.** Không KT-08, không ghi PENDING_VERIFY như thể mã đã triển khai.

**HEAD / branch:** `dc8be6d` / `main`, không đổi. Log đầu lượt: `dc8be6d`, `a4cd997`, `7c49783`, `689edf1`, `2cf935e`. Đầu lượt có 5 đường dẫn KT-06 chưa commit: `khachthue.md`, frontend `tenant-finance.tab.js`, hai backend `kt06-debt-reconciliation` test, frontend `kt06-debt-reconciliation.test.mjs`. Không sửa/stage/commit bốn file mã/test này; chỉ bổ sung mục KT-07/08/quy tắc và §18 trong tài liệu dùng chung, giữ nguyên nội dung §16–§17 của KT-06.

**Đã đọc source thật:** `src/app.js`, meterReading.routes/controller/service, roleAccess/auth/authorize/ownership, `models/schema.js`/`data2.md` phần ChiSoDien, `jobs/cron.jobs.js`, `systemConfig.service.js`, `billGeneration.service.js`; tenant-meter.tab.js, operations/meter-readings.tab.js; `meter-reading.integration.test.js`, `meter-reading-types.*`, `ocr-landlord.integration.test.js`; `docs/OCR_SETUP.md`, `scripts/start-with-ocr.js`; SRS UC-09/10, FR-055…070, BR-04, Q-09, SEC-09/NFR-019. Chỉ đọc, chưa kiểm động DB/OCR/trình duyệt.

### 18.1 Endpoint / guard / scope hiện tại

Các path dưới đây đã mount `/api/v1`; router.use(auth) kiểm JWT/account theo KT-01/02. `dienNuoc.read/write` cho **cả CHU_TRO và KHACH_THUE**, không phải guard tenant-only; một số controller tự kiểm landlord.

| Endpoint | Vai trò/scope source hiện tại | Phát hiện / yêu cầu khi được duyệt |
|---|---|---|
| GET `/me/meter-reading-context?period=...` | Đọc tenant từ JWT; period query hoặc businessMonth mặc định; tenantContract tìm DANG_HIEU_LUC/SAP_HET_HAN mới nhất | Chưa tenant-only ở controller/route; Chủ trọ không có ma_khach_thue có thể vào rồi báo thiếu hợp đồng, không bảo đảm 403. Chưa có guard kỳ/whitelist query đầy đủ |
| POST `/me/meter-reading-ocr-previews` | Multipart file + period; controller truyền **body.roomId** vào createPreview; service ưu tiên `roomId || contract.ma_phong` | Tenant có thể override phòng ảnh OCR dù đã có contract JWT; thiếu assertOwned. Cần bắt buộc phòng từ contract, chặn client room/tenant scope trước xử lý ảnh; phát hiện tĩnh, chưa thử với DB |
| POST `/me/meter-readings` | Header Idempotency-Key chỉ bắt có; payload `{period,readingValue,uploadToken}`; contract từ JWT | **Có nhận số nhập tay**. uploadToken tùy chọn; có token cũng không ép value bằng OCR, không bắt RECOGNIZED, không so preview.roomId với contract.ma_phong. Chặn ở service/controller, không chỉ bỏ ô input |
| POST `/meter-readings/ocr-previews`, `/meter-readings/ocr-submit` | Controller landlord(req) → tenant 403; owner chọn roomId, uploadToken ký actor/room/period | Luồng Chủ trọ có OCR + nhập/sửa readingValue. Chưa thấy scope căn của owner trong createPreview/submitForLandlord. Không tự sửa hành vi/response owner khi chưa duyệt ranh giới guard |
| POST `/meter-readings/manual` | Controller landlord(req), lấy tenantContract(body.tenantId), nhận period/readingValue | Tenant 403 hiện hữu. Chủ trọ nhập tay/xác nhận; chưa assertOwned phòng/hợp đồng ở đây. Phải giữ happy path của chính Chủ trọ |
| GET `/meter-readings`, `/:readingId`, `/private-files/:id` | Tenant list theo phòng từng có hợp đồng, detail/file canRead chỉ kiểm từng có hợp đồng phòng đó. Chủ trọ list không scope căn, canRead trả ngay | Không đạt nhiều Chủ trọ. Tenant lịch sử chưa ràng thời hạn hợp đồng (phòng tái sử dụng cần test). Missing/foreign đang dùng `READING_NOT_FOUND`, không phải chuẩn RESOURCE_NOT_FOUND |
| PATCH/DELETE `/:readingId`, POST `/:readingId/confirmations`, `/correction-requests` | Controller chỉ landlord(req), không đủ ownership căn trong các nhánh đã đọc | Tenant 403; owner khác chủ chưa bảo đảm 404. Đây là shared owner guard có thể cần sửa bắt buộc để đạt ma trận yêu cầu; phải chốt phạm vi trước, không tự mở rộng toàn luồng |

`tenantContract()` không có hợp đồng trả 404 **ACTIVE_CONTRACT_NOT_FOUND**; `findReading()`/canRead không thấy trả 404 **READING_NOT_FOUND**. Cần thống nhất missing/foreign RESOURCE_NOT_FOUND theo yêu cầu, không mô tả source hiện tại đã đạt. Các endpoint không nhận ID tài nguyên không tự đổi lỗi ngoài kỳ/validation thành 404; sai vai trò phải 403 trước truy cập tài nguyên.

### 18.2 Context, kỳ/hạn và cổng chặn

Context trả `{period,submissionWindowOpen:true,room:{id,code,buildingName},previousReading:{value,recordedAt:null},current,imagePolicy:{mimeTypes,maxBytes}}`. current DTO có chỉ số/loại/trạng thái/đơn giá/ảnh riêng tư/ngày ghi/xác nhận và giá trị tiêu thụ nếu previousReading có; không có deadline, allowedPeriod, OCR health hoặc confidence. Phòng/contract thiếu liên kết có thể gây null error, cần test nhưng chưa sửa.

`parsePeriod` chỉ regex YYYY-MM, không kiểm kỳ hiện tại/quá khứ/tương lai hoặc khoảng thời gian hợp đồng. `getContext`, preview và submit dùng kỳ client; default context là tháng hiện tại VN. `previousReading()` lấy chỉ số DA_XAC_NHAN chưa xóa mới nhất trước ngày chỉ định hoặc 01/tháng kế tiếp của period, không nhất thiết đúng hàng tháng liền trước. Thiếu baseline trả INITIAL_READING_REQUIRED/422.

SRS WF-04 nói từ 01 hằng tháng, UC-09 nói đã đến kỳ nhưng chưa cho ngày đóng/ngoại lệ rõ. Catalog cấu hình và initCronJobs hiện không có guard đóng/mở gửi điện; cron hợp đồng/giữ phòng/trả phòng/billing/debt không tạo hạn meter thực. Không lấy ngày cron hay nhắc làm deadline. **`billGeneration` kỳ T lấy chỉ số DINH_KY đã xác nhận của T−1**; vì thế việc chọn kỳ gửi tháng hiện tại hay tháng trước ảnh hưởng phiếu tiền điện sẽ dùng, không được tự quyết định.

**Cổng chặn đã kích hoạt:** để viết test “ngoài kỳ”/phủ định bỏ kiểm kỳ và bảo đảm server quyết định kỳ, phải được chốt tập kỳ hợp lệ/cửa sổ gửi. Chỉ ẩn deadline giả không tạo ra guard ngoài kỳ. Không tự hiểu “ngoài kỳ” chỉ là tháng 13 để vượt cổng. Cần chủ dự án quyết định:

1. Ví dụ ngày **29/10/2026**, khách được gửi kỳ **2026-10**, **2026-09**, hay cả hai với điều kiện nào? Có cấm kỳ trước khi bắt đầu hợp đồng/kỳ tương lai không?
2. Kỳ đó mở từ ngày nào, đóng khi nào theo Asia/Ho_Chi_Minh; có cho gửi muộn hoặc thay ảnh bản CHO_XAC_NHAN không? Nếu không có hạn đóng, xác nhận rõ quy tắc đó để server thực thi, UI không hiển thị deadline.
3. Duyệt guard sở hữu tối thiểu cho endpoint meter dùng chung Chủ trọ hay tách phần đó? Hiện đòi owner khác chủ 404 mà giữ nguyên quyền truy cập hiện tại ở các nhánh thiếu guard là không thể đồng thời. Đề xuất giữ nguyên thao tác hợp lệ của chính owner, chỉ chặn chéo căn và chuẩn hóa 404; chưa tự thực hiện.

Không phát hiện nhu cầu DDL chắc chắn cho chặn nhập tay/OCR-token binding. Chưa thêm cột/bảng/index. Không phải cổng “không có luồng ảnh”: luồng preview/submit tenant có sẵn, nhưng cần siết an toàn; **chưa kiểm dịch vụ OCR thực trên máy nên không báo đang hoạt động**.

### 18.3 OCR, ảnh và chống số tự gõ

- `callOcr()` POST `{OCR_BASE_URL hoặc localhost:8000}/ocr`, timeout mặc định 30s; chỉ RECOGNIZED khi HTTP OK + `success:true` + `ocr_value` toàn chữ số. Abort → OCR_TIMEOUT, response sai/không đọc → OCR_FAILED, lỗi mạng → OCR_UNAVAILABLE. Ba lỗi đều trả MANUAL_REQUIRED, suggestedReading=null, canSubmit=false; **hiện lời nhắc vẫn bảo nhập tay**, cần thay riêng nhánh tenant để không đổi owner fallback.
- Preview vẫn ký HMAC uploadToken cả khi MANUAL_REQUIRED. Token sống 15 phút, chứa actor, tenantId, roomId, period, fileName, ocrValue/ocrStatus/expiry; verify kiểm chữ ký/actor/tenant/period/expiry/path. **Submit chưa dùng claim OCR để quyết định số lưu**, nên token hiện không chứng minh readingValue gửi lên là OCR. Cần chỉ lấy số từ token RECOGNIZED, so room với contract; không nhận số tự gõ. Có thể bỏ readingValue khỏi contract tenant hoặc reject field này bằng mã riêng; cần ghi hợp đồng mới khi được làm Pha B.
- Preview không insert ChiSoDien nhưng middleware đã lưu file tạm; OCR fail có thể còn file tạm/token, cleanup theo TTL. Phải phân biệt “không tạo chỉ số/ghi DB” với “không có file tạm”; không báo ảnh lỗi hoàn toàn không để lại artifact nếu chưa có cleanup riêng.
- MIME JPEG/PNG ở multer và maxBytes từ DB (default 10 MiB; trần khẩn cấp 100 MiB), trả 415/413. MIME khai báo chưa chứng minh magic bytes/ảnh giải mã được; OCR hợp lệ mới chứng minh đọc ra số. Frontend dùng imagePolicy, không tự đặt giới hạn khác; kiểm nội dung ảnh thật theo SEC-09 là test cần có.
- Không ping OCR từ browser rồi coi thành bảo đảm gửi được: dùng kết quả preview `ocrStatus/canSubmit/warnings` và lỗi mạng của API. Khi lỗi: “Hiện chưa gửi được chỉ số, vui lòng liên hệ Chủ trọ”; có thể cho tải lại ảnh/thử lại thật, không ô số hoặc bypass submit. `start-with-ocr.js`/docs có health check lúc startup, không đồng nghĩa luôn sẵn sàng sau đó.
- `submit()` chưa gửi thông báo Chủ trọ/audit cho tenant. FR-062/UC09-AC1 yêu cầu thông báo; nếu đưa vào KT-07 cần transaction + notification helper chống trùng, giữ Chủ trọ duyệt riêng. Không tự tuyên bố đủ FR-055…062 chỉ bằng việc chặn input.

**Lệch SRS cần đối chiếu sau, không sửa SRS lượt này:** UC-09 A2/UC09-AC4, FR-060, Q-09, EXT-01/WF-04 và scope nói fallback sửa tay. Quyết định 29/10/2026 thay phần tenant nhập/sửa số bằng tải lại ảnh/liên hệ owner; không bỏ ảnh, preview kiểm tra, so kỳ trước, CHO_XAC_NHAN hoặc owner xác nhận. Chủ trọ UC-10 nhập tay vẫn giữ.

### 18.4 Duplicate, số nhỏ hơn trước và rủi ro tiền

- Chỉ số nhỏ hơn baseline bị chặn READING_BELOW_PREVIOUS/422 ở submit tenant; preview canSubmit=false khi OCR < previous. Khi chặn số tay, phải so **số OCR đã ký** với baseline lại trong transaction, không chỉ tin canSubmit client.
- DA_XAC_NHAN hiện chặn gửi lại bằng 409 READING_ALREADY_CONFIRMED. CHO_XAC_NHAN hiện **update ghi đè** bằng số mới, không lưu khóa idempotency; header chỉ kiểm có, không gắn nội dung hay replay response. Cùng key khác số hiện không bảo đảm 409. Test cũ replay bỏ ảnh/token vẫn mong 201, phải thay acceptance theo quyết định mới, không nới assertion để giữ bypass nhập tay.
- Có unique `(maPhong,loaiChiSo,khoaNghiepVu)` trong schema hiện hành, khóa DINH_KY:YYYY-MM; transaction lock existing row không khóa được hàng chưa tồn tại trong mọi race. Cần test 2 submit đồng thời và xử lý duplicate-key thành phản hồi rõ, không 500. Không tự suy unique index đủ nghĩa idempotency theo payload; nếu yêu cầu replay bền vững cần thiết kế dùng dữ liệu hiện có trước, cần DDL thì trình duyệt riêng.
- Hợp đồng hiện hành chọn theo trạng thái/mới nhất, chưa lọc ngày so với kỳ client. Nhiều hợp đồng/phòng, phòng đổi khách và meter DAU_HOP_DONG/CHOT_TRA_PHONG cùng tháng cần test; context/current query hiện chỉ room+year/month, chưa lọc loại/da_xoa, không mặc định mọi hàng trong tháng là DINH_KY.

### 18.5 File dự kiến khi mở cổng Pha B

Chỉ đề xuất, chưa sửa mã. Trước triển khai sẽ xác nhận lại danh sách sau quyết định kỳ/hạn/owner scope; không động các tệp KT-06.

| File | Dự kiến thay đổi |
|---|---|
| `phong-tro-backend/src/services/meterReading.service.js` | Tenant-only: ảnh/OCR bắt buộc, value từ claim đã ký, ràng JWT/room/period, lỗi OCR không fallback, context thật, guard kỳ sau chốt; bảo vệ duplicate/monotonic; không đổi công thức điện/owner fallback |
| `phong-tro-backend/src/controllers/meterReading.controller.js` | Chặn payload nhập tay/scope giả, role rõ, kỳ từ server sau chốt; chuẩn lỗi missing/foreign; guard owner dùng chung **chỉ nếu được duyệt** |
| `phong-tro-backend/src/routes/meterReading.routes.js` | Role/validation tenant tại route, upload guard trước xử lý; nếu khai báo route thay đổi phải đồng bộ manifest/ma trận quyền |
| Mới `phong-tro-backend/tests/kt07-meter-submission.test.js`, `tests/kt07-meter-submission.integration.test.js` | Guard số tay/scope/kỳ và các case Pha B, OCR stub, snapshot DB trước/sau từ chối, hồi quy owner |
| `phong-tro-frontend/src/modules/tenant/tenant-meter.tab.js`; mới `tenant-meter.model.mjs` cùng thư mục; mới `phong-tro-frontend/tests/kt07-meter-submission.test.mjs` | Bỏ form tay, context/ảnh/preview/gửi có trạng thái/retry/escape/401, không ô số chỉnh sửa, không deadline giả; formatter/API client hiện có |
| `phong-tro-backend/tests/authz-route-manifest.test.js`, `docs/AUTHZ_MATRIX.md` nếu route/guard khai báo thay đổi | Giữ inventory chính xác, không thêm API nếu endpoint đủ; test cùng thay đổi route |
| `khachthue.md` | Quyết định, scope đã chốt, bằng chứng, giới hạn/checklist; không sửa SRS hoặc file KT-06 |

Test cũ `meter-reading.integration.test.js` chấp nhận MANUAL_REQUIRED rồi tự chọn số và submit/replay không ảnh; tương lai cần duyệt cập nhật **fixture/acceptance cụ thể** cho tenant, tách khỏi hồi quy owner trong cùng file, hoặc ghi rõ fixture cũ không còn phù hợp. Không tự sửa test này trong Pha A. Không đụng `.env`, service hóa đơn/tính điện, schema/cron/khóa quyền owner rộng hơn đã duyệt.

**Test dự kiến khi được duyệt:** reject số tay ở mọi tenant route/payload (snapshot DB không đổi); token OCR thiếu/fail/timeout/< previous/tamper actor/room/period/hết hạn; query/body/header tenantId/roomId không chọn scope; hai khách cùng chủ/khác chủ, chưa có hợp đồng, room tái sử dụng; missing/foreign ID cùng 404 chuẩn, wrong role 403; ngoài kỳ/cửa sổ và ranh giới VN sau khi chốt; replay/same-key khác payload/race, đã xác nhận; ảnh sai MIME/nội dung/dung lượng; XSS/loading/empty/retry/click đôi/401; owner vẫn nhập tay/ảnh bình thường. Phủ định bỏ chặn số tay, bỏ JWT scope, bỏ guard kỳ → mỗi ca đỏ → khôi phục xanh. Chưa thực hiện mutation.

**Báo cáo §6 / kết quả thực chạy:** chỉ đọc source và cập nhật tài liệu quyết định/Pha A; unit/frontend/integration/build/node-check/invariants/phủ định/trình duyệt/mobile **CHƯA CHẠY**. Không kết nối DB/OCR, không startup dịch vụ, không seed/migrate/schema/.env, không commit/push. Giữ nguyên 13 lỗi baseline, KT-06 PENDING_VERIFY và các tệp KT-06. KT-07 **TODO — Pha A hoàn tất, chờ duyệt kỳ/hạn và phạm vi owner guard**; chưa Pha B, chưa PENDING_VERIFY, không KT-08.

### 18.6 Cập nhật mở cổng và ánh xạ kỳ trước code (29/10/2026)

**HEAD / branch:** `dc8be6d` / `main`; đúng 5 đường dẫn KT-06 chưa commit như đầu Pha A, không file mới ngoài phạm vi. Chỉ đọc và bổ sung tài liệu dùng chung; chưa sửa mã/test/`.env`, không commit/push, không kết nối DB/OCR hoặc chạy test/build.

**Các quyết định mới đã nhận, thay điểm chờ cũ tương ứng ở §18.2:** không đặt deadline cứng/cron; chỉ một kỳ server chọn theo giờ Việt Nam; cấm tương lai/trước hợp đồng; gửi muộn chỉ khi chưa có chỉ số xác nhận và chưa có phiếu chặn; bản CHO_XAC_NHAN được thay ảnh qua preview mới, DA_XAC_NHAN → 409. Tenant không được nhập/sửa readingValue: body có readingValue tự gõ phải bị từ chối có mã riêng; submit hợp lệ chỉ lấy số từ token RECOGNIZED, ký/ràng actor–tenant–contract–room–period–value, kiểm lại monotonic trong transaction. Token MANUAL_REQUIRED không gửi được. Giữ một hàng phòng/kỳ bằng constraint/trạng thái hiện có, kiểm race, không DDL. Không thay giá/công thức lập phiếu. Cụm “bỏ qua số client” không được biến thành nhận số tự gõ: request hợp lệ không có readingValue, số lấy duy nhất từ token.

**Backlog bảo mật Chủ trọ ưu tiên cao — không làm KT-07:** scope căn cho list/detail/private-files và kiểm ownership PATCH/DELETE/confirm (cùng các nhánh owner khác thiếu scope đã nêu). Không sửa owner chỉ để chuẩn hóa ma trận trong KT-07; giữ owner manual và response hiện hành. Nếu thay đổi shared code bắt buộc làm đổi owner, dừng hỏi. Đây là quyết định mới thay đề xuất mở rộng owner guard ở §18.2/§18.5.

**Ví dụ ánh xạ từ source, không phải dữ liệu thật:** giả sử hợp đồng bắt đầu trước 10/2026, có chỉ số đã xác nhận trước đó 120; khách gửi ảnh ngày **29/10/2026**, OCR đọc 150.

| Đường source | Hành vi thực tế | Ý nghĩa |
|---|---|---|
| `meterReading.controller.js:context` | Không truyền period thì dùng businessMonth() theo Asia/Ho_Chi_Minh → **2026-10** | Kỳ chỉ số mặc định là tháng hiện tại; không phải kỳ phiếu thu |
| `meterReading.service.js:submit` | Lưu nam=2026, thang=10, chi_so_moi=150, CHO_XAC_NHAN; ngày ghi 29/10 | Số cuối của bản ghi chỉ số tháng 10; chưa được dùng tính tiền cho tới khi owner xác nhận |
| `billGeneration.service.js:buildPreview` phiếu **2026-11** | previousDate là 10/2026; lấy ChiSoDien DINH_KY/DA_XAC_NHAN kỳ **2026-10**. previousReading trước ngày ghi của hàng đó lấy 120 nếu đó là baseline gần nhất | 150 là **số cuối**, 120 là **số đầu** tiền điện của phiếu tháng **11/2026**; sản lượng 30. Với đơn giá lưu 3.500 thì tiền điện 105.000 theo công thức hiện có |
| Cùng buildPreview phiếu **2026-10** | Lấy chỉ số kỳ **2026-09**, không lấy kỳ 10 | Không gắn số 150 của kỳ 10 thành số cuối tiền điện phiếu tháng 10 |

Ngoại lệ đã có: phiếu đúng tháng bắt đầu hợp đồng bỏ tiền điện kỳ trước (`firstPeriod`), không đổi ở KT-07. `previousReading` là bản xác nhận gần nhất trước ngày ghi của số cuối, không đảm bảo luôn đúng tháng liền trước nếu dữ liệu thiếu; không tự sửa thuật toán baseline.

**Ánh xạ rõ nhưng còn hai điểm chính sách ảnh hưởng tiền cần chốt trước code theo mục 0:**

1. Với chỉ số kỳ **M=10/2026**, phiếu **M+1=11/2026** mới là phiếu dùng số đó. Cụm “phiếu kỳ đó chưa được lập/gửi” ở quyết định có thể hiểu là phiếu M hoặc M+1. **Đề xuất khóa theo phiếu M+1 tiêu thụ chỉ số, kể cả Nháp đã lập**, để không đổi dữ liệu nguồn của tiền đã tính; không chỉ kiểm phiếu M. Chưa tự coi đề xuất này là quy tắc đã duyệt.
2. “Chỉ một kỳ server xác định” nhưng cho gửi muộn có điều kiện chưa cho thứ tự lựa chọn: nếu ngày 29/10 cả kỳ 10 và kỳ 9 còn thiếu/xuất hiện CHO_XAC_NHAN, chưa có phiếu chặn, server chọn **kỳ gần nhất (hiện tại rồi lùi)** hay **kỳ cũ nhất còn hợp lệ**? Context cũ chỉ mặc định tháng hiện tại, không có thuật toán fallback. Client không được tự chọn kỳ để giải quyết thay server. Cần chốt thứ tự; không tự tạo chính sách bù kỳ.

**Kết quả / điểm dừng:** dừng trước code theo yêu cầu mục 0 và quy tắc không suy đoán quyết định ảnh hưởng tiền. Chưa chạy baseline/unit/frontend/build/integration/invariants/mutation hoặc kiểm trình duyệt; không DB, không DDL, không gọi OCR thật. Bốn file mã/test KT-06 và nội dung §16–§17 được giữ nguyên. KT-07 vẫn TODO, không ghi PENDING_VERIFY khi chưa triển khai. Sau khi hai điểm trên được chốt sẽ báo lại danh sách file chính xác rồi mới code; backlog bảo mật owner giữ tách riêng, không KT-08.

### 18.7 Pha B — quyết định đã duyệt, triển khai và bằng chứng (29/10/2026)

**Task / FR / UC:** KT-07 / UC-09, FR-055…062, BR-04. **HEAD / branch trước và sau:** `dc8be6d` / `main`; không commit/push. Mục này thay trạng thái chờ ở §18.1–§18.6; giữ các mục đó làm lịch sử xác minh. KT-06 vẫn PENDING_VERIFY; bốn file mã/test KT-06 và nội dung §16–§17 đối chiếu SHA-256 không đổi.

**Quyết định chủ dự án đã chốt trước code:**

- Chỉ số tháng M là số cuối phần điện của phiếu M+1. Ví dụ gửi ngày 29/10/2026 cho kỳ 2026-10, số OCR 150 và số xác nhận trước đó 120: sau khi Chủ trọ xác nhận, phiếu 2026-11 dùng sản lượng 30 theo thuật toán lập phiếu hiện có; không sửa service tiền/giá điện.
- Server chọn **kỳ cũ nhất** từ tháng bắt đầu hợp đồng đến tháng hiện tại theo Asia/Ho_Chi_Minh, chưa có chỉ số DINH_KY đã xác nhận và chưa có phiếu DINH_KY tháng M+1. Context chỉ trả một kỳ; kỳ muộn có nhãn/lý do. Không còn kỳ hợp lệ → `period:null`, `submissionWindowOpen:false`, UI báo “Chưa có kỳ nào cần gửi chỉ số”. Không có deadline cứng/cron mới.
- Phiếu thực tế chỉ có trạng thái `CHUA_THANH_TOAN`, `THANH_TOAN_MOT_PHAN`, `DA_THANH_TOAN`; **cả ba đều khóa**, bất kể `da_gui`, kể cả Nháp. Schema/API hiện không có trạng thái hủy phiếu hay cơ chế đánh dấu phiếu đã hủy: chưa có bản ghi hủy thực tế để loại khỏi điều kiện khóa. Giao dịch thanh toán bị hủy không đồng nghĩa phiếu bị hủy. Ngoại lệ “phiếu đã hủy không khóa” chỉ áp dụng khi có mô hình hủy phiếu được duyệt ở task riêng; không tự thêm trạng thái/DDL trong KT-07.
- Có thể thay ảnh cho bản `CHO_XAC_NHAN` qua preview mới, giữ cùng bản ghi; đã xác nhận → 409 `READING_ALREADY_CONFIRMED`. So số OCR với **bản xác nhận gần nhất theo chuỗi trước kỳ**, bao gồm baseline đầu hợp đồng khi phù hợp; không đòi dữ liệu đúng tháng liền trước khi thiếu nhiều kỳ.

**Source + test đã đọc:** service/controller/routes meter hiện hành, model `ChiSoDien`/`ThanhToan` và unique khóa nghiệp vụ, service lập phiếu, business date, upload/notification/audit, ownership, auth/middleware KT-01/02, tab/API client frontend, ma trận/manifest; SRS và kiểm kê §18.1–§18.6. Không dùng HANDOFF cũ để quyết định kỳ.

| FR | File sửa/thêm | Mô tả / bằng chứng | Trạng thái |
|---|---|---|---|
| FR-055…062 | `phong-tro-backend/src/services/meterReading.service.js` | Nhánh riêng tenant: chọn kỳ/khóa phiếu M+1; OCR bắt buộc, value chỉ từ token; bind actor–tenant–contract–room–period–value; kiểm lại baseline trong transaction; lock hợp đồng + unique hiện có chống race; audit/thông báo trong transaction | Tự động đạt; chờ trình duyệt |
| FR-055…062 | `phong-tro-backend/src/controllers/meterReading.controller.js`, `src/routes/meterReading.routes.js` | Role tenant rõ; whitelist payload; từ chối readingValue và scope client; bỏ body.roomId preview; missing/foreign tenant detail cùng 404 RESOURCE_NOT_FOUND | Tự động đạt |
| FR-055…062 | Mới `phong-tro-backend/tests/kt07-meter-submission.test.js`, `tests/kt07-meter-submission.integration.test.js` | Kỳ/chuỗi thiếu tháng, token, JWT, manual, OCR lỗi, snapshot, race/replay/thay ảnh/confirmed, hồi quy Chủ trọ | Unit 11/11; integration 1/1 |
| FR-055…062 | `phong-tro-backend/tests/authz-route-manifest.test.js`, `docs/AUTHZ_MATRIX.md` | Khóa ba route me chỉ KHACH_THUE, đồng bộ ma trận; không API mới | Manifest đạt |
| FR-055…062 | `phong-tro-frontend/src/modules/tenant/tenant-meter.tab.js`, mới `tenant-meter.model.mjs` cùng thư mục, mới `phong-tro-frontend/tests/kt07-meter-submission.test.mjs` | Context, ảnh JPEG/PNG, preview ảnh/OCR chỉ đọc, gửi token, tải lại/thử lại, chống gửi đôi, escape dữ liệu; API client/401 chung, không input số/deadline giả | 4/4; chờ trình duyệt |
| Tài liệu | `khachthue.md` | Quyết định, trạng thái, bằng chứng và checklist; giữ nguyên phần KT-06 | PENDING_VERIFY |

**Hợp đồng tenant / lỗi:** request submit hợp lệ chỉ có `period` (nếu có phải trùng server/token) và `uploadToken`, kèm Idempotency-Key; không nhận tenantId/roomId từ body/query/header. Có readingValue → 400 `TENANT_MANUAL_READING_FORBIDDEN`; thiếu token → 400 `OCR_UPLOAD_REQUIRED`; token OCR không RECOGNIZED → 400 `OCR_RECOGNITION_REQUIRED`. Khác kỳ server → 409 `TENANT_READING_PERIOD_MISMATCH`; tương lai/trước hợp đồng → 409 `TENANT_READING_PERIOD_INVALID`; phiếu khóa → 409 `READING_PERIOD_BILLED`. Token sai chữ ký/actor/tenant/hết hạn → 422; contract/room không khớp tài khoản → 404 RESOURCE_NOT_FOUND. Baseline nhỏ hơn → 422 READING_BELOW_PREVIOUS; xung đột duplicate/deadlock → 409 READING_SUBMISSION_CONFLICT. OCR fail không cấp token dùng được, không tạo ChiSoDien; UI báo liên hệ Chủ trọ. File upload tạm vẫn có thể tồn tại và được cleanup theo TTL, không tuyên bố không có artifact.

**Backend unit:** `node --env-file=.env.test.local scripts/run-test-suite.js unit`: **184 đạt / 197 tổng, 13 lỗi cũ, 0 skip**; trước KT-07 (gồm KT-06 chưa commit) 173/186. Đối chiếu tự động **đúng tên 13 lỗi** với log KT-06 và §9.3; không sửa assertion/baseline, lỗi chức năng `previousIncidentId` vẫn giữ. Unit KT-07 11/11, không phải 11 integration độc lập.

**Frontend:** `node --test --test-concurrency=1 tests/*.test.mjs`: **100 đạt, 0 lỗi, 1 skip**, trước 96 đạt/1 skip; KT-07 4/4. `npm run build` **PASS**, Vite 5.4.21, 90 modules. Test mới kiểm model/render XSS, chính sách ảnh, trạng thái OCR và guard trong source; chưa phải mô phỏng tương tác trình duyệt đầy đủ. `node --check` cho 9 file JS/MJS sửa/thêm **PASS**; `git diff --check` **PASS**.

**Integration:** trước mỗi lượt kiểm chỉ tên DB disposable bằng INFORMATION_SCHEMA, DB **chưa tồn tại**. Runner có guard chạy `node --env-file=.env.test.local scripts/run-test-suite.js integration kt07-meter-submission`, truyền qua môi trường lệnh (không sửa .env): TEST_DB_NAME/TEST_DB_ALLOWED_NAME=`ql_phong_tro_tmp_kt01_ci`, TEST_DB_HOST=`127.0.0.1`, TEST_DB_PORT=`3306`, TEST_DB_DISPOSABLE=`true`, TEST_KEEP_DATABASE=`false`, TEST_CHECK_SEED_INVARIANTS=`true`, thông tin xác thực lấy từ môi trường, OCR_BASE_URL=`http://127.0.0.1:18087`. Provider OCR **giả lập** do fixture mở; không gọi OCR thật. Kết quả cuối **1/1 đạt**, **28 nhóm bất biến đều 0 trước/sau**; xác nhận DB disposable đã được dọn sau mỗi lượt. Không truy vấn/ghi DB dev, `ql_phong_tro_test`, `phong_tro`, `phong_tro_copy_ci`; không seed/migrate riêng, không đổi schema/.env. Runner tự bootstrap fixture trên DB dùng một lần đã duyệt.

Integration có hai Chủ trọ và các khách cùng/khác chủ, chưa có hợp đồng; scope client bị từ chối; giả ảnh sai signature bị 415; OCR lỗi/MANUAL_REQUIRED không ghi; token sai contract/room/actor/value/period bị chặn; số nhỏ hơn baseline bị chặn; nhiều kỳ thiếu vẫn chọn cũ nhất. Hai submit song song cùng preview chỉ có **một** DINH_KY; replay không ghi thêm (snapshot); thay ảnh giữ ID; owner confirm xong gửi lại 409; context kế tiếp lấy baseline vừa xác nhận. Phiếu Nháp M+1 khóa cửa sổ. Owner vẫn dùng OCR-preview MANUAL_REQUIRED → nhập tay qua ocr-submit, lưu và xác nhận đúng giá trị; không sửa `submitForLandlord` (đã đối chiếu hàm với HEAD).

**Lỗi fixture phát hiện:** lần integration đầu ca hồi quy owner gọi route manual cũ vào tháng đã có baseline đầu hợp đồng, nhận nguyên văn **409 PENDING_READING_EXISTS** thay vì 201. Chỉ sửa fixture sang luồng UI Chủ trọ thật đang dùng: OCR-preview lỗi → manual fallback qua ocr-submit ở kỳ chưa có bản ghi; giữ assertion 201, DA_XAC_NHAN và giá trị đã gửi. Không sửa logic Chủ trọ hoặc nới assertion. Lượt cuối xanh. Log kiểm thử lưu tạm `kt07-unit.log`, `kt07-frontend.log`, `kt07-build.log`, `kt07-integration-final.log` trong thư mục TEMP, không commit log/bí mật.

**Phép thử phủ định:** tạm bỏ lần lượt (1) chặn readingValue, (2) so contract/room của token, (3) kiểm kỳ được server chọn, (4) where/check JWT tenant; mỗi lần chạy đúng unit mục tiêu **đỏ**, khôi phục byte nguồn gốc rồi chạy lại **xanh**. Mã sai không còn trong working tree. Đây là bốn probe guard cụ thể, không tuyên bố đã mutation mọi nhánh có thể có.

**Giới hạn / backlog:** kiểm trình duyệt, mobile và độ chính xác OCR thật **CHƯA CHẠY**, thuộc nghiệm thu người dùng; không báo đủ nghiệm thu UC-09 thực tế. Chưa chạy toàn bộ integration: fixture cũ `meter-reading.integration.test.js` vẫn theo acceptance tenant nhập tay/future period và cần cập nhật riêng khi được duyệt; không sửa file đó hoặc che lỗi bằng nới test. Guard đầy đủ cho list/detail/private-files/PATCH/DELETE/confirm của **Chủ trọ** vẫn là task bảo mật riêng **ưu tiên cao**, chưa làm. Mâu thuẫn SRS cho tenant sửa tay đã ghi §18.3, không sửa SRS. Không DDL, không quy tắc tiền mới, không KT-08. **KT-07 PENDING_VERIFY** đến khi người dùng kiểm trình duyệt.

### 18.8 Checklist trình duyệt KT-07 — người dùng thực hiện, CHƯA CHẠY

1. Khách có hợp đồng: chỉ thấy phòng của mình, kỳ cũ nhất còn hợp lệ/nhãn gửi muộn và baseline đúng; không có ô nhập số hoặc deadline giả.
2. Chọn ảnh JPEG/PNG hợp lệ, nhận dạng → xem ảnh/số OCR → gửi thành công, chờ Chủ trọ; thử ảnh sai loại/quá dung lượng.
3. DevTools gửi readingValue, tenantId/roomId hoặc token sửa phòng/kỳ/số: bị từ chối, không tạo bản ghi; khách A không đọc chỉ số của B (404).
4. OCR tắt/không đọc được: báo “Hiện chưa gửi được chỉ số, vui lòng liên hệ Chủ trọ”, không gửi được và không hiện nhập tay; lỗi mạng có thể thử lại.
5. Chưa có hợp đồng: thông báo lỗi thật; không cho gửi. Không còn kỳ hợp lệ: “Chưa có kỳ nào cần gửi chỉ số”.
6. Kỳ tương lai/trước hợp đồng/khác kỳ server hoặc đã có phiếu M+1 (kể cả Nháp) bị chặn. Nhiều kỳ thiếu chọn cũ nhất; số nhỏ hơn baseline bị chặn.
7. Click gửi đôi/gửi lặp không tạo hai bản ghi. Thay ảnh khi chờ xác nhận giữ bản ghi; Chủ trọ xác nhận xong, gửi lại bị 409.
8. Chủ trọ vẫn nhập tay dự phòng và xác nhận như trước; xem số của khách sau khi gửi. Phiên hết hiệu lực đi qua 401 chung.
9. Kiểm trên mobile (máy thật/DevTools, ghi rõ), chọn ảnh/các nút/thông báo và bố cục. Gửi kết quả đạt/lỗi/chưa kiểm, tên trình duyệt và trạng thái mobile để nghiệm thu; không tự đánh dấu DONE.

### 18.9 Sửa UI gửi chỉ số Khách thuê sau phản hồi nghiệm thu (29/10/2026)

**Task / FR / UC:** KT-07 / UC-09, FR-055…062, BR-04; lượt này chỉ frontend `/#/tenant/meter`. Người dùng báo giao diện trước chưa đạt; không coi kết quả tự động §18.7 là nghiệm thu UI. **HEAD / branch trước và sau:** `dc8be6d` / `main`. Đầu lượt có 15 đường dẫn thay đổi của KT-06/07 từ trước; không stage/commit/push/merge.

**Source + test đã đọc:** AGENTS.md, §2–§3/§6/§18, `operations/meter-readings.tab.js` và CSS của màn Chủ trọ; `rental-info.tab.js`, `rental-contract.model.mjs`, tab tài chính/mô hình hiển thị tenant (chỉ đọc); `view.js`, `tab-factory.js`, icons và styles design-system/ui2-shell/management; test KT-07 và harness KT-06 (chỉ đọc). Tab giữ shellPage và context.api hiện có; không tạo shell/API client hoặc hệ kiểu mới.

| File sửa trong lượt UI | Lý do / kết quả |
|---|---|
| `phong-tro-frontend/src/modules/tenant/tenant-meter.tab.js` | Tái dùng nguyên CSS meter của Chủ trọ qua import, không sửa CSS đó. Thẻ có padding, tiêu đề và khoảng cách; giới hạn chiều rộng, bố cục con theo breakpoint sẵn có. Nút cập nhật phụ + icon refresh + disabled/aria-busy. Chọn ảnh qua nút, ảnh hiện ngay trước OCR; quản lý các bước/loading/gửi thành công, cập nhật huy hiệu chờ xác nhận. Dọn object URL khi thay ảnh/lỗi ảnh/cập nhật/gửi xong/rời màn/401; gỡ event listener và chặn response muộn sau rời màn |
| `phong-tro-frontend/src/modules/tenant/tenant-meter.model.mjs` | Nhãn–giá trị bằng contract-detail-grid; meter-status có chữ rõ. Tách bốn bước chọn ảnh/xem trước và nhận dạng/kết quả chỉ đọc/gửi; nút primary/secondary, vùng meter-upload/meter-image theo Chủ trọ. Định dạng/dung lượng từ imagePolicy, không hard-code 10 MB; filename xuống dòng, dữ liệu động escape/textContent. Empty/error/chưa có hợp đồng/khóa đều có mô tả và thử lại/cập nhật thật |
| `phong-tro-frontend/tests/kt07-meter-submission.test.mjs` | Giữ 4 test trước, thêm 6 test markup và chạy tab thật với DOM/API transport tối thiểu: states, ảnh, policy, double click, retry, pending, revoke URL, response muộn/401; không input số, không localStorage/sessionStorage |
| `khachthue.md` | §6/§18.9 kết quả kiểm, mô tả trạng thái và checklist kiểm lại UI. Giữ nguyên §16–§17 KT-06 |

**Hiện trạng xác minh:** mã UI trước đã có object URL/ảnh preview nhưng khối hiển thị thô và khó nhận biết; lượt này làm vùng xem ảnh rõ ràng và dọn vòng đời đầy đủ. Chuỗi “Gửi chỉ số từ ảnh” trong source trước vốn đã đúng dấu, không tìm thấy literal “Gửi chi số”; đã kiểm và giữ đúng nhãn này. Rà lại “Chọn ảnh công tơ”, “Nhận dạng ảnh”, “Kết quả đọc từ ảnh”, “Cập nhật trạng thái”, “Chờ xác nhận”, “Đã xác nhận”, thông báo lỗi và thành công. Không tuyên bố đã sửa một lỗi chính tả không có trong source.

**Mô tả các trạng thái (chưa ảnh chụp):**

| Trạng thái | Hiển thị / hành vi |
|---|---|
| Đang tải / cập nhật | Thẻ thông báo tải; nút phụ có icon, nhãn Đang cập nhật, aria-busy và disabled |
| Chưa có hợp đồng khả dụng | Thẻ empty có tiêu đề, hướng dẫn liên hệ Chủ trọ và Thử lại; không form gửi |
| Chưa gửi | Thông tin căn/phòng/kỳ/chỉ số trước, badge Chưa gửi; vùng chọn ảnh với JPEG/PNG và maxBytes thực từ server |
| Đã chọn ảnh | Hiện ảnh ngay trước OCR, tên file bằng textContent, hướng dẫn bước tiếp theo; chưa cho gửi |
| Đang nhận dạng | Nút và live region báo đang đọc; khóa chọn ảnh/gửi/cập nhật để tránh gửi đôi |
| Nhận dạng thành công | Badge thành công, số trong output chỉ đọc, không ô sửa; cho gửi khi canSubmit do backend trả |
| OCR lỗi / không đọc được | Nhãn Chưa đọc được chỉ số, thông báo liên hệ Chủ trọ đúng quyết định; không nhập tay, không gửi; có thể chọn ảnh/nhận dạng lại |
| Đã gửi / chờ xác nhận | Badge Chờ xác nhận cập nhật sau response submit, thông báo thành công; dọn URL ảnh và token preview, cho chọn ảnh thay thế |
| Đã xác nhận / khóa | Nếu context trả current.status=DA_XAC_NHAN thì badge và lý do khóa, không khối gửi; không tự suy ra trạng thái server không trả |
| Không còn kỳ hợp lệ | Badge Chưa có kỳ cần gửi và thông báo rõ, chỉ cập nhật trạng thái; không tự tạo kỳ hay hạn |
| Lỗi mạng / 401 | Lỗi hiển thị an toàn và thử lại; lỗi OCR/gửi giữ khả năng retry phù hợp. 401 theo API client KT-01, dọn URL và không vẽ lại response sau khi phiên kết thúc |

**Kiểm thử trước/sau:**

- Frontend `node --test --test-concurrency=1 tests/*.test.mjs`: trước **100 đạt/1 skip**, sau **106 đạt/0 lỗi/1 skip**; riêng KT-07 **10/10**. DOM harness kiểm tương tác handler thật nhưng không thay thế kiểm bố cục trên browser/mobile.
- Backend `node --env-file=.env.test.local scripts/run-test-suite.js unit`: trước và sau **184/197 đạt, 13 lỗi cũ, 0 skip**; đối chiếu đủ tên 13 lỗi không đổi, giữ lỗi previousIncidentId và toàn bộ assertion baseline. Backend unit trả exit 1 do baseline, không ghi là toàn bộ xanh.
- `npm run build`: **PASS**, Vite 5.4.21, 90 modules. `node --check` ba file JS/MJS frontend sửa và `git diff --check`: **PASS**. Bộ quét innerHTML chạy cùng unit: 0 vi phạm.
- Phủ định XSS: tạm bỏ escapeHtml quanh OCR value trong renderer → test preview đỏ ERR_ASSERTION; khôi phục đúng byte rồi test xanh. Không giữ mã sai.
- Status trước/sau test/build không phát sinh đường dẫn khác hoặc xóa tracked file. Đối chiếu SHA-256 **407 file ngoài phạm vi** không đổi, gồm toàn bộ backend trong snapshot, owner meter tab/CSS, test.env.template và bốn file mã/test KT-06; §16–§17 KT-06 được giữ nguyên. Không thay backend/API/service/route/guard/kỳ/token/luồng Chủ trọ; không sửa .env.
- **Integration/invariants không chạy lại** vì chỉ sửa frontend; bằng chứng integration §18.7 là lịch sử trước lượt UI. Không mở kết nối DB hay gọi OCR thật, không seed/migrate/schema/.env, không commit/push. **Ảnh chụp, browser và mobile: CHƯA CHẠY**, chỉ cung cấp mô tả trên; không tự báo giao diện đã nghiệm thu.

**Checklist bổ sung để người dùng kiểm lại UI:**

1. Trên desktop và màn hẹp 320–390px: thẻ/tiêu đề/khoảng cách rõ, nhãn–giá trị không tràn; nút đủ lớn, bốn bước và ảnh dễ thấy, tên file dài xuống dòng.
2. Dùng bàn phím Tab/Enter: chọn ảnh bằng nút, focus nhìn thấy; nhãn control đúng, thông báo tải/lỗi/kết quả được đọc; không dùng màu làm tín hiệu duy nhất.
3. Kiểm chưa có hợp đồng, chưa gửi, không còn kỳ hợp lệ; không có input số/nhập tay, không deadline/kỳ giả.
4. Chọn ảnh hợp lệ: ảnh hiện ngay trước gửi; kiểm dòng JPEG/PNG/max dung lượng khớp imagePolicy thật (ví dụ 10 MB khi server trả 10485760). Thử ảnh sai loại/quá dung lượng và đổi sang ảnh khác.
5. Nhận dạng: trạng thái tải và nút disabled rõ, kết quả thành công chỉ đọc; OCR lỗi/không đọc được báo liên hệ Chủ trọ, có thể thử ảnh khác, không gửi số tự gõ.
6. Gửi/click đôi: loading, badge Chờ xác nhận và thông báo thành công; chọn ảnh mới thay ảnh đang chờ; xác nhận xong cập nhật trạng thái khóa theo context server.
7. Mất mạng khi tải/OCR/gửi rồi retry; hết phiên khi đang nhận dạng không vẽ kết quả muộn. Rời/quay lại màn, chọn nhiều ảnh không giữ object URL cũ; ảnh không lưu draft/localStorage.
8. Mở lại màn Chỉ số điện Chủ trọ và tab tài chính KT-06 để kiểm hồi quy hiển thị; báo tên trình duyệt, trạng thái mobile thật/DevTools/chưa và mục lỗi/chưa kiểm. **KT-07 vẫn PENDING_VERIFY**, không KT-08.

### 18.10 Chỉnh ảnh xem trước và đóng KT-06/KT-07 theo xác nhận người dùng (29/10/2026)

**Task / FR / UC:** KT-06 chore đối chiếu/cập nhật UC-12, UC-23 phần đọc, FR-081; KT-07 gửi chỉ số ảnh/OCR UC-09, FR-055…062. Lượt này không sửa backend/service/route/guard/kỳ/token/Chủ trọ, chỉ commit phần đã làm từ các lượt trước và chỉnh nhỏ frontend theo phần A. Không KT-08.

**HEAD / branch đầu lượt:** `dc8be6d` / `main`; status đúng 15 đường dẫn của hai nhóm KT-06/KT-07, không có file khác. File dùng chung **khachthue.md** chứa cả §16–§17 và §18, được commit toàn bộ trong nhóm docs theo yêu cầu, không tự tách hunk. Phần A thêm đúng một file `phong-tro-frontend/src/modules/tenant/tenant-meter.css`, đã báo trước; thuộc nhóm frontend KT-07.

**Nghiệm thu do người dùng thực hiện:** sau khi được hỏi kết quả thực tế, người dùng trả lời nguyên văn **“đạt KT06 và 07”**. Ghi nhận hai task đạt theo xác nhận này; **không tự quy thành 16/16 hoặc 18/18**, không gán tên trình duyệt hay trạng thái mobile chưa được cung cấp. Không có dòng lỗi/số liệu lệch cụ thể được báo trong phản hồi này. OCR thật **chưa có kết quả xác nhận**, giữ trong backlog kiểm chứng; tác nhân không gọi OCR thật. Thay đổi ảnh/modal của phần A thực hiện sau xác nhận trên, chỉ có bằng chứng tự động, **chưa được người dùng kiểm lại riêng trên trình duyệt**, không ghi là đã visual pass.

**Phần A / file thay đổi trong lượt:**

- `tenant-meter.css` mới: selector `.tenant-meter`/`.tenant-meter-lightbox` tách riêng, dùng token nền nhạt/bo góc/khoảng cách hiện có. Khung ảnh kéo giãn theo chiều cao khối thao tác, tối thiểu clamp theo viewport; nút ảnh phủ khung và img width/height 100%, object-fit contain, object-position center, bỏ max-height 235px từ style chung. Mobile vẫn theo thứ tự DOM, ảnh dưới thao tác và chiều cao clamp riêng. Tên file có khoảng cách, một dòng ellipsis, không tràn.
- `tenant-meter.model.mjs`: nút xem phóng to ảnh; tái dùng modal-overlay/modal-dialog/modal-header/modal-body/modal-close-btn, không tạo hệ modal/CSS token mới. Đóng bằng nút, nền hoặc Escape; giữ Tab trong modal một nút, trả focus về nút ảnh khi đóng. Không đưa URL/filename chưa escape vào innerHTML.
- `tenant-meter.tab.js`: import CSS riêng sau CSS meter dùng chung; title giữ tên file đầy đủ, mở modal bằng object URL hiện tại; đóng modal trước khi revoke/thay ảnh/cập nhật/gửi xong/rời màn/401. Không sửa payload/API hoặc lưu ảnh vào draft/localStorage.
- `tests/kt07-meter-submission.test.mjs`: thêm hai test khung contain/ellipsis/mobile và modal focus/Escape/cleanup, bổ sung assertion filename title. KT-07 frontend 12/12.
- `khachthue.md`: cập nhật §6/trạng thái và bằng chứng mục này; lịch sử PENDING_VERIFY ở §17/§18 trước đây giữ nguyên như diễn tiến, trạng thái cuối lấy §6/§18.10.

**Test trước commit:** backend `node --env-file=.env.test.local scripts/run-test-suite.js unit` **184/197 đạt, đúng tên 13 lỗi cũ, 0 skip**, exit 1 do baseline; frontend `node --test --test-concurrency=1 tests/*.test.mjs` **108 đạt, 0 lỗi, 1 skip**; `npm run build` **PASS** (91 modules); `node --check` ba file JS/MJS phần A và `git diff --check` **PASS**. So với trước phần A: unit không đổi, frontend tăng 106 → 108 đạt. Phủ định đổi contain sang cover → đúng test mới đỏ ERR_ASSERTION; khôi phục byte CSS rồi xanh. Đối chiếu SHA-256 407 file ngoài phần A không đổi, gồm backend/Chủ trọ và mã/test KT-06. Status không phát sinh file ngoài danh sách đã báo hoặc mất test.env.template.

**Integration / invariants:** không chạy lại vì không đổi backend và lượt này cấm DB; kết quả KT-06 1/1 và KT-07 1/1 cùng 28 nhóm bất biến 0 trước/sau ở §17.3/§18.7 là bằng chứng lịch sử. Không kết nối DB, không OCR thật, không seed/migrate/schema/.env. Test unit chỉ mock DB theo runner unit hiện hữu; log giả lập guard DROP/CREATE trong unit không phải thao tác trên server DB.

**Backlog giữ nguyên khi DONE:** gộp nợ sau thanh lý vào tổng chính chưa có quyết định mới (giữ tách riêng); bốn khác biệt có chủ ý /debt và billing-summary tại §17.4; thiếu snapshot đơn giá/sản lượng lịch sử; cờ cron qua_han/snapshot chốt không thay số dư; hoàn vượt cọc vs CHECK; cọc >0 vs ≥0; ngưỡng 30 ngày vs một tháng lịch; co-tenants list toàn hệ thống; đúng 13 lỗi Chủ trọ; bốn mục tách KT-02. **BẢO MẬT CHỦ TRỌ ƯU TIÊN CAO:** meter list/detail/private-files scope căn và kiểm sở hữu PATCH/DELETE/confirm vẫn chưa làm. Fixture meter cũ theo nhập tay chưa cập nhật/chưa chạy lại toàn integration; phiếu M+1 khóa chỉ số nhưng không có trạng thái hủy phiếu/đường gỡ khóa; OCR thật chưa xác nhận. Không tự thay quy tắc tiền hoặc xử lý các backlog này.

**Nhóm commit đã duyệt:** (1) hai test backend KT-06; (2) tab tài chính và test frontend KT-06; (3) backend KT-07 + test + authz-route-manifest và AUTHZ_MATRIX cùng commit; (4) frontend KT-07 gồm CSS phần A; (5) khachthue.md duy nhất cho hai task, sau đó một docs nhỏ ghi hash/xác minh cuối. Stage từng đường dẫn, kiểm cached stat trước mỗi commit; không push/merge.

**Kiểm trình duyệt bổ sung phần A:** ảnh dọc/ngang đều nằm trọn trong khung, không cắt số; mobile ảnh ở dưới và không tràn; tên dài có dấu …/title; bấm ảnh → modal, Escape/nút đóng, focus trở về ảnh; đổi ảnh/rời màn/hết phiên đóng modal và dọn URL. Đây là danh sách kiểm lại, không phải kết quả đã chạy. Hai task được đóng theo xác nhận người dùng; không tự triển khai KT-08.

**Sau commit docs `4d8e3f9`:** chạy lại backend unit **184/197, đúng tên 13 lỗi cũ, 0 skip**; frontend **108 đạt/0 lỗi/1 skip**; build **PASS**, 91 modules. Status trước/sau các lệnh đều sạch; hash các file bảo vệ không đổi. Không có test mới đỏ. Năm commit lần lượt `8384d9c`, `e565af5`, `e197d77`, `1dde125`, `4d8e3f9`; cập nhật cột Commit §6 bằng commit docs nhỏ này. HEAD cuối là commit docs ghi hash (xem git log), nhánh vẫn main; không push/merge/DB/OCR thật. Dừng chờ lệnh KT-08.

## 19. KT-08 Bước 1 — Kiểm kê phần còn lại sau KT-07 (29/10/2026)

**Task / FR / UC:** KT-08 chỉ xác minh/lập kế hoạch; UC-09/UC-10, FR-055…070, BR-04/11, SEC-09/NFR-019. KT-00…07 giữ DONE; không KT-09. **HEAD / branch trước và sau:** `0adf2d8` / `main`. `git status --short` đầu lượt sạch; 5 log gần nhất: `0adf2d8`, `4d8e3f9`, `1dde125`, `e197d77`, `e565af5`. Chỉ sửa khachthue.md, không commit/push.

**Source + test đã đọc:** AGENTS.md, §2/§3/§6/§18, SRS UC-09/10/FR-055…070/BR-04/SEC-09; app.js, meterReading.routes.js, controller/service meter; config/roleAccess và authorize; ownership.service/propertyAccess.service; models/schema.js/index.js/AuditLog.js, data2.md và migration 004/khóa meter hiện có; auditLog/paymentLifecycle (cách lưu chống trùng hiện có); frontend operations/meter-readings.tab.js, tenant-meter.tab.js/model/CSS, core/api.js; KT-07 unit/integration/frontend, meter-reading.integration.test.js, meter-reading-types và frontend-f5g3-meter test; docs/OCR_SETUP.md. Chỉ đọc tệp, không require module/runtime vì routes có mkdir khi import.

### 19.1 Đối chiếu KT-08 với KT-07

Mô tả KT-08 tại HEAD này **đã ghi không chỉnh số tay** (không còn nguyên văn fallback tenant nhập tay như tài liệu cũ); vấn đề còn lại là trùng phạm vi và chưa tách các bảo đảm thật. SRS FR-060/UC09-AC4 và fixture meter cũ vẫn cho sửa tay, nhưng quyết định chủ dự án 29/10/2026 thay phần đó. Không đổi SRS hoặc hỏi lại quyền nhập tay đã bị loại.

| Gạch đầu dòng KT-08 trước kiểm kê | KT-07 đã có / bằng chứng source-test | Phần thực sự còn lại |
|---|---|---|
| Multipart preview, ảnh và số OCR cho khách kiểm | service tenantPreview; tab/model tenant-meter; kt07-meter-submission.test.mjs kiểm 4 bước, output chỉ đọc, preview/modal | Không dựng lại; chưa có trường độ tin cậy OCR trong response, không bịa confidence |
| Submit uploadToken + Idempotency-Key | controller.submit yêu cầu header; service.submit xác minh chữ ký, actor/tenant/contract/room/period/value, ghi CHO_XAC_NHAN; KT-07 unit/integration | Header chưa được truyền xuống service/lưu, cần hợp đồng key–nội dung thật (§19.2) |
| Ảnh sai, OCR timeout/fail, số nhỏ hơn trước | MIME/dung lượng ở routes; magic bytes JPEG/PNG + OCR ở tenantPreview; submit so số ký với baseline; KT-07 test có fake image/OCR lỗi/below | Magic signature không phải kiểm giải mã/chất lượng ảnh đầy đủ; cần ca ảnh hỏng có signature đúng, timeout thật giả lập; OCR model thật chưa được xác nhận |
| Token giả/sai người/kỳ/hợp đồng | verifyUploadToken + submit; kt07-meter-submission.test.js và integration | Hết hạn/replay sau thay ảnh/xác nhận/restart chưa có bảo đảm theo key; token chưa dùng một lần |
| Double click/concurrent/duplicate | Frontend busy; khóa hàng hợp đồng + unique nghiệp vụ; integration hai submit chỉ một DINH_KY, replay snapshot và thay ảnh giữ ID | Unique phòng/kỳ không ràng key; token ảnh cũ có thể ghi đè ảnh mới khi còn chờ |
| Ảnh riêng tư và xem lại | DTO evidenceImage.downloadUrl; private-files auth + canRead; UI chỉ preview File vừa chọn | Owner bypass scope; tenant từng có hợp đồng ở phòng có thể đọc ảnh của khách khác; cleanup có thể xóa ảnh đã lưu; cả UI chưa mở ảnh lịch sử server |
| OCR sai → khách sửa tay / OCR fail → nhập tay | **Không còn áp dụng**; KT-07 reject readingValue và MANUAL_REQUIRED không có token dùng được | Không triển khai lại fallback, kể cả trong fixture sửa acceptance; chỉ Chủ trọ còn nhập tay |
| Hồi quy Chủ trọ | KT-07 integration đã kiểm confirm và OCR lỗi → owner manual fallback | Chưa là kiểm bảo mật hai Chủ trọ; cần test cross-owner từng route và ảnh sau TTL |

### 19.2 Idempotency — hành vi hiện có và đề xuất không DDL

`meterReading.controller.js:23–27` header() chỉ kiểm giá trị truthy. submit/landlordSubmit/manual/confirm gọi header nhưng **không truyền key vào service**; không validate độ dài/định dạng, không lưu fingerprint/payload/response, không khóa theo key. If-Match ở PATCH/confirm cũng chỉ yêu cầu có header, chưa so version; DTO không trả version. Frontend tenant tạo randomUUID mỗi lần click gửi, không giữ key cho lần retry cùng thao tác.

| Tình huống | Hành vi source hiện tại (giả sử token hợp lệ, kỳ còn mở) |
|---|---|
| Cùng key, cùng token/nội dung, đang chờ | Thường trả hàng hiện có, 201; nhờ so đường ảnh + số, **không phải** đọc lại key hay response đã lưu |
| Cùng key, khác preview/nội dung | Có thể cập nhật hàng đang chờ bằng ảnh/số mới; không có IDEMPOTENCY_CONFLICT theo key |
| Hai key cùng token/phòng/kỳ | Key bị bỏ qua; lock hợp đồng + unique giữ một hàng; cùng ảnh/số replay hàng, ảnh khác có thể thay thế |
| Cùng key sau xác nhận / phiếu khóa | tenantSelection trả 409 READING_ALREADY_CONFIRMED/READING_PERIOD_BILLED trước nhánh replay, không trả response gốc |
| Cùng key nhưng token hết hạn/ảnh mất | 422 UPLOAD_TOKEN_EXPIRED trước khi xét replay, dù yêu cầu trước đã ghi thành công |
| Replay preview A sau khi đã thay bằng preview B | A còn hạn/kỳ đang chờ thì có thể đổi lại ảnh/số A, không có consumed nonce/version để từ chối stale replay |
| Hai request trùng song song | KT-07 bảo vệ một hàng, có thể 201 hoặc 409 rõ; không chứng minh same-key same-response bền vững |

Schema thật: `ChiSoDien` chỉ có room/year/month/loaiChiSo/khoaNghiepVu, số/đơn giá/ảnh/trạng thái/người ghi/xác nhận/xóa; không có contractId, upload nonce hay Idempotency-Key. Unique `uq_ChiSoDien_nghiepVu(maPhong,loaiChiSo,khoaNghiepVu)` ở data2.md và hook index.js; DINH_KY:YYYY-MM. Không thay khoaNghiepVu bằng request key vì sẽ phá nghĩa một bản ghi phòng/kỳ. Không có model IdempotencyKey/MeterUpload đăng ký trong models hiện hành; không khôi phục model nháp theo tên tài liệu cũ.

**Đề xuất để duyệt, chưa chọn kiến trúc:** không DDL cho mức idempotency giới hạn có thể dùng **audit_log hiện có** làm sổ yêu cầu: actor + action + correlation_id (key đã validate) và after_json chứa payload chuẩn hóa không bí mật/ID kết quả/whitelist response; khóa hàng TaiKhoan của actor trong transaction để tuần tự cùng key ngay cả khác hợp đồng, kiểm key trước mọi ghi và lưu vào đúng một audit của thao tác. AuditLog có correlation_id varchar(100)/JSON nhưng không unique theo key; cần khóa chung nhất quán, không chỉ đọc-rồi-insert hoặc dùng Map trong RAM. Không lưu raw token/password/hash/bí mật, không ghi path upload vào response/log; thiết kế nội dung chuẩn hóa/định danh preview không phải credential phải được duyệt. Scan audit không index có rủi ro hiệu năng, retention/xóa audit ảnh hưởng replay; không coi đó là ledger vô hạn. Không tự sửa audit helper/model hoặc thêm index.

Hợp đồng gợi ý: same actor/action/key + payload giống → replay kết quả đã lưu, không ghi/audit/notify lần hai; khác payload → 409 IDEMPOTENCY_CONFLICT; key mới + ảnh mới mới là thay ảnh hợp lệ. Cần chốt replay trả snapshot gốc hay current DTO, còn được replay sau hết token/xác nhận/thay hợp đồng bao lâu. Không cho token hết hạn tạo ghi mới; replay phải vẫn xác thực JWT và quyền đọc dữ liệu. Nếu không chấp nhận audit làm sổ hoặc cần ledger/unique/retention chuyên biệt, **dừng trình DDL riêng trước code**, không hứa strict persistent idempotency bằng schema hiện tại. Không dùng ThongBao làm ledger, không thêm audit trùng chỉ để chống retry.

### 19.3 UploadToken và vòng đời ảnh

- service.js:12–38: HMAC-SHA256, encoded payload base64url **không mã hóa**; secret từ UPLOAD_TOKEN_SECRET hoặc JWT_SECRET. TTL 15 phút; verify timingSafeEqual, actor/tenant/period, expiry và path nằm trong uploadDir. Tenant submit còn ràng contract/room, chỉ RECOGNIZED, digits/safe integer, file tồn tại, kỳ/baseline thật trong transaction. Không đưa token vào log/DOM/localStorage. Không có jti/consumed record; expiry hiện gom lỗi thành 422 UPLOAD_TOKEN_EXPIRED, không phân biệt sai chữ ký/actor.
- Tenant preview chỉ ký khi RECOGNIZED, MANUAL_REQUIRED trả uploadToken:null/canSubmit:false và lời nhắc liên hệ Chủ trọ. Owner createPreview vẫn ký cả MANUAL_REQUIRED để owner nhập tay; **đây là khác biệt có chủ ý**, không cấm owner fallback. Token owner không có contractId và submitForLandlord chưa kiểm scope căn.
- TTL kiểm trước transaction; nếu hết hạn trước gửi mới → 422; không có refresh token ảnh. Token tenant cũ sau thay ảnh còn dùng lại được như §19.2. Hết hạn không tự xóa file bằng cron; không có cơ chế thu hồi token server. Phiên JWT mất hiệu lực vẫn bị middleware KT-02/01 chặn trước controller.
- **Rủi ro mất minh chứng:** `cleanupExpiredUploads` service.js:40–47 quét mọi file trong uploads/meter, xóa theo mtime >15 phút; không đọc tham chiếu ChiSoDien. `submit()` lưu chính filePath preview vào anh_cong_to_url, không promote/move sang vùng bền vững. Owner createPreview:182 gọi cleanup sau OCR, trước ký token mới; tenantPreview không gọi cleanup. Vì vậy một preview của Chủ trọ sau TTL có thể xóa ảnh đã gửi/đã xác nhận; DB còn đường dẫn nhưng private-files trả FILE_NOT_FOUND. Đây là **kết luận tĩnh**, không chạy thử/xóa file trong lượt này.
- Ngược lại, không có owner preview thì ảnh orphan có thể tồn tại vô hạn; ảnh thay thế/OCR lỗi/guard scope bị từ chối sau upload không được thu gom ngay. Multer ghi trước controller tenantInput; configuredFileLimit có unlink khi quá cấu hình, nhưng lỗi scope/magic bytes/OCR không mặc định xóa. Cần tách staging khỏi evidence và dọn orphan theo reference/lock, bảo vệ race submit–cleanup, quy định giữ ảnh; không xóa evidence theo TTL token. Không cần đổi schema chỉ để tách thư mục và lưu path trong cột hiện có, nhưng transaction DB và filesystem không tự nguyên tử: cần rollback/compensation và test lỗi giữa chừng.

### 19.4 Ảnh riêng tư và lỗ hổng đọc theo phòng

File lưu local `path.resolve(UPLOAD_DIR || './uploads','meter')`, tên ngẫu nhiên Multer; đường dẫn đầy đủ ở ChiSoDien. DTO chỉ trả `/api/v1/private-files/{readingId}`. app.js mount routes tại /api/v1; router.use(authMiddleware) trước mọi route meter. **Không thấy express.static cho uploads** trong app/server/routes đã đọc. URL không phải public theo Express source: chưa JWT hợp lệ bị middleware chặn; UUID ngẫu nhiên không thay quyền kiểm tra. Chưa kiểm alias Apache/XAMPP/reverse proxy cấu hình máy thật, không tuyên bố filesystem không thể bị public ở mọi deployment.

| Người xem / đường đọc | Kiểm hiện tại / khoảng trống |
|---|---|
| Chủ trọ → private-files/detail | canRead return ngay khi CHU_TRO, không assertOwned; có ID đọc được ảnh/chỉ số B. Missing meter 404 READING_NOT_FOUND, ảnh mất 404 FILE_NOT_FOUND; foreign tồn tại không thành opaque 404 |
| Tenant A → ảnh B ở phòng chưa từng thuê | canRead tìm HopDong(room,tenant A), không có → 404 RESOURCE_NOT_FOUND; detail missing đã normalize cùng mã (§18) |
| Tenant A từng thuê phòng P, B thuê P sau đó | canRead chỉ cần **bất kỳ** hợp đồng của A ở P, không status/thời gian/người gửi; list cũng lấy mọi phòng từ mọi hợp đồng. A có thể đọc chỉ số/ảnh B ở P và khách mới có thể thấy lịch sử ảnh khách cũ. Cùng/khác Chủ trọ không tự giải quyết khi phòng tái sử dụng |
| Context me current | tenantSelection gắn contract JWT nhưng current là hàng DINH_KY theo room/month, chưa gắn người gửi/contract vào row; cần test đổi khách trong cùng tháng, không tự cho current.evidenceImage thuộc người đang thuê |
| Bản ghi đã soft-delete | findReading không lọc da_xoa; detail/private-files có thể còn trả; list lọc da_xoa=false. Chính sách ảnh soft-delete cần chốt |
| Tenant xem lại ảnh của mình | API có downloadUrl trong context/current/list/detail; UI KT-07 chỉ xem File vừa chọn bằng object URL, không gọi getBlob cho evidenceImage sau reload. Không dùng img.src trực tiếp vào API cần Bearer; tái dùng core/api.js:getBlob, rồi tạo/revoke object URL. Không đưa JWT lên query |
| UI Chủ trọ xem ảnh/xác nhận | operations/meter-readings.tab.js:60 updateImage chỉ ảnh vừa chọn; history chỉ số/trạng thái/nút Xác nhận, không mở evidenceImage/private-files hoặc detail trước xác nhận. Có endpoint ảnh không đồng nghĩa đã có UI duyệt ảnh đã gửi |

ownership.service.js có mapper meterReading → room → building, assertOwned CHU_TRO và getOwnedBuildingIds dùng được; propertyAccess.assertLandlordOwnsRoom tái dùng cho room. **Mapper tenant hiện cũng chỉ kiểm hợp đồng active ở phòng**, không chứng minh ảnh thuộc đúng người/kỳ, nên không thay canRead bằng helper này rồi coi đã vá hết. ChiSoDien không lưu maHopDong; đối với ảnh do tenant tự gửi có nguoiGhiNhanId để giới hạn đúng tài khoản; ảnh legacy/owner gửi cần quy tắc cho phép riêng hoặc deny mặc định nếu không chứng minh được. Không tự cho người mới quyền xem ảnh người cũ chỉ vì cùng phòng.

### 19.5 Bảng route Chủ trọ — kiểm tĩnh quyền, chưa khai thác động

Mọi path dưới đây có tiền tố **/api/v1**, JWT trước route. dienNuoc.read/write hiện cho cả CHU_TRO/KHACH_THUE qua roleAccess; thao tác ghi owner được controller.landlord() chặn tenant bằng 403 (không phải ownership). Endpoint private-files không có authorize riêng, dựa vào auth + canRead. Mức độ dưới đây là đánh giá tác động từ source, không phải kết quả test động/CVSS.

| Method / path | Điểm source và scope hiện tại | A dùng tài nguyên B / thiếu ID | Mức độ |
|---|---|---|---|
| GET /meter-readings | controller.list: where da_xoa; buildingId client chỉ filter, không đối chiếu getOwnedBuildingIds khi owner | Không filter thì toàn hệ thống; filter căn B vẫn đọc/count được, thường 200; không có guard 404 cho filter B | Cao: dữ liệu và ID/URL ảnh |
| GET /meter-readings/:readingId | detail → findReading → canRead return cho owner | B tồn tại trả 200; missing 404 READING_NOT_FOUND, không đồng nhất | Cao |
| GET /private-files/:id | privateFile → findReading → canRead → sendFile(path.resolve) | B có ảnh trả file; missing/ảnh mất 404 như §19.4 | Cao: ảnh riêng tư; chưa kiểm containment/loại file từ DB khi sendFile |
| PATCH /meter-readings/:readingId | controller.update: landlord, If-Match có mặt, reason, trạng thái chờ/baseline; tx update/audit, không assertOwned | Có thể sửa số pending của B khi hợp lệ; missing READING_NOT_FOUND. Trạng thái được đọc trước lock, chưa recheck sau lock | Rất cao: số có thể được xác nhận/tính điện |
| DELETE /meter-readings/:readingId | controller.remove: landlord, reason; lock row rồi soft-delete pending, không assertOwned | B pending có thể bị xóa; confirmed 409; missing READING_NOT_FOUND | Cao: phá luồng ghi chỉ số |
| POST /meter-readings/:readingId/confirmations | controller.confirm: landlord, hai header chỉ có mặt; lock row, không ownership/không check da_xoa | Có thể xác nhận B, confirmed trả lại row; missing READING_NOT_FOUND. Có thể xác nhận row soft-deleted | Rất cao: hợp thức hóa số B; phiếu M+1 có thể sử dụng số đã xác nhận |
| POST /meter-readings/ocr-previews | landlordPreview → createPreview(null,...body.roomId), không guard room ownership | A có thể preview cho phòng B nếu baseline có; invalid period/baseline có thể lỗi 400/422, không opaque 404. Còn gọi cleanup chung | Cao: cấp token để ghi B, rủi ro cleanup ảnh |
| POST /meter-readings/ocr-submit | submitForLandlord xác minh token actor/period nhưng không kiểm A sở hữu room; lấy active contract ở room | A tự xin token phòng B rồi ghi/xác nhận B nếu điều kiện khác hợp lệ; không phải giả chữ ký. Missing active contract 404 ACTIVE_CONTRACT_NOT_FOUND | Rất cao: ghi số/đơn giá lấy hợp đồng B, ảnh hưởng nguồn tiền điện |
| POST /meter-readings/manual | controller.manual lấy body.tenantId → tenantContract, không ownership; key chỉ có mặt | A chọn tenant B có active room rồi tạo số DA_XAC_NHAN khi kỳ chưa có; missing contract ACTIVE_CONTRACT_NOT_FOUND; cùng tháng đã có row 409 | Rất cao; tenant có nhiều hợp đồng có thể chọn nhầm phòng chủ khác |
| POST /meter-readings/:readingId/correction-requests | controller.correction landlord rồi 409 SCHEMA_DOES_NOT_SUPPORT_CORRECTION_FLAG, không đọc ID | Không thực sự ghi flag/yêu cầu chụp lại; không nên biến thành feature mới trong vá scope | Giới hạn schema đã biết |

Đề xuất KT-08A: kiểm scope trước tiết lộ trạng thái và trước OCR/cleanup/ghi; list luôn giao tập căn sở hữu với filter, filter foreign/missing cùng 404; detail/mutations lấy row đúng scope/da_xoa theo quyết định và check lại trong transaction. POST nhận room/tenant hợp lệ chỉ sau chứng minh căn chủ sở hữu; lỗi opaque 404, sai role 403, giữ response thành công/đơn giá/kỳ hợp lệ của Chủ trọ. Không sửa công thức tiền hoặc tự mở correction request cần cột mới. If-Match/stale confirm/update race là khoảng trống phải chốt phạm vi, không âm thầm thêm version DDL.

### 19.6 Đề xuất tách task và thứ tự

1. **KT-08A — scope meter Chủ trọ, ưu tiên cao:** đóng đường đọc/ghi chéo căn trước, kể cả owner OCR preview/submit/manual ngoài list/detail/mutations. Giữ luồng owner hợp lệ và tenant không nhập tay. Không API mới/DDL dự kiến. Chốt có bao gồm recheck trạng thái dưới lock/row soft-delete và UI đọc ảnh trước confirm hay chỉ guard; chưa tự mở phạm vi.
2. **KT-08B — ảnh riêng tư, idempotency và replay:** làm bảo toàn ảnh đã tham chiếu/cleanup race **trước** mở nút xem lại ảnh; scope tenant theo người/hợp đồng khi phòng tái sử dụng; sau đó key–payload/replay đã chốt và UI getBlob/giữ key cùng thao tác. Nếu cần chia tiếp thì B1 ảnh/scope/cleanup, B2 idempotency; không triển khai nhiều thay đổi tiền hay OCR mới. Cleanup mất minh chứng là ưu tiên cao, không hoãn vô hạn chờ UI.

KT-08A/08B là đề xuất phân rã của KT-08, **chưa là task đã duyệt hoặc đang triển khai**. Không làm KT-09. Giữ nguồn kỳ cũ nhất hợp lệ/khóa phiếu M+1/giá hợp đồng/cách lập phiếu hiện hành. Không thêm ngày deadline, không mở nhập tay tenant.

### 19.7 File dự kiến và test khi được duyệt

| Task | File dự kiến sửa/thêm (chưa sửa) | Test / rủi ro |
|---|---|---|
| 08A guard | backend src/controllers/meterReading.controller.js, src/services/meterReading.service.js, src/routes/meterReading.routes.js; tái dùng ownership.service/propertyAccess hiện có, chỉ sửa helper nếu guard yêu cầu cụ thể | Từng route GET/list/filter/detail/file/PATCH/DELETE/confirm/owner preview/submit/manual: A không đọc/ghi B, missing/foreign cùng mã/cấu trúc 404, tenant ghi owner 403; snapshot toàn DB trước/sau từ chối; không file/OCR/cleanup trước guard. Không đổi price/period hoặc owner success DTO |
| 08A bằng chứng | mới tests/kt08a-meter-ownership.test.js và .integration.test.js; tests/authz-route-manifest.test.js + docs/AUTHZ_MATRIX.md cùng nhóm nếu khai báo guard/route đổi; khachthue.md | Hai chủ/hai khách, tenant có hợp đồng ở hai chủ, same owner happy path manual/OCR fallback/confirm, filter empty và pagination count; race update-confirm/soft-delete nếu duyệt. Bỏ từng guard cho đúng test đỏ → khôi phục xanh |
| 08B backend | src/services/meterReading.service.js, src/controllers/meterReading.controller.js, src/routes/meterReading.routes.js; mới service nhỏ tenant-meter idempotency/file lifecycle nếu cần (báo tên chính xác trước code); auditLog.service/AuditLog chỉ đọc tái dùng, chưa duyệt thay model; ownership helper chỉ nếu chứng minh thiếu predicate | Same key same/different content, key actor/action scope, hai key/cùng phòng/kỳ; stale token A sau B; expiry boundary/malformed/tamper/restart; confirmed/deleted/billed trước/sau replay; rollback và số audit/notification không tăng; không token/path nội bộ trong log/response. Không DDL nếu dùng được cấu trúc đã duyệt, còn thiếu thì dừng đề xuất |
| 08B ảnh/frontend | tenant-meter.tab.js, tenant-meter.model.mjs (CSS riêng chỉ khi UI cần); core/api.js:getBlob tái dùng không dự kiến sửa; owner meter tab chỉ nếu duyệt bổ sung xem ảnh trước confirm | Tenant ảnh của mình sau reload/pending/confirmed; khách khác ở cùng/khác phòng và trước/sau tái sử dụng phòng cùng tháng; missing/foreign opaque 404; signed staging token không thành URL public; path traversal từ DB, content type/nosniff theo phương án duyệt, file mất, 401/getBlob, XSS/revoke URL/mobile |
| 08B test | mới tests/kt08b-meter-evidence.test.js, .integration.test.js; frontend tests/kt08b-meter-evidence.test.mjs; điều chỉnh acceptance tenant trong tests/meter-reading.integration.test.js, giữ hồi quy owner; khachthue.md | Fake clock qua TTL15p: ảnh đã tham chiếu không bị cleanup bởi owner preview, orphan được dọn theo policy; submit song song cleanup không mất minh chứng; replace ảnh/rollback giữa DB–FS. JPEG/PNG hỏng có magic hợp lệ, quá size, OCR timeout giả lập; không gọi OCR thật. Bỏ key binding/scope/reference protection → đúng test đỏ, khôi phục xanh |

Không dự kiến schema/migration/.env hoặc sửa service tính tiền. Lượt triển khai sau mới báo danh sách file chính xác, baseline và lệnh; integration chỉ qua runner guard trên DB disposable được duyệt, phải chưa tồn tại trước và dọn sau, không DB khác. Không coi integration KT-07 đủ chứng minh các lỗ hổng mới đã vá. Unit cũ 13 lỗi vẫn giữ tên, không nới assertion.

### 19.8 Quyết định cần chủ dự án duyệt và điểm dừng

- Duyệt thứ tự **08A trước, 08B sau**, hoặc tách 08B1 bảo toàn/scope ảnh ưu tiên cao rồi 08B2 idempotency. Có bao gồm owner OCR preview/submit/manual vào 08A và UI xem minh chứng trước confirm không? Khuyến nghị guard đủ mọi đường, UI là lựa chọn tách riêng.
- Tenant được xem **chỉ ảnh do chính tài khoản gửi** hay cả ảnh owner/legacy thuộc thời gian hợp đồng? Với phòng đổi khách trong cùng tháng/hợp đồng lịch sử đã kết thúc, không có FK contract trên ChiSoDien để chứng minh tuyệt đối. Khuyến nghị fail closed khi không chứng minh được, không cho cùng phòng đồng nghĩa cùng quyền ảnh. Nếu cần quan hệ lưu bền contract/reading mới, trình DDL riêng, chưa tự thêm.
- Có chấp nhận audit_log hiện có làm sổ key có giới hạn/khóa actor/retention rõ, hay yêu cầu ledger chuyên biệt? Chốt payload chuẩn hóa, phạm vi key, thời gian replay, response snapshot hay current, replay sau token hết hạn/confirmed và stale preview. Không tự ghi raw token hoặc bí mật vào audit, không né scrub helper bằng đổi tên khóa.
- Chốt thời gian giữ ảnh minh chứng đã gửi/confirmed/soft-deleted và thời gian giữ staging/orphan; TTL15p là hạn token, **không phải** thời gian được phép xóa minh chứng. Có chặn đọc ảnh soft-deleted ở tenant/owner không? Chưa tự đưa cleanup cron/xóa ảnh theo một hạn mới.
- Chốt recheck trạng thái trong transaction/If-Match thực ở 08A hay task sau; không tự thêm version column. Sửa ownership không được thay giá/kỳ/cách tính tiền; correction request hiện 409 vì không có field, muốn triển khai cần duyệt riêng.
- SRS vẫn lệch quyết định tenant sửa tay; không mở lại quyền này. OCR service response hiện không có confidence hoặc chứng minh chất lượng/độ chính xác; OCR thật và deployment không public uploads chưa xác nhận, không tự báo đạt. Quyết định tiền/kỳ đã duyệt §18 giữ nguyên, không phát hiện nhu cầu đổi công thức để vá các guard trên.

**Báo cáo theo §6:** đã đọc source/test, lập bảng và cập nhật duy nhất khachthue.md; unit/frontend/integration/build/node-check/invariants/mutation/browser **CHƯA CHẠY theo yêu cầu**. Không DB/OCR, không seed/migrate/DDL/.env, không sửa mã/test hay luồng Chủ trọ, không commit/push. Baseline lịch sử sau đóng KT-06/07 là backend 184/197 đúng 13 lỗi cũ, frontend 108 đạt/1 skip, build PASS (§18.10), **không phải lần chạy mới**. KT-08 vẫn TODO — Bước 1 hoàn tất, chờ duyệt phạm vi/thứ tự/quyết định trên; dừng trước code, không KT-09.

### 19.9 KT-08A — bảo mật meter Chủ trọ và guard ảnh tham chiếu (29/10/2026)

**Cập nhật hiện hành tại §19.9.5:** người dùng xác nhận bốn file mất chỉ là ảnh thử, không quan trọng; đóng tồn đọng khôi phục, không cần SELECT đối chiếu. Các mô tả “chưa khôi phục/cần người dùng xử lý” bên dưới là lịch sử trước xác nhận, không còn là việc phải làm. Không tuyên bố file đã được khôi phục.

**Task / FR / UC:** chỉ KT-08A / UC-09/UC-10, FR-055…070, BR-04/11, SEC-09. **HEAD / branch trước và sau:** `0adf2d8` / `main`. Đầu lượt chỉ khachthue.md đang sửa từ Bước 1; giữ các kết quả đó và bổ sung mục này. Không commit/push/merge. Không KT-08B hoặc KT-09.

**Sự cố do tác nhân trong unit — chưa khôi phục:** unit runner dùng `--experimental-test-isolation=none`, chia sẻ require.cache giữa các file. Bản đầu `kt08a-meter-ownership.test.js` đặt UPLOAD_DIR tạm nhưng service đã được nạp trước đó và giữ hằng uploadDir trỏ **phong-tro-backend/uploads/meter thật**. Ca cleanup mock danh sách tham chiếu của thư mục tạm rồi gọi cleanup filesystem thật; test ghi nhận `4 !== 1` (removed=4), thư mục upload thật sau đó rỗng. **4 file quá hạn trong thư mục thật đã bị xóa ngoài ý muốn**; không có snapshot tên/nội dung ignored uploads trước lệnh nên chưa xác định từng file, nguồn gốc người dùng/test, hoặc khôi phục được. Không suy từ tracked Git sạch/hash hay bất biến DB rằng không mất ảnh. Tác nhân đã thông báo sự cố cho người dùng ngay sau khi xác định. Không truy vấn DB dev để suy đường ảnh, không tự tạo ảnh thay thế hoặc sửa đường dẫn DB để che mất dữ liệu.

Nguyên nhân là **fixture/unit không cô lập filesystem**, không phải lỗi nghiệp vụ cũ hoặc do integration runner. Đã sửa unit cleanup mock đầy đủ existsSync/readdirSync/statSync/unlinkSync; tính path tham chiếu theo module thực, không giả định đổi env sẽ đổi module cache; restore UPLOAD_DIR ngay sau import. Phép thử phủ định cleanup sau sửa cũng chỉ thao tác mock, không xóa file thật. Mọi integration dùng uploadDir OS do runner tạo. Việc khôi phục 4 file vẫn tồn đọng; không báo đã giải quyết sự cố chỉ vì test sau xanh.

**Bốn quyết định chủ dự án đã chốt, thay đề xuất chưa duyệt tại §19.8:** (1) thứ tự **08A → 08B**; (2) quyền xem ảnh Khách thuê theo **thời hạn hợp đồng**, không triển khai trong 08A; (3) **giữ vĩnh viễn ảnh đã tham chiếu**, không replay sau token hết hạn/xác nhận/thay ảnh — chỉ guard chống xóa ảnh tham chiếu được kéo vào 08A, phần token/replay để 08B; (4) **không dùng audit_log làm sổ idempotency**; nếu cần ledger phải trình DDL để duyệt, không làm DDL trong 08A. KT-08B không được coi đã an toàn về tenant chuyển phòng/cùng phòng lịch sử chỉ nhờ guard Chủ trọ mới.

**Source + test đã đọc:** quy định AGENTS/§2–§3/§6/§19, app và meter routes/controller/service, roleAccess/authorize, ownership mapper/getOwnedBuildingIds/propertyAccess; schema/hooks/unique meter, audit helper; runner safety/reset/bootstrap/temp upload, integration helpers, test KT-07/fixture meter cũ, manifest/AUTHZ_MATRIX; frontend owner meter chỉ đọc đối chiếu. Không đổi ngày/kỳ/giá/công thức điện, luồng lập phiếu hoặc frontend.

| FR / file sửa hoặc thêm | Thay đổi / bằng chứng |
|---|---|
| Backend src/controllers/meterReading.controller.js | List luôn required join PhongTro giới hạn ma_can trong getOwnedBuildingIds; filter buildingId/roomId foreign/missing → opaque 404. Owner detail/private-files dùng assertOwned trước đọc file; PATCH/DELETE/confirm kiểm trước ghi và trong transaction. Manual kiểm hợp đồng active + room thuộc chủ. Correction-request cũng guard scope, tài nguyên của mình vẫn 409 schema-not-supported. Tenant canRead/list giữ nguyên, không vá temporal scope của 08B |
| Backend src/services/meterReading.service.js | Owner preview/submit kiểm assertOwned(room), submit kiểm lại trong transaction. Cleanup async đọc mọi tham chiếu ChiSoDien kể cả soft-deleted, giữ các file đó bất kể TTL; owner preview await cleanup. Không đổi thư mục/token/idempotency/response thành công hợp lệ |
| Backend src/routes/meterReading.routes.js | Owner OCR preview authorize CHU_TRO trước multipart; memoryStorage để đọc đủ roomId dù file đến trước field; assertLandlordOwnsRoom trước ghi đĩa/OCR/token, sau đó mới persist ảnh bằng tên ngẫu nhiên exclusive. Giữ MIME/ceiling100MiB và limit runtime; tenant upload giữ nguyên. Giới hạn bộ nhớ là ceiling hiện có, không thêm hệ upload mới |
| Mới tests/kt08a-meter-ownership.test.js | 7 test list scope/private file/confirm/detail-update-delete-manual/service OCR/pre-persist multipart/cleanup; các model được mock, cleanup filesystem mock toàn bộ sau sửa sự cố |
| Mới tests/kt08a-meter-ownership.integration.test.js | Hai owner, mỗi bên có building/room/contract/readings; HTTP chéo quyền, missing, sai role; snapshot toàn bộ models (có audit) + upload filenames/content trước/sau mỗi request từ chối; OCR HTTP stub, own CRUD/manual/OCR/confirm/ảnh sau TTL |
| tests/authz-route-manifest.test.js + docs/AUTHZ_MATRIX.md | Cùng phạm vi thay đổi, chưa commit; inventory vẫn 130 route. Khóa owner preview CHU_TRO/memory/pre-persist guard và ghi scope mọi route meter; giữ mô tả tenant KT-07 |
| khachthue.md | §6/§19.9 quyết định/bằng chứng/sự cố/checklist/PENDING_VERIFY; giữ lịch sử Bước 1 |

**HTTP / side effect:** list không filter chỉ trả căn owner; filter foreign/missing được chọn trả 404 RESOURCE_NOT_FOUND (không mảng rỗng). ID B hoặc ID không tồn tại ở detail/private-files/PATCH/DELETE/confirm/correction cùng code, message và cấu trúc; request hợp lệ về header/body được kiểm theo source mới. Owner preview missing/foreign room từ chối 404 kể cả multipart file đứng trước roomId, không ghi file/cấp token/gọi OCR/audit; quyền được kiểm thêm ở service. Token owner hợp lệ nhưng room hiện thuộc B cũng bị 404 trước ghi. Tenant gọi thao tác owner vẫn 403; owner MANUAL_REQUIRED vẫn nhận token và nhập tay được. Không đổi kiểm header Idempotency-Key/If-Match thành ledger/version, phần đó vẫn 08B/backlog.

**Test và baseline thực chạy:**

| Kiểm chứng | Lệnh / kết quả |
|---|---|
| Trước sửa | Backend unit **184/197, đúng 13 lỗi cũ**, frontend **108 đạt/1 skip** |
| Backend cuối | `node --env-file=.env.test.local scripts/run-test-suite.js unit`: **191/204 đạt, đúng tên 13 lỗi cũ, 0 skip**, exit 1 baseline; mới **7/7**. Đối chiếu đủ tên lỗi trước/sau, giữ lỗi previousIncidentId, không nới assertion cũ |
| Frontend | `node --test --test-concurrency=1 tests/*.test.mjs`: **108 đạt, 0 lỗi, 1 skip**, không sửa frontend |
| Build / syntax / diff | `npm run build` **PASS**, Vite 5.4.21, 91 modules; `node --check` 6 file JS backend sửa/thêm **PASS**; `git diff --check` **PASS** |
| Integration KT-08A | Guarded runner `node scripts/run-test-suite.js integration kt08a-meter-ownership`: **1/1 đạt**, nhiều checkpoint trong một ca xuyên suốt, không phóng đại thành nhiều test độc lập |
| Hồi quy KT-07 | Guarded runner `node scripts/run-test-suite.js integration kt07-meter-submission`: **1/1 đạt**; tenant image-only/token/kỳ/replace/race/owner manual fallback không đổi |
| Invariants | Cả hai lượt xanh: **28 nhóm bằng 0 ở fixture chuẩn và sau integration**; không thay script invariant |
| Phủ định | Bỏ lần lượt scope list, hai check private-files, checks confirm, check owner room trước persist OCR, guard referenced cleanup → đúng unit mục tiêu đỏ ERR_ASSERTION; khôi phục đúng byte rồi xanh cho **5/5**. Không giữ mã sai; không mutate server đang integration |
| Browser / OCR thật | **CHƯA CHẠY bởi tác nhân**, không tự báo đạt; OCR chỉ giả lập |

Lần integration đầu KT-08A dừng do fixture mới thiếu trường bắt buộc: **SequelizeValidationError: notNull Violation: ChuTro.so_dien_thoai cannot be null**. Chỉ bổ sung so_dien_thoai cho owner B của fixture mới, không sửa schema/assertion/business rule. Lượt cuối xanh. Lần full unit đầu có **14 lỗi** gồm đúng 13 lỗi baseline và lỗi cleanup unit/sự cố đã nêu; sau sửa unit còn đúng 13. Không sửa fixture meter cũ; không chạy toàn integration vì fixture đó vẫn dùng tenant nhập tay/future period theo mô tả §19.

**Đích DB và upload:** từng lượt wrapper chỉ kết nối admin TCP **127.0.0.1:3306**, kiểm @@port và INFORMATION_SCHEMA cho đúng `ql_phong_tro_tmp_kt01_ci`; đích chưa tồn tại trước mỗi lần, đã không còn sau mỗi lần runner (kể cả lượt lỗi fixture). Truyền qua môi trường lệnh TEST_DB_NAME/TEST_DB_ALLOWED_NAME bằng tên đó, TEST_DB_HOST/PORT, TEST_DB_DISPOSABLE=true, TEST_KEEP_DATABASE=false, TEST_CHECK_SEED_INVARIANTS=true, credential từ env không in; OCR_BASE_URL=127.0.0.1:18088 cho KT-08A và :18087 cho KT-07, chỉ stub. Runner tự bootstrap fixture và dọn DB do lượt đó tạo; UPLOAD_DIR OS do runner tạo ngoài repo, test có assert vị trí. Không seed/migrate/sync độc lập, không truy vấn/ghi ql_phong_tro_test/phong_tro/phong_tro_copy_ci hoặc DB dev. **Ngoại lệ filesystem thật bị tác động trong unit đã được nêu rõ ở đầu mục, không được gộp vào khẳng định an toàn integration.**

**Giới hạn:** guard cleanup tối thiểu giữ các path đang được query thấy trong ChiSoDien, gồm pending/confirmed/soft-deleted; chưa tái cấu trúc staging/evidence hoặc giải quyết nguyên tử DB–filesystem và mọi race cleanup–submit. Không triển khai token consumed/replay/ledger, quyền ảnh tenant theo thời hạn hợp đồng hoặc xem lại ảnh tenant. If-Match vẫn chỉ có mặt, không có version mới; không sửa service tiền/phiếu. 406 tracked file ngoài phạm vi đối chiếu hash không đổi (frontend/schema/runner/test cũ), nhưng ignored upload không nằm trong hash này và thực tế đã bị mất 4 file. Chưa có bằng chứng khôi phục 4 file; không đánh DONE.

**Checklist trình duyệt để người dùng kiểm, CHƯA CHẠY:**

1. Nếu có hai owner A/B: đăng nhập A, DevTools gọi list không filter (không có B), filter buildingId/roomId của B; detail/ảnh/PATCH/DELETE/confirm/correction của B và ID ngẫu nhiên cùng opaque 404. Kiểm phiên A không đổi sang B và không có dữ liệu B trong response/count.
2. A thử OCR preview multipart phòng B (kể cả gửi file trước roomId), OCR submit token cũ trỏ phòng B, manual tenant B: bị từ chối, không ảnh mới/token/audit/bản ghi. Đối chiếu thư mục/audit chỉ bằng môi trường test được phép, không tự thử ghi dữ liệu B thật ngoài chủ ý.
3. Trên căn mình: list/filter/detail/ảnh, upload OCR nhận dạng và fallback nhập tay, sửa/xóa pending, xác nhận; đọc lại ảnh pending/confirmed sau preview khác, không thay giá/kỳ/số hợp lệ đang dùng. Correction của mình vẫn thông báo chưa hỗ trợ.
4. Nếu chỉ có một owner: ghi rõ **“chưa kiểm chéo thật, chỉ có bằng chứng tự động”**, chỉ kiểm hồi quy thao tác của chính mình. Không tự ghi đạt cross-owner từ một tài khoản.
5. Kiểm nhanh tenant KT-07 vẫn không ô nhập tay, kỳ do server chọn, nhận dạng/gửi/thay ảnh/401 như trước; không coi đây là nghiệm thu temporal image scope của 08B. Báo tên trình duyệt/mobile thật/DevTools/chưa và các mục lỗi/chưa kiểm.

**Kết quả theo §6:** KT-08A **PENDING_VERIFY**, chờ người dùng kiểm và xử lý/ghi nhận sự cố mất upload. Chỉ 8 file đã báo thay đổi; không commit/push, không KT-08B/KT-09. Công việc tiếp theo cần chủ dự án là kiểm browser, xác định nguồn/bản sao 4 file upload bị xóa nếu có; không tự phục hồi bằng ảnh giả hoặc sửa DB.

#### 19.9.1 Điều tra sự cố mất file — chỉ đọc, chưa vá code (29/10/2026)

Theo yêu cầu riêng sau sự cố: **không test/build/integration, không import app/service/route để chạy, không DB/OCR**, không ghi/xóa/di chuyển file trong uploads hoặc dữ liệu thật. Đầu lượt git status vẫn đúng 8 đường dẫn KT-08A đang sửa/thêm, HEAD `0adf2d8`; chỉ cập nhật tài liệu trong lượt này. Các test xanh tại §19.9 là lịch sử lượt trước, không phải bằng chứng chạy lại. KT-08A giữ PENDING_VERIFY.

**(a) Tên bốn file:** **CHƯA XÁC ĐỊNH ĐƯỢC**. Đã đọc log gốc TEMP/kt08a-unit.log: failing test tại bản cũ dòng 77/81, `actual:4`, `expected:1`, `4 !== 1`; không có danh sách đường dẫn đã unlink. Đã quét chỉ đọc 66 log `kt*.log` còn lại trong TEMP, không tìm được chuỗi uploads/meter kèm tên file. Snapshot kt08a-protected.json chỉ theo tracked file, không có upload bị ignore. Không có danh sách trước xóa hay backup bytes để suy chính xác bốn tên. **pending/confirmed/deleted/orphan là tên fixture unit tạm, không được dùng làm tên bốn file thật bị mất**; kt08a-pending.png/confirmed.png/orphan.png trong integration cũng là fixture OS khác, không phải bằng chứng danh tính file mất.

Người dùng có thể đối chiếu đường dẫn còn lưu trong DB bằng SELECT ở §19.9.2 với danh sách file còn lại (chỉ xem), bản sao/File History/Previous Versions nếu có, hoặc nhật ký Windows đã bật sẵn (USN/audit/Sysmon nếu còn giữ). Không tự chạy khôi phục/forensics hoặc ghi vào ổ dữ liệu. SELECT chỉ tìm ảnh **có tham chiếu DB**; file orphan đã xóa có thể không xuất hiện ở bất kỳ bảng nào, và ảnh thiếu có thể đã mất từ trước nên không tự kết luận mọi dòng thiếu ảnh đều thuộc bốn file này. File chưa khôi phục; đây vẫn là tồn đọng cần người dùng xử lý từ bản sao/nguồn ảnh nếu có.

**(b) Nguyên nhân chính xác:**

1. scripts/run-test-suite.js:28–33 nạp tất cả unit bằng `--experimental-test-isolation=none`, concurrency 1. Chạy nối tiếp không có nghĩa module cache được tách. tests/frontend-api-contract.test.js:5 đã require meterReading.service trước tên file kt08a theo thứ tự runner; kt07 test cũng import cùng service.
2. src/services/meterReading.service.js:12 tính `const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads','meter')` **một lần khi require**. database.js/runner dùng dotenv; profile .env.test.local có NODE_ENV=test nhưng không khai báo UPLOAD_DIR, nên .env có thể bổ sung UPLOAD_DIR=./uploads. Với cwd backend của runner, nó trỏ uploads/meter trong repo. Guard DB test không bảo vệ filesystem.
3. Bản unit KT-08A đầu đặt env sang thư mục mkdtemp OS rồi require service. Do cache đã có, `service.cleanupExpiredUploads()` vẫn giữ uploadDir thật; routes có thể chốt thư mục khác tùy thời điểm import. Fixture ghi bốn file ở OS, mock ChiSoDien.findAll trả path OS nhưng **không mock unlink/readdir/stat**. Guard reference so path OS với path thật không khớp, nên xóa bốn file thật quá hạn và trả removed=4. Assert thất bại xảy ra **sau khi xóa**, không phải một cơ chế phòng ngừa.
4. cleanup:40–52 hiện còn trực tiếp readdir/stat/unlink, không có guard repo/OS-temp/session; catch nuốt lỗi file và không ghi danh sách tên xóa. Guard giữ ảnh tham chiếu là cần cho production nhưng không đủ nếu test mock sai tập tham chiếu. Bản unit mới mock filesystem đầy đủ giảm rủi ro ca này, **chưa vá nguyên nhân gốc trong service/runner**. Xóa require.cache hoặc đổi env riêng lẻ không được coi là hàng rào an toàn.

**(c) Rà soát mutation filesystem / đường dẫn:** đã tìm unlink/unlinkSync/rm/rmSync/rmdir/rename/writeFile/mkdir/copyFile, cả fs.promises, UPLOAD_DIR/uploads/__dirname/process.cwd; các dòng bên dưới là source hiện tại (bản unit đầu gây sự cố chỉ còn bằng chứng trong log/lịch sử hội thoại, chưa commit).

| Nơi / dòng | Hành vi và đánh giá |
|---|---|
| service meterReading:12,40–52,188 | Chốt uploadDir lúc import; cleanup unlink thật, owner preview gọi cleanup. **Cao**, ca gây sự cố; mọi test gọi preview/cleanup bằng env ngầm đều có thể tác động thật |
| routes meterReading:12–13,26 | Chốt path + mkdirSync ngay khi import; Multer dest ghi file, cleanup lỗi upload của Multer có thể gọi storage remove. Import router trong unit cũng có side effect trước khi test mock; **cao** nếu path không được guard trước import/khởi tạo storage |
| routes meterReading:30–41,55–63 | storeOwnedPreview writeFile(flag wx); configuredFileLimit unlink(req.file.path) khi quá runtime limit. Ownership không đồng nghĩa file test đã ở OS temp. **Cao** khi test/mock đưa path thật; cả write và delete cần guard tại chỗ |
| runner:28–33,205 | Unit dùng nguyên env/cwd backend và cache chung, **không cấp UPLOAD_DIR tạm và không kiểm NODE_ENV/upload root**. Rủi ro nền tảng, không được dựa vào từng test tự đặt env |
| runner:164,177,199 | Integration mkdtemp OS, truyền UPLOAD_DIR cho server + test, cuối rmSync thư mục đó; an toàn hơn nếu chạy qua runner. Chưa có kiểm canonical path/containment/no junction và snapshot uploads thật ở cuối; cần guard trước recursive rm và gọi test trực tiếp vẫn là khoảng trống |
| kt08a-meter-ownership.test.js:6–18,67,82–100 | Hiện mkdtemp OS, router import, restore env, rmSync với prefix check; writeFile mock và cleanup filesystem đã mock. Ca cleanup cũ đã gây sự cố. Prefix string chưa thay thế realpath/registry phiên; cần bỏ phụ thuộc cache và guard teardown |
| kt08a-meter-ownership.integration.test.js:14,48–49,61,103–104 | Có writeFile/utimes vào UPLOAD_DIR/meter và assert dưới OS temp, ngoài repo trước khi ghi. Chưa canonicalize để loại junction hoặc chứng minh thư mục thuộc đúng phiên; chỉ chạy qua guarded runner. Không thêm lệnh chạy trong lượt điều tra |
| kt07-meter-submission.test.js:6 và các mock fs | Service/controller import, token/path/existence mock; không tìm thấy write/unlink filesystem thật trong test hiện hành. Vẫn chịu ảnh hưởng module cache nếu sau này thêm cleanup mà không guard |
| kt07-meter-submission.integration.test.js, meter-reading.integration.test.js | HTTP upload/preview có thể kích hoạt Multer/cleanup trong **server đích**, dù test không trực tiếp unlink. Runner cấp root OS nên các lượt đã chạy đúng runner dùng temp; chạy trực tiếp với TEST_BASE_URL trỏ server thật có rủi ro. integration-env.js chỉ yêu cầu có biến, không chứng minh server đó là phiên disposable |
| tests/upload-token.test.js:7–12 | Chủ động delete require.cache rồi reload service để thử token. Không ghi/xóa ảnh; có thể tạo instance path khác nếu env thay giữa chừng, **không** giải pháp cô lập filesystem |
| tests/ocr-landlord.test.js:19–39 | callOcr đọc package.json và mock global.fetch; không gọi cleanup/preview, không tìm thấy ghi/xóa file. Không kết luận an toàn mọi lời gọi service chỉ vì ca này mock network |
| KT-01 db-write-guard/authz-runner-filter; KT-02…06 unit/integration | Không thấy primitive ghi/xóa upload trực tiếp trong các file KT này. Guard runner test mock kết nối/query hoặc đọc source; các fixture DB/HTTP không phải filesystem guard. DB write guard không bảo vệ uploads. Integration luôn cần phiên runner, không tự chạy against dev |
| Frontend tests và test backend đọc source qua __dirname | Các tìm kiếm cho thấy đọc source, DOM/File/Blob/object URL giả lập; không thấy primitive ghi/xóa upload trong filesystem Node. revokeObjectURL không phải unlink ảnh server |
| scripts/seed-inspect.js:330–336 | mkdir/write báo cáo, mặc định cwd/reports/seed-inspection; --output-dir tùy ý, flag wx chỉ tránh ghi đè. Có thể ghi vào dữ liệu thật nếu người chạy chọn sai thư mục; không phải tác nhân xóa meter đã xác định |
| scripts/start-with-ocr.js:7–13,44–54,121 | Tạo venv/pip và marker .venv/.requirements-sha256 trong repo OCR rồi khởi động backend; có side effect thật nhưng không trực tiếp xóa meter. Không dùng script startup như unit helper |
| scripts/verify-migrations/verify-g2/verify-collation, seed/check-invariants | Trong tìm kiếm mutation filesystem không thấy unlink/write upload; chủ yếu đọc schema/migration và thao tác DB theo guard riêng. Không chạy chúng trong điều tra, không suy DB guard bao phủ file |
| incident-link.integration.test.js:66–79 / incidentService.unlinkPrevious | Tên unlink là gỡ liên kết sự cố qua HTTP/DB, không phải fs.unlink; không phân loại nhầm thành xóa file |

Không tìm thấy rename/copyFile/rmdir dùng để di chuyển/xóa upload trong phạm vi test/scripts đã quét. Các snippet sửa source tạm để làm phép thử phủ định ở lượt trước có write/restore source đã nêu trong báo cáo, không phải sandbox filesystem cho app; không thay thế guard upload. Không đọc lịch sử shell rộng có thể chứa bí mật và không thực hiện khôi phục đĩa.

#### 19.9.2 SELECT chỉ đọc để người dùng tự đối chiếu trong phpMyAdmin

Chọn **đúng DB dev của người dùng** trong phpMyAdmin rồi tự chạy; tác nhân **không kết nối/thực thi SQL**. Tên SQL thật là CamelCase theo data2.md/models/schema.js (không dùng tên thuộc tính Sequelize anh_cong_to_url). LEFT JOIN giữ cả bản ghi thiếu liên kết; không loại soft-deleted/confirmed để tránh bỏ sót minh chứng. SQL không đọc được ổ C: của Windows và không chứng minh file còn/mất; không dùng LOAD_FILE, không UPDATE/DELETE hay DDL.

```sql
SELECT cs.maChiSo, cs.maPhong, p.soPhong, p.maCan, c.tenCan,
       cs.nam, cs.thang, cs.loaiChiSo, cs.trangThaiXacNhan,
       cs.daXoa, cs.ngayGhiNhan,
       cs.anhCongToUrl AS duong_dan_anh,
       SUBSTRING_INDEX(REPLACE(cs.anhCongToUrl, CHAR(92), '/'), '/', -1) AS ten_file
FROM ChiSoDien AS cs
LEFT JOIN PhongTro AS p ON p.maPhong = cs.maPhong
LEFT JOIN CanTro AS c ON c.maCan = p.maCan
WHERE cs.anhCongToUrl IS NOT NULL AND TRIM(cs.anhCongToUrl) <> ''
ORDER BY cs.nam DESC, cs.thang DESC, cs.maPhong, cs.maChiSo;
```

Schema không có bảng ảnh meter phụ/maHopDong trên ChiSoDien. Ba cột ảnh/minh chứng khác có thật là SuCo.hinhAnhUrl, GiaoDichThanhToan.minhChungUrl, CanTro.hinhAnhTongQuanUrl; chúng **không mặc nhiên thuộc uploads/meter**, nhưng nên kiểm để phát hiện path bị dùng chung. Truy vấn sau liệt kê cả URL và path để người dùng phân loại:

```sql
SELECT q.bang_cot, q.ma_ban_ghi, q.ma_phong, p.soPhong,
       COALESCE(q.ma_can, p.maCan) AS ma_can, c.tenCan,
       q.nam, q.thang, q.trang_thai, q.duong_dan_anh,
       SUBSTRING_INDEX(REPLACE(q.duong_dan_anh, CHAR(92), '/'), '/', -1) AS ten_file
FROM (
  SELECT 'SuCo.hinhAnhUrl' AS bang_cot, s.maSuCo AS ma_ban_ghi,
         s.maPhong AS ma_phong, NULL AS ma_can, NULL AS nam, NULL AS thang,
         s.trangThai AS trang_thai, s.hinhAnhUrl AS duong_dan_anh
  FROM SuCo AS s
  UNION ALL
  SELECT 'GiaoDichThanhToan.minhChungUrl', g.maGiaoDich, h.maPhong, NULL,
         t.nam, t.thang, g.trangThaiXacNhan, g.minhChungUrl
  FROM GiaoDichThanhToan AS g
  LEFT JOIN ThanhToan AS t ON t.maThanhToan = g.maThanhToan
  LEFT JOIN HopDong AS h ON h.maHopDong = t.maHopDong
  UNION ALL
  SELECT 'CanTro.hinhAnhTongQuanUrl', b.maCan, NULL, b.maCan,
         NULL, NULL, b.trangThai, b.hinhAnhTongQuanUrl
  FROM CanTro AS b
) AS q
LEFT JOIN PhongTro AS p ON p.maPhong = q.ma_phong
LEFT JOIN CanTro AS c ON c.maCan = COALESCE(q.ma_can, p.maCan)
WHERE q.duong_dan_anh IS NOT NULL AND TRIM(q.duong_dan_anh) <> ''
ORDER BY q.bang_cot, q.nam DESC, q.thang DESC, q.ma_ban_ghi;
```

Xuất kết quả ra nơi an toàn nếu muốn giữ bằng chứng, đối chiếu basename và **đường dẫn đầy đủ** với thư mục upload còn lại bằng thao tác xem. Không sửa các path hoặc xóa dòng DB khi phát hiện ảnh thiếu. Nếu dev schema khác source thì ghi lỗi SELECT nguyên văn để đối chiếu, không tự sửa schema. Không có dữ liệu dev nào được đọc trong lượt này.

#### 19.9.3 Phương án chặn tái diễn — chỉ đề xuất, chờ duyệt

1. **Khởi tạo upload context rõ ràng:** factory/context nhận uploadRoot/sessionRoot/repoRoot và clock/fs từ đối số; cleanup nhận context/root rõ, không chỉ đổi env rồi chờ cache cập nhật. Route/storage/service dùng cùng context; bỏ mkdir side effect lúc import và bỏ fallback ./uploads khi NODE_ENV=test. Runner cấp thư mục mkdtemp OS **trước mọi import trong process con** cho cả unit/integration; độc lập module cache hoặc giữ cache cũng không được vượt root. Chưa đổi token/DDL/idempotency.
2. **Guard tại chính thao tác mutation:** kiểm canonical absolute path và containment bằng path.relative + realpath/lstat, xử lý Windows case/junction/symlink; từ chối root repo hoặc bất kỳ file/thư mục con repo cho cleanup/delete, từ chối target ngoài root đã khai báo của phiên, root ổ đĩa/OS temp gốc và symlink/reparse bất thường. NODE_ENV=test bắt buộc root là thư mục con OS temp được chính phiên cấp, không chỉ tên chứa 'tmp' hoặc prefix string. Guard chạy trước unlink/rm/write/mkdir/storage init; test-env guard áp dụng cả ghi ảnh, không chỉ cleanup; rm thư mục tạm chỉ khi chứng minh thuộc phiên. Guard path độc lập với NODE_ENV để không thể vượt bằng quên đặt NODE_ENV=test.
3. **Tương thích cấu hình thật cần duyệt:** hiện uploadRoot mặc định nằm trong repo. Quy tắc cứng “không delete trong repo” sẽ từ chối cleanup và unlink ảnh quá dung lượng ở cấu hình này. Không tự chuyển/xóa ảnh, sửa .env hoặc bật bypass cho đường dẫn thật. Đề xuất cleanup trả từ chối an toàn có mã/log rõ và caller xử lý việc không cleanup mà không làm mất ảnh; việc đổi root production hoặc xử lý upload quá dung lượng cần được chốt trước triển khai. Ảnh đã tham chiếu tiếp tục giữ vĩnh viễn; không lấy guard path thay guard reference.
4. **Test bảo vệ bổ sung:** static scan nhận cả fs.promises/destructuring/Multer/import side effect, whitelist điểm ghi được review; runtime chặn mọi mutation ngoài session-root dù test mock DB sai, env đổi sau import, cache chung/reload, chạy trực tiếp hoặc NODE_ENV thiếu. Ca đưa path uploads thật **chỉ kiểm guard từ chối trước I/O**, không gọi thử unlink thật. Case repo path, ../, prefix gần giống, symlink/junction bằng mock hoặc temp do phiên tạo, cleanup đang được tham chiếu, orphan trong OS-temp. Mutation bỏ guard → test đỏ với FS mock, khôi phục xanh. Static scan là bổ sung, không coi regex đủ bảo vệ alias/child process.
5. **Runner canary đọc-only:** trước và trong finally sau **mỗi lần chạy** unit/integration ghi manifest path tương đối/count/size/SHA-256 của uploads/meter thật, lưu kết quả ngoài repo/OS-temp; báo fail kèm danh sách added/changed/deleted nếu khác, kể cả test exit lỗi. Tính hash theo bytes, không chỉ mtime/count. Không tự khôi phục/xóa file để làm hash xanh. Snapshot là phát hiện hậu kiểm, **không ngăn mất file hoặc tạo backup bytes**; phải đi cùng guard trước mutation. Nếu backend dev đang ghi upload đồng thời thì kết quả có thể đổi hợp lệ: báo để người dùng phân biệt, không tắt canary hoặc xóa dữ liệu.

**File dự kiến khi được duyệt:** helper/context mới trong src/config hoặc src/utils (chốt tên trước code); meterReading.service.js, meterReading.routes.js, scripts/run-test-suite.js; cập nhật unit KT-08A và thêm test path/runner-canary, integration chỉ sau khi chứng minh guard/temp; khachthue.md. Chưa sửa bất kỳ file mã/test/runner/.env nào trong lượt này. Các cơ chế guard mutation chỉ bảo vệ filesystem, không làm KT-08B/KT-09 hay thay kỳ/giá/quyền Chủ trọ.

**Điểm dừng:** chờ người dùng duyệt phương án 1–5 và cách xử lý an toàn cấu hình upload đang nằm trong repo. Không test/build/integration/DB/OCR/commit/push; không ghi/xóa/di chuyển bất kỳ file nào trong uploads/dữ liệu thật. Bốn file **chưa khôi phục**, tên **chưa xác định**, KT-08A **PENDING_VERIFY**.

#### 19.9.4 Triển khai guard filesystem theo cấu hình được duyệt (29/10/2026)

**Task / FR / UC:** chỉ khắc phục filesystem cho KT-08A, UC-09/UC-10/SEC-09; không KT-08B/KT-09. HEAD/branch vẫn `0adf2d8` / `main`, chưa commit/push. Đầu lượt có 8 đường dẫn KT-08A đang sửa/thêm từ trước, giữ nguyên phần ownership đã làm. Không truy cập DB hoặc gọi OCR thật trong lượt này.

**Quyết định cấu hình đã được duyệt, thay phần đề xuất chưa chốt tại §19.9.3:** production/development vẫn dùng **phong-tro-backend/uploads** mặc định hoặc MỘT root cấu hình tường minh, kể cả root trong repo; không sửa .env, chuyển ảnh hoặc sửa path DB. Test-mode được xác định bởi NODE_ENV=test **hoặc** flag root do runner cấp; bắt buộc dưới session-root OS-temp, repo/path ngoài phiên bị từ chối trước I/O. Việc chuyển upload thật ra ngoài repo giữ ở backlog riêng. Không còn đề xuất cấm mọi xóa trong repo ở production như bản kế hoạch cũ; production chỉ cho phép path dưới root đã khai báo và không qua symlink/junction.

| File sửa/thêm trong lượt guard | Kết quả |
|---|---|
| Mới src/config/uploadFilesystem.js | createUploadContext/getUploadContext, root/mode/sessionRoot rõ và context bất biến; không mkdir/I/O khi import/khởi tạo. Resolve/containment bằng path.relative, kiểm lại test floor ở mỗi thao tác kể cả context cache cũ; test phải có UPLOAD_DIR + UPLOAD_TEST_SESSION_ROOT và root OS-temp ngoài repo. Kiểm lstat từng thành phần, từ chối symlink/junction (chặt hơn chỉ chặn link ra ngoài). Guard ngay trước mkdir/write/stream/unlink/rm/rename/copy/utimes, lỗi UPLOAD_FS_UNSAFE_PATH; recursive rm chỉ cho cây tạm test |
| src/services/meterReading.service.js | Bỏ uploadDir từ env chốt lúc import; cleanup và token-path nhận context tường minh (mặc định lấy context hiện tại), controller truyền context của request. Guard path trước đọc danh sách/DB trong cleanup, dùng context cho stat/unlink; tiếp tục giữ mọi file ChiSoDien tham chiếu, chuẩn hóa hoa/thường Windows khi so path. Lỗi guard không bị catch nuốt; chỉ ENOENT có thể bỏ qua. Không đổi HMAC/TTL/claim/policy replay/kỳ/giá |
| src/routes/meterReading.routes.js + src/controllers/meterReading.controller.js | Bỏ mkdir side effect và Multer dest mặc định. Attach context mỗi request; tenant Multer dùng storage có guard cho stream và _removeFile; owner buffer kiểm sở hữu rồi dùng context mkdir/write; xóa ảnh vượt limit dùng guarded unlink. Service nhận context qua controller; không đổi quyền/response nghiệp vụ hợp lệ, không tái cấu trúc thư mục ảnh |
| Mới scripts/upload-test-session.js + scripts/run-test-suite.js | Runner cấp mkdtemp OS-session/flags **trước khi spawn test/server**, cả unit và integration; kiểm parent canonical ngoài repo/trong OS-temp trước mkdtemp. Upload context dùng để teardown session; chờ server exit trước teardown integration. Canary read-only uploads/meter trước và finally sau toàn bộ cleanup, so count/hash/nội dung tên file; thay đổi → REAL_UPLOADS_CHANGED. Có exit handler cho process.exit bất ngờ, không ghi manifest vào thư mục thật |
| tests/kt08a-meter-ownership.test.js + .integration.test.js | Unit không tự đổi env/mkdtemp rồi trông chờ require.cache; dùng root phiên và guarded teardown, cleanup vẫn mock filesystem. Integration fixture write/utimes đổi sang context helper; không chạy integration lượt này |
| Mới tests/upload-filesystem.test.js | 10 test: reject repo trước FS/DB, OS-temp ngoài phiên, escape/prefix, link/junction mock, env/cache, production giả lập temp (gồm path Windows khác hoa/thường và context cũ khi đổi sang test), canary đổi nội dung cùng size, finally lỗi/mismatch, inventory mutation, child process.exit |
| khachthue.md | §6/§19.9.4 quyết định/bằng chứng/giới hạn. Không đổi schema/.env/frontend/runner DB guard hoặc code tính tiền |

**Rà soát các điểm mutation §19.9.1:** cleanup, Multer tạo/xóa file kể cả lỗi stream, owner persist, unlink vượt limit, teardown runner/unit và write/utimes fixture integration đã đi qua guard; không có mkdir khi import route. Bootstrap mkdtemp chỉ nhận parent OS-temp kiểm canonical, không nhận output-dir/cwd tùy ý. Test inventory tìm primitive fs mutation trực tiếp trong toàn tests backend và khóa các điểm product meter; đây là kiểm source bổ sung, không coi regex là sandbox OS cho mã tùy ý về sau.

**Loại trừ có lý do:** scripts/seed-inspect.js ghi báo cáo `reports/seed-inspection` hoặc --output-dir, scripts/start-with-ocr.js tạo venv/marker/pip; chúng không phải upload storage/cleanup và không được import/chạy bởi test runner. Không sửa các script này thành ghi dưới upload root vì sẽ đổi hành vi công cụ ngoài phạm vi; không chạy chúng trong lượt này. Các verify/seed/check-invariants chủ yếu đọc schema hoặc thao tác DB theo guard riêng, không có điểm xóa/ghi upload cần đổi trong kết quả quét; không chạy. Frontend test DOM/Blob/object URL không ghi/xóa ảnh server; frontend source giữ nguyên. Nếu sau này test gọi startup/report script, phải bổ sung review/guard riêng trước khi chạy.

**Mốc uploads thật CHỈ ĐỌC trước bất kỳ test nào:**

```text
C:\projects\He_thong_quan_ly_chuoi_phong_tro\phong-tro-backend\uploads\meter
count = 0
SHA-256 tổng = 4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945
manifest entries = []
```

Đo lại độc lập trước/sau từng lần guard-test, probe, full unit, frontend test, build; **mọi mốc đều 0 file và cùng hash trên, không chênh lệch**. Runner mới cũng in `[UPLOADS before]`/`[UPLOADS after]` trong log full unit, kể cả exit 1 do baseline. Canary chỉ lstat/readdir/readFile/hash; không tạo/xóa/ghi/di chuyển gì trong uploads thật. Snapshot theo nội dung có test fixture temp chứng minh phát hiện thay đổi dù count/size giống nhau; không thử làm thay đổi thư mục thật để kiểm canary. Mốc đang rỗng không có nghĩa bốn file cũ được khôi phục.

**Kiểm chứng thực chạy:**

- Guard mới: **10/10** trong full unit. Trước vá FS: unit 191/204 đúng 13 lỗi cũ; sau: `node --env-file=.env.test.local scripts/run-test-suite.js unit` **201/214 đạt, đúng tên 13 lỗi cũ, 0 skip**, exit 1 baseline. Đối chiếu đầy đủ tên lỗi với log trước, không sửa assertion cũ/lỗi Chủ trọ.
- `node --test --test-concurrency=1 tests/*.test.mjs`: **108 đạt/0 lỗi/1 skip**, frontend không đổi; `npm run build`: **PASS**, 91 modules. `node --check` 10 file JS được kiểm (gồm manifest KT-08A đang sửa từ trước) và `git diff --check`: **PASS**.
- Ba phủ định: bỏ test-mode/session check → test **chỉ OS-temp ngoài phiên** đỏ; bỏ containment → test **đích temp với FS spy** đỏ; bỏ guard ChiSoDien → test cleanup **temp/mocked unlink** đỏ. Khôi phục đúng byte, cùng test xanh. Không chạy testcase trỏ uploads thật khi guard bị vô hiệu hóa. Mỗi probe có canary trước/sau không đổi. Probe reference đã chạy lại sau chuẩn hóa path Windows.
- Một lần guard-test ban đầu bắt lỗi trong refactor so tuổi file (thiếu phép now−mtime); đã sửa về điều kiện TTL ban đầu, test production-temp/cleanup xanh sau đó. Không có file thật bị tác động hoặc đổi quy tắc thời hạn. Không giữ mã mutation sai trong working tree.
- **Integration/invariants CHƯA CHẠY trong lượt này**: chưa chứng minh lại end-to-end HTTP/custom Multer sau refactor. Kết quả KT-08A 1/1 và KT-07 1/1 trước đây là lịch sử trước vá FS, không gán thành kiểm chứng mới. Không DB/OCR thật, không seed/migrate/sync, không .env/DDL, không commit/push.

**Giới hạn còn tồn tại:** canary là phát hiện, không phải backup/khôi phục; JS finally/exit xử lý exception, child exit và process.exit đã thử, nhưng không thể bảo đảm chạy khi parent bị SIGKILL/TerminateProcess cưỡng bức hoặc mất điện. Khi đó không tự báo mốc sau đạt. Symlink/junction test dùng filesystem spy; production hợp lệ đã thử bằng root giả lập OS-temp, không thử mutation lên root thật. Kiểm trước thao tác không được tuyên bố là sandbox chống mọi tiến trình khác thay filesystem đồng thời; không bật backend dev ghi upload song song khi nghiệm thu canary.

**Trạng thái tại lượt guard:** KT-08A **PENDING_VERIFY**, chưa DONE; còn kiểm HTTP/browser trên phiên disposable khi được thực hiện ở lượt phù hợp. Backlog “chuyển upload ra ngoài repo” là quyết định riêng. Tồn đọng bốn file lúc đó chưa khôi phục đã được người dùng đóng tại §19.9.5 vì chỉ là ảnh thử. Lượt guard này không ghi/xóa/di chuyển file dữ liệu thật ở bất kỳ bước nào; không KT-08B/KT-09.

#### 19.9.5 Xác minh động sau refactor — lịch sử gián đoạn và lượt chạy lại hoàn tất (29/10/2026)

**Kết quả hiện hành: §19.9.5.1.** Phần dưới ghi lại lần dừng trước; người dùng sau đó đã tự xóa đúng DB disposable và cho phép chạy lại. Không dùng kết quả checkpoint của lần gián đoạn để thay cho bằng chứng chạy trọn vẹn.

**Task / FR / UC:** chỉ xác minh KT-08A/guard filesystem, UC-09/UC-10, SEC-09; không KT-08B/KT-09. HEAD `0adf2d8`, nhánh `main`, không commit/push. Giữ nguyên byte của 416 file đã lấy SHA-256 đầu lượt (gồm mã sản phẩm, runner, test cũ và .env theo danh sách snapshot); chỉ thêm test HTTP mới và cập nhật tài liệu. Không gọi OCR thật, không ghi/xóa/di chuyển file trong uploads thật.

**Đóng tồn đọng mất ảnh:** người dùng xác nhận cả bốn file là dữ liệu thử không quan trọng, không cần khôi phục, không cần SELECT đối chiếu ảnh. Đóng mục này theo xác nhận, không phải vì đã khôi phục file hoặc tìm được tên. SQL lịch sử tại §19.9.2 không cần thực hiện.

| Kiểm tra | Kết quả thực tế |
|---|---|
| Mốc uploads thật trước/sau KT-07 và lúc tiếp tục lượt bị gián đoạn | Đều **0 file**, SHA-256 tổng **4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945**, entries `[]`. Canary chỉ đọc, không chênh lệch |
| KT-07, runner có guard, OCR stub cổng 18087 | **1/1 đạt**: multipart preview → submit, race, thay ảnh pending, 409 sau xác nhận, scope/kỳ và hồi quy Chủ trọ. 28 nhóm invariants trước/sau đều **0**; có log DROP cuối lượt và xác nhận DB disposable không còn. Log OS-temp `kt08-verify-kt07.log` |
| KT-08A hai Chủ trọ, OCR stub cổng 18088 | Đầu lượt xác nhận disposable chưa tồn tại; runner tạo đúng DB/cổng và invariants seed 28 nhóm **0**. Log có checkpoint **✔ KT-08A every owner meter route rejects cross-building access without DB audit or upload effects; own flow and evidence survive TTL**. Tuy nhiên lượt bị gián đoạn: không có tổng kết tiến trình/invariants sau test/DROP/canary cuối runner; **không báo lượt này hoàn tất hoặc đã dọn DB**. Log OS-temp `kt08-verify-ownership.log` |
| Cổng chặn khi tiếp tục | Kiểm chỉ đọc INFORMATION_SCHEMA xác nhận **ql_phong_tro_tmp_kt01_ci còn tồn tại** tại 127.0.0.1:3306; không còn tiến trình Node trong lần kiểm. **DỪNG**, không xóa, không dùng lại DB; cần người dùng chốt cách xử lý DB còn lại trước lượt integration mới |
| Test HTTP bổ sung | Thêm `tests/kt08a-upload-http.integration.test.js`: kiểm file multipart thật ở session OS-temp, hai upload song song cùng tên không ghi đè/không thoát root, MIME/size bị từ chối không file/DB/audit/OCR, owner OCR lỗi → nhập tay. `node --check` **PASS**; **CHƯA CHẠY integration file mới** vì cổng chặn DB. Không tuyên bố các assertion đã xanh |
| ql_phong_tro_test | Đầu lượt kiểm chỉ đọc trong transaction READ ONLY: **39 bảng**, hash dữ liệu tổng `0c34097db1855c87e1f31e195382ad4350020b07a52195f4db6179c55e3d5142`. Chưa đối chiếu snapshot sau do dừng; không khẳng định đã hoàn tất chứng minh bất biến DB này. Không ghi vào DB này; không kết nối DB dev để đối chiếu ảnh |
| Unit/frontend/build/diff | **Chưa chạy lại trong lượt xác minh này** do dừng. Mốc 201/214 đúng 13 lỗi cũ, frontend 108 đạt/1 skip, build PASS tại §19.9.4 là lịch sử, không gán thành kết quả mới |

**Giới hạn và việc còn lại:** giữ backlog chuyển upload ra ngoài repo; canary không bảo đảm hậu kiểm khi mất điện/kill cưỡng bức (lượt bị gián đoạn thiếu footer không được coi là cleanup đạt). Chưa kiểm đầy đủ multipart mới, chưa chạy lại bộ kiểm tổng, chưa có browser mới. Phần nội dung ảnh sai signature với MIME PNG có thể còn file staging theo chính sách hiện tại; test mới chỉ khẳng định bị từ chối và không ghi DB, không mở phạm vi vòng đời staging của KT-08B. Không sửa mã sản phẩm để xử lý trạng thái gián đoạn.

**Kết luận theo §6:** KT-08A và guard filesystem vẫn **PENDING_VERIFY**. Cần xử lý DB disposable còn lại theo chỉ thị riêng, rồi mới tiếp tục các bước chưa chạy; browser do người dùng thực hiện. Không commit/push.

##### 19.9.5.1 Tiếp tục sau khi người dùng tự xóa DB disposable — hoàn tất xác minh động (29/10/2026)

**Phạm vi / trạng thái:** KT-08A/guard filesystem, UC-09/UC-10, SEC-09; giữ **PENDING_VERIFY** chờ trình duyệt. HEAD `0adf2d8`, nhánh `main`, không commit/push, không KT-08B/KT-09. Không sửa mã sản phẩm, runner, test hay .env trong lượt tiếp tục này; chỉ cập nhật khachthue.md. So SHA-256 416 file đã giữ từ đầu lượt trước: **0 file thay đổi**. Test multipart đã viết ở lượt trước được giữ nguyên và nay chạy động.

**DB sót / cấu hình lệnh:** người dùng xác nhận đã tự xóa chỉ ql_phong_tro_tmp_kt01_ci trong phpMyAdmin. Gọi `safeDatabaseName()` và `assertDatabaseAbsent()` của chính runner xác nhận vắng trước từng lượt; không CREATE/DROP thủ công. Lần gọi đầu thiếu TEST_NEW_ACCOUNT_PASSWORD nên runner thoát trước tạo DB, canary không đổi, guard sau xác nhận DB vẫn vắng. Bổ sung thông tin tài khoản fixture sinh riêng trong môi trường tiến trình, không ghi/in mật khẩu và không đổi .env; chạy lại thành công. Các biến đích truyền qua lệnh: TEST_DB_NAME/TEST_DB_ALLOWED_NAME=ql_phong_tro_tmp_kt01_ci, TEST_DB_HOST=127.0.0.1, TEST_DB_PORT=3306, TEST_DB_DISPOSABLE=true, TEST_KEEP_DATABASE=false, TEST_CHECK_SEED_INVARIANTS=true. OCR_BASE_URL trỏ stub cục bộ theo từng fixture, không OCR thật. Runner cấp UPLOAD_DIR/UPLOAD_TEST_SESSION_ROOT OS-temp trước import test/server.

| Thứ tự / lệnh qua runner | Kết quả thực tế | Hậu kiểm |
|---|---|---|
| (a) `node --env-file=.env.test.local scripts/run-test-suite.js integration kt08a-meter-ownership`, stub 18088 | **1/1 đạt**: hai Chủ trọ, list/detail/ảnh/PATCH/DELETE/confirm/correction/OCR preview/submit/manual; opaque 404, sai role 403; snapshot DB/audit/file khi từ chối; ảnh tham chiếu sống qua cleanup TTL | 28 nhóm invariants trước/sau **0**; runner exit 0; có DROP và guard xác nhận DB vắng; uploads không đổi |
| (b) Chạy lại đúng fixture `kt08a-meter-ownership`, stub 18088, DB mới do runner tạo | **1/1 đạt**. Tái dùng fixture có sẵn để hồi quy riêng: căn mình OCR lỗi → MANUAL_REQUIRED → nhập tay bằng token → đã xác nhận; OCR nhận dạng, manual trực tiếp, sửa/xóa pending, xác nhận và đọc ảnh hợp lệ. Đây là lần chạy lại cùng một test xuyên suốt, không tính thành test nghiệp vụ mới độc lập | 28 nhóm trước/sau **0**, exit 0, DB đã dọn và xác nhận vắng trước (c); uploads không đổi |
| (c) `node --env-file=.env.test.local scripts/run-test-suite.js integration kt08a-upload-http`, stub 18089 | **1/1 đạt**: multipart thật qua custom Multer, hai upload đồng thời cùng tên gốc có ../ tạo hai tên khác nhau, bytes đúng và nằm dưới session OS-temp ngoài repo; submit tham chiếu đúng path temp; MIME sai 415, quá imagePolicy.maxBytes 413, không file/DB/audit/token/OCR; magic bytes sai 415; owner OCR lỗi → nhập tay hợp lệ | 28 nhóm trước/sau **0**, exit 0; DB đã dọn, guard xác nhận vắng trước (d); uploads không đổi |
| (d) `node --env-file=.env.test.local scripts/run-test-suite.js integration kt07-meter-submission`, stub 18087 | **1/1 đạt**: tenant ảnh/OCR, token/scope/kỳ, race, thay ảnh chờ xác nhận, 409 sau xác nhận, hồi quy Chủ trọ; kết quả ổn định khi lặp | 28 nhóm trước/sau **0**, exit 0; DB đã dọn và guard xác nhận vắng; uploads không đổi |

Mỗi dòng là **một ca integration xuyên suốt** có nhiều assertion; tổng bốn lượt đều xanh, không phóng đại thành bốn test mới khác nhau. Log chỉ lưu ở OS-temp: `kt08-resume-ownership.log`, `kt08-resume-owner-regression.log`, `kt08-resume-upload-http.log`, `kt08-resume-kt07.log`. Không chạy toàn bộ integration, verify-migrations, hoặc script seed riêng; schema/fixture disposable chỉ do runner được duyệt khởi tạo. Không ghi vào ql_phong_tro_test/phong_tro/phong_tro_copy_ci hay DB dev.

**Uploads thật trước/sau từng integration, unit, frontend và build:**

```text
phong-tro-backend/uploads/meter
count = 0 ; entries = []
SHA-256 = 4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945
```

Tất cả mốc giống nhau, không ghi/xóa/di chuyển file thật. Canary runner cũng có đầy đủ footer `[UPLOADS after]` sau cleanup ở bốn integration và unit. ql_phong_tro_test kiểm bằng transaction READ ONLY/ROLLBACK: **39 bảng trước và sau**, hash dữ liệu theo bảng có thứ tự ổn định **4ab00d659c9d20d7ed0ac4383988a64bbc9845ebc652265ec3a6097d866879c0** ở cả hai mốc trong lượt này; không in dữ liệu. Hash này thuộc cách serialize của lượt tiếp tục, không so trực tiếp với hash khác thuật toán ở lịch sử lượt trước. Không chạy SELECT đối chiếu ảnh mất và không truy cập DB dev.

**Bộ kiểm tổng đã chạy lại:** backend `node --env-file=.env.test.local scripts/run-test-suite.js unit` **201/214 đạt, đúng tên 13 lỗi cũ, 0 skip**, exit 1 baseline; so toàn bộ tên với log kt08a-fsguard-unit-final.log cho kết quả bằng nhau, không nới assertion. Frontend `node --test --test-concurrency=1 tests/*.test.mjs` (truyền danh sách file tương đương) **108 đạt/0 lỗi/1 skip**; `npm run build` **PASS**. `node --check` **11 file JS** gồm guard/runner/controller/route/service và test, `git diff --check` **PASS**. Log OS-temp: kt08-resume-unit.log, kt08-resume-frontend.log, kt08-resume-build.log. Git status cuối không thêm/xóa đường dẫn ngoài nhóm KT-08A/guard/test multipart đã có đầu lượt.

**Gián đoạn và giới hạn:** lượt tiếp tục này không bị timeout/kill, cả bốn runner exit 0, không sót DB. Lượt cũ thiếu footer và mất phiên công cụ; không có đủ log để khẳng định do timeout, kill process hay lỗi runner, không tự gán nguyên nhân. Cách xử lý đã diễn ra: dừng không xóa/dùng lại, người dùng tự xóa DB, guard xác minh vắng rồi mới chạy lại từ đầu. Canary vẫn không bảo đảm finally khi mất điện/kill cưỡng bức và không phải backup. Giữ backlog chuyển upload ra ngoài repo. Bốn ảnh mất đã đóng theo xác nhận là ảnh thử, không cần khôi phục/SELECT. Vòng đời staging/idempotency/ảnh tenant của KT-08B không được triển khai trong lượt này; magic bytes sai bị từ chối nhưng không tuyên bố đã thay chính sách dọn staging.

**Nghiệm thu còn lại:** người dùng kiểm browser hai Chủ trọ nếu có (list/detail/ảnh/PATCH/DELETE/confirm/preview/manual chéo căn bị từ chối), hồi quy căn mình OCR/nhập tay và tenant KT-07. Nếu chỉ có một Chủ trọ, ghi “chưa kiểm chéo thật, chỉ có bằng chứng tự động”. Gửi browser/mobile và mục lỗi/chưa kiểm; không tự ghi browser/OCR thật đạt. KT-08A **PENDING_VERIFY**, không commit/push, dừng chờ người dùng kiểm.

#### 19.9.6 Kết quả kiểm trình duyệt do người dùng cung cấp (29/10/2026)

Người dùng xác nhận **4/6 dòng đạt: dòng 1, 2, 3 và 6**. **Dòng 4 và 5 CHƯA kiểm chéo thật**, vì DB dev chỉ có một tài khoản Chủ trọ sở hữu mọi căn. Không đánh dấu hai dòng này đạt và không suy bằng chứng tự động thành nghiệm thu trình duyệt.

Phần kiểm chéo hiện **chỉ có bằng chứng tự động**: bốn lượt integration tại §19.9.5.1 đều đạt (trong đó fixture hai Chủ trọ được chạy hai lượt; không phải bốn test hai Chủ trọ độc lập), cùng **5/5 phép thử phủ định** tại §19.9. Tên trình duyệt và trạng thái mobile **chưa được cung cấp**; không ghi mobile đạt/chưa thử khi người dùng chưa nêu. Kết quả trình duyệt do người dùng thực hiện, không phải tác nhân tự chạy.

KT-08A giữ **PENDING_VERIFY**; phản hồi này chưa có quyết định chấp nhận hai dòng chưa kiểm là tồn đọng để đóng task. Chỉ cập nhật tài liệu, không chạy lại test/build/DB/OCR, không sửa mã và không commit/push.

#### 19.9.7 Commit KT-08A và guard filesystem (29/10/2026)

Người dùng yêu cầu commit KT-08A. Commit mã/test **026c093** (`fix(FR-063): scope owner meter access and guard upload filesystem`) gồm 12 file backend/runner/test và docs/AUTHZ_MATRIX.md cùng authz-route-manifest.test.js. Ownership, context và runner có phụ thuộc chéo nên được commit nguyên nhóm, tránh commit trung gian thiếu module hoặc làm test đỏ thêm. Tài liệu KT-08A commit riêng; §20 Bước 1 KT-09 và dòng KT-09 tại §6 giữ chưa commit. Không push/merge, không sửa mã trong lượt commit.

Kiểm lại trước commit: unit **201/214**, so đúng tên **13 lỗi cũ** với log guard; frontend **108 đạt/1 skip**, build **PASS**, cached diff/check **PASS**. Không chạy lại integration/không kết nối DB; bằng chứng integration trọn vẹn ở §19.9.5.1 vẫn là lượt xác minh trước. Uploads thật đầu lượt này đã có **1 file** (khác mốc rỗng của lượt trước khi người dùng tiếp tục kiểm browser), chưa chạy test khi phát hiện; không khẳng định nguyên nhân tạo ảnh. Lấy mốc mới trước/sau unit/frontend/build: **1 file**, hash **db5cda83020be259b7844e75a1b4637f27cd21fcc49d933fcfc2e44b7fed41cd**, không đổi. Không ghi/xóa/di chuyển ảnh thật.

Không tự thay nghiệm thu: browser vẫn **4/6 đạt**, dòng 4–5 **chưa kiểm chéo thật**, tên browser/mobile chưa cung cấp; KT-08A **PENDING_VERIFY** theo hồ sơ §19.9.6. Commit lưu kết quả đã có, không tự coi hai dòng đó đạt hoặc đóng task. Bốn ảnh thử mất đã đóng tồn đọng theo xác nhận người dùng; giữ backlog còn lại.

## 20. KT-09 Bước 1 — xác minh yêu cầu gia hạn, chưa triển khai (29/10/2026)

### 20.1 Phạm vi, Git và nguồn đã đọc

**Task / FR / UC:** KT-09 / UC-13, FR-087…090, FR-185; đối chiếu UC-16, BR-21/30/36 và CON-08. Phụ thuộc KT-03; không KT-10. Chỉ đọc source/tài liệu và cập nhật khachthue.md. Không test/build/integration, không import/chạy app, không kết nối DB/OCR, không thao tác uploads, không sửa mã/test/.env hoặc commit/push.

**Git thực tế:** `main`, HEAD `0adf2d8`; năm commit gần nhất `0adf2d8`, `4d8e3f9`, `1dde125`, `e197d77`, `e565af5`. Không khớp kỳ vọng sạch: còn **13 đường dẫn KT-08A/guard** (7 tracked sửa: docs/AUTHZ_MATRIX.md, khachthue.md, scripts/run-test-suite.js, meterReading controller/route/service, authz-route-manifest.test.js; 6 untracked: upload-test-session.js, uploadFilesystem.js và bốn test kt08a-meter-ownership unit/integration, kt08a-upload-http.integration, upload-filesystem). Giữ nguyên tất cả ngoài tài liệu. Người dùng mở lượt nói KT-08A DONE; §6/§19.9.6 trong working tree vẫn PENDING_VERIFY, browser 4/6 đạt, dòng 4–5 chưa kiểm chéo thật. Ghi nhận khác biệt, không tự commit/đóng KT-08A hay ghi hai dòng chưa kiểm thành đạt trong task KT-09.

**Source đã đối chiếu:** SRS UC-13/16, FR-087…090/185, BR-21/30/36; data2.md (HopDong/YeuCau/YeuCauGiaHan/LichSuGiaHanHopDong), models/schema.js + index.js; app.js, routes/mvp.routes.js:246–339, hopDong.routes.js; middleware/auth.js/authorize.js/errorHandler.js; services/contractLifecycle.service.js, hopDong.service.js, ownership.service.js (resource request), propertyAccess.service.js, moveOutRequest.service.js, notification.service.js, systemConfig.service.js; jobs/cron.jobs.js; utils/businessDate.util.js/requestBuildingScope.js/apiResponse.js. Frontend tenant-requests.tab.js, rental-info.tab.js và requests.tab.js của Chủ trọ. Test đã đọc: contract-lifecycle-transfer.integration.test.js, move-out.integration.test.js, request-building-scope.test.js, authz-route-manifest.test.js và kiểm kê authz-phase1.integration.test.js/docs/AUTHZ_MATRIX.md. Đây là kiểm tra tĩnh, không gán kết quả PASS mới.

### 20.2 Endpoint thực tế, quyền và khoảng trống

Mvp router mount `/api/v1` tại app.js, `router.use(auth)` kiểm chữ ký JWT, tài khoản/vai trò/fingerprint và mustChangePassword của KT-01/02. **authorize chỉ kiểm vai trò, không tự kiểm sở hữu.** Không có request controller/service riêng cho create/list/decide: nghiệp vụ đang inline trong mvp.routes.js. Ma trận hiện đánh nhóm request là P2-2, chưa được bảo vệ nhiều Chủ trọ.

| Endpoint | Guard / scope hiện có | ID thiếu/ngoại phạm vi, sai role và việc cần làm |
|---|---|---|
| POST `/api/v1/requests` | KHACH_THUE; ma_khach_thue từ JWT. Tự findOne hợp đồng DANG_HIEU_LUC hoặc SAP_HET_HAN; không nhận contractId để chọn; không order nên nhiều hợp đồng chưa xác định rõ | Chủ trọ 403; không có hợp đồng trả 404 thông điệp riêng, không có RESOURCE_NOT_FOUND. tenantId/roomId/contractId không điều khiển truy vấn hiện tại nhưng trường thừa chưa bị từ chối. Chưa thể kiểm chéo ID hợp đồng do API chưa nhận ID |
| GET `/api/v1/requests` | Có JWT; khách lọc đúng ma_khach_thue; **Chủ trọ where={} đọc toàn hệ thống**. attachRequestRooms chỉ bổ sung ma_phong | Không có :id, không có lọc contract/type/trạng thái tại backend. Lọc căn ở frontend Chủ trọ không bảo mật response. Cần scope theo hợp đồng → phòng → căn ngay server, kể cả một khách có hợp đồng ở hai chủ |
| PATCH `/api/v1/requests/:id` | CHU_TRO; khóa row yêu cầu và hợp đồng trong transaction, nhưng **không assertOwned** | ID không tồn tại 404 thiếu mã riêng (errorHandler v1 mặc định INTERNAL_ERROR); ID chủ khác có thể duyệt/từ chối nếu thỏa trạng thái. Khách 403. Cần foreign/missing cùng 404 RESOURCE_NOT_FOUND, trước tiết lộ trạng thái hoặc ghi |
| POST `/api/v1/requests/:id/revoke` | CHU_TRO; moveOutRequestService.revoke không kiểm sở hữu | Dành cho TRA_PHONG, không phải rút gia hạn. Missing REQUEST_NOT_FOUND; foreign có thể ảnh hưởng hợp đồng/phòng của chủ khác. Ghi rủi ro riêng KT-10, chưa đề xuất triển khai nghiệp vụ này trong KT-09 |
| GET `/api/v1/requests/:id` | **Chưa có route** | Không tự báo đã có chi tiết/404 me-scope. Có thể bổ sung dữ liệu whitelist gia hạn ngay GET list đã có thay vì thêm detail |
| GET `/api/hop-dong`, `/:id`, `/:id/history` | Roles hopDong.read; list khách theo JWT, detail/history assertOwned từ KT-03 | Đã có khung đọc hợp đồng/lịch sử, foreign/missing RESOURCE_NOT_FOUND; dùng lại, không sửa quyền cho khách ghi hợp đồng |
| POST `/api/hop-dong/:id/renew` | CHU_TRO qua hopDong.write; khóa trực tiếp | 409 DIRECT_RENEWAL_LOCKED; giữ nguyên, không mở nút gia hạn trực tiếp |

Với path thiếu segment :id, router có thể không match và trả 404 chung, không phải bằng chứng ownership đã thống nhất. Khi triển khai, kiểm rõ ID rỗng trong service, UUID không có, foreign, phản hồi opaque và không thay DB/audit/thông báo. Role sai trả 403 trước đọc/ghi.

**Mức rủi ro:** GET list rò nội dung/khách/phòng/kết quả toàn hệ thống; PATCH chéo Chủ trọ có thể thay ngày kết thúc hợp đồng B, lịch sử và thông báo. Đây là lỗ hổng thật nhìn thấy trong code, tương tự nhóm meter trước KT-08A. ownership.service.js đã map `request` qua YeuCauGiaHan → HopDong → PhongTro → CanTro nên có thể dùng lại, không cần cơ chế quyền mới. Revoke trả phòng cũng thiếu scope nhưng không âm thầm mở KT-10.

### 20.3 Điều kiện, payload, trạng thái và kết quả

**SRS:** chỉ gửi khi SAP_HET_HAN, chưa hết hạn/thanh lý; chọn gói 6/12 theo hợp đồng, nhập nội dung, server lưu CHO_XU_LY và thông báo đúng Chủ trọ; không có yêu cầu chờ thứ hai. Ngày mới khi duyệt = ngày kết thúc hiện tại + gói chọn, không tạo hợp đồng mới, Chủ trọ không chỉnh ngày.

**Hiện trạng create:** payload thực là `{type:"GIA_HAN", content, requestedEndDate:"YYYY-MM-DD"}`. Không có trường months/package. `content || type` cho phép thiếu/rỗng nội dung và mặc định GIA_HAN; không trim/max rõ ràng tại route. requestedEndDate chỉ bị model DATEONLY NOT NULL kiểm, thiếu/sai có thể thành lỗi Sequelize/500 thay vì validation nghiệp vụ. Create cho DANG_HIEU_LUC, chưa kiểm cửa sổ ngày, chưa kiểm 6/12 hay goi_gia_han_cho_phep. HET_HAN/DA_THANH_LY không được chọn, nhưng trạng thái SAP_HET_HAN cũ dù ngày đã qua vẫn có thể được chọn.

**Nguồn trạng thái:** jobs/cron.jobs.js:updateContractStates lấy ngày Việt Nam theo timezone runtime; `contractWarningDays` mặc định **30 ngày**; end < today → HET_HAN, otherwise end ≤ today + warningDays → SAP_HET_HAN. Job được lịch chạy theo contractJobHour mặc định 8. API tạo không refresh/recheck mốc ngày; approve chỉ so enum SAP_HET_HAN, có thể lệch nếu cron chưa chạy. Không có renewal context trả eligible/reason/gói/ngày mới. UI không được tự tính “sắp hết hạn”; ngưỡng 30 ngày vs một tháng lịch vẫn là quyết định chờ từ KT-03, không tự đổi cron trong KT-09.

**Dữ liệu lưu:** YeuCau có ID, ngay_gui, noi_dung (1000), trang_thai CHO_XU_LY/DA_PHE_DUYET/TU_CHOI/DA_RUT, loai_yeu_cau, ma_khach_thue, ly_do_xu_ly, ngay_duyet, nguoi_xu_ly_id/ngay_rut_duyet. YeuCauGiaHan chỉ có ma_yeu_cau PK/FK, ma_hop_dong FK, ngay_ket_thuc_de_xuat NOT NULL: **không lưu gói hoặc ngày cũ lúc gửi**. HopDong.goi_gia_han_cho_phep nullable; validation hợp đồng nhận "6", "12", "6,12" hoặc null; route approve chưa kiểm trường này. Schema không có pending-unique: ix_YeuCau_1 `(maKhachThue,trangThai,loaiYeuCau)` chỉ là index thường, PK detail chỉ chống trùng cùng request ID.

**Duplicate/race:** create không tìm pending trước insert, không khóa hợp đồng, và tìm hợp đồng ngoài transaction. Hai POST có thể tạo hai request/detail/ID khác nhau; client disable button không giải quyết được. Có thể đề xuất khóa cùng hàng hợp đồng trong transaction rồi kiểm pending theo detail.ma_hop_dong + loại/trạng thái trước tạo; mọi writer GIA_HAN phải dùng cùng đường khóa. Cần thống nhất thứ tự lock create/approve để tránh deadlock, giữ transaction chung request/detail/notification/audit. Chưa cần DDL nếu chỉ bảo đảm qua ứng dụng; unique chống mọi writer ngoài ứng dụng là phương án khác phải trình riêng.

**Approve:** PATCH chuẩn hóa DA_DUYET → DA_PHE_DUYET, chỉ xử lý CHO_XU_LY. Khóa request/detail/contract, đòi SAP_HET_HAN và proposedEnd > currentEnd. `contractLifecycle.renewalMonths` suy 6/12 bằng chênh tháng + so ngày từ JS setUTCMonth. Không kiểm gói được phép; ngày do client gửi lúc tạo quyết định ngày mới. Không nhận ngày/giá từ PATCH nên Chủ trọ không sửa ngày ngay ở bước duyệt. Thành công cập nhật cùng HopDong.ngay_ket_thuc và DANG_HIEU_LUC; **không đổi giá thuê/điện/nước/phí/cọc, không lập phiếu hoặc tính lại tiền**. Tạo LichSuGiaHanHopDong (ngày cũ/mới, số tháng, người/ngày duyệt) + audit CONTRACT_RENEWED và REQUEST_DECIDED; báo KET_QUA_YEU_CAU cho đúng tài khoản khách trong cùng transaction. Hai lần duyệt cùng request được row lock/state chặn; lỗi transaction rollback request và hợp đồng. Đây là hai audit theo hai entity/action hiện hành, không tự đổi trong kế hoạch.

**Reject:** reason trim bắt buộc, lỗi 400 REQUEST_REJECTION_REASON_REQUIRED; lưu TU_CHOI, lý do/ngày/người xử lý, audit và thông báo kèm lý do, không đổi hợp đồng. Create hiện **không thông báo Chủ trọ, không audit tạo yêu cầu** trong nhánh gia hạn. Có thể tái dùng notification.createIdempotent/getLandlordAccountForRoom trong transaction cho FR-089, không chọn tất cả Chủ trọ.

**Khách xem kết quả:** GET list trả chính request, gồm trạng thái/lý do/ngày duyệt; chỉ đính ma_phong, không trả detail gia hạn hoặc gói/ngày dự kiến. Ngày và lịch sử được xem qua API hợp đồng/history và thông báo qua inbox hiện có. Frontend tenant-requests hiện là renderFormPage nhập type tự do + requestedEndDate kiểu date + content, chỉ POST, **chưa có list kết quả hay select gói**; rental-info chỉ đọc, chưa có action gia hạn. Màn Chủ trọ requests.tab.js tải toàn bộ rồi lọc scope ở client, approve chỉ gửi status, reject dùng modal reason; chưa hiển thị gói/ngày cũ/ngày mới để đối chiếu.

### 20.4 Cổng quyết định — chưa được tự đổi thời hạn/giá

1. **Nguồn ngày + tương thích payload:** đề xuất POST nhận contractId đã assertOwned, months=6/12 và content; server tính ngày mới, không nhận ngày tùy ý. Có giữ requestedEndDate cũ dưới dạng chỉ kiểm trùng giá trị server hay từ chối hẳn? Chủ trọ vẫn PATCH status/reason như cũ. Có cần persist chính xác gói/ngày cũ để giữ ý định khi hợp đồng bị sửa giữa lúc chờ không? Schema hiện chỉ lưu ngày dự kiến; suy gói từ ngày mới với ngày hiện tại có thể không còn đúng. Nếu cần thêm cột: **dừng trình DDL**, chưa đề xuất tự thêm.
2. **Cộng tháng cuối tháng/năm nhuận:** helper hiện dùng JS rollover và suy chênh tháng, không có quy tắc clamp ngày cuối tháng. Ví dụ 31/08/2026 + 6 tháng, setUTCMonth tràn sang 03/03/2027; ngày 28/02/2027 cũng không qua phép so hiện tại. Đây là vấn đề thời hạn, cần chủ dự án chốt giữ quy tắc hiện tại hay clamp cuối tháng; không tự sửa helper trước phê duyệt. Test cũ chỉ có 30/09 +6 → 30/03 nên không chứng minh được ranh giới này.
3. **Gói nullable/malformed:** null nghĩa chưa cấu hình hay mặc định cả 6/12? Đề xuất fail closed/báo liên hệ Chủ trọ khi không có cấu hình rõ; không tự cho cả hai gói hoặc sửa DB.
4. **Cửa sổ:** đề xuất giữ contractWarningDays runtime, không đổi sang tháng lịch; server kiểm ngày hiện tại/end và trạng thái để không gửi khi đã hết hạn hoặc trạng thái cũ. Nếu cron chưa gắn SAP_HET_HAN dù ngày đã trong cửa sổ, chọn từ chối có lý do hay đồng bộ trạng thái trong transaction? Cần chốt vì liên quan thời điểm đủ điều kiện; không mutate trong GET context.
5. **Bảo mật Chủ trọ bắt buộc:** xin duyệt scope GET list và PATCH request ngay server; giữ xử lý hợp lệ trên căn mình, whitelist dữ liệu, không chỉ lọc UI. GET/PATCH dùng chung cả TRA_PHONG/đề xuất người ở cùng nên phải có regression hai loại đó, không sửa nghiệp vụ KT-10. Revoke thiếu quyền là backlog riêng; nếu chủ dự án muốn vá cùng thì phải mở phạm vi rõ, chưa thực hiện.
6. **Nhiều hợp đồng:** hiện findOne không chọn rõ. Đề xuất chọn hợp đồng đã hiển thị trong rental-info rồi gửi ID cho server assertOwned; khách không có quyền tự chỉ định tenant/room/owner. Cần xác nhận duplicate theo từng hợp đồng hay theo một khách trên toàn hệ thống (đề xuất theo hợp đồng gắn request, chờ duyệt).

Giá/tiền giữ nguyên, không thay phiếu cũ. Có thể triển khai không DDL nếu chốt cách dùng ngày dự kiến hiện có và từ chối request stale; yêu cầu lưu gói/ngày cũ bền vững riêng sẽ cần phương án schema được duyệt trước. Do các điểm trên ảnh hưởng thời hạn và luồng duyệt Chủ trọ, **dừng ở Bước 1**, chưa có phạm vi code được phê duyệt.

### 20.5 API và file dự kiến khi được duyệt (chưa sửa)

**Đề xuất API đọc mới, chưa đăng ký:** GET `/api/v1/me/contracts/:contractId/renewal-context`, chỉ KHACH_THUE, không nhận tenantId/roomId từ query/body/header; assertOwned(contract), kiểm chuỗi contract.ma_khach_thue = JWT → phòng → căn. Missing/foreign cùng 404 RESOURCE_NOT_FOUND, sai role 403. Response whitelist dự kiến: `{contractId, currentEndDate, contractStatus, eligible, reasonCode, allowedPackages:[{months,expectedEndDate}], pendingRequest:{id,status}|null}`. Chỉ server tính ngày/gói/cửa sổ; không ghi DB, không lộ khách khác. Lý do cần: GET hợp đồng chưa có eligibility/pending/ngày mới tính theo server, GET request chưa có detail; UI phải tránh tự tính thời hạn. Nếu không duyệt API mới, cần mở rộng endpoint đọc hiện có với cùng thông tin, không làm công thức phía client.

Tái dùng POST/GET/PATCH `/requests`; GET bổ sung whitelist detail gia hạn cho khách theo JWT (requestId/contractId/room/status/content/current/proposed dates và lý do/ngày xử lý phù hợp), giữ response hợp lệ mà Chủ trọ đang dùng. Không thêm API ghi hợp đồng cho khách, không tạo hệ thống request song song.

| File dự kiến | Lý do / giới hạn |
|---|---|
| backend src/routes/mvp.routes.js | Delegate gia hạn/context, role/scope GET/PATCH, validation; nhánh trả phòng/đề xuất giữ nghiệp vụ hiện có |
| backend src/services/renewalRequest.service.js (mới) | Eligibility, packages, server dates theo quyết định được duyệt, khóa chống pending trùng, transaction/thông báo Chủ trọ, whitelist đọc; không service tiền |
| backend src/services/contractLifecycle.service.js (chỉ nếu được duyệt) | Dùng chung tính ngày/gói, xử lý cuối tháng theo quyết định; không tự đổi quy tắc |
| backend src/utils/requestBuildingScope.js (nếu cần) | Tái dùng quan hệ request → đúng hợp đồng/phòng; lọc server trước response, không theo mọi căn của cùng một khách |
| frontend src/modules/tenant/tenant-requests.tab.js | Form gói/context, kết quả/lý do, loading/empty/error/retry/double-submit/401; không đụng nghiệp vụ trả phòng KT-10 |
| frontend src/modules/tenant/rental-info.tab.js | Action điều hướng gia hạn từ đúng hợp đồng nếu đủ điều kiện server, giữ UI chỉ đọc hợp đồng |
| frontend src/modules/tenant/tenant-renewal.model.mjs (mới) | Mapping/render/escape/validation UI, chỉ format ngày server, không cộng tháng |
| frontend src/modules/residents-contracts/requests.tab.js (cần duyệt riêng mức tối thiểu) | Chỉ nếu cần hiển thị gói/ngày để Chủ trọ đối chiếu theo UC-16; không đổi quyết định giá/ngày; chưa sửa |
| backend tests/kt09-renewal-request.test.js + .integration.test.js (mới) | Validation, scope, race/rollback/history/notification/regression |
| frontend tests/kt09-renewal-request.test.mjs (mới) | Render state, escape, gói/ngày server, không cho nhập ngày tùy ý, lỗi/401/double-submit |
| backend tests/contract-lifecycle-transfer.integration.test.js | Fixture/expectation hiện cho tạo request DANG_HIEU_LUC rồi mới chặn approve; khi siết create đúng FR-088 test này phải viết lại theo acceptance mới, không nới assertion để xanh. Chỉ đổi sau khi duyệt |
| backend tests/authz-route-manifest.test.js + docs/AUTHZ_MATRIX.md | Nếu thêm context route, cập nhật số/digest/phạm vi cùng nhóm/commit; kiểm kê GET/PATCH request nay được bảo vệ |
| khachthue.md | Quyết định, bằng chứng thật, giới hạn và checklist; giữ backlog cũ |

Không đề xuất sửa schema/migration/data2/.env/service tiền/cron ở Bước 1. ownership/propertyAccess/auth/session/api client/view/tab factory dùng lại, chưa thấy cần thay middleware chung. Phần owner UI tùy nhu cầu được duyệt, không tự mở scope.

### 20.6 Kế hoạch test và báo cáo theo §6

- Unit eligibility: DANG_HIEU_LUC còn xa, SAP_HET_HAN hợp lệ, stale hết hạn, HET_HAN/DA_THANH_LY, không hợp đồng; null/malformed gói; thiếu/sai months/content; ngày theo gói server; 29/30/31/cuối tháng/năm nhuận theo quyết định được chốt; không tự đổi giá.
- Integration: hai khách cùng Chủ trọ, khác Chủ trọ, một khách có hai hợp đồng/hai chủ; JWT scope không bị tenantId/roomId/header ghi đè; missing/foreign cùng 404 và cấu trúc (trừ correlationId), role 403, token hết hiệu lực 401. GET list/đọc không ghi DB. Owner list không trả B; owner A không duyệt/từ chối B, snapshot DB/audit/thông báo bất biến khi từ chối.
- Pending duplicate: POST tuần tự và hai POST đồng thời, một request/detail chờ đúng hợp đồng; không nhân thông báo. Hai approve đồng thời một thành công; stale request/contract thay ngày trong lúc chờ có kết quả rõ, không âm thầm đổi gói. Fault injection lưu detail/notification/history thất bại rollback toàn bộ.
- Duyệt/từ chối: ngày đúng gói cho phép, không tạo hợp đồng mới, trạng thái về DANG_HIEU_LUC, giá/điện/nước/phí/cọc/phiếu không đổi; có lịch sử và thông báo đúng người; reason bắt buộc khi từ chối, tenant thấy status/reason, hợp đồng không đổi. Hồi quy Chủ trọ căn mình, TRA_PHONG/đề xuất trên cùng list/PATCH không đổi nghiệp vụ, direct renew vẫn khóa.
- Frontend: context/date server, chọn gói, pending/accepted/rejected/null/empty, error/retry, giữ text khi lỗi thường, 401 dùng session KT-01 (không mở task phục hồi modal), escape nội dung/lý do/tên, chống double click, mobile/browser do người dùng kiểm sau triển khai.
- Phủ định dự kiến: bỏ guard SAP_HET_HAN/ngày; bỏ khóa/pending check; bỏ JWT/request ownership GET/PATCH; bỏ package whitelist/server-date binding → test mục tiêu phải đỏ, khôi phục xanh. Nếu chạm filesystem thì chỉ OS-temp và canary uploads thật trước/sau mọi lượt; không vô hiệu hóa guard khi đích là uploads thật.
- Khi được duyệt: unit giữ đúng 13 baseline theo tên; frontend/build/syntax/diff; integration chỉ runner guarded + disposable được duyệt vắng trước/dọn sau, 28 invariants trước/sau 0. Không kết nối DB trong Bước 1.

**Báo cáo Bước 1:** chỉ khachthue.md thay đổi trong lượt này. Backend unit, integration, invariants, frontend test, build, phép thử phủ định và UI/mobile **CHƯA CHẠY theo yêu cầu**; regression chỉ đọc source/test, chưa chứng minh động. DB dev/thật/test và uploads **KHÔNG đụng đến**. KT-09 chưa triển khai, giữ TODO; **BLOCKED triển khai** tới khi chủ dự án duyệt phạm vi và quyết định tại §20.4. Không làm KT-10/commit/push. Dừng chờ duyệt.

### 20.7 Bước 2 được duyệt — cổng chặn lưu gói trước khi triển khai (29/10/2026)

**Git trước khi bắt đầu:** nhánh main, HEAD `519da5b`; KT-08A đã commit mã/test/guard `026c093` và tài liệu `519da5b`. Không còn file KT-08A chưa commit. Working tree chưa hoàn toàn sạch: chỉ `M khachthue.md`, đúng phần §20 và dòng KT-09 Bước 1 được chủ ý giữ ngoài commit KT-08A. Không tự commit/reset/stash/xóa phần này. Lượt này chỉ bổ sung §6/§20.7, không sửa mã/test/.env/schema/migration, không chạy test/build/integration hoặc kết nối DB/OCR, không thao tác uploads.

**Sáu quyết định đã duyệt, thay các đề xuất chờ tương ứng ở §20.4:**

1. Scope server GET/PATCH requests theo căn Chủ trọ, assertOwned trước tiết lộ trạng thái/ghi; foreign/missing cùng 404 RESOURCE_NOT_FOUND, sai role 403; hồi quy mọi loại request dùng chung.
2. POST gia hạn nhận packageMonths 6/12, server tính ngày; requestedEndDate hoặc trường ngày do client gửi phải bị từ chối 400 với mã riêng.
3. Cộng tháng lịch, **kẹp ngày cuối tháng** (31/08 +6 → cuối tháng 02, gồm năm nhuận). Đây là quyết định đã chốt, không còn câu hỏi giữ JS rollover.
4. HopDong.goi_gia_han_cho_phep=null → cả 6/12; có cấu hình → đúng các gói đó. Kiểm SRS/validation đã đọc không thấy định nghĩa null ngược lại; source cũ chưa diễn giải null tại luồng gia hạn, quyết định này bổ sung nghĩa rõ ràng.
5. Giữ runtime contractWarningDays mặc định 30, server đánh giá ngày và trạng thái thực tại thời điểm gửi/duyệt, không phụ thuộc cờ cron; không sửa cron/ngưỡng. **30 ngày so với một tháng lịch** vẫn là backlog riêng.
6. Pending duy nhất theo từng hợp đồng bằng transaction/lock, không DDL chỉ để chống trùng. Context chỉ đọc **liệt kê hợp đồng của chính JWT**, không dùng API context nhận contractId tùy ý như đề xuất cũ §20.5; nhiều hợp đồng chọn từ tập được phép, không tin tenantId/roomId. Lúc duyệt kiểm lại điều kiện và tính lại ngày từ ngày hợp đồng hiện tại + **đúng gói khách đã chọn**; không còn hợp lệ →409, không tự hủy pending; giữ hợp đồng và giá, lịch sử/thông báo trong transaction.

**Cổng chặn đã xác minh tĩnh:** models/schema.js:143 và data2.md phần YeuCauGiaHan chỉ có maYeuCau, maHopDong, ngayKetThucDeXuat. Không có packageMonths, gói đã chọn hoặc ngày kết thúc gốc; các migration hiện có không bổ sung cột lưu gói ở bảng này. LichSuGiaHanHopDong.soThang chỉ được tạo **sau duyệt**, không lưu ý định của yêu cầu đang chờ. HopDong.goiGiaHanChoPhep là tập gói được phép, không phải lựa chọn của request. Với quyết định tính lại trên ngày hợp đồng hiện tại, chỉ ngày đề xuất không đủ để giữ lựa chọn.

Ví dụ: request chọn **12 tháng**, ngày hợp đồng lúc gửi **30/10/2026**, lưu ngày dự kiến **30/10/2027**. Sau đó hợp đồng được sửa thành **30/04/2027**, yêu cầu vẫn chờ. Khi đủ cửa sổ tháng 04/2027, suy từ ngày dự kiến cũ và ngày hợp đồng hiện tại sẽ ra **6 tháng**; thực tế đúng gói khách chọn phải là **12 tháng →30/04/2028**. Không được tự đổi ý định 12 thành 6, duyệt theo ngày cũ, hoặc yêu cầu Chủ trọ gửi lại packageMonths thay khách. Dùng nội dung người dùng/audit làm nơi lưu package mà chưa được duyệt cũng đổi hợp đồng dữ liệu, nên chưa thực hiện.

**Đề xuất thiết kế DDL tối thiểu — CHƯA thực hiện, chờ phê duyệt riêng:** chỉ thêm **một cột** vào bảng hiện có, không thêm bảng/index, không bắt buộc thêm ngày gốc vì quy tắc duyệt dùng ngày hiện tại:

```sql
-- Chỉ minh họa thiết kế để duyệt, KHÔNG phải lệnh đã chạy.
ALTER TABLE `YeuCauGiaHan`
  ADD COLUMN `goiGiaHanThang` TINYINT UNSIGNED NULL;
ALTER TABLE `YeuCauGiaHan`
  ADD CONSTRAINT `ck_YeuCauGiaHan_goiGiaHanThang`
  CHECK (`goiGiaHanThang` IS NULL OR `goiGiaHanThang` IN (6, 12));
```

Nếu được duyệt thiết kế: request mới bắt buộc ghi gói 6/12, server tự tính ngayKetThucDeXuat lúc gửi; duyệt đọc cột gói và tính lại bằng helper clamp. NULL chỉ để giữ dữ liệu legacy, không phải mặc định gói 6/12 của request. **Đề xuất legacy cần chốt:** không tự backfill/suy gói khi thiếu ngày gốc đáng tin; chặn duyệt request thiếu gói với 409 RENEWAL_PACKAGE_MISSING, Chủ trọ từ chối có lý do rồi khách gửi lại. Không tự từ chối/hủy các request cũ hàng loạt. Có thể chọn quy trình xử lý legacy khác, nhưng phải được chủ dự án duyệt.

DDL trên chỉ là thiết kế, migration thật phải idempotent qua INFORMATION_SCHEMA/prepared statement, đồng bộ schema/model/data2/schema contract và kiểm MySQL/MariaDB theo AGENTS.md. Danh sách file phải mở thêm migrations + schema.js/models/index.js (nếu cần metadata) + data2.md + schema-contract test ngoài §20.5. **Duyệt thiết kế không đồng nghĩa cho phép chạy migration trên DB dev/thật**; cần kế hoạch sao lưu/áp dụng và xác nhận riêng. Hiện chưa tạo file migration hoặc sửa schema, chưa kết nối DB nào.

**Báo cáo theo §6:** KT-09 **BLOCKED trước code**, không ghi PENDING_VERIFY vì chưa triển khai. Chỉ khachthue.md cập nhật quyết định và đề xuất review được. Test/unit/integration/invariants/frontend/build/phủ định/browser **CHƯA CHẠY**; không có tác động DB/filesystem upload, không commit/push, không KT-10. Dừng đúng ràng buộc người dùng: “nếu cần lưu riêng gói/ngày gốc: chỉ trình đề xuất để duyệt, không làm”. Cần người dùng duyệt một cột lưu gói và cách xử lý request legacy, hoặc chốt một cách lưu bền vững khác không DDL, trước khi tiếp tục triển khai đồng bộ toàn KT-09.

### 20.8 Bước 2 — triển khai sau phê duyệt DDL, chưa kiểm được DB (29/10/2026)

**Task / FR / UC:** KT-09, UC-13, FR-087…090/185; chỉ các phần shared request được duyệt, không KT-10. **HEAD / branch trước-sau:** `519da5b` / `main`, KT-08A đã commit `026c093`/`519da5b`; đầu lượt chỉ khachthue.md phần KT-09 chưa commit. Không commit/push. Quyết định DDL mới của người dùng mở cổng §20.7: thêm đúng goiGiaHanThang, integer nhỏ nullable, CHECK 6/12/NULL, không default/index/bảng; không backfill. Không cần thêm ngày gốc.

#### 20.8.1 File và thay đổi

| Nhóm / file | Thay đổi thực tế |
|---|---|
| data2.md; backend src/models/schema.js | Một cột goiGiaHanThang TINYINT UNSIGNED NULL trong YeuCauGiaHan; model goi_gia_han_thang, validation 6/12, CHECK trong DDL. Số bảng định nghĩa vẫn 39. Không thêm DEFAULT/index/FK khác |
| backend migrations/018_renewal_request_package.sql; migrations/rollback/018_renewal_request_package.sql (mới) | Forward kiểm cột/CHECK tồn tại qua INFORMATION_SCHEMA/prepared statement; rollback kiểm tồn tại, DROP CONSTRAINT MariaDB / DROP CHECK MySQL, chỉ bỏ CHECK/cột 018. Không CREATE/DROP database trong SQL |
| backend scripts/verify-migrations.js; scripts/run-test-suite.js | Thêm mode `--kt09-existing-disposable` và cờ TEST_VERIFY_KT09_MIGRATION=true: verifier chỉ dùng DB allowlist do runner đã tạo, không tự CREATE/DROP DB. Chuẩn bị thử rollback hai lần/forward hai lần, CHECK nhận 6/12/NULL và từ chối 7 trong transaction rollback, giữ row legacy, 39 bảng. Chế độ verifier lịch sử mặc định giữ tách riêng, không được chạy cho lượt KT-09 |
| backend src/models/index.js | Đăng ký association YeuCauGiaHan/YeuCauTraPhong → hopDong và DeXuatBanCungPhong → phongTro cho ownership mapper đã có; không thêm schema FK. Đã báo bổ sung file trước sửa |
| backend src/services/contractLifecycle.service.js | Helper addRenewalMonths kẹp ngày cuối tháng; renewalMonths dùng chung helper, nhận cả 31/08 +6 →28/29 tháng 02. Giữ audit/lịch sử hiện hành |
| backend src/services/renewalRequest.service.js (mới) | Context theo JWT, packages null→6/12, eligibility dựa trạng thái và ngày runtime; validate payload, khóa contract rồi kiểm pending; lưu gói/ngày server, request/detail/audit/thông báo đúng Chủ trọ trong transaction; approve revalidate và cộng đúng gói đã lưu vào ngày HIỆN TẠI, không đổi giá; legacy409; whitelist tenant list và owner room scope |
| backend src/routes/mvp.routes.js | GET me/renewal-context mới KHACH_THUE; POST GIA_HAN reject ngày client/query/header scope, delegate service; GET list scoped server mọi loại; PATCH assertOwned trước trạng thái/ghi, delegate approval gia hạn; giữ PATCH từ chối/thông báo/audit chung và các nhánh duyệt loại khác |
| backend tests/authz-route-manifest.test.js + docs/AUTHZ_MATRIX.md | Đồng bộ 131 route/digest và scope GET/PATCH/POST request + context. Hai file thuộc cùng nhóm, chưa commit |
| backend tests/schema-contract.test.js | Khóa cột/mapping nullable, inventory migration đến 018; giữ assert 39 bảng |
| backend tests/contract-lifecycle-transfer.integration.test.js | Fixture gia hạn gửi packageMonths/contractId; hợp đồng đặt trong cửa sổ thật. Ca cũ cho tạo DANG_HIEU_LUC còn xa rồi mới chặn duyệt đổi thành FR-088 từ chối ngay lúc tạo theo quyết định đã duyệt, không nới assertion |
| backend tests/kt09-renewal-request.test.js; .integration.test.js (mới) | 9 unit (date/package/eligibility/validation/legacy/scope/pending) và fixture HTTP hai chủ/nhiều khách/nhiều hợp đồng/race/legacy/recompute/snapshot/hồi quy. Integration mới chưa chạy được vào test body |
| frontend src/modules/tenant/tenant-requests.tab.js; tenant-renewal.model.mjs (mới) | Chọn hợp đồng/gói, ngày server chỉ đọc, trạng thái đủ/không đủ/pending, lịch sử/lý do; không input ngày, thẻ/nhãn/badge/nút theo helper/token có sẵn; escape, draft trong bộ nhớ khi lỗi thường/refresh, gate chống gửi đôi, loading/error/retry/aria-live; session401 dùng API chung. Yêu cầu khác tiếp tục dùng renderFormPage + endpoint cũ, không bổ sung nghiệp vụ trả phòng |
| frontend src/modules/tenant/rental-info.tab.js | Liên kết mở màn gia hạn; không tự suy điều kiện ở tab hợp đồng |
| frontend src/modules/residents-contracts/requests.tab.js | Thông báo rõ yêu cầu legacy thiếu gói: không thể duyệt, từ chối để khách gửi lại; vẫn PATCH status/reason như cũ |
| frontend tests/kt09-renewal-request.test.mjs (mới) | 4 test: ngày server/không nhập ngày, XSS/status/legacy/empty, payload/validation, double-submit/retry |
| docs/KT09_RENEWAL_MIGRATION.md (mới); khachthue.md | SQL forward/rollback để người dùng tự chạy, SELECT trước/sau chỉ đọc, lưu ý legacy/rollback mất gói; kết quả/bằng chứng/giới hạn lượt này |

**API mới:** GET `/api/v1/me/renewal-context` không query/body hoặc header tenant/room/contract; response `{today, contracts:[{contractId,roomName,buildingName,currentEndDate,contractStatus,eligible,reasonCode,pendingRequest,allowedPackages:[{months,expectedEndDate}]}]}`. Chỉ hợp đồng của JWT. Sai role403. POST gia hạn `{type:"GIA_HAN",contractId,packageMonths:6|12,content}`, contractId phải assertOwned (không phải ID tùy ý có quyền); không nhận tenant/room từ client; ngày do client gửi400 CLIENT_RENEWAL_DATE_FORBIDDEN. Legacy409 LEGACY_RENEWAL_PACKAGE_MISSING, từ chối vẫn được; pending theo hợp đồng chỉ CHO_XU_LY nên từ chối xong gửi lại được. Approve không còn điều kiện409 RENEWAL_NO_LONGER_ELIGIBLE, giữ request chờ để Chủ trọ từ chối, không tự hủy.

**Quyết định đã chốt:** null cấu hình hợp đồng cho cả6/12, explicit chỉ gói đó; cộng tháng **kẹp cuối tháng** và năm nhuận; approve dùng gói lưu + ngày hợp đồng hiện tại, không suy gói từ ngày dự kiến cũ. **Quyết định còn chờ:** 30 ngày runtime so với một tháng lịch, giữ nguyên cron/ngưỡng ở KT-09. GET context không ghi trạng thái; DANG_HIEU_LUC trong cửa sổ được gửi dù cron chưa đổi cờ, stale SAP_HET_HAN đã quá ngày bị từ chối.

#### 20.8.2 Kiểm chứng đã chạy và lỗi môi trường

| Kiểm tra | Kết quả thực tế |
|---|---|
| Backend unit | `node --env-file=.env.test.local scripts/run-test-suite.js unit`: **210/223 đạt**, **đúng tên 13 lỗi cũ**, 0 skip, exit1 baseline. Trước KT-09:201/214. KT-09 mới **9/9**. So đầy đủ tên lỗi với log guard KT-08A, không sửa assertion baseline/previousIncidentId |
| Frontend | `node --test --test-concurrency=1 tests/*.test.mjs` (truyền danh sách tương đương): **112 đạt, 0 lỗi, 1 skip**; trước108/1skip; 4 mới xanh. `npm run build`: **PASS**, 92 modules |
| Syntax/diff | `node --check` **17 file JS/MJS** sửa/thêm PASS; `git diff --check` PASS. Không mất file tracked/test.env.template |
| Phủ định không DB | Bỏ scope PATCH, bỏ chặn pending, bỏ kiểm eligibility create, bỏ legacy409 → mỗi test mục tiêu đỏ, khôi phục **9/9 xanh**. Thực hiện bằng module mutant trong bộ nhớ + preload trong OS-temp do upload session cấp, không giữ mã sai trong working tree; test mock sequelize.query để cấm truy vấn DB |
| Phủ định CHECK | Thay CHECK thành biểu thức luôn đúng khi đọc bản SQL trong tiến trình test → test contract SQL đỏ → khôi phục xanh. **Chỉ là phủ định tĩnh**; thử CHECK thật/giá trị7 trong DB và phủ định constraint động chưa chạy được |
| Integration/migration | Guard xác nhận ql_phong_tro_tmp_kt01_ci **chưa tồn tại** trước lượt. Runner log CREATE đúng DB tại127.0.0.1:3306, sau đó kết nối mất; có log ý định DROP nhưng không có bằng chứng DROP thành công. Wrapper `read ECONNRESET`; runner kết thúc `connect ECONNREFUSED 127.0.0.1:3306`. Test HTTP, kết quả migration018/rollback/idempotence và CHECK thật **CHƯA XÁC MINH**, không báo pass |
| Retry/kết thúc DB | Tính lần lỗi đầu và4 lần thử lại cách10giây: đủ **5 lần**, vẫn ECONNREFUSED. Dừng mọi kết nối DB, không khởi động lại XAMPP, không xóa/tạo DB thủ công. **Chưa xác nhận DB disposable đã dọn** hoặc còn trên đĩa. Khi MariaDB hoạt động lại phải kiểm guard; nếu DB còn tồn tại thì dừng, không dùng lại/xóa |
| Invariants | **CHƯA CHẠY được** 28 nhóm trước/sau; không lấy kết quả KT-08A làm chứng minh KT-09 |
| Engine/schema runtime | Chưa có kết quả verify MySQL hoặc MariaDB cho018. 39 bảng/mapping được unit kiểm trên source; **chưa xác nhận runtime sau migration**. Không mở kết nối ql_phong_tro_test/phong_tro/phong_tro_copy_ci/DB dev |

Log OS-temp: kt09-unit-initial.log (207/220 ở lúc mới6test), kt09-unit-final.log (210/223), kt09-frontend-initial.log và kt09-frontend-final.log, kt09-build.log và kt09-build-final.log, kt09-integration-initial.log. Frontend/build cuối chạy lại sau bổ sung escape giá trị option gói, vẫn cùng kết quả xanh. Không có thông tin để kết luận nguyên nhân dịch vụ MariaDB dừng; log chỉ chứng minh mất kết nối, không tự gán do migration/runner hoặc hành động người dùng. Lượt verify dừng trước khi có báo cáo018 nên không khẳng định migration đã được áp trong disposable.

**Canary uploads thật trước/sau tất cả lượt unit/frontend/build/integration thất bại và phủ định:** đều **1 file**, tổng SHA-256 **db5cda83020be259b7844e75a1b4637f27cd21fcc49d933fcfc2e44b7fed41cd**. Không thay đổi bytes/tên/số file, không ghi/xóa/di chuyển dữ liệu thật. Root fixture/preload nằm OS-temp. Canary không bảo đảm finally khi kill cưỡng bức/mất điện; backlog chuyển upload ra ngoài repo giữ nguyên. Không OCR thật.

**Giới hạn code/test còn phải kiểm động:** race hai POST, chuỗi legacy409→từ chối→gửi lại, revalidation sau đổi ngày, snapshot mọi loại GET/PATCH, rollback forward hai lần và CHECK thực trên engine, 28 invariants. Fixture HTTP có các assertion nhưng chưa thực chạy nên không dùng làm bằng chứng an toàn nhiều Chủ trọ. Test hồi quy đề xuất dùng đường canonical POST /co-tenants rồi shared GET/PATCH; nhánh POST /requests DE_XUAT_BAN_CUNG_PHONG hiện gọi propose thiếu actorId là khoảng trống có sẵn khi payload đầy đủ (audit cần actor), không tự vá nghiệp vụ ngoài KT-09 trong lượt này.

#### 20.8.3 Áp dụng cho người dùng và checklist trình duyệt

**Không restart ứng dụng KT-09 trên DB dev trước khi tự áp migration018 có sao lưu.** Model/startup schema mới đòi cột mới; tác nhân không được phép áp lên DB dev hoặc các DB được giữ lại. Hướng dẫn và SELECT chỉ đọc trước/sau/rollback ở **docs/KT09_RENEWAL_MIGRATION.md**, trỏ đúng hai file SQL. Rollback xóa thông tin gói, cần backup và ứng dụng tương thích; không tự backfill legacy.

Sau khi môi trường disposable được khôi phục và integration/migration xanh, người dùng tự kiểm:

1. Khách có hợp đồng trong cửa sổ: chọn6 rồi12 tháng, đối chiếu ngày server, gửi thành công; hợp đồng nhiều căn chọn đúng hợp đồng, không có input ngày.
2. Còn xa/đã hết hạn/không có hợp đồng: lý do/empty rõ, không gửi được; null cấu hình có cả6/12, cấu hình giới hạn chỉ gói được phép.
3. Gửi hai lần/gửi đồng thời: chỉ một CHO_XU_LY, không nhân thông báo; refresh/lỗi mạng/retry giữ text lỗi thường, không gửi đôi.
4. Chủ trọ đúng căn duyệt/từ chối; khách thấy kết quả/lý do. Legacy thiếu gói báo rõ409 khi duyệt, từ chối rồi khách gửi lại được.
5. Hợp đồng đổi ngày trong lúc chờ: duyệt tính lại bằng đúng gói ban đầu, không đổi giá. Không còn điều kiện thì409, không tự hủy pending.
6. DevTools gửi requestedEndDate/ngày tự nhập bị400; đổi contractId sang khách khác/Chủ trọ khác hoặc ID không có đều404 RESOURCE_NOT_FOUND; Chủ trọ không list/duyệt/từ chối yêu cầu căn khác.
7. Kiểm cuối tháng/năm nhuận, escape nội dung/lý do, token401 theo KT-01, responsive/mobile và luồng Chủ trọ còn hoạt động. Ghi browser/mobile/thao tác chưa kiểm, không tự coi đã đạt.

**Báo cáo theo §6:** KT-09 **PENDING_VERIFY**. Chỉ code/tài liệu chưa commit; baseline unit giữ nguyên13 lỗi; frontend/build/syntax/diff đạt. Integration/migration/invariants và browser chưa đạt bằng chứng do MariaDB không sẵn sàng; cần người dùng khôi phục dịch vụ/cho biết DB disposable còn hay không, sau đó chạy lại đúng guard. Không cần quyết định nghiệp vụ mới, không KT-10, không commit/push, không tự áp DDL ngoài disposable. Dừng chờ môi trường và nghiệm thu.

### 20.9 Chỉnh giao diện yêu cầu Khách thuê — chỉ frontend (29/10/2026)

**Task / FR / UC:** KT-09, UC-13/FR-087…090/185; chỉ UI /#/tenant/requests. HEAD/branch `519da5b` / `main`, không commit/push. Giữ nguyên các thay đổi KT-09 có sẵn; không sửa backend/service/route/migration/schema/quy tắc gia hạn/màn Chủ trọ. **Quyết định người dùng:** nút “Yêu cầu khác” được thay bằng hai tab “Gia hạn” (mặc định) và “Trả phòng”. Trả phòng thuộc **KT-10**, hiện **chỉ placeholder** “Chức năng yêu cầu trả phòng sẽ có trong bản tiếp theo”, không form/nút gửi, chuyển tab không khởi phát API. Không triển khai KT-10; mô tả renderFormPage cho yêu cầu khác tại §20.8.1 là lịch sử trước quyết định này.

| File sửa/thêm riêng lượt UI | Kết quả |
|---|---|
| frontend src/modules/tenant/tenant-requests.tab.js | Hai tab dùng module-tabs/module-tab sẵn có; role tablist/tab/tabpanel, aria-controls/labelledby/selected, roving tabindex, ArrowLeft/Right/Home/End và native Enter/Space. Panel hidden được ẩn cả trên CSS; tab Gia hạn giữ draft khi chuyển tab/lỗi thường, reload có loading/chặn double click; submit khóa fieldset/nút, không gửi khi chưa đủ điều kiện hoặc đang ở placeholder; API/401 dùng chung. Request đang gửi xong khi người dùng chuyển Trả phòng không tự gọi refresh ở placeholder, đợi trở về Gia hạn |
| frontend src/modules/tenant/tenant-renewal.model.mjs | Dùng formatter **datePadded của view.js**, dd/mm/yyyy. Card thông tin/field dùng form-control, nhãn đúng control, một hợp đồng hiển thị tĩnh, nhiều hợp đồng mới có select; lưới Căn/Phòng/ngày hiện tại/ngày dự kiến server. Chưa chọn gói: “Chọn gói để xem ngày dự kiến”. Banner giải thích reasonCode server, không suy ngày/eligibility ở client; không đủ điều kiện vẫn giữ thông tin và vô hiệu hóa gói/nội dung/nút gửi. Kết quả là card có badge chữ Chờ xử lý/Đã duyệt/Từ chối, gói/ngày/lý do, empty state có kiểu; mọi dữ liệu động escape |
| frontend src/modules/tenant/tenant-requests.css (mới) | Bố cục scoped .tenant-requests: padding card24px/16px mobile, khoảng cách theo space token, thẻ/nút/form-control/badge/tab dùng hệ UI hiện có, banner dùng nền/border token; không đổi token/global CSS. Control/nút cao tối thiểu44px, select/textarea không tràn; lưới ba cột xuống một cột ở ≤640px. Focus dùng quy tắc chung dự án |
| frontend tests/kt09-renewal-request.test.mjs | Từ4 lên **13 test**: format ngày có số0, banner/ineligible/disabled, một-nhiều hợp đồng, đủ trạng thái/empty/legacy/lý do và XSS, hai tab/aria/bàn phím/placeholder không form/API, lỗi mạng/retry, giữ draft, reload/submit double click, 401 và chặn submit programmatic khi server nói không đủ điều kiện |
| khachthue.md | §6/§20.9 kết quả, quyết định placeholder và checklist kiểm lại; không thay kết quả backend/integration lịch sử |

**Kiểm chứng thực chạy:**

- Frontend `node --test --test-concurrency=1 tests/*.test.mjs` (danh sách file tương đương): **121 đạt, 0 lỗi, 1 skip**, trước112 đạt/1skip; test KT-09 **13/13**. Có harness DOM giả kiểm handler/transport, **không coi là kiểm browser thật**.
- `npm run build`: **PASS**, 93 modules. `node --check` ba file JS/MJS sửa/thêm: **PASS**; `git diff --check`: **PASS**. Log OS-temp: kt09-ui-frontend-final.log, kt09-ui-build.log, kt09-ui-unit.log.
- Backend unit chỉ kiểm hồi quy, qua runner có upload guard: **210/223 đạt, đúng tên 13 lỗi cũ, 0 skip**, so toàn bộ tên với mốc trước, không sửa assertion/lỗi backend. SHA-256 **257 file backend/schema/ngoài phạm vi**, gồm data2.md, AUTHZ_MATRIX và frontend requests.tab.js Chủ trọ, không đổi so đầu lượt.
- Phủ định XSS (bỏ escape tên phòng) và double-submit gate trong module mutant bộ nhớ: assertion tương ứng **đỏ**, bản nguyên gốc **xanh**; không sửa file sản phẩm để tạo mutant, không giữ mã sai. Các test dương nằm trong test frontend nói trên.
- Canary uploads thật trước/sau mỗi lượt frontend/unit/build: **1 file**, hash **db5cda83020be259b7844e75a1b4637f27cd21fcc49d933fcfc2e44b7fed41cd**, không đổi; không ghi/xóa/di chuyển upload thật. Không kết nối DB, không OCR. **Không cần/chưa chạy integration trong lượt UI vì backend không đổi**; khoản kiểm chứng migration/integration/invariants chưa hoàn tất ở §20.8 vẫn còn, không gán thành đã đạt.

**Checklist trình duyệt bổ sung — người dùng tự kiểm, tác nhân chưa chạy:**

1. Mặc định Gia hạn; card/tiêu đề có padding, control có kiểu, nút primary/secondary rõ; một hợp đồng tĩnh, nhiều hợp đồng có select.
2. Ngày hiển thị **31/03/2027** và cùng dd/mm/yyyy ở kết quả; chưa chọn gói có lời nhắc, chọn6/12 hiển thị đúng ngày API, không ô nhập ngày.
3. Hợp đồng chưa đủ điều kiện: banner có lý do, thông tin vẫn thấy, gói/nội dung/gửi disabled; vẫn chọn được hợp đồng khác.
4. Kết quả rỗng/Chờ xử lý/Đã duyệt/Từ chối có badge chữ và lý do; nội dung dài/HTML hiển thị an toàn.
5. Chuyển Trả phòng: chỉ thông báo bản tiếp theo; DevTools Network không có request mới do tab, không form/nút gửi. Quay lại Gia hạn giữ nội dung chưa gửi. Kiểm phím Tab, mũi tên, Home/End, Enter/Space, focus nhìn thấy.
6. Lỗi mạng khi tải/gửi: thông báo + retry, giữ nội dung/gói khi lỗi gửi; bấm nhanh reload/gửi không nhân request. 401 theo phiên KT-01.
7. Mobile/màn hình hẹp: lưới xếp dọc, textarea/select không tràn ngang, nút đủ lớn. Báo tên browser/mobile và mục lỗi/chưa kiểm.

**Kết luận theo §6:** KT-09 giữ **PENDING_VERIFY**. Chỉ5 file trên thay đổi trong lượt này, không sửa API/backend hay làm form trả phòng KT-10. Chưa có ảnh chụp/nghiệm thu trực tiếp browser/mobile; không tự ghi đạt. Không commit/push, dừng chờ kiểm UI.

### 20.10 Lượt đề nghị đóng KT-09 — test đạt, chưa đóng do MariaDB mất kết nối trong cleanup (29/10/2026)

**Task / FR / UC:** chỉ đóng KT-09, UC-13/FR-087…090/185; không KT-10. **HEAD/branch:** `519da5b` / `main`, không đổi, chưa stage/commit/push/merge. Đầu lượt các file sửa/thêm đúng nhóm KT-09 backend/migration/schema/test, frontend và tài liệu; không có file KT-07 sửa hiển thị cần tách, không có file ngoài phạm vi. models/index.js có association phục vụ ownership chung nên giữ nguyên file trong nhóm schema/models, không tách hunk. Chưa thực hiện kế hoạch commit vì điều kiện bước2/3 chưa hoàn tất.

**Nghiệm thu do người dùng thực hiện:** người dùng cho biết đã kiểm browser và trả lời **“đã đạt hết”**. Ghi nhận các mục đã kiểm đều đạt; không tự suy 10/10 khi thông tin trước đó nêu rõ **legacy NULL chưa kiểm thật do không có dữ liệu cũ; chéo Chủ trọ chưa kiểm thật do chỉ có một tài khoản**. Hai mục này chỉ có bằng chứng tự động của fixture hai Chủ trọ/legacy. Số dòng N/10, tên browser và mobile chưa được cung cấp rõ; không ghi mobile đạt. Người dùng xác nhận **đã tự áp migration018 lên DB dev, đã Export dự phòng**; tác nhân không kết nối DB dev và không tự xác minh/ap dụng migration ở đó.

#### 20.10.1 Các lượt runner và sửa fixture

Mọi lượt đều qua run-test-suite.js có guard với đích duy nhất ql_phong_tro_tmp_kt01_ci TCP127.0.0.1:3306, TEST_DB_DISPOSABLE=true/TEST_DB_ALLOWED_NAME khớp, upload root OS-temp. Guard xác nhận database vắng trước từng CREATE; không DROP thủ công hoặc đổi tên DB để né lỗi. Cờ TEST_VERIFY_KT09_MIGRATION=true chạy verifier mới trên DB do chính runner tạo. Không chạy verifier lịch sử mặc định, không OCR.

| Lượt / log OS-temp | Kết quả và cleanup thực tế |
|---|---|
| kt09-close-integration.log | Lỗi bootstrap `Table 'ql_phong_tro_tmp_kt01_ci.taikhoan' already exists` dù schema vắng trước CREATE. Runner dọn DB vừa tạo, guard xác nhận vắng sau; metadata InnoDB của đúng disposable sau dọn rỗng. Source chỉ có một CREATE TaiKhoan; chưa đủ bằng chứng xác định nguồn gốc dấu vết môi trường, không tự kết luận do mã gia hạn |
| kt09-close-integration-retry.log | Verifier018 **đạt**: MariaDB10.4.32, forward2/rollback2,39 bảng, invalidPackageRejected=true, giữ3 dòng legacy. Integration đỏ do fixture đặt DA_THANH_LY thiếu ngayThanhLy (CHECK ck_HopDong_6); DB dọn, guard xác nhận vắng |
| kt09-close-integration-fixture.log | Bổ sung ngay_thanh_ly khi fixture DA_THANH_LY và xóa khi trở lại DANG_HIEU_LUC; **không đổi assertion/schema/quy tắc sản phẩm**. Ca HTTP **1/1 đạt**, invariants28 nhóm trước/sau0, runner exit0; DB dọn và guard xác nhận vắng |
| kt09-close-integration-final.log | Bổ sung duyệt gói6 qua HTTP và3 ca ngày đặc biệt qua production service + DB, clock giả chỉ ở tiến trình test, transaction rollback mỗi ca. Assertions xanh nhưng process test giữ pool với timestamp tương lai; đã dừng **chỉ child test PID18456** sau kiểm parent/command để runner finally dọn DB. Guard xác nhận DB vắng sau. Không coi lượt bị dừng này là đạt hậu kiểm |
| kt09-close-integration-verified.log | Thêm test.after sequelize.close() để teardown pool sau clock giả; **ca KT-09 1/1 đạt**, verifier018 đạt, 28 nhóm invariants trước/sau đều0. DROP cuối lượt chờ **Closing tables** (connection221, đã quan sát160 giây), sau đó runner **exit1, read ECONNRESET**; guard hậu kiểm **connect ECONNREFUSED 127.0.0.1:3306**. Có footer uploads after/hash không đổi, nhưng **không có bằng chứng DB đã dọn**. Dừng không thử lại theo yêu cầu người dùng |

Chỉ sửa thêm **tests/kt09-renewal-request.integration.test.js** và tài liệu trong lượt đóng: dữ liệu fixture thanh lý hợp lệ, khẳng định duyệt6 tháng, ca calendar và teardown test. Không sửa mã sản phẩm hay nới assertion. Ba ca calendar:31/08/2026+6→28/02/2027,31/08/2027+6→29/02/2028,29/02/2028+12→28/02/2029; gọi service thật/ghi DB trong transaction rồi rollback, không phải đổi clock của backend HTTP hoặc máy. Lịch sử số tháng/ngày mới được đối chiếu trong cùng transaction.

Ca KT-09 xuyên suốt đã kiểm: gói6/12, ngày client400, null/gói hạn chế, ngoài cửa sổ/hết hạn/thanh lý, duplicate/concurrent chỉ1 request, nhiều hợp đồng/hai khách/hai chủ, owner list/PATCH opaque404 và snapshot không ghi khi từ chối, duyệt tính lại từ ngày hiện tại/không đổi giá, stale409 giữ pending, legacy409→từ chối→gửi lại, lý do và thông báo; hồi quy TRA_PHONG và đề xuất người ở cùng qua shared PATCH, direct renew vẫn409, token401. Đây là **một ca** nhiều assertion, không tăng số test theo checkpoint. Suite contract-lifecycle-transfer riêng **chưa chạy lại trong lượt đóng** vì chưa được chạy DB tiếp sau cleanup đang chờ.

#### 20.10.2 Bộ kiểm tổng, uploads và DB được giữ lại

- Backend unit **210/223 đạt, đúng tên13 lỗi cũ,0skip**, so toàn bộ tên với log guard KT-08A; frontend **121 đạt/1skip**; build **PASS**, syntax17 file và git diff --check **PASS**. Log OS-temp kt09-close-unit.log, kt09-close-frontend.log, kt09-close-build.log. Không sửa lỗi Chủ trọ/previousIncidentId hoặc assertion baseline.
- Uploads thật đầu lượt/sau các lượt runner, unit/frontend/build và lần đọc độc lập: **1 file**, hash **db5cda83020be259b7844e75a1b4637f27cd21fcc49d933fcfc2e44b7fed41cd** không đổi. Footer runner cuối và wrapper sau lỗi cũng xác nhận cùng mốc; canary đạt không đồng nghĩa DROP đạt. Không ghi/xóa/di chuyển upload thật.
- ql_phong_tro_test kiểm bằng transaction READ ONLY: **39 bảng**, hash dữ liệu **4ab00d659c9d20d7ed0ac4383988a64bbc9845ebc652265ec3a6097d866879c0**, hash schema **4b2230d3e9ccf23b4936be9e0cf33b7e7848dab89b22d10e6373911e669f0f92**. Snapshot đầu và hậu kiểm các lượt đầu trùng nhau; **lần snapshot cuối sau lượt calendar bị `Query inactivity timeout`**, nên chưa khẳng định hậu kiểm cuối đã hoàn thành. Không có lệnh ghi vào DB này; không kết nối DB dev/phong_tro/phong_tro_copy_ci.
- Dừng các lượt DB tiếp theo sau timeout; khi runner báo mất kết nối thì **không thử kết nối lại**. Không tự restart XAMPP, KILL SQL, xóa thư mục DB hoặc tạo DB mới. Cuối lượt runner và client đọc snapshot đều đã thoát lỗi; không còn tuyên bố cleanup đang chạy hoặc đã thành công. Chưa đủ bằng chứng kết luận vì sao MariaDB mắc Closing tables rồi mất kết nối; không đổ lỗi cho nghiệp vụ hoặc khẳng định môi trường ổn định.

#### 20.10.3 Điểm dừng và backlog giữ nguyên

**KT-09 vẫn PENDING_VERIFY, chưa DONE và chưa commit.** Điều kiện người dùng yêu cầu bước2/3 xanh chưa thỏa vì chưa chứng minh cleanup/DB vắng và snapshot cuối. Cần kiểm tra tình trạng MariaDB/cleanup đang chờ, sau đó mới tiếp tục từ guard; nếu DB còn tồn tại thì dừng không dùng lại/xóa. Không thử lặp nhiều lần khi mất kết nối, không mở KT-10. Việc user đã áp018 DB dev được ghi nhận riêng, không cho phép agent sửa DB dev.

Giữ backlog:30 ngày so với một tháng lịch; **kẹp cuối tháng đã chốt** (ghi nhận, không phải quyết định còn thiếu); legacy thiếu gói cần Chủ trọ từ chối; KT-08B idempotency/tách ảnh tạm-minh chứng/xem ảnh lịch sử; chuyển upload ra ngoài repo; canary không bảo đảm mất điện/kill; gộp nợ sau thanh lý và bốn khác biệt /debt–billing-summary; thiếu snapshot đơn giá/sản lượng; hoàn vượt cọc vs CHECK, cọc>0 vs≥0; co-tenants list toàn hệ thống;13 lỗi Chủ trọ; bốn việc tách KT-02; fixture meter cũ, kỳ khóa bởi phiếu M+1 không có đường gỡ; OCR thật chưa kiểm. Hai mục browser legacy/cross-owner không được ghi đạt kiểm thật chỉ từ test tự động.

### 20.11 Đóng và commit KT-09 theo xác nhận người dùng (29/10/2026)

**Task / FR / UC:** KT-09 / UC-13, FR-087…090/185. Người dùng xác nhận nguyên văn: **“db đã kết nối lại và test đạt hãy commit KT09 và đánh done”**. Theo xác nhận/ủy quyền này, KT-09 chuyển **DONE**, thay kết luận chờ môi trường của §20.10. Các lỗi môi trường, lần dừng và kết quả chưa hoàn tất trước đó được giữ làm lịch sử, không sửa thành đã đạt ở chính những lượt đó.

**Nguồn bằng chứng:** các kết quả test nghiệp vụ/migration/28 invariants tại §20.10 do tác nhân đã chạy; việc DB phục hồi và test sau phục hồi đạt là **người dùng xác nhận**. Lượt commit không chạy lại integration, tạo/xóa DB, truy vấn DB dev hay các DB được giữ lại; không tự ghi đã kiểm lại cleanup/snapshot SQL sau phục hồi khi chưa chạy. Migration018 trên DB dev do **người dùng tự áp, có Export dự phòng**, không phải tác nhân áp. MySQL8 chưa được kiểm động018 trong các lượt này; kết quả engine thực được ghi là MariaDB10.4.32.

**Nghiệm thu trình duyệt:** người dùng trước đó trả lời “đã đạt hết”; ghi các mục đã kiểm đều đạt. **Legacy NULL** (không có dữ liệu cũ) và **chéo Chủ trọ** (chỉ một tài khoản) vẫn **chưa kiểm thật, chỉ có bằng chứng tự động**. Không tự suy thành10/10 hoặc mobile đạt; N/10, tên browser, trạng thái mobile chưa cung cấp rõ. Tab Trả phòng tiếp tục chỉ placeholder thuộc KT-10, không form/API.

**Git / nhóm commit:** đầu lượt main/`519da5b`, chỉ đúng các nhóm KT-09; không có KT-07 ngoài phạm vi. Không tách hunk của file dùng chung; schema/models/helper/verifier và schema-contract cùng nhóm; route/service/unit/integration/fixture/manifest/AUTHZ_MATRIX cùng nhóm; frontend gồm owner legacy notice/rental-info/tenant requests/model/CSS/test cùng nhóm; docs riêng. git add theo đường dẫn cụ thể, xem cached stat/check trước từng commit.

| Commit | Nội dung |
|---|---|
| `4705f0e` | Migration018 + rollback, data2/model/association, helper clamp, runner/verifier disposable, schema-contract test |
| `3df13c9` | Server context/package/lock/scope/approval, test KT-09, fixture regression, route manifest cùng AUTHZ_MATRIX |
| `5f208bf` | UI hai tab, ngày server/formatter, trạng thái/lý do, placeholder Trả phòng, legacy notice Chủ trọ và frontend test |
| `d455de0` | khachthue.md DONE và docs/KT09_RENEWAL_MIGRATION.md |

**Kiểm tra trước commit:** backend `node --env-file=.env.test.local scripts/run-test-suite.js unit` **210/223 đạt, đúng13 lỗi cũ,0skip**, so toàn bộ tên với mốc KT-08A; frontend `node --test --test-concurrency=1 tests/*.test.mjs` (danh sách file tương đương) **121 đạt,0lỗi,1skip**; build **PASS**, syntax17 file/diff **PASS**. Không sửa assertion/lỗi baseline. Canary uploads thật trước/sau các lần kiểm: **1 file**, hash **db5cda83020be259b7844e75a1b4637f27cd21fcc49d933fcfc2e44b7fed41cd** không đổi. Không sửa mã sản phẩm/test/.env trong lượt commit; chỉ cập nhật tài liệu và stage/commit nhóm đã duyệt. Log OS-temp kt09-commit-unit.log/frontend.log/build.log.

Backlog §20.10.3 giữ nguyên:30 ngày vs một tháng lịch; quy tắc kẹp cuối tháng đã chốt; request legacy cần Chủ trọ từ chối; KT-08B; di chuyển upload ra ngoài repo/canary mất điện; gộp nợ sau thanh lý/bốn khác biệt debt-summary; thiếu snapshot lịch sử; hoàn vượt cọc vs CHECK/cọc>0 vs≥0; co-tenants list;13 lỗi Chủ trọ/bốn việc KT-02; fixture meter cũ/khóa phiếu M+1; OCR thật chưa kiểm. Không làm KT-10, không push/merge; chờ lệnh tiếp theo.

**Kiểm cuối sau commit d455de0:** chạy lại backend unit **210/223, đúng tên13 lỗi cũ,0skip**; frontend **121 đạt/1skip**, build **PASS**. Uploads thật trước/sau vẫn1 file/cùng hash nêu trên. Không DB/integration trong lượt commit; không thay đổi mã sau các kiểm tra. Commit tài liệu hash cuối chỉ cập nhật §6/§20.11, hash chính nó xem git log; không push.

## 21. KT-10 — Bước 1: xác minh yêu cầu trả phòng và ngoại lệ trả sớm (29/10/2026)

### 21.1 Phạm vi, Git và nguồn đã đọc

**Task / FR / UC:** KT-10; UC-14, FR-091…094, BR-45; đối chiếu UC-15/16/29, FR-109/186, SM-01/05, BR-13. Phụ thuộc KT-03. Chỉ xác minh/lập kế hoạch, chưa triển khai, không KT-11.

**HEAD / branch trước-sau:** `8e07858` / `main`. Đầu lượt `git status --short` sạch. Năm commit gần nhất: `8e07858`, `d455de0`, `5f208bf`, `3df13c9`, `4705f0e`. Cuối lượt chỉ khachthue.md thay đổi; không stage/commit/push/merge.

**Source + test đã đọc:** AGENTS.md; khachthue.md §2/3/6/8/9/12/13/20 và mô tả KT-10; SRS.md UC-14/16, FR-091…094/109/186, BR-45, SYS-04; data2.md; backend src/models/schema.js, models/index.js; src/routes/mvp.routes.js; src/services/{moveOutRequest,moveOut,renewalRequest,contractLifecycle,ownership,propertyAccess}.service.js; src/utils/businessDate.util.js; src/jobs/cron.jobs.js; middleware auth.js/authorize.js; docs/AUTHZ_MATRIX.md. Frontend: src/modules/tenant/{tenant-requests.tab.js,tenant-renewal.model.mjs}, src/modules/residents-contracts/requests.tab.js, src/modules/operations/move-outs.tab.js. Test liên quan: critical-move-out-rules.test.js, frontend-move-out-contract.test.js, move-out-request-lifecycle.integration.test.js, move-out.integration.test.js và các phần hồi quy requests của kt09-renewal-request.integration.test.js. Đây là bằng chứng đọc mã, không phải kết quả chạy trong lượt này.

### 21.2 Endpoint thực tế, quyền và phạm vi

Các route dưới đây nằm trong mvp.routes.js, mount `/api/v1`, qua middleware auth: xác minh JWT, tài khoản hoạt động và dấu vân tay mật khẩu; token mất hiệu lực → 401; token buộc đổi mật khẩu bị chặn 403 riêng theo KT-02.

| Endpoint | Guard / scope thực tế | ID thiếu, khác khách/chủ và khoảng trống |
|---|---|---|
| POST `/api/v1/requests`, type TRA_PHONG | KHACH_THUE; tự tìm một HopDong DANG_HIEU_LUC/SAP_HET_HAN của khách từ JWT | Không nhận contractId làm lựa chọn; nhiều hợp đồng bị chọn không có thứ tự. Không có hợp đồng → 404 nhưng thiếu mã RESOURCE_NOT_FOUND. Chưa có đường yêu cầu theo contractId để kiểm 404 chéo hợp đồng; phải thiết kế khi bổ sung chọn hợp đồng. CHU_TRO → 403 |
| GET `/api/v1/requests` | KT-09: tenant lọc ma_khach_thue từ JWT; landlord lọc phòng/căn sở hữu theo subtype → hợp đồng | List không có ID đích; request người khác bị loại. Không có GET requests/:id. Tenant được whitelist nhưng chưa có chi tiết trả phòng |
| PATCH `/api/v1/requests/:id` | CHU_TRO; assertOwned(request) trong transaction, trước kiểm trạng thái/ghi | ID không tồn tại hoặc thuộc chủ khác cùng 404 RESOURCE_NOT_FOUND khi payload quyết định hợp lệ; KHACH_THUE → 403. Bao phủ cả TRA_PHONG, GIA_HAN và đề xuất người ở cùng. Request đã xử lý → 409 |
| POST `/api/v1/requests/:id/revoke` | CHU_TRO nhưng **chưa assertOwned** ở route/service | **Lỗ hổng ghi chéo Chủ trọ còn lại**: chủ A có thể rút duyệt yêu cầu TRA_PHONG của B nếu thỏa trạng thái/ngày. Missing → REQUEST_NOT_FOUND, foreign có thể thành công hoặc lộ trạng thái qua 409. Có thể đổi request/phòng, ghi audit/thông báo. Tenant → 403 |
| GET `/api/v1/move-outs` | CHU_TRO; scope căn → phòng → hợp đồng → chi tiết trả phòng | List không lộ chủ khác theo truy vấn hiện tại, nhưng trả mọi trạng thái yêu cầu, không chỉ đã duyệt; chỉ bổ sung ma_hop_dong, thiếu ngày dự kiến/ngày được duyệt |
| GET `/api/v1/move-outs/:contractId/context` | CHU_TRO; assertOwned(contract) | Chủ khác/ID không tồn tại → 404 RESOURCE_NOT_FOUND; tenant → 403; hợp đồng mình đã thanh lý → 409. Context thanh lý, không dùng làm context gửi yêu cầu tenant |
| POST `/api/v1/move-outs/:contractId/settle` | CHU_TRO; assertOwned(contract) trong transaction | Với checklist hợp lệ: foreign/missing → 404 RESOURCE_NOT_FOUND; tenant → 403. Có validation checklist trước transaction nên payload sai có thể bị 422 trước guard; không suy khác biệt đó là bằng chứng tồn tại ID |
| POST `/api/v1/move-outs/:id/deposit-refunds` | CHU_TRO; assertOwned(moveOut) trước tìm khóa idempotency | Với payload hợp lệ: foreign/missing → 404 RESOURCE_NOT_FOUND; tenant → 403. `id` là biên bản, không phải yêu cầu; validation số tiền/khóa diễn ra trước transaction |

ownership.service.js đã map `request` TRA_PHONG qua YeuCauTraPhong → HopDong → PhongTro → căn; tái dùng được, không cần hệ quyền mới. Chưa có kiểm thử động trong lượt này; đây là kết luận tĩnh trên code, không khẳng định mọi payload lỗi có cùng thứ tự validation.

### 21.3 Payload, thời gian, điều kiện và trùng yêu cầu

**Payload đang chạy:** `{type:"TRA_PHONG", content, date}` hoặc alias `expectedMoveOutDate`; `earlyReturnReason` tùy chọn. `content` rỗng bị thay bằng chuỗi TRA_PHONG; ngày/lý do có thể NULL. Hợp đồng được tìm ngoài transaction, chỉ theo enum DANG_HIEU_LUC/SAP_HET_HAN và khách JWT. Không kiểm ngày hết hạn thực, phòng đang xử lý, biên bản đã tồn tại hoặc hợp đồng khác được khách chọn. Client không tự đổi hợp đồng/ngày được duyệt, nhưng server hiện chưa thực thi đủ điều kiện gửi của SRS.

**Mốc 30 ngày thực tế:** chỉ kiểm ở `moveOutRequest.service.js:approve`, lấy ngày nghiệp vụ của **YeuCau.ngay_gui + 30 ngày lịch**, không phải ngày duyệt/ngày kết thúc hợp đồng. businessDate mặc định Asia/Ho_Chi_Minh; addBusinessDays là cộng ngày lịch dù tên có chữ Business. Ví dụ gửi ngày **29/10/2026** tại Việt Nam → mốc thường **28/11/2026**; 27/11 cần ngoại lệ. Ngày duyệt có thể khác ngày đề nghị: ưu tiên approvedMoveOutDate, sau đó ngay_tra_du_kien.

**Khoảng trống:** POST chưa bắt buộc ngày/nội dung/lý do ngoại lệ, chưa chặn ngày quá khứ, chưa kiểm 30 ngày. APPROVE chỉ kiểm chuỗi dạng yyyy-mm-dd và lý do nếu trước mốc 30; chưa chặn ngày trước hôm nay. businessDate trả nguyên chuỗi khớp regex nên không xác minh ngày lịch có thật (ví dụ 31/02); chuỗi không parse được có thể ném RangeError. Không coi validation DATEONLY/DB là API validation đầy đủ hoặc mặc định hứa lỗi 4xx. Cần kiểm lịch thật ở server, chưa sửa helper dùng chung trong Bước 1.

**Ngoại lệ:** lý do khi duyệt lấy body.earlyReturnReason hoặc body.reason, rồi fallback lý do khách đã gửi. Vì vậy owner PATCH chỉ status cũng có thể duyệt sớm bằng lý do khách mà không nhập thỏa thuận riêng. Owner UI hiện chỉ hỏi xác nhận rồi gửi status, không có form ngày được duyệt/lý do ngoại lệ. SRS UC-16 yêu cầu Chủ trọ kiểm ngày không trước hôm nay và ghi lý do/ngày thỏa thuận; cần duyệt phạm vi UI tối thiểu của Chủ trọ, không tự mở sửa thanh lý.

**Trùng/race:** nhánh TRA_PHONG không tìm pending, không khóa hợp đồng; chỉ hai INSERT cha/con trong một transaction. YeuCau có index tra cứu, không có unique một TRA_PHONG chờ theo hợp đồng. Có thể tạo trùng tuần tự/song song. KT-09 khóa hợp đồng nhưng chỉ kiểm pending GIA_HAN; hai loại hiện có thể cùng chờ, và yêu cầu trả phòng đã duyệt không chặn gửi thêm. Đề xuất serialize trên hàng HopDong rồi kiểm trạng thái các request trong cùng transaction, không DDL; quy tắc xung đột phải được chốt tại §21.5.

**Schema hiện có:** YeuCau lưu type/trạng thái CHO_XU_LY/DA_PHE_DUYET/TU_CHOI/DA_RUT, nội dung, ngày gửi/duyệt/rút, lyDoXuLy và người xử lý. YeuCauTraPhong đã có maHopDong, ngayTraDuKien, ngayTraDaDuyet, lyDoTraSom; các trường ngày/lý do nullable cho legacy. Lý do từ chối ở YeuCau.lyDoXuLy. **Chưa cần DDL** cho các yêu cầu nêu trên; không tự thêm cột phân tách lý do khách và thỏa thuận Chủ trọ hoặc backfill legacy. Nếu cần lưu hai bản lý do riêng bất biến thì phải trình thiết kế mới để duyệt.

### 21.4 Duyệt, tiến độ, đến hạn và thanh lý

1. **Tạo:** lưu cha/con CHO_XU_LY; nhánh TRA_PHONG hiện chưa thông báo Chủ trọ hoặc audit tạo, lệch FR-094/NTF-06. Không đổi hợp đồng/phòng/cọc.
2. **Từ chối:** shared PATCH yêu cầu reason bắt buộc, lưu TU_CHOI, ngày xử lý/người xử lý, thông báo khách kèm lý do + audit trong một transaction. Không gọi approve/settle.
3. **Duyệt:** shared PATCH lưu DA_PHE_DUYET; approve khóa detail/hợp đồng, chỉ chặn thiếu hợp đồng hoặc DA_THANH_LY (chưa chặn HET_HAN), lưu ngayTraDaDuyet/lý do. Thông báo khách hiện chỉ báo đã duyệt, không chứa ngày thỏa thuận. **Không gọi settle, không đổi trạng thái hợp đồng/phòng, không khấu trừ/hoàn cọc, không khóa tài khoản.**
4. **Đến hạn:** cron.jobs.js có lịch kiểm giờ cấu hình moveOutJobHour, named lock qua scheduled/withNamedLock. processDueMoveOuts dùng ngày Việt Nam mặc định; xử lý ngày đã duyệt **≤ hôm nay** để bù lượt cron bị lỡ, chỉ request DA_PHE_DUYET, hợp đồng chưa thanh lý, phòng DANG_THUE → DANG_XU_LY_TRA_PHONG. Không thanh lý/đổi tiền. Hiện thông báo khách + audit; SYS-04 yêu cầu thông báo Chủ trọ nên cần bổ sung người nhận theo căn nếu duyệt phạm vi. Cron chọn actor mặc định là một Chủ trọ hoạt động đầu tiên, không gắn theo căn; ghi nhận điểm cần review, không tự thay cơ chế cron trong KT-10. Giờ chạy đọc timezone cấu hình nhưng service ngày dùng Asia/Ho_Chi_Minh mặc định; cần giữ một quy ước ngày Việt Nam khi triển khai, không đổi ngưỡng/lịch cron ngoài duyệt.
5. **Rút duyệt:** Chủ trọ có lý do, chỉ trước ngày đã duyệt, chưa DA_THANH_LY/chưa có BienBanTraPhong; lưu DA_RUT và giữ lịch sử, thông báo/audit trong transaction. Cron sẽ bỏ request đã rút. Tuy nhiên thiếu scope nêu trên; service còn đặt phòng về DANG_THUE nếu đang ở trạng thái khác, không kiểm riêng mọi trạng thái bắt đầu thanh lý. Cần vá quyền và kiểm thử điều kiện hiện có; không tự đổi quy tắc rút duyệt. Tenant không có route tự hủy.
6. **Thanh lý thật:** endpoint settle riêng kiểm quyền, chưa có biên bản, phòng DANG_XU_LY_TRA_PHONG và có request đã duyệt. Lập BienBanTraPhong, tính/ghi quyết toán, khấu trừ/bù cọc/nợ sau thanh lý, chuyển người ở DA_ROI, hợp đồng DA_THANH_LY, phòng TRONG, lịch sử/audit/thông báo. Chỉ khóa tài khoản Khách thuê khi **không còn hợp đồng khác DANG_HIEU_LUC/SAP_HET_HAN**. Hoàn tiền thực tế qua deposit-refunds riêng, không suy đã hoàn chỉ từ số quyết toán. Không đề xuất sửa công thức hoặc luồng này trong KT-10.

**Tenant thấy gì hiện tại:** GET requests có trạng thái/ngày gửi/ngày duyệt/ly_do_xu_ly và roomId, nhưng không có ngày dự kiến/ngày được duyệt/lý do trả sớm/contractId của TRA_PHONG. Không có trạng thái DA_HOAN_TAT cho request; thanh lý không đổi request khỏi DA_PHE_DUYET. Muốn hiển thị tiến độ phải trả rõ trạng thái hợp đồng/phòng/biên bản bằng dữ liệu server, không suy từ status yêu cầu. Sau khóa tài khoản JWT bị 401 theo KT-01; không hứa tenant tiếp tục xem lịch sử sau thanh lý nếu không còn hợp đồng hiệu lực. Màn tenant hiện chỉ placeholder Trả phòng, không form/API riêng; có thể tái dùng shell, hai tab, formatter, badge, 401 và cách giữ form của KT-09.

### 21.5 Quyết định cần duyệt trước Bước 2

| Mục | Đề xuất để chủ dự án chốt — CHƯA áp dụng |
|---|---|
| Chọn hợp đồng / trùng | Chọn contractId từ context hợp đồng của chính khách, assertOwned và kiểm chuỗi khách → hợp đồng → phòng → căn trong transaction. Chặn pending TRA_PHONG theo từng hợp đồng; có chặn thêm khi đã có lịch trả được duyệt chưa rút hay không? Chưa tự chọn phạm vi trùng toàn khách nếu có nhiều hợp đồng |
| Gia hạn và trả phòng | Khi cùng hợp đồng có GIA_HAN CHO_XU_LY hoặc đã có lịch trả được duyệt, có chặn tạo/duyệt loại còn lại không? Đề xuất chặn xung đột bằng 409 và yêu cầu Chủ trọ xử lý/từ chối/rút duyệt theo quyền hiện có; không tự hủy request hoặc đảo quyết định. Nếu cần chặn cả chiều GIA_HAN thì phải duyệt sửa tối thiểu service KT-09 |
| Ngày trả và hết hạn | Server kiểm ngày lịch thật, ngày đề nghị/ngày duyệt không trước hôm nay; mốc thường = ngày gửi Việt Nam +30, ngày sớm hơn bắt buộc lý do và Chủ trọ duyệt ngoại lệ. SRS đã chốt phần này. Cần quyết định bổ sung: ngày trả có được vượt ngày hết hạn hợp đồng không? Request gửi lúc còn hiệu lực nhưng hợp đồng HET_HAN trước lúc duyệt/đến ngày trả được xử lý thế nào? Không tự gia hạn, tự tính tiền hoặc tự phạt |
| Ngoại lệ do Chủ trọ quyết định | Duyệt thay đổi tối thiểu màn Chủ trọ: thấy ngày đề nghị/lý do, nhập hoặc xác nhận rõ ngày thỏa thuận và lý do ngoại lệ; không duyệt sớm chỉ dựa vào fallback reason của khách. Có thể dùng các cột sẵn có nếu chấp nhận lưu lý do cuối cùng, không yêu cầu giữ hai lý do riêng |
| Scope và thông báo | Duyệt vá assertOwned cho revoke trước mọi tác dụng phụ, foreign/missing 404 RESOURCE_NOT_FOUND; tạo yêu cầu thông báo đúng Chủ trọ và audit trong transaction; kết quả có ngày được duyệt. Có đưa bổ sung thông báo Chủ trọ khi đến hạn (SYS-04) vào KT-10 không? Phần thanh lý/quyết toán/hoàn cọc và lịch chạy cron giữ nguyên |

Không có cơ sở để tự định nghĩa khấu trừ/phạt khi báo trước dưới 30 ngày; BR-45 cấm tự phạt. Các quyết định tiền/cọc đang chờ tại §12/13/20 giữ nguyên. Ngưỡng cảnh báo hợp đồng 30 ngày vs một tháng lịch không phải mốc báo trước BR-45; không gộp hai quy tắc.

### 21.6 Hợp đồng API và file dự kiến — chỉ đề xuất

**Đề xuất một endpoint chỉ đọc** `GET /api/v1/me/move-out-context`, KHACH_THUE; không nhận tenantId/roomId/contractId tùy ý từ query/body/header. Context liệt kê các hợp đồng của khách JWT và thông tin đủ để chọn hợp đồng; không tái dùng context thanh lý của Chủ trọ vì chứa dữ liệu/quyền khác.

Response dự kiến: `{today, minimumNormalMoveOutDate, contracts:[{contractId, roomName, buildingName, contractStatus, currentEndDate, eligible, reasonCode, pendingRequest, approvedRequest, pendingRenewal}]}`. Những object request chỉ whitelist ID/trạng thái/ngày cần thiết; không lộ khách khác/ghi chú nội bộ. Phòng/căn lấy từ FK hợp đồng, không lấy client. Không hợp đồng → 200 contracts:[]; sai vai trò403. Tên field/codes và điều kiện eligible sẽ chốt cùng §21.5; đây chưa phải API có sẵn.

POST requests nhánh TRA_PHONG dự kiến nhận `{type, contractId, expectedMoveOutDate, content, earlyReturnReason?}` (cần quyết định giữ alias date để hồi quy client đang dùng). Server kiểm lại ngày/trạng thái/quyền/trùng tại thời điểm ghi, kể cả context đã tải từ hôm trước. Foreign/missing contract → cùng404 RESOURCE_NOT_FOUND; dữ liệu không hợp lệ →4xx có mã riêng, không ghi. Bổ sung GET requests `moveOut` whitelist cho hai vai trò gồm contractId, requestedDate, approvedDate, earlyReturnReason, trạng thái tiến độ server; vẫn giữ fields đang dùng và nhánh renewal. Không cần GET request/:id mới nếu list đã đáp ứng.

| File dự kiến ở Bước 2 | Mục đích / giới hạn |
|---|---|
| backend src/routes/mvp.routes.js | Context tenant mới, dispatch create TRA_PHONG vào service, truyền actor/quyền revoke; shared PATCH bảo toàn các loại khác |
| backend src/services/moveOutRequest.service.js | Context/create/validate/khóa contract/chống trùng/duyệt ngoại lệ/rút duyệt có scope; thông báo/audit; chỉ phần được duyệt, không tính tiền |
| backend src/services/renewalRequest.service.js | Bổ sung moveOut whitelist vào list dùng chung; chỉ sửa guard xung đột gia hạn nếu được duyệt rõ |
| backend tests/kt10-move-out-request.test.js, tests/kt10-move-out-request.integration.test.js (mới) | Validation/quyền/race/snapshot/vòng đời; cập nhật fixture integration cũ chỉ khi quy tắc đã được duyệt làm dữ liệu thử không còn hợp lệ, không nới assertion |
| backend tests/authz-route-manifest.test.js và docs/AUTHZ_MATRIX.md | Đồng bộ context mới và phạm vi revoke; cùng commit với route khi được phép commit |
| frontend src/modules/tenant/tenant-requests.tab.js, tenant-move-out.model.mjs (mới), tenant-requests.css nếu cần | Thay placeholder bằng form/ngày/lý do/kết quả từ server, reuse tokens/card/grid/badge/formatter/accessibility của KT-09; giữ Gia hạn |
| frontend src/modules/residents-contracts/requests.tab.js | Chỉ phần duyệt TRA_PHONG bắt buộc: xem đề nghị/ngày, xác nhận ngoại lệ và ngày thỏa thuận; giữ gia hạn/legacy/proposal/reject/revoke |
| frontend tests/kt10-move-out-request.test.mjs (mới), test KT-09 liên quan | Kiểm form/trạng thái/XSS/401/giữ dữ liệu/tab và hồi quy Gia hạn |
| khachthue.md | Quyết định được duyệt, bằng chứng, giới hạn/checklist và trạng thái |

Danh sách CSS là có điều kiện sau khi đọc style cụ thể trước code; nếu đổi danh sách sẽ báo trước. Không đề xuất sửa moveOut.service.js, schema/models/data2/migration/.env hoặc màn quyết toán. ownership/propertyAccess và helper ngày được tái dùng; nếu phải sửa helper dùng chung sẽ trình danh sách/test hồi quy trước, tránh đổi behavior ngoài KT-10. **Rủi ro DB:** chưa cần DDL; tác vụ ghi request/decision/audit/notice phải atomic, scope trước ghi; chỉ chạy động sau duyệt qua disposable có guard, không vào DB dev/test bảo vệ.

### 21.7 Kế hoạch test và báo cáo theo §6

- Unit: ngày lịch thật/NULL/thiếu/trống/quá dài; ngày quá khứ/hôm nay; boundary29/30/31; giao ngày UTC–Asia/Ho_Chi_Minh; ngày nhuận/cuối tháng; mốc duyệt lấy ngày gửi; lý do ngoại lệ bắt buộc. Tất cả điều kiện từ server, client chỉ hiển thị/format.
- Integration sau duyệt: hợp đồng DANG_HIEU_LUC/SAP_HET_HAN/HET_HAN/DA_THANH_LY, ngày hết hạn thực dù cron chưa cập nhật, đã có biên bản/phòng xử lý; nhiều hợp đồng; pending và lịch đã duyệt; duplicate tuần tự/concurrent chỉ một pending; race với gia hạn theo quyết định §21.5, serialize cùng contract.
- Hai khách cùng Chủ trọ và khác Chủ trọ: JWT scope/context/list/contractId, foreign và missing404 cùng response; landlord A không PATCH/revoke B, tenant không PATCH/revoke/settle/refund; 401 token mất hiệu lực. Snapshot từ chối không đổi DB/audit/notification, GET không ghi; lỗi notification/audit rollback cả request/detail.
- Duyệt/từ chối/rút và tenant thấy lý do/ngày: snapshot chứng minh approve chỉ đổi request/detail/notice/audit, **không thanh lý/đổi hợp đồng/phòng/cọc/tài khoản/tiền**. Cron trước ngày không đổi phòng, đúng/sau ngày chỉ chuyển trạng thái phòng một lần, không settle; rút trước hạn hủy lịch/giữ lịch sử, sau hạn/có biên bản bị chặn theo phạm vi duyệt. Hồi quy Chủ trọ thanh lý/hoàn cọc bằng suite hiện có, không sửa công thức.
- Frontend: chưa có hợp đồng, nhiều/một hợp đồng; thông thường/ngoại lệ/không đủ điều kiện; yêu cầu chờ/duyệt/từ chối/rút; ngày dd/mm/yyyy, không suy tiền/cọc; giữ form khi lỗi, double-submit, loading/empty/error/retry, 401 KT-01, escape nội dung/lý do/phòng, bàn phím/mobile; bảo toàn Gia hạn và các loại shared requests.
- Phép thử phủ định dự kiến: bỏ scope revoke/POST contract; bỏ kiểm ngày/lý do; bỏ khóa/chặn pending (test concurrent phải đỏ); bỏ điều kiện trạng thái/hủy lịch; kiểm không có gọi settle từ duyệt. Mỗi lần phải thấy đúng test đỏ rồi khôi phục xanh. Không thực hiện trong Bước 1.
- Test có filesystem chỉ dùng OS-temp và đối chiếu hash uploads thật trước/sau. Integration chỉ sau duyệt với runner có guard trên ql_phong_tro_tmp_kt01_ci chưa tồn tại, tự tạo/dọn; không truy cập DB dev/phong_tro/phong_tro_copy_ci hay ghi ql_phong_tro_test; không OCR thật, không seed/migration/schema/.env ngoài phạm vi.

**Danh sách file đã sửa trong lượt này:** chỉ khachthue.md (§6 và §21). **Backend unit / integration / invariants / frontend test / build / negative probes / UI-mobile:** **CHƯA CHẠY theo yêu cầu**. Baseline lịch sử §20.11 là unit210/223 đúng13 lỗi cũ, frontend121 đạt/1skip, không phải kết quả xác minh mới. **Regression Chủ trọ:** mới đối chiếu source và test đã có; chưa có bằng chứng động mới. Không chạy node/import app, không kết nối DB, không thao tác uploads, không sửa mã/test/.env, không commit/push.

**Git diff/check/status:** git diff --check đạt; Git chỉ cảnh báo chuẩn hóa LF/CRLF, không có lỗi khoảng trắng. Status chỉ `M khachthue.md`; HEAD/branch không đổi.

**Trạng thái:** Bước 1 hoàn thành; KT-10 giữ **TODO**, triển khai **BLOCKED chờ duyệt §21.5/§21.6**, chưa có mã để ghi PENDING_VERIFY. Chưa làm KT-11. Dừng chờ chủ dự án chốt phạm vi, xung đột request và quy tắc ngày ảnh hưởng thời hạn trước Bước 2.

### 21.8 KT-10 Bước 2 — quyết định được duyệt và triển khai (30/10/2026)

**Task / FR / UC:** KT-10, UC-14/FR-091…094/BR-45; chỉ thay đổi tối thiểu shared requests, không KT-11. Người dùng duyệt năm quyết định trong prompt đính kèm, sau đó duyệt commit riêng tài liệu Bước1. Đã `git add -- khachthue.md`, kiểm cached stat/name chỉ một file, commit **7954bd7 — docs: record KT-10 step 1 verification**; xác nhận working tree sạch ngay sau commit. Điều kiện sạch được người dùng coi là thỏa; ghi hash trong §6 là thay đổi tài liệu của Bước2, không tự commit tiếp. HEAD/branch hiện **7954bd7 / main**, tag local **checkpoint-before-kt10**. Không push/merge.

**Quyết định thay trạng thái chờ tại §21.5:** chống trùng theo hợp đồng bằng khóa transaction; chặn xung đột GIA_HAN–TRA_PHONG hai chiều khi đối phương CHO_XU_LY/DA_PHE_DUYET, cả gửi và duyệt; kiểm ngày Việt Nam thực, thường = ngày gửi+30 ngày lịch, trả sớm cần lý do và quyết định Chủ trọ; không sau ngày hết hạn hiện tại, duyệt stale/expired trả409 giữ request chờ; Chủ trọ xác nhận ngày/lý do nhưng không thanh lý; revoke assertOwned trước ghi; thông báo mới/đến hạn đúng Chủ trọ sở hữu căn. **Không DDL**. Quy tắc “không vượt ngày hết hạn” là quyết định triển khai mới chưa có trong SRS, giữ trong mục cần đối chiếu SRS; không tự sửa SRS. Các request gia hạn đã duyệt vẫn có trạng thái DA_PHE_DUYET, vì vậy cũng được tính là xung đột theo đúng phạm vi người dùng duyệt, không tự tạo trạng thái hoàn tất/hủy.

**API cuối:** thêm GET `/api/v1/me/move-out-context`, KHACH_THUE; query/body hoặc header khai scope bị400 INVALID_MOVE_OUT_PAYLOAD; tenantId chỉ từ JWT. Response whitelist `{today,minimumNormalMoveOutDate,contracts:[{contractId,buildingName,roomName,contractStatus,currentEndDate,eligible,reasonCode}]}`; nhiều hợp đồng có thứ tự ngày hết hạn DESC, ID ASC; không hợp đồng →200 contracts:[]; Chủ trọ403. Create TRA_PHONG yêu cầu contractId của chính khách (assertOwned + kiểm tenant/FK phòng/căn), content1…1000, expectedMoveOutDate dạng yyyy-mm-dd; giữ alias date có cùng validation để fixture/client hợp lệ chuyển tiếp, hai alias khác nhau400. Không nhận roomId/tenantId/mốc client. Ngày quá khứ/sai/sau hết hạn hoặc sớm thiếu lý do →400 có mã riêng. Duyệt kiểm lại ngày/trạng thái/phòng/biên bản/xung đột, lỗi stale409; lý do ngoại lệ phải được Chủ trọ gửi rõ, không fallback âm thầm từ lý do khách. Shared PATCH khóa contract trước request; helper conflict dùng locking read trong transaction để tránh snapshot cũ khi có hai lượt đồng thời. Create khóa cùng HopDong nên chỉ một POST tạo được pending. GET requests bổ sung object moveOut whitelist (ngày đề nghị/duyệt, mốc từ ngày gửi, lý do, contractStatus/settled), giữ renewal và các trường cũ; tenant không nhận người xử lý/ghi chú nội bộ. Không thêm route sửa/hủy cho khách.

**File đã sửa/thêm, vì sao:**

| Nhóm | File | Thay đổi |
|---|---|---|
| Backend | src/routes/mvp.routes.js | Context mới, dispatch create, guard scope input, khóa contract trước quyết định, thông báo kết quả có ngày duyệt |
| Backend | src/services/moveOutRequest.service.js | Context/whitelist/date validation/create atomic/duplicate/conflict; revalidation approval; scope revoke; thông báo đúng chủ khi đến hạn |
| Backend | src/services/requestConflict.service.js (mới) | Lookup request theo hợp đồng bằng current locking read, guard xung đột dùng chung hai chiều, không DDL |
| Backend | src/services/renewalRequest.service.js | Guard conflict tại context/create/approve gia hạn; whitelist moveOut trong list. Gói6/12, helper kẹp tháng/giá/lịch sử giữ nguyên |
| Quyền | tests/authz-route-manifest.test.js + docs/AUTHZ_MATRIX.md | 132 route/digest mới, phân loại context/POST/revoke; phải cùng commit với route khi được phép commit |
| Backend test | tests/kt10-move-out-request.test.js + tests/kt10-move-out-request.integration.test.js (mới) | 12 unit, một ca HTTP nhiều checkpoint: hai khách/hai chủ, nhiều hợp đồng, dates/race/conflict/401/403/404/snapshot/no-liquidation/notices |
| Fixture hồi quy | tests/kt09-renewal-request.integration.test.js | Trả phòng dùng một hợp đồng riêng chưa có gia hạn đã duyệt và gửi contractId; không đổi assertion gia hạn/calendar/quyền |
| Fixture hồi quy | tests/move-out-settlement.integration.test.js | Gửi contractId; hai phiếu fixture kỳ vọng đã phát hành bổ sung da_gui=true/ngay_gui theo CHECK có sẵn; giữ mọi assertion số tiền |
| Fixture chuyển tiếp | tests/move-out.integration.test.js | Gửi contractId và ngày Việt Nam dạng chuẩn, thay timestamp ISO cũ; ca riêng này chưa chạy trong lượt này, không tính vào7 ca integration đạt |
| Frontend tenant | src/modules/tenant/tenant-requests.tab.js, tenant-renewal.model.mjs | Tab Trả phòng tải context khi chọn; giữ state Gia hạn/keyboard, refresh chéo sau gửi; bỏ thông báo placeholder cũ, thêm lý do conflict Gia hạn |
| Frontend tenant | src/modules/tenant/tenant-move-out.model.mjs + tenant-move-out.panel.mjs (mới) | Form/select hợp đồng/ngày/nội dung/lý do; min/max/eligible từ server; không tự cộng ngày/tiền; badge/lịch sử/ngày dd/mm/yyyy; loading/error/retry/giữ draft/chống gửi đôi/401/XSS |
| Frontend owner | src/modules/residents-contracts/requests.tab.js | Hiển thị ngày đề nghị/mốc/ngày duyệt/lý do; reuse openFormModal cho ngày/thỏa thuận khi duyệt TRA_PHONG; giữ reject/revoke/Gia hạn/legacy/proposal |
| Frontend test | tests/kt10-move-out-request.test.mjs (mới), tests/kt09-renewal-request.test.mjs | 7 test KT-10; đổi kỳ vọng placeholder thành tab thật, giữ assertion nghiệp vụ Gia hạn/draft/keyboard/network/401 |
| Tài liệu | khachthue.md | §6/KT-10 và §21.8–21.10, hash commit Bước1 và bằng chứng/chưa kiểm |

Không cần sửa CSS mới: form trả phòng reuse class cục bộ tenant-requests.css/contracts.css hiện có cùng các token/card/grid/badge/nút; không đổi global style hoặc tạo hệ UI mới. Không sửa moveOut.service.js, cron schedule, schema/models/data2/migration/.env/luồng ghi tiền. Tài khoản sau thanh lý giữ chính sách hiện hành.

### 21.9 Bằng chứng chạy, baseline và giới hạn

**Mốc trước code:** backend `node --env-file=.env.test.local scripts/run-test-suite.js unit`:210/223 đạt,13 fail cũ,0skip; frontend `node --test --test-concurrency=1 tests/*.test.mjs`:121 đạt/1skip. Log OS-temp kt10-baseline-unit.log, kt10-baseline-frontend.log.

**Mốc cuối:** backend cùng lệnh **222/235 đạt, đúng tên13 lỗi cũ,0skip**; đối chiếu tự động danh sách tên lỗi baseline/cuối sau decode BOM log: BASELINE_NAMES_IDENTICAL=13, không chỉ so số lượng. 12 test KT-10 mới xanh. Frontend **128 đạt/1skip,0fail** (7 mới), `npm run build` **PASS**. `node --check` các17 JS/mjs thay đổi và `git diff --check` **PASS** (Git chỉ cảnh báo chuẩn hóa LF/CRLF). Log OS-temp kt10-final-unit.log, kt10-final-frontend.log, kt10-final-build.log. Không sửa13 lỗi baseline/previousIncidentId và không nới assertion để xanh.

**Integration:** tất cả qua `node --env-file=.env.test.local scripts/run-test-suite.js integration <filter>`, với biến môi trường chỉ cho lệnh: TEST_DB_NAME=TEST_DB_ALLOWED_NAME=ql_phong_tro_tmp_kt01_ci, TEST_DB_HOST=127.0.0.1, TEST_DB_PORT=3306, TEST_DB_DISPOSABLE=true, TEST_CHECK_SEED_INVARIANTS=true; TEST_PORT=3194 và credential fixture TEST_* riêng. Credential kết nối lấy trong bộ nhớ từ profile local, không in/ghi secret hoặc đổi .env; host/port/tên đích ghi luôn là hằng được duyệt, không suy từ DB_* thành đích. Wrapper OS-temp kt10-run-integration.cjs dùng chính safeDatabaseName/assertDatabaseAbsent của runner để kiểm vắng trước/sau; runner tạo/dọn database của chính lượt và cấp upload context OS-temp. Chỉ bootstrap fixture disposable bằng runner hiện hành; không gọi script seed/migration thủ công hoặc OCR.

| Lượt / log OS-temp | Kết quả thật / hậu kiểm |
|---|---|
| kt10-integration.log | Lượt đầu0/1 do fixture ChuTro thiếu so_dien_thoai bắt buộc: `notNull Violation: ChuTro.so_dien_thoai cannot be null`; bổ sung dữ liệu fixture, không sửa assertion/DDL; DB đã dọn, uploads không đổi |
| kt10-integration-retry.log, filter kt10 | **1/1 đạt**; ngày chuẩn/past/invalid/early/after-end, stale409, duplicate/concurrent201+409 chỉ1 row, hai chiều conflict cả duyệt, hai chủ/khách/multi, opaque404, role403/token401, snapshot GET/từ chối không ghi, approve chỉ đổi YeuCau/YeuCauTraPhong/ThongBao/AuditLog, đúng người nhận và cron idempotent. 28 nhóm bất biến seed/post đều0; DB vắng sau cleanup |
| kt10-kt09-regression.log, filter kt09-renewal-request | **1/1 đạt**; packages6/12, clamp/leap, legacy409/reject/retry, race/quyền/shared requests; 28 nhóm seed/post0; DB dọn/vắng |
| kt10-settlement-regression.log, filter move-out-settlement | **3/5 đạt**,2 đỏ: `Cannot read properties of null (reading 'so_tien')` tại test:113; `-2500000 !== 0` tại test:160. Đã dừng sửa mã sản phẩm, đối chiếu nguyên nhân. DB dọn/vắng; runner không chạy post-invariants khi suite fail, không ghi post-invariants đạt cho lượt này |
| kt10-settlement-fixture.log, cùng filter | **5/5 đạt**, toàn bộ assertion tiền giữ nguyên; 28 nhóm seed/post0, DB dọn/vắng. Kiểm quyết toán/detailed deductions/bù nợ/hoàn từng phần, net0/âm/nợ sau thanh lý, rollback và chuyển phòng trước thanh lý |

**Phân loại hai lỗi hồi quy thanh lý:** fixture có sẵn tạo oldBill/currentBill với da_gui mặc định false nhưng kỳ vọng là phiếu phát hành/nợ hoặc phòng trả trước. moveOut.service.js **không thay đổi trong KT-10**, quy tắc chỉ tính DINH_KY đã gửi và chỉ nhận tiền trả trước khi currentBill.da_gui đã có ở commit **1d30e22**. Vì vậy oldBill bị loại, không có GiaoDich KHAU_TRU_COC; currentBill không được nhận là prepaid nên kết quả lệch2.500.000. Chỉ sửa hai dữ liệu fixture thành da_gui=true + ngay_gui theo CHECK; không sửa luồng tiền, không đổi số kỳ vọng/công thức test. Lượt5/5 chứng minh fixture phù hợp với behavior đã có. Đây không phải13 lỗi unit cũ và không phải hồi quy công thức do KT-10.

**Phép thử phủ định:** preloader OS-temp kt10-negative-loader.cjs thay mã **trong bộ nhớ tiến trình unit**, không ghi mã sai vào working tree, chỉ runner unit với upload root OS-temp. Bỏ kiểm mốc/lý do →3 test đỏ; bỏ duplicate →2 đỏ; bỏ guard conflict dùng chung →2 đỏ; bỏ scope revoke →1 đỏ. Các tên đỏ đúng nhóm kiểm, log kt10-negative-{date,duplicate,conflict,revoke}.log. Bỏ preloader chạy lại **12/12 xanh**, kt10-restored-unit.log; baseline tổng cuối vẫn đúng13 lỗi cũ. Không tắt guard filesystem/DB, không mutation trên dữ liệu thật.

**Uploads thật:** mốc trước test và sau mọi lượt runner/cuối lượt đều **1 file**, SHA-256 tổng **db5cda83020be259b7844e75a1b4637f27cd21fcc49d933fcfc2e44b7fed41cd**. Canary chỉ đọc, không viết/xóa/di chuyển uploads thật. Không mất file, không OCR thật. Không kết nối DB dev/phong_tro/phong_tro_copy_ci/**ql_phong_tro_test**; không suy số bảng/data của DB giữ lại từ lượt này. Schema disposable vẫn dùng39 bảng hiện hành, không DDL mới. Không có mất kết nối MariaDB/lượt bị kill trong đợt này; mọi lượt đã xác nhận DB disposable vắng sau runner.

**Giới hạn:** không chạy toàn bộ integration/migration verifier, ca move-out.integration riêng và lifecycle fixture cũ chưa chạy lại; không hứa tất cả fixture cũ đã theo contractId/ngày chuẩn mới. Browser/mobile/ảnh chụp **CHƯA CHẠY**, do người dùng nghiệm thu. Snapshot không thay đổi khi bị từ chối là bằng chứng tự động, không thay thế kiểm chéo trình duyệt thật. Giữ backlog §20.10.3/§20.11:30 ngày vs tháng lịch (cảnh báo hợp đồng), KT-08B/upload/canary/OCR/fixture meter, công nợ/snapshot giá/cọc/co-tenants/13 lỗi cũ/bốn việc KT-02; bổ sung đối chiếu SRS quy tắc ngày trả không sau ngày hết hạn. Không tự đổi các quy tắc tiền.

### 21.10 Checklist trình duyệt để nghiệm thu KT-10

1. Tenant có một/nhiều/không có hợp đồng: Trả phòng tải riêng context; căn/phòng/ngày hết hạn/mốc từ server đúng; một hợp đồng hiển thị tĩnh, nhiều hợp đồng có select. Gia hạn vẫn chạy và giữ draft khi chuyển tab.
2. Chọn ngày đúng mốc30 ngày hoặc sau mốc nhưng không sau hết hạn: gửi được; bấm nhanh không tạo trùng; nội dung/ngày/lý do giữ khi lỗi mạng, refresh/retry rõ ràng.
3. Chọn ngày sớm hơn mốc: hiện lý do bắt buộc và “chờ Chủ trọ quyết định”; thiếu lý do bị chặn. DevTools bỏ required/gửi thiếu lý do vẫn400; ngày quá khứ/31-02/sau hết hạn/mốc tự gửi bị400.
4. Đang có trả phòng CHO_XU_LY hoặc DA_PHE_DUYET: context/banner chặn gửi thêm; thử POST lại409. Kiểm ngày hết hạn đổi/hết hạn lúc chờ: Chủ trọ duyệt409 và request vẫn chờ để từ chối.
5. Cùng hợp đồng có gia hạn chờ/đã duyệt thì không gửi trả phòng; chiều ngược lại cũng409. Gia hạn6/12/cuối tháng vẫn giữ hành vi KT-09 trên hợp đồng không xung đột.
6. Chủ trọ xem ngày/lý do, mở modal xác nhận ngày thỏa thuận; duyệt sớm phải có lý do của Chủ trọ; từ chối bắt buộc lý do. Tenant thấy badge/ngày được duyệt/lý do từ chối; HTML trong nội dung/lý do hiển thị như chữ.
7. Duyệt xong **hợp đồng/phòng/cọc/tài khoản không tự thanh lý**; chỉ lưu lịch trả. Thông báo yêu cầu mới và đến hạn đúng Chủ trọ; tenant nhận kết quả. Không có nút thanh lý/hoàn cọc/hủy cho tenant.
8. Hai chủ/two tenant nếu có dữ liệu thật: list không lộ; A thử ID hợp đồng/yêu cầu B, PATCH/revoke foreign và ID thiếu đều404 RESOURCE_NOT_FOUND, tenant gọi route Chủ trọ403. Chưa có hai tài khoản thì ghi đúng chưa kiểm thật.
9. Rút duyệt trước ngày trả với lý do: tenant thấy Đã rút duyệt/lý do, không mất lịch sử; lịch cron không còn tác động request đã rút. Không dùng rút duyệt để gỡ thanh lý.
10. Kiểm401 theo KT-01, điều hướng bàn phím hai tab/focus/aria-live; viewport nhỏ/mobile không tràn và nút đủ lớn. Gửi số dòng đạt/chưa kiểm, browser/mobile thực tế; không tự đánh dấu đạt.

**Trạng thái theo §6:** KT-10 **PENDING_VERIFY**; mã/test/tài liệu Bước2 chưa commit, index không stage thêm. Chỉ tài liệu Bước1 đã commit7954bd7 theo duyệt; không push/merge, không KT-11. Dừng chờ người dùng kiểm trình duyệt, không tự đóng DONE.

### 21.11 Đóng KT-10 theo xác nhận người dùng (30/10/2026)

**Task / FR / UC:** chỉ đóng KT-10, UC-14/FR-091…094/BR-45; không KT-11. **HEAD / branch đầu lượt:**7954bd7 / main. Đã chạy status/branch/log5 và đối chiếu đủ **19 file**, tất cả thuộc §21.8, index ban đầu rỗng; không có file ngoài phạm vi. Các file dùng chung KT-09 là thay đổi KT-10 đã duyệt, giữ nguyên file trong nhóm backend/frontend tương ứng, không tách hunk; không có file thuộc hai nhóm commit. Chỉ sửa tài liệu trong lượt đóng, không sửa mã/test/.env hay kết nối DB.

**Kiểm UI thực tế/mobile:** người dùng xác nhận **“các test đều đã đạt”** sau prompt nghiệm thu trình duyệt. Ghi nhận các phần đã kiểm đạt, không có dòng lỗi được báo (kể cả điều kiện duyệt không tự thanh lý). **Chéo Chủ trọ chưa kiểm thật vì chỉ một tài khoản, chỉ có bằng chứng tự động** integration hai chủ/snapshot/404 và phép thử phủ định tại §21.9; giữ đây là giới hạn khi đóng theo yêu cầu người dùng, không ghi đạt browser chéo. N/16, tên trình duyệt và trạng thái mobile chưa cung cấp cụ thể; không tự suy16/16 hoặc ghi mobile đạt. Checklist §21.10 gồm10 mục gộp vẫn giữ lịch sử; không tự đánh lại thành16 kết quả. Tác nhân không tự chạy trình duyệt trong lượt đóng.

**Kiểm trước commit:** backend `node --env-file=.env.test.local scripts/run-test-suite.js unit` **222/235 đạt,13 fail cũ,0skip**; so danh sách đầy đủ tên lỗi với log KT-10 trước, xác nhận **BASELINE_NAMES_IDENTICAL=13**. Frontend `node --test --test-concurrency=1 tests/*.test.mjs` **128 đạt,0fail,1skip**; `npm run build` **PASS**; `git diff --check` **PASS** (chỉ cảnh báo chuẩn hóa LF/CRLF). Log OS-temp kt10-close-unit.log, kt10-close-frontend.log, kt10-close-build.log. Giữ nguyên13 lỗi Chủ trọ và assertion. Integration/invariants/phép thử phủ định **không chạy lại trong lượt đóng**, dùng bằng chứng §21.9; không truy cập bất kỳ database nào.

**Uploads thật:** canary chỉ đọc trước kiểm và sau unit/frontend/build vẫn **1 file**, SHA-256 tổng **db5cda83020be259b7844e75a1b4637f27cd21fcc49d933fcfc2e44b7fed41cd**; đối chiếu snapshot OS-temp kt10-close-canary.json, không ghi/xóa/di chuyển uploads thật. Unit qua runner có guard và upload root OS-temp. Hậu kiểm sau commit sẽ được ghi cùng hash commit bên dưới; không coi mốc trước là mốc sau khi chưa chạy.

**Regression Chủ trọ:** suite unit giữ đúng13 lỗi cũ, frontend không lỗi mới. Bằng chứng thanh lý5/5 trước đây giữ nguyên, bao gồm fixture da_gui/ngay_gui đã sửa; đây là lỗi fixture có sẵn, không đổi công thức tiền hay assertion. Giới hạn chưa chạy toàn bộ integration/fixture lifecycle riêng ở §21.9 vẫn giữ, không suy suite full đã đạt.

**Backlog giữ nguyên:** quy tắc ngày trả không vượt ngày hết hạn chưa có trong SRS, chờ chủ dự án đối chiếu;30 ngày so với một tháng lịch; KT-08B; chuyển upload ra ngoài repo; canary không bảo đảm khi mất điện/kill cưỡng bức; gộp nợ sau thanh lý vào tổng chính; bốn khác biệt /debt và billing-summary; thiếu snapshot đơn giá/sản lượng lịch sử; hoàn vượt cọc so với CHECK hoàn+khấu trừ≤cọc; cọc>0 so với≥0; co-tenants list toàn hệ thống;13 lỗi Chủ trọ (gồm previousIncidentId là lỗi thật); bốn việc tách KT-02 (khóa5 lần sai/quên mật khẩu SĐT, hết phiên30 phút/TTL, buộc đổi mật khẩu1 cho Chủ trọ, giữ nội dung modal qua401); fixture meter cũ; kỳ khóa bởi phiếu M+1 không có đường gỡ; OCR thật chưa kiểm; yêu cầu gia hạn legacy NULL cần Chủ trọ từ chối. Không mở rộng xử lý các mục này.

**Kết luận:** KT-10 **DONE** theo nghiệm thu người dùng và bằng chứng nêu trên; chéo Chủ trọ thực tế/browser/mobile có giới hạn đúng như đã ghi. Commit theo ba nhóm backend+quyền+test/fixture, frontend+test, tài liệu; manifest/AUTHZ_MATRIX đi cùng route. Không push/merge, dừng chờ lệnh KT-11.

**Commit mã/test:** `0708742` — feat(FR-091): secure tenant move-out requests and decisions (11 file backend/test/fixture, manifest và AUTHZ_MATRIX cùng route); `44ba4e8` — feat(FR-091): complete tenant move-out request interface (7 file frontend/test). Trước mỗi commit đã git add theo đúng từng đường dẫn, kiểm cached stat/name khớp nhóm và cached diff check đạt; không add -A hoặc add .; không tách hunk. Sau hai commit chỉ còn khachthue.md, không có mã/test/.env thay đổi ngoài nhóm được duyệt.

**Hậu kiểm sau commit tài liệu `35f0a18`:** working tree sạch trước kiểm; backend unit **222/235 đạt, đúng tên13 lỗi cũ,0skip** (BASELINE_NAMES_IDENTICAL=13); frontend **128 đạt/1skip,0fail**, build **PASS**. Log OS-temp kt10-close-postcommit-unit.log, kt10-close-postcommit-frontend.log, kt10-close-postcommit-build.log. Uploads trước/sau và mốc đầu lượt vẫn **1 file**, cùng SHA-256 **db5cda83020be259b7844e75a1b4637f27cd21fcc49d933fcfc2e44b7fed41cd**; canary đối chiếu không đổi. Không DB/integration/OCR trong lượt đóng; không sửa mã/test sau kiểm. Commit docs nhỏ cuối chỉ ghi hash/kết quả vào §6/§21.11, hash chính nó xem git log; không push/merge, KT-11 chưa làm.

## 22. KT-11 Bước 1 — đề xuất người ở cùng, xác minh và lập kế hoạch (30/10/2026)

### 22.1 Phạm vi, Git, nguồn đã đọc

**Task / FR / UC:** KT-11; UC-08/UC-28, FR-050…054/177…178; đối chiếu FR-166/179/209, BR-13/14/23/43, SEC-03/10. Phụ thuộc KT-03; không KT-12. Chỉ đọc source và cập nhật tài liệu, chưa triển khai.

**HEAD / branch trước-sau:** `f4a5846` / `main`; đầu lượt status sạch. Log5: f4a5846,35f0a18,44ba4e8,0708742,7954bd7. Không có thay đổi dở cần bảo toàn; cuối lượt chỉ khachthue.md sửa §6/§22. Không stage/commit/push/merge, không chạy app/test/build/integration, không kết nối DB/OCR hoặc thao tác uploads.

**Source + test đã đọc:** AGENTS.md; khachthue.md §2/3/6/8/9, KT-11 và backlog co-tenants; SRS UC-08/28, FR/BR/SEC nêu trên; data2.md phần schema (không dùng dữ liệu seed làm báo cáo); backend src/app.js, routes/mvp.routes.js, services/{coTenant,ownership,propertyAccess,renewalRequest,occupancy,notification,auditLog,hopDong,contractLifecycle,billGeneration,moveOut}.service.js, config/database.js, middleware/errorHandler.js, models/schema.js/index.js, validations/management.validation.js, scripts/check-invariants.js; docs/AUTHZ_MATRIX.md. Frontend modules/residents-contracts/{co-tenants.tab.js,requests.tab.js,residents.tab.js,building-scope.js}, core/{module-registry.js,session-draft.mjs,session.js}, main.js, các tab tenant hiện có. Test tham chiếu: co-tenant-detail.test.js, co-tenant-detail.integration.test.js, co-tenant-frontend-fields.test.js, frontend-f5g3-cotenants.test.js và phần shared requests KT-09/KT-10. Chỉ đọc test, không coi là kết quả kiểm động mới. Không ghi bất kỳ giá trị CCCD/SĐT/ngày sinh/địa chỉ nào vào mục này.

### 22.2 Bảng endpoint và lỗ hổng sở hữu

Các route trong mvp.routes.js mount `/api/v1` tại app.js; tất cả qua auth JWT/tài khoản/dấu vân tay mật khẩu của KT-01/02. Token mất hiệu lực401; tài khoản buộc đổi mật khẩu có guard403 riêng. Sai vai trò dưới đây xét hai vai trò hợp lệ sau xác thực.

| Endpoint | Quyền/scope thật | Missing / foreign / khoảng trống |
|---|---|---|
| GET `/api/v1/co-tenants` | Cả hai vai trò. Tenant lấy tất cả hợp đồng theo ma_khach_thue từ JWT rồi lọc ThanhVienPhong.ma_hop_dong; Chủ trọ **where={}** | **Xác nhận backlog list toàn hệ thống còn tồn tại**. Chủ A nhận hồ sơ người ở của B, kể cả CCCD, SĐT, ngày sinh, thường trú. Tenant không điều khiển scope bằng query nhưng được tất cả cột/người DANG_O và DA_ROI trên cả hợp đồng lịch sử của mình; chưa có whitelist hoặc chính sách thời hạn rõ |
| POST `/api/v1/co-tenants` | Chỉ KHACH_THUE; tenantId và actorId lấy từ JWT; service chọn hợp đồng DANG_HIEU_LUC/SAP_HET_HAN của khách | CHU_TRO403. Không có hợp đồng404 ACTIVE_CONTRACT_NOT_FOUND, chưa theo RESOURCE_NOT_FOUND. Client roomId không được sử dụng nhưng tham số lạ không bị từ chối. Không nhận ID đích nên hiện chưa có ca foreign contractId chuẩn; nhiều hợp đồng bị chọn ngầm |
| POST `/api/v1/requests`, type DE_XUAT_BAN_CUNG_PHONG | Chỉ KHACH_THUE; cùng service nhưng **thiếu đối số actorId** tại mvp.routes.js:267 | Payload đầy đủ có thể đi tới audit rồi lỗi INVALID_AUDIT_LOG/rollback; không được coi đây là đường gửi tương đương đang hoạt động. Không tự loại route dùng chung; cần sửa dispatch, giữ GIA_HAN/TRA_PHONG |
| GET `/api/v1/co-tenant-proposals/:id` | Cả hai vai trò; UUIDv4 syntax400; Chủ trọ kiểm assertLandlordOwnsRoom → assertOwned(room); tenant chỉ request.ma_khach_thue của mình | UUID hợp lệ không tồn tại404 CO_TENANT_PROPOSAL_NOT_FOUND; khách khác403 FORBIDDEN; chủ khác404 RESOURCE_NOT_FOUND. **Chưa đồng nhất missing/foreign**, có oracle tồn tại. Detail trả giấy tờ đầy đủ cả cho tenant đề xuất, lệch SEC-10 |
| GET `/api/v1/requests` | Tenant theo JWT; Chủ trọ theo phòng/căn như KT-09/10 | Có trạng thái/ngày/lý do xử lý/phòng; không có object proposal tóm tắt hoặc tên/ngày vào. Không tự trả các cột định danh từ proposal; content/reason là text tự do vẫn có thể chứa PII do người gửi nhập |
| PATCH `/api/v1/requests/:id` | CHU_TRO; assertOwned(request) trước ghi; mapping proposal → phòng → căn | Missing/foreign cùng404 RESOURCE_NOT_FOUND với payload quyết định hợp lệ; tenant403. CHO_XU_LY mới được xử lý; reject thiếu lý do400. **Không còn lỗ hổng duyệt/từ chối chéo Chủ trọ qua route này** trên quan hệ hợp lệ; service.approve dựa vào guard caller |
| PATCH `/api/v1/co-tenants/:id` | CHU_TRO nhưng **không assertOwned** | **Ghi chéo Chủ trọ**: A có thể đặt người ở B thành DA_ROI/ngay_roi, ghi audit, trả nguyên hồ sơ. Missing404 không có mã RESOURCE_NOT_FOUND; foreign có thể200. Status khác DA_ROI vẫn có thể ghi audit rồi200 mà không đổi hồ sơ; không whitelist/validate ngày |
| GET `/co-tenants/:id`, PUT/DELETE member, PATCH/DELETE proposal | **Chưa đăng ký** trong API hiện tại | Không có chức năng sửa toàn bộ hồ sơ/xóa thật hoặc khách sửa/hủy đề xuất; đừng dựng nút giả. Mark DA_ROI là thay đổi trạng thái, không phải DELETE. 404 endpoint chưa tồn tại không phải bằng chứng guard ID |

**Mức nghiêm trọng:** list toàn hệ thống là rò rỉ PII **cao**; PATCH chéo căn là lỗi toàn vẹn **cao**, có thể ảnh hưởng số người/tiền nước, không chỉ giao diện. Detail có guard chủ đúng căn nhưng thiếu chuẩn lỗi và sai projection tenant. Filter building-scope.js phía UI chỉ che kết quả sau tải, **không thay kiểm quyền backend**. ownership.service.js đã map coTenant qua ThanhVienPhong → PhongTro → căn và request proposal qua DeXuatBanCungPhong → phòng; không cần hệ phân quyền mới.

Đường liên quan: GET `/api/management/khach-thue` (alias `/api/khach-thue`) scope căn trên hợp đồng đã có trong management.controller.listKhachThue, nhưng nested thanhVienPhongs còn trả CCCD nguyên văn; nếu làm đúng SEC-10 cho tất cả danh sách người ở, cần duyệt chỉnh projection nested này. Không mở rộng sửa nghiệp vụ khách thuê khác trong KT-11.

### 22.3 Payload, schema và validation thực tế

**Payload thật của POST:** bắt buộc `name`, `phone`, `identityNumber` (alias `cccd`), `birthDate` (`ngaySinh`), `gender` (`gioiTinh`), `permanentAddress` (`diaChiThuongTru`), `relationship` (`quanHe`), `startDate` (`ngayVao`). Tên `identity`/`address` trong handoff cũ **không phải alias được service hỗ trợ**. `note` và `content` tùy chọn; content mặc định có tên người đề xuất, note lưu riêng. Dùng một bộ tên canonical ở UI, không tự bổ sung loại giấy tờ/upload giấy tờ.

`validateProposal` tại coTenant.service.js:15 chỉ trim/coerce một số trường và kiểm đủ8 giá trị; **chưa** regex SĐT, định dạng giấy tờ, giới tính enum, ngày lịch thật/ngày sinh tương lai, ngày vào so với hôm nay/hợp đồng, max length hoặc unknown fields. Coerce String còn có thể nhận kiểu object/số thành chuỗi không mong muốn. Thông tin sai có thể tới Sequelize/DB rồi500 thay vì lỗi4xx sạch. Validation management cho khách đứng tên có SĐT9…15 chữ số và giấy tờ max20 nhưng không tự áp sang người ở cùng/giấy tờ50 hoặc tự ép mọi giấy tờ thành CCCD12 số khi SRS chưa chốt.

**Cột có sẵn (không in giá trị):**

| Bảng | Trường/trạng thái và giới hạn chính |
|---|---|
| YeuCau | Type DE_XUAT_BAN_CUNG_PHONG, CHO_XU_LY/DA_PHE_DUYET/TU_CHOI/DA_RUT; nội dung, khách đề xuất, ngày gửi/duyệt, lyDoXuLy, người xử lý |
| DeXuatBanCungPhong | PK/FK maYeuCau; maPhong; tên255, SĐT15; note1000; soGiayTo50, ngaySinh, gioiTinh20, diaChiThuongTru255, quanHe80, ngayBatDauO; lyDoTuChoi1000, nguoiXuLyId/ngayXuLy. Các cột định danh legacy nullable dù service mới yêu cầu đủ |
| ThanhVienPhong (alias NguoiO trong models/index.js) | PK maThanhVienPhong; FK maPhong/maHopDong; tên100, SĐT15, ngayVao; ngayRoi; DANG_O/DA_ROI; soGiayTo50/ngaySinh/gioiTinh20/địa chỉ255/quan hệ80 nullable. CHECK ngày rời≥ngày vào và trạng thái/ngày rời khớp |

Không có bảng CoTenant riêng và không có trạng thái CHO_XU_LY/TU_CHOI trong ThanhVienPhong: trạng thái đề xuất ở YeuCau. DeXuat chưa lưu maHopDong gốc hoặc FK member được tạo; không tự suy quan hệ vĩnh viễn bằng SĐT. Tên đề xuất255 nhưng tên member100 tạo nguy cơ duyệt lỗi với tên dài; nên thống nhất validation theo đích100 nếu được duyệt, không tự mở DDL/nén/cắt tên. Schema hiện39 bảng; đủ cột cho hồ sơ/kết quả cơ bản, không đề xuất DDL bắt buộc ở Bước1.

**Phòng/hợp đồng:** propose tự lấy hợp đồng của tenant JWT, order ngay_bat_dau DESC, khóa UPDATE; không có tie-break ID, không chọn hợp đồng từ client, không kiểm ngày kết thúc thực/room-state/báo cáo thanh lý. Enum còn DANG_HIEU_LUC/SAP_HET_HAN sau hết hạn do cron chậm vẫn có thể được chọn. approve tìm hợp đồng hiệu lực enum của cùng khách/phòng; getProposal có thể tìm cả hợp đồng không còn hiệu lực để hiển thị. Cần chốt một hợp đồng server chọn hay hỗ trợ nhiều hợp đồng; không âm thầm tin roomId/tenantId hoặc đổi quy tắc thời hạn.

### 22.4 Trùng, sức chứa, race và vòng đời

- **Trùng đang ở:** chỉ so `ThanhVienPhong.so_dien_thoai === phone` trong cùng phòng và DANG_O; không so giấy tờ/tên/người đứng tên, không chuẩn hóa định dạng số. Không kiểm trùng trong căn/toàn hệ thống; không có unique SĐT/giấy tờ trong hai bảng này. Các index member chỉ theo phòng/hợp đồng + trạng thái, không bảo đảm định danh. SRS nói “người đã ở trong phòng”, chưa quy định lấy SĐT hay giấy tờ làm khóa người/cho người dùng chung số liên lạc.
- **Trùng pending:** cùng khách đề xuất + cùng phòng + SĐT bằng nhau, trạng thái CHO_XU_LY →409 CO_TENANT_PROPOSAL_PENDING. Khác SĐT cùng giấy tờ lọt; pending cùng người từ khách khác không nằm trong phép kiểm. Không có unique/index idempotency riêng cho đề xuất.
- **Race:** propose có transaction và khóa contract → room → members → pending requests/detail, nên cùng phòng được serialize và cùng SĐT/cùng khách có cơ sở chống trùng. Chưa có chứng minh động concurrent trong lượt này. Shared PATCH proposal lại khóa request trước rồi proposal → contract → room; khác thứ tự với propose, cần test và thống nhất thứ tự khóa để tránh deadlock create/approve. Không thể kết luận “không race” chỉ vì có transaction.
- **Sức chứa:** gửi và duyệt đều gọi assertCapacityAndUniqueness (service:31), đếm **chỉ member DANG_O**, chặn khi count≥so_nguoi_toi_da; chưa cộng người đứng tên. getProposal.currentOccupants cũng đếm member như vậy. Source lập hợp đồng không tạo ThanhVienPhong cho người đứng tên; nơi tạo member trong service hiện là approve coTenant. Trong khi occupancy.service.countBillableOccupants = **1 + số người ở cùng**. Ví dụ giả lập phòng max2, có1 người đứng tên +1 người ở cùng: service hiện vẫn có thể nhận/duyệt thêm1; tổng thành3. Invariant roomCapacity hiện cũng chỉ đếm member, có thể bỏ sót lỗi này. Cần thống nhất theo BR-43, không tự giảm dữ liệu legacy hoặc đổi công thức tiền.
- Pending không giữ chỗ sức chứa; service kiểm lại khi duyệt. Duyệt tạo member DANG_O ngay cả startDate tương lai; capacity hiện không lọc ngày bắt đầu. Cần quyết định cách xét người đã duyệt nhưng chưa tới ngày vào, không tự định nghĩa đặt chỗ/chờ vào mới.
- **Chỉ gửi:** một transaction tạo YeuCau + DeXuat + audit; **không tạo ThanhVienPhong, không tạo TaiKhoan**, không thay tiền/số người. Đường `/requests` thiếu actor có thể rollback ở audit; đường `/co-tenants` truyền actor đúng. **Chưa tạo thông báo Chủ trọ**, lệch FR-053.
- **Duyệt:** shared PATCH assertOwned và CHO_XU_LY, service kiểm8 trường + contract/room/capacity; tạo ThanhVienPhong DANG_O với hồ sơ/same contract; không tạo account. Parent lưu DA_PHE_DUYET/ngày/người xử lý; proposal không được cập nhật nguoiXuLyId/ngayXuLy ở nhánh approve. Có CO_TENANT_ADMITTED audit trong service và REQUEST_DECIDED audit tại route (hai bản cho một API), cần thống nhất tiêu chí một thao tác/một audit của AGENTS nếu sửa. Thông báo kết quả khách cùng transaction bằng khoaSuKien.
- **Từ chối:** reason bắt buộc trong shared PATCH; lưu parent.lyDoXuLy và proposal.lyDoTuChoi + người/ngày xử lý; không tạo member/account; có thông báo khách và audit. Tenant đọc trạng thái/lý do qua GET requests và GET proposal/:id. Approved request không tự chuyển DA_ROI khi member rời; không hứa API có liên kết chính xác proposal→member hiện tại khi schema chưa lưu FK đó.
- **Đánh dấu rời:** PATCH member ghi DA_ROI ngay; leaveDate do client gửi, không kiểm ngày/mốc kỳ phía server, thiếu ngày thì new Date. UI Chủ trọ mới ép ngày≥ngày đầu tháng kế tiếp theo Asia/Ho_Chi_Minh. countBillableOccupants luôn lọc DANG_O trước cả khi có atDate, nên ghi DA_ROI với ngày rời tương lai có thể loại người ngay khỏi phép đếm; billGeneration dùng atDate cuối kỳ, trong khi BR-23/FR-178 nói hiệu lực kỳ kế tiếp/ngày lập phiếu. Ngày vào trong kỳ cũng có thể lọt vào bill hiện tại do atDate cuối tháng. Đây là **điểm ảnh hưởng tiền cần dừng xin phạm vi**, không tự sửa occupancy/billing/cron hoặc lập lại phiếu trong KT-11.

### 22.5 PII, response, log và giới hạn test cũ

| Kênh | Hiện trạng xác minh tĩnh | Hướng bảo vệ cần duyệt |
|---|---|---|
| Lưu trữ | Hồ sơ nằm trong các cột STRING/DATE của DeXuat và ThanhVienPhong; service không gọi mã hóa trường. Chưa kiểm cấu hình mã hóa disk/engine vì không kết nối DB | Không tự suy “DB không mã hóa”; không tự thêm encryption/DDL hoặc chuyển dữ liệu |
| List co-tenants | Raw model mọi cột, owner toàn hệ thống, tenant toàn bộ member của hợp đồng mình; UI owner in nguyên giấy tờ/ngày sinh/địa chỉ | Scope server bắt buộc; whitelist riêng từng vai trò; SEC-10 yêu cầu che giấy tờ **ở response danh sách**, không chỉ CSS/DOM |
| POST/detail | POST trả raw `{request,proposal}` kèm hồ sơ; getProposal whitelist nhưng trả đầy đủ giấy tờ cho cả tenant đề xuất | Theo SEC-10 chỉ owner đúng căn xem đầy đủ giấy tờ; response tenant sau lưu không trả lại nguyên số, kể cả chính khách đã nhập. Màn review trước gửi dùng dữ liệu form trong bộ nhớ, không dùng API để vượt quyền |
| Summary requests | Không join nguyên hồ sơ proposal; default content có tên, content/reason tự do có thể chứa dữ liệu người dùng dán vào | Không nhúng định danh/SĐT/ngày sinh/địa chỉ vào text summary/notification/audit; lý do cần đọc trong endpoint đã phân quyền. Không hứa scrub theo tên key sẽ làm sạch text tự do |
| Audit | CO_TENANT_PROPOSED có `after.phone`/tên/ngày vào; PATCH member ghi whole before/after có SĐT. auditLog scrub recursive bỏ CCCD/ngày sinh/địa chỉ theo key nhưng **không bỏ phone/so_dien_thoai**; reason/content string không scrub | Audit allowlist ID/trạng thái/quan hệ cần thiết, không PII; ưu tiên làm cục bộ co-tenant, nếu sửa helper audit chung phải có phạm vi/regression riêng |
| SQL/error log | config/database.js:12 bật console.log SQL khi NODE_ENV=development; INSERT/UPDATE có thể chứa PII. errorHandler.js:16 log nguyên Sequelize error/SQL/parameters. Morgan combined log URL, không log body, nhưng PII đặt vào query vẫn có thể vào access log | Tắt logging cho query nhạy cảm và sanitize lỗi co-tenant trước log; không log payload/SQL/bind/response. Nếu cần đổi logger/config dùng chung, phải trình duyệt, không sửa toàn dự án trong KT-11 |
| Thông báo | Chưa có thông báo khi gửi. Shared quyết định thông báo kết quả/type và ghép reason tự do khi từ chối | Thông báo generic/requestId đúng chủ/khách; không tự chèn hồ sơ nhạy cảm; chốt cách giữ lý do ở detail mà tránh lặp PII trong notification |
| Draft frontend | Hiện chưa có form tenant; KT-01 pendingDraft chỉ trong bộ nhớ/cùng account, capture các input trừ password/file/hidden, không tự loại trường định danh | Không thêm localStorage/sessionStorage cho hồ sơ người ở cùng; nếu cần loại field PII khỏi capture hoặc không khôi phục qua401 phải được duyệt và không phá KT-01 |

SEC-10 yêu cầu chỉ Chủ trọ xem đầy đủ giấy tờ, danh sách phải che, không ghi log; UC-28 cần owner đúng căn xem đủ hồ sơ để quyết định. Vì vậy không “ẩn mọi PII khỏi mọi API” làm hỏng duyệt: chỉ trả đầy đủ ở detail cần thiết/đúng vai trò, list/tenant dùng dữ liệu tối thiểu. Owner có thể xem hồ sơ hiện hữu qua bảng, nhưng nếu che list cần một đường detail đúng quyền để giữ chức năng hợp lệ; đề xuất tại §22.7.

Test co-tenant-detail hiện chỉ chứng minh bằng source về scrub CCCD/ngày sinh/địa chỉ, chưa phủ phone/SQL/error/notification. Fixture integration cũ vẫn kỳ vọng khách khác403 (cần sửa thành404 theo quy tắc mới, không nới bảo mật); token owner giả được ký thiếu passwordFingerprint hiện hành nên có thể bị401 trước khi kiểm quyền, không coi đó là chứng minh cross-owner404. Cần dùng login thật của hai owner và sửa diagnostic không stringify nguyên response/hồ sơ khi chạy lại. Test frontend cũ là regex source, không phủ list leak/PATCH scope/capacity/race; một assertion link co-tenants thuộc13 lỗi baseline cũ, không sửa chỉ để xanh trong Bước1.

### 22.6 Các quyết định cần chốt trước code

1. **Scope bắt buộc:** duyệt sửa GET co-tenants theo căn ở server, PATCH member assertOwned trước đọc/ghi/audit, detail missing/foreign cùng404 RESOURCE_NOT_FOUND; các route sai vai trò403. Tối thiểu owner UI cần thích nghi whitelist/masking và context đếm đúng; giữ shared approval GIA_HAN/TRA_PHONG.
2. **Sức chứa/định danh trùng:** xác nhận soNguoiToiDa tính người đứng tên + người ở cùng theo BR-43; cách tính người đã duyệt nhưng chưa tới ngày vào; pending có giữ chỗ không (source chưa giữ). Chốt nhận diện người theo SĐT/giấy tờ và phạm vi chỉ phòng hay rộng hơn, có cho dùng chung SĐT không; không tự áp unique toàn hệ thống/CCCD12 chữ số hoặc coi cùng tên là cùng người. Cần duyệt cập nhật invariant sức chứa cho cùng quy tắc.
3. **Ngày/validation:** chốt ngày vào có cho quá khứ/tương lai, phải trong hợp đồng, thời điểm bắt đầu tính người/kỳ nước, và ngày rời hiệu lực kỳ kế tiếp ở server. Chốt enum giới tính, định dạng giấy tờ/SĐT, giới hạn tên theo member100 và các max cột có sẵn. Nếu phải thay occupancy/billing/cron để sửa lệch kỳ tiền, **trình phạm vi riêng hoặc mở rộng rõ rồi mới làm**, không tính lại phiếu đã lập. Không tự lách bằng ép ngày client.
4. **Thông báo:** FR-053/UC08-AC3 yêu cầu giữ đề xuất khi lỗi thông báo, trong khi AGENTS yêu cầu business/audit/notice cùng transaction. Đề xuất request+proposal+audit atomic, notification idempotent sau commit và có retry thích hợp; đây là ngoại lệ cần duyệt, không âm thầm dùng hai transaction hoặc thêm outbox/ledger. Không đụng model OutboxEvent nháp bị cấm. Nếu đòi retry bền vững cần trạng thái/schema mới, phải trình DDL trước.
5. **PII và phạm vi đọc:** duyệt SEC-10 (owner đúng căn detail đầy đủ; list che và tenant không nhận số giấy tờ nguyên); chốt phần tenant được đọc lại của chính đề xuất, thành viên cùng phòng và lịch sử hợp đồng. Cần sửa projection nested danh sách Cư dân để không có đường khác trả giấy tờ nguyên. Chốt có cho PII trong draft401 bộ nhớ hay loại bỏ, không lưu browser storage; không tự đổi KT-01. Duyệt hardening SQL/error/audit cục bộ; sửa global logger/audit chỉ nếu được mở phạm vi riêng.
6. **Một/nhiều hợp đồng và dữ liệu legacy:** source chọn hợp đồng mới nhất, không xác định đủ tie-break, proposal chỉ lưu phòng. Đề xuất context chỉ một hợp đồng do server chọn nếu giữ mô hình hiện tại; nếu muốn chọn nhiều hợp đồng và gắn nguyên bản chính xác xuyên suốt gia hạn/chuyển phòng/hợp đồng mới thì cần đánh giá cột FK maHopDong. Tương tự muốn theo dõi chính xác member sinh ra từ từng proposal cần FK; **chưa đề xuất/triển khai DDL**, không giấu ID vào note/audit để thay FK. Legacy thiếu định danh/không vừa max length nên bị chặn duyệt, Chủ trọ từ chối để gửi lại; không tự suy/backfill/cắt dữ liệu.

### 22.7 API/file/test dự kiến — chỉ đề xuất, chưa sửa mã

**Context mới đề xuất:** GET `/api/v1/me/co-tenant-context`, chỉ KHACH_THUE, scope JWT, không nhận tenantId/roomId/contractId từ query/body/header. Response tối thiểu `{today, eligible, reasonCode, contract:{id,status,startDate,endDate}, room:{id,code,buildingName,capacity,currentOccupants,availablePlaces}, pendingProposals:[{requestId,status,submittedAt}]}`; số người/chỗ trống từ server theo quyết định §22.6, không client cộng; không hồ sơ PII. Không hợp đồng →200 context rỗng/eligible=false theo hợp đồng API được chốt; sai vai trò403. Thứ tự chọn contract cố định và policy nhiều hợp đồng cần duyệt trước.

Tái dùng GET requests cho lịch sử đề xuất và GET co-tenant-proposals/:id cho detail phân vai trò; không cần API list proposal mới nếu thêm summary whitelist vào list có sẵn. POST co-tenants tiếp tục lấy phòng từ context server/JWT, thêm whitelist/validation/review; response tối thiểu requestId/status thay echo nguyên hồ sơ. Giữ hoặc thống nhất alias POST requests với đầy đủ actor/validation, không tự tạo hệ request song song. Response status của request và trạng thái cư trú member là hai khái niệm, không suy DA_PHE_DUYET đồng nghĩa member vẫn DANG_O mãi.

**Detail member mới có điều kiện:** GET `/api/v1/co-tenants/:id`, chỉ CHU_TRO + assertOwned(coTenant), foreign/missing404 RESOURCE_NOT_FOUND, whitelist hồ sơ cần thiết. Lý do: giữ quyền xem đầy đủ người đã duyệt trong khi SEC-10 buộc che ở list; hiện chưa có endpoint này. Chỉ thêm nếu chủ dự án duyệt, không tạo PATCH sửa hồ sơ/DELETE mới hoặc cho tenant đọc full giấy tờ.

| File dự kiến Bước2 | Mục đích / giới hạn xin duyệt |
|---|---|
| backend src/routes/mvp.routes.js | Scope list/PATCH, detail/context nếu duyệt, dispatch actor, response/notification proposal; giữ GIA_HAN/TRA_PHONG |
| backend src/services/coTenant.service.js | Context/list/detail/validation/duplicate/capacity và lock order, PII projection/audit, gửi/duyệt theo quyết định; không tự tính tiền |
| backend src/services/renewalRequest.service.js | Chỉ projection summary proposal trong shared list khi cần; không đổi gia hạn/trả phòng |
| backend src/controllers/management.controller.js (có điều kiện) | Chỉ che/whitelist nested member giấy tờ của danh sách Cư dân; không mở CRUD khách/contract khác |
| backend tests/kt11-co-tenant-proposal.test.js và .integration.test.js (mới), co-tenant-detail.test.js/.integration.test.js | Hành vi mới, scope/PII/race/negative; fixture hai chủ login thật, diagnostic/snapshot không chứa PII |
| backend tests/authz-route-manifest.test.js + docs/AUTHZ_MATRIX.md | Phân loại toàn bộ co-tenant và API mới; cùng commit route nếu sau này được phép commit |
| backend scripts/check-invariants.js (có điều kiện) | Sửa cách kiểm capacity theo BR-43 sau duyệt; không migration hay thay DB schema |
| frontend src/modules/tenant/tenant-co-tenants.tab.js + tenant-co-tenants.model.mjs (mới) | Route đề xuất /tenant/co-tenants, role tenant, group tenant-requests hiện có; auto-discovery module-registry; form/review/context/kết quả/error/retry/401/escape/mobile theo token KT-09/10 |
| frontend src/modules/residents-contracts/co-tenants.tab.js, requests.tab.js, residents.tab.js (nếu projection thay đổi) | Chỉ thích nghi masking/detail/số người/validation server và luồng duyệt hợp lệ, không làm lại màn Chủ trọ |
| frontend tests/kt11-co-tenant-proposal.test.mjs (mới), test resident/co-tenant liên quan | UI/payload/review/PII/keyboard/401 và hồi quy Chủ trọ; không sửa assertion cũ chỉ để xanh |
| khachthue.md | Quyết định, bằng chứng và checklist sau triển khai |

Không mặc định sửa occupancy.service.js/billGeneration.service.js hoặc config/database.js/errorHandler.js/auditLog.service.js/session-draft.mjs dùng chung; nếu chọn giải pháp cần các file này phải báo danh sách/phạm vi/test hồi quy trước code. Không thêm account, không thêm migration/schema/index hay upload giấy tờ. Các cột cơ bản đã đủ; yêu cầu FK nguyên bản/retry ledger bền vững nếu phát sinh sẽ là cổng DDL riêng.

**Test dự kiến:**

- Thiếu từng trường, sai kiểu/max/phone/document/date/gender theo policy đã duyệt, ngày sinh tương lai/ngày vào trước-sau hợp đồng; canonical/alias/unknown payload; roomId/tenantId ở query/body/header không đổi scope; khách không có/đã hết hợp đồng, room-state không hợp lệ; nhiều hợp đồng/tie-break.
- Trùng đang ở/trùng pending theo SĐT/giấy tờ/phạm vi được chốt, người đứng tên, DA_ROI và pending bị từ chối; giới hạn max1/max2 kể cả người đứng tên, hết chỗ ở bước gửi và duyệt, hai đề xuất khác nhau tranh chỗ cuối; concurrent POST và create/approve không tạo trùng/đủ lock/deadlock được xử lý rõ. Không tự đưa unique mới vào DB.
- Hai tenant cùng/chủ khác, owner A list/PATCH/detail/duyệt/từ chối chỉ căn mình; bỏ filter list vẫn scoped, foreign/missing404 cùng cấu trúc, sai role403 và token401. Snapshot từ chối không đổi DB/audit/notification; GET không ghi.
- Gửi chỉ tạo request/proposal, **member/account/count nước không đổi**; duyệt tạo đúng một member không account, reject không member và lý do bắt buộc; tenant thấy status/reason; legacy thiếu định danh bị chặn; thông báo đúng Chủ trọ/khách và test thông báo lỗi vẫn giữ request theo quyết định được duyệt. Kiểm số audit/transaction rollback.
- Dữ liệu nhạy cảm chỉ xuất ở detail owner được phép; tenant/list/notification/audit/SQL/error/diagnostic không có PII thừa. Dùng marker/giá trị giả, spy trong bộ nhớ, assert boolean/keyset/count/hash thay vì in payload/raw response; snapshot test lưu digest theo bảng, không serialize hồ sơ vào artifact/log. Không nối số giấy tờ/SĐT/ngày sinh/địa chỉ vào message khi assertion fail.
- UI review trước gửi, sửa/hủy thao tác trước confirm, không gọi API khi chưa confirm, loading/empty/error/retry/double-submit/XSS/keyboard/mobile, không nút tạo account/thêm người chính thức; mask đúng vai trò, không lưu hồ sơ vào localStorage. Hồi quy Chủ trọ xem/duyệt/từ chối, KT-09/10 và baseline cũ giữ nguyên hoặc phân loại minh bạch nếu hành vi hợp lệ làm thay mốc.
- Phủ định dự kiến: bỏ scope list/PATCH/detail → test đỏ; bỏ whitelist/mask/log/audit PII → đỏ; bỏ duplicate/lock/capacity tính người đứng tên → race/guard đỏ; khôi phục xanh, không giữ mã sai. Filesystem test chỉ OS-temp + uploads canary trước/sau, integration chỉ runner disposable đã được duyệt ở lượt triển khai, không DB dev/test được giữ lại.

### 22.8 Báo cáo Bước1 theo §6 và điểm dừng

**File sửa:** chỉ khachthue.md (§6/§22). **Backend unit / integration / invariants / frontend test / build / phủ định / UI-mobile:** **CHƯA CHẠY theo yêu cầu**. Baseline lịch sử KT-10 là222/235 đúng13 lỗi cũ, frontend128 đạt/1skip; không nhận là kết quả kiểm mới. **Regression Chủ trọ:** chỉ đối chiếu source/test, chưa có kiểm động KT-11. **DB dev/thật/test và OCR:** không kết nối; không đọc/ghi upload, không sửa mã/test/.env, không commit/push/merge. Không có giá trị PII thực trong báo cáo; chỉ tên trường và ví dụ số lượng giả lập.

**Trạng thái:** Bước1 hoàn thành; KT-11 giữ **TODO**, triển khai **BLOCKED chờ duyệt §22.6–22.7**, chưa có mã để ghi PENDING_VERIFY. Đặc biệt cần chốt phạm vi sửa quyền Chủ trọ/SEC-10, sức chứa/định danh/ngày hiệu lực và ngoại lệ thông báo; chưa duyệt DDL hoặc sửa công thức/kỳ tiền. Không làm KT-12. Dừng chờ người dùng duyệt phạm vi.

### 22.9 Bước2 — phạm vi đã duyệt và triển khai (30/10/2026)

**Task / FR / UC:** KT-11; UC-08/28, FR-050…054/177…178, SEC-10. Người dùng duyệt năm quyết định trong prompt đính kèm và commit riêng tài liệu Bước1. Đã stage đúng khachthue.md, kiểm cached stat chỉ một file, commit **1e03128 — docs: record KT-11 step 1 verification**; working tree sạch ngay sau commit, nhánh main; tag local checkpoint-before-kt11. Hash được ghi vào §6 trong tài liệu kết quả này, không tạo commit bổ sung ngay sau Bước1. Bước2 chưa stage/commit, không push/merge, không KT-12. §22.8 là mốc lịch sử trước duyệt, được thay bằng kết quả dưới đây.

| FR / phạm vi | File đã sửa/thêm | Thay đổi và bằng chứng |
|---|---|---|
| FR-050…054, scope/PII | backend src/services/coTenant.service.js; src/routes/mvp.routes.js | List Chủ trọ scope căn; tenant chỉ member thuộc hợp đồng hiện hành của mình. Detail/PATCH dùng assertOwned; foreign/missing404 RESOURCE_NOT_FOUND, sai role403. GET me/co-tenant-context theo JWT, POST chỉ chấp nhận contractId hiện hành thuộc khách, từ chối client scope khác. POST requests truyền actorId đầy đủ. Context trả sức chứa, hợp đồng và đề xuất đã che giấy tờ. |
| SEC-10 | backend src/utils/privacy.util.js (mới); src/config/database.js; src/middleware/errorHandler.js; src/services/auditLog.service.js; src/app.js; src/controllers/management.controller.js | Danh sách/tenant che giấy tờ, SĐT; chỉ detail owner được xem đủ hồ sơ. Che cả nested member trong danh sách Cư dân. Audit/notices không lưu payload định danh; SQL development chỉ log sự kiện, lỗi chỉ loại lỗi/reference, access log bỏ URL/query. Các file dùng chung này đã được báo trước khi sửa; không log hồ sơ trong diagnostic test. |
| Trùng / sức chứa / quyết định | backend coTenant.service.js, mvp.routes.js | Chuẩn hóa SĐT/giấy tờ; trùng kiểm trong phòng với người đứng tên, member đang ở và pending; pending không giữ chỗ. Gửi và duyệt khóa hợp đồng rồi phòng trong transaction, kiểm lại sức chứa gồm người đứng tên và member đã duyệt có ngày vào tương lai. Gửi chỉ tạo request/proposal, không member/account; duyệt tạo một member, không account. Ngày thực/enum/độ dài được validate, Chủ trọ có thể điều chỉnh ngày vào khi duyệt. |
| UC-08 ngoại lệ thông báo | backend coTenant.service.js | Đối chiếu UC-08 E5/AC3: request/proposal/audit commit trước, thông báo tạo sau commit; lỗi thông báo chỉ ghi mã sự kiện an toàn, đề xuất vẫn tồn tại để Chủ trọ xử lý. Không thêm outbox/ledger hoặc retry bền vững. Duyệt/từ chối giữ transaction thông báo hiện có. |
| UI Khách thuê / hồi quy Chủ trọ | frontend src/modules/tenant/tenant-co-tenants.tab.js và tenant-co-tenants.model.mjs (mới); src/modules/residents-contracts/co-tenants.tab.js | Route /tenant/co-tenants theo module registry: chọn hợp đồng nếu nhiều, form→review→confirm, chỉ POST sau xác nhận, lịch sử/trạng thái/lý do, masked members, loading/empty/error/retry/401/double-submit. Draft chỉ trong bộ nhớ, không storage. Chủ trọ list che hồ sơ, detail riêng đủ dữ liệu, modal có Escape/focus; bổ sung ngày vào khi duyệt. Tái dùng token/thẻ/form hiện có. |
| Test / ma trận | backend tests/kt11-co-tenant-proposal.test.js và .integration.test.js (mới), authz-route-manifest.test.js, error-redaction.test.js, frontend-innerhtml-safety.test.js; frontend tests/kt11-co-tenant-proposal.test.mjs (mới); docs/AUTHZ_MATRIX.md | Manifest134 route, ma trận đồng bộ hai endpoint mới. Test redaction cũ đòi log nguyên error đã được thay bằng kiểm reference/category và cấm raw SQL/error; bộ quét HTML cập nhật đúng dòng đã review, giữ kiểm fail-closed/XSS. Không sửa assertion13 lỗi baseline. Manifest/ma trận phải đi cùng route nếu được commit sau này. |

**Giới hạn có chủ ý:** Không đổi schema/migration/index, occupancy.service.js, billGeneration.service.js, moveOut.service.js hay công thức/kỳ nước. Ngày vào/rời và hiệu lực kỳ nước vẫn là backlog: hành vi DA_ROI ngay dù ngày rời tương lai chưa được sửa. Capacity mới có test riêng; invariant roomCapacity cũ chưa đổi cách đếm. Proposal vẫn dùng quan hệ phòng/khách hiện có để tìm hợp đồng hiện hành khi duyệt, chưa có FK mới lưu hợp đồng gốc. Không có retry bền vững khi thông báo lỗi. Thay log raw SQL/error bằng metadata giảm chi tiết debug để tránh PII. Giữ toàn bộ backlog trước, không mở KT-12.

### 22.10 Bằng chứng kiểm động và an toàn

| Kiểm tra | Trước | Sau / bằng chứng |
|---|---|---|
| Backend unit qua scripts/run-test-suite.js unit |222/235 đạt,13 lỗi cũ | **231/244 đạt, đúng13 lỗi cũ theo tên,0skip**; KT-11 mới9/9. Log OS-temp kt11-baseline-unit.log và kt11-unit-updated.log. Lỗi thật previousIncidentId và các baseline §9.3 giữ nguyên. |
| Frontend node --test --test-concurrency=1 tests/*.test.mjs |128 đạt/1skip | **134 đạt/1skip,0fail**; KT-11 mới6/6, log kt11-frontend.log. |
| Frontend npm run build; node --check; git diff --check | — | **PASS**; syntax toàn bộ17 file JS/mjs thay đổi/thêm; log build kt11-build.log. |
| Integration HTTP thật | Chưa có suite KT-11 | **1/1 PASS** trong kt11-co-tenant-proposal.integration.test.js: hai Chủ trọ/tenant, scope404/403/401, masked/full detail, normalized duplicates, nhiều hợp đồng, concurrent POST, gửi–duyệt đồng thời, hai duyệt tranh chỗ cuối, member tương lai, reject reason, không tạo account/member khi gửi, lỗi thông báo vẫn giữ đề xuất. Snapshot DB theo digest, không in hồ sơ. |
| Disposable / invariants | Guard xác nhận chưa tồn tại | Runner guarded trên **ql_phong_tro_tmp_kt01_ci /127.0.0.1:3306**, upload OS-temp; **28 nhóm bất biến0 ở seed và sau integration**, runner đã DROP DB do chính lượt tạo và hậu kiểm **GUARD ABSENT**. Không tạo/xóa thủ công; không gọi OCR thật. Log kt11-integration.log. |
| Phép thử phủ định | Mã gốc KT-11 xanh | Tắt lần lượt scope list, assertOwned PATCH, mask giấy tờ, metadata log an toàn, capacity duyệt: cả **5 nhóm đỏ đúng test**; loader chỉ thay mã trong bộ nhớ, filesystem/DB guard không bị vô hiệu hóa. Khôi phục chạy suite KT-11 **9/9 xanh**, không giữ mã sai; log kt11-negative-*.log và kt11-restored-unit.log trong OS-temp. |
| Uploads thật canary | **1 file**, SHA-256 db5cda83020be259b7844e75a1b4637f27cd21fcc49d933fcfc2e44b7fed41cd | Sau các lượt vẫn **1 file, cùng hash**. Chỉ đọc metadata/hash, không ghi/xóa/di chuyển uploads thật. |

Không kết nối DB dev, ql_phong_tro_test, phong_tro hoặc phong_tro_copy_ci; không seed/migrate/schema/.env trên các DB này. Chỉ runner bootstrap fixture trong DB disposable được duyệt. Không tuyên bố đã kiểm lại số bảng/dữ liệu DB được giữ lại vì không kết nối chúng. Không chạy toàn bộ integration: fixture co-tenant-detail.integration.test.js cũ còn giả JWT/expectation quyền/ngày vào theo hành vi trước; chưa sửa/chạy lại. Các integration KT-09/KT-10 không chạy lại trong lượt này; unit hiện có vẫn giữ nguyên13 lỗi cũ. Trình duyệt/mobile **CHƯA CHẠY**, không có ảnh chụp nghiệm thu UI.

### 22.11 Checklist nghiệm thu trình duyệt — người dùng thực hiện

1. Khách vào Người ở cùng: một hợp đồng hiện tĩnh; nhiều hợp đồng chọn đúng phòng/căn, sức chứa theo server; chưa có hợp đồng có empty state.
2. Form đủ hồ sơ; thiếu/sai định dạng/ngày không hợp lệ hiện lỗi rõ; không hiển thị hồ sơ người khác.
3. Chọn review rồi quay lại sửa còn nội dung; chỉ xác nhận mới gửi; bấm đôi chỉ tạo một đề xuất. Không có nút tạo account/người ở chính thức.
4. Gửi thành công thấy Chờ xử lý; member chính thức chưa tăng. Gửi trùng SĐT/giấy tờ đã chuẩn hóa bị chặn.
5. Phòng hết chỗ không gửi/duyệt thêm; người đứng tên và người đã duyệt ngày vào tương lai được tính sức chứa. Không đối chiếu thành quy tắc tính tiền nước mới.
6. Chủ trọ list chỉ căn mình, giấy tờ đã che; mở hồ sơ mới thấy đủ dữ liệu; đóng modal bằng Escape và kiểm focus.
7. Chủ trọ duyệt với ngày vào hợp lệ tạo một người ở, không account; từ chối bắt buộc lý do. Khách thấy kết quả/lý do và danh sách đã che.
8. Nếu có hai Chủ trọ/khách, thử ID detail/PATCH/proposal chéo và ID không tồn tại qua DevTools: cùng404 RESOURCE_NOT_FOUND; sai role403. Nếu không có tài khoản phù hợp ghi chưa kiểm thật, chỉ bằng chứng tự động.
9. Mạng lỗi: tải lại/retry được, lỗi gửi giữ form; phiên hết hiệu lực đi theo401 hiện có. Không lưu hồ sơ vào localStorage/sessionStorage.
10. Thử tên/ghi chú chứa ký tự HTML với dữ liệu giả: hiển thị chữ, không thực thi. Kiểm bàn phím, label/focus, màn nhỏ/mobile; báo rõ trình duyệt và mobile thật/DevTools/chưa.

**Trạng thái theo §6:** KT-11 **PENDING_VERIFY**; Bước2 chưa commit/push. Chờ người dùng kiểm trình duyệt và duyệt nghiệm thu, không tự ghi DONE, không KT-12.

### 22.12 Đóng KT-11 — nghiệm thu người dùng và commit (30/10/2026)

**Task / FR / UC:** chỉ đóng KT-11, UC-08/28, FR-050…054/177…178, SEC-10. HEAD/branch đầu lượt **1e03128 / main**. Đã chạy status/branch/log5, đối chiếu đủ **19 file** thuộc KT-11, index ban đầu rỗng; không có file ngoài phạm vi, không tách hunk. File backend tests/frontend-innerhtml-safety.test.js là bộ quét UI, đi nguyên file cùng nhóm frontend vì bảng vị trí dòng phụ thuộc màn co-tenants đã sửa; không có file cần chia giữa hai nhóm commit. Chỉ sửa tài liệu trong lượt đóng, không sửa mã/test/.env hoặc kết nối DB.

**Nghiệm thu trình duyệt:** người dùng xác nhận “các test đã đạt” trong prompt đóng KT-11 và cho biết đã kiểm trình duyệt. Đây là kết quả **do người dùng thực hiện**, không phải tác nhân tự chạy. Không có dòng lỗi được báo, gồm không báo lỗi hai dòng lưu dữ liệu nhạy cảm vào browser storage. **Chéo Chủ trọ chưa kiểm thật vì chỉ có một tài khoản, chỉ có bằng chứng tự động** ở suite integration KT-11; không ghi đạt kiểm chéo thực tế. Người dùng chưa cung cấp số N/17 cụ thể, tên trình duyệt và mobile, nên không suy thành17/17 hoặc mobile đạt. Checklist §22.11 là hướng dẫn Bước2, không thay thế báo cáo nghiệm thu của người dùng.

| Kiểm tra lượt đóng | Kết quả / bằng chứng |
|---|---|
| Backend node --env-file=.env.test.local scripts/run-test-suite.js unit | **231/244 đạt, đúng tên13 lỗi cũ,0skip**; so danh sách tên với baseline trước KT-11: BASELINE_NAMES_IDENTICAL=13. Log OS-temp kt11-close-unit.log. Không sửa13 lỗi cũ, gồm previousIncidentId là lỗi chức năng thật. |
| Frontend node --test --test-concurrency=1 tests/*.test.mjs | **134 đạt/1skip,0fail**, log kt11-close-frontend.log. |
| Frontend npm run build / git diff --check | **PASS**; log kt11-close-build.log. |
| Uploads thật trước/sau | **1 file**, SHA-256 **db5cda83020be259b7844e75a1b4637f27cd21fcc49d933fcfc2e44b7fed41cd**, không đổi. Canary chỉ đọc; không ghi/xóa/di chuyển ảnh thật. |
| DB / integration / OCR | **Không chạy hoặc kết nối trong lượt đóng**; dùng bằng chứng integration1/1,28 nhóm bất biến0 và5 phép thử phủ định đã có ở §22.10, không nhận là kết quả chạy mới. |

**Commit theo nhóm:** `127d8d8 — feat(FR-050): secure co-tenant proposals and owner access` (13 file backend/test/manifest/ma trận); `365cceb — feat(FR-050): complete tenant co-tenant proposal interface` (5 file UI/test gồm bộ quét HTML). Mỗi nhóm stage theo đường dẫn cụ thể, kiểm cached stat/name trước commit; manifest/AUTHZ_MATRIX đi cùng route. Tài liệu khachthue.md commit riêng; hash tài liệu và hậu kiểm sau commit ghi bổ sung dưới đây. Không push/merge.

**Đóng backlog co-tenants list toàn hệ thống:** đã vá scope Chủ trọ trong coTenant.service.list và kiểm hai Chủ trọ bằng kt11-co-tenant-proposal.test.js/.integration.test.js; tenant chỉ member hợp đồng hiện hành. Các ghi chú còn hở ở §8/§12–§21/§22.2 là mốc lịch sử trước KT-11, được thay bằng kết luận này; không tiếp tục coi lỗi list này là tồn đọng hiện hành. Không suy từ đây rằng mọi route khác đã an toàn.

**Backlog giữ nguyên:** lệch kỳ nước theo ngày vào/rời (task riêng, chưa sửa công thức);30 ngày so với một tháng lịch; ngày trả không vượt ngày hết hạn chưa được SRS chốt; KT-08B; chuyển upload ra ngoài repo; canary không bảo đảm mất điện/kill cưỡng bức; gộp nợ sau thanh lý; bốn khác biệt có chủ ý /debt–billing-summary; thiếu snapshot đơn giá/sản lượng lịch sử; hoàn vượt cọc so với CHECK hoàn+khấu trừ≤cọc; cọc>0 so với≥0;13 lỗi Chủ trọ; bốn việc tách KT-02 (khóa5 lần sai/quên mật khẩu SĐT, idle30 phút/TTL, buộc Chủ trọ đổi mật khẩu khởi tạo, giữ nội dung modal qua401); fixture meter cũ; kỳ khóa bởi phiếu M+1 không có đường gỡ; OCR thật chưa kiểm; yêu cầu legacy gia hạn cần Chủ trọ từ chối. Không sửa thời điểm tính nước hoặc thêm retry thông báo bền vững trong lượt đóng.

**Kết luận:** KT-11 **DONE** theo xác nhận người dùng và bằng chứng trên; giữ đúng giới hạn kiểm chéo thực tế/browser/mobile. §22.9–22.11 mô tả mốc PENDING_VERIFY trước nghiệm thu. Dừng chờ lệnh KT-12, không triển khai task tiếp theo.

**Hậu kiểm sau commit docs494b6bb:** working tree sạch trước và sau kiểm. Backend unit **231/244 đạt, đúng tên13 lỗi cũ,0skip** (BASELINE_NAMES_IDENTICAL=13); frontend **134 đạt/1skip,0fail**; frontend build **PASS**, git diff --check **PASS**. Log OS-temp kt11-close-postcommit-unit.log, kt11-close-postcommit-frontend.log, kt11-close-postcommit-build.log. Uploads thật vẫn **1 file**, SHA-256 **db5cda83020be259b7844e75a1b4637f27cd21fcc49d933fcfc2e44b7fed41cd**, không đổi so với đầu lượt. Không DB/integration/OCR, không sửa mã/test sau kiểm. Commit docs nhỏ cuối chỉ ghi hash và kết quả vào §6/§22.12; hash chính nó xem git log. Không push/merge, không KT-12.

## 23. Chore giao diện — padding thẻ Phòng thuê, Tài chính và Yêu cầu cư dân (30/10/2026)

**Phạm vi / Git:** chore frontend độc lập, không KT-12; không đổi trạng thái các task đã DONE. Đầu lượt status sạch, HEAD **662e1d6 / main**, đã kiểm branch/log5. Không sửa backend/API/schema/.env hoặc quy tắc tiền, ngày, sức chứa. Commit code **6791b57 — fix(ui): card padding on tenant and owner request screens**; stage đúng7 đường dẫn frontend/test, kiểm cached stat/name trước commit. Tài liệu này commit docs riêng theo duyệt, không push/merge.

**Nguyên nhân gốc:** shared/styles/design-system.css:331 (`.card, .panel`) và app.css chỉ định nền/viền/bo góc, **không có padding**; đây cũng là lớp bọc bảng sát cạnh ở một số màn, không nên tự thêm padding toàn cục. rental-contract.model.mjs:27 và tenant-finance.tab.js:58 trước sửa dùng `.panel` trần cho nội dung; requests.tab.js:19 trước sửa dùng `.panel` trần và article không có bố cục nội dung. Ngược lại operations/meter-readings.css:9–12 có `.meter-capture/.meter-history` padding riêng; finance/bills-v2.css:20 thêm padding theo `.bill-page`; tenant-requests.css:6/29 dùng `.renewal-card` với token24px/16px. Class `.panel` đã có skin chuẩn nhưng không phải class nội dung có padding.

| Màn / file | Thay đổi / rà soát |
|---|---|
| Khách /tenant/rental-info — rental-contract.model.mjs, rental-info.tab.js | Thẻ hợp đồng hiện hành/trước đây và empty section dùng `.panel panel--padded`; stack có khoảng cách, tiêu đề/nội dung không dính; link gia hạn có khoảng cách dưới. Không đổi dữ liệu/chi tiết/modal/API. |
| Khách /tenant/finance — tenant-finance.tab.js | Ba thẻ summary/lịch sử/nợ sau thanh lý có padding và gap; filter tháng dùng form-control có nhãn cũ, giữ nút btn--secondary cho Xem kỳ/Tất cả kỳ/Cập nhật số liệu; bảng cuộn ngang trong container có min-width0/max-width100%, không đổi fetch/filter/page/refresh hoặc phép tính tiền. |
| Chủ /residents-contracts/requests — requests.tab.js, request-cards.mjs mới | Khối mốc trả phòng và từng article có padding/gap, bảng yêu cầu có khoảng đệm, nút thao tác dùng btn--secondary; handler và dữ liệu giữ nguyên. Thẻ chỉ được dựng khi **loai_yeu_cau === TRA_PHONG và có moveOut**, không chỉ nhìn sự tồn tại của object moveOut. |
| CSS opt-in — shared/components/content-card.css mới | Modifier `.panel--padded` tái dùng skin `.panel` và token --space-6/--space-4, gap --space-4/5; responsive640px, min-width0, bảng overflow-x:auto, toolbar wrap. Không thêm !important, không sửa selector `.panel` toàn cục, không thêm bảng màu/bộ token mới. Chỉ ba màn nêu trên import/ap dụng; test kiểm đủ các consumer. |
| Khách Yêu cầu / Người ở cùng / Chỉ số điện / Hộp thư; Chủ Chỉ số điện / Phiếu thu | Rà source/CSS và regression suite: đã có renewal-card, meter-capture/history, inbox-toolbar/item và bill-page padding riêng; **không sửa** các màn/lớp này. Không coi rà source là nghiệm thu UI trực tiếp. |

**Chính tả / phân loại yêu cầu:** rà chuỗi UI KT-09/10/11 không thấy literal “Đề ngi” trong source. Tiêu đề thẻ nay là nhãn tĩnh đúng **“Đề nghị trả phòng”**; nội dung người dùng nhập (`noi_dung`) vẫn escape và giữ nguyên, không sửa dữ liệu hoặc tự sửa chính tả trong nội dung API. Trước sửa tiêu đề dùng thẳng nội dung, có thể hiển thị lỗi gõ từ dữ liệu. Service list hiện gắn moveOut theo dòng chi tiết, UI trước chỉ kiểm item.moveOut nên thiếu kiểm loại; nay chỉ hiển thị mốc với TRA_PHONG. Người dùng trả lời “Không rõ — kiểm theo loại yêu cầu của API” cho “Muốn đổi phòng khác”. Nếu API thực tế khai TRA_PHONG cho câu này, vẫn giữ các mốc theo loại, không tự đoán lại bằng câu chữ; nếu là loại khác thì không có các mốc. Không đọc DB/API dev để suy đoán loại của dòng đã chụp.

**Kiểm chứng:** frontend trước chore theo mốc KT-11 **134 đạt/1skip**; sau **138 đạt/1skip,0fail**, gồm content-card-padding.test.mjs **4/4** kiểm padding/token/responsive/table containment theo CSS, đủ3 consumer, không ảnh hưởng màn khác, hai nhóm hợp đồng/empty, filter/nút, TRA_PHONG so với loại khác, nhãn đúng và escape. Backend unit chạy lại **231/244 đạt, đúng tên13 lỗi cũ,0skip**, đối chiếu BASELINE_NAMES_IDENTICAL=13; không sửa backend/test backend. Frontend npm run build, node --check cả6 file JS/mjs thay đổi/thêm, git diff --check **PASS**. Log OS-temp ui-card-padding-unit.log, ui-card-padding-frontend.log, ui-card-padding-build.log. Không chạy integration vì chỉ sửa frontend; không DB/OCR.

**Canary uploads:** vẫn **1 file**, SHA-256 **db5cda83020be259b7844e75a1b4637f27cd21fcc49d933fcfc2e44b7fed41cd**, cùng mốc trước chore và sau các test; chỉ đọc, không ghi/xóa/di chuyển dữ liệu thật.

**Kiểm render / giới hạn:** đã chạy Edge headless trên HTML tạo bằng renderer và CSS thật với fixture đánh dấu TEST trong OS-temp, không gọi API. Runtime đo desktop width1254/padding24px, hẹp width492/padding16px; document scrollWidth bằng viewport, bảng hẹp client416/scroll620 và nằm trong khung. Lệnh chụp yêu cầu390px nhưng Edge dùng viewport tối thiểu khác kích thước ảnh nên **không coi ảnh đó là bằng chứng đạt390px**. Thử kiểm tiếp qua remote debugging cục bộ bị hệ thống phê duyệt tự động từ chối “blocked by policy”; không yêu cầu mở quyền, không dùng kết quả chưa chạy. **Chưa nghiệm thu ứng dụng thật hoặc mobile thật**; các số đo là kiểm render fixture, không phải thao tác đăng nhập trên dữ liệu người dùng.

**Checklist trình duyệt bổ sung:** mở3 màn vừa sửa trên desktop và viewport390px; kiểm lề trong thẻ/tiêu đề/nút; thử bộ lọc kỳ, Tất cả kỳ, refresh và cuộn ngang bảng (trang không tràn); kiểm hợp đồng hiện hành/trước đây/rỗng; kiểm loại khác TRA_PHONG không có mốc trả phòng, TRA_PHONG vẫn có mốc và nội dung nguyên vẹn; kiểm Yêu cầu/Người ở cùng/Điện/Hộp thư và Chủ trọ Điện/Phiếu thu không đổi bố cục. Kiểm focus/nhãn/aria hiện hữu khi thao tác. Không sửa nghiệp vụ hoặc làm KT-12; dừng sau bàn giao.

## 24. KT-12 Bước1 — báo sự cố và xem tiến độ, xác minh/lập kế hoạch (30/10/2026)

### 24.1 Phạm vi, Git, nguồn đã đọc

**Task / FR / UC:** KT-12, UC-18/FR-124…131; đối chiếu UC-17/FR-113…123, FR-191/192, BR-13/18/31/32/48/50, SM-06, SEC-03/09, NFR-019, AUD-08. Phụ thuộc KT-03. Chỉ xác minh và tài liệu, không KT-13.

**Git đầu lượt:** working tree sạch, nhánh **main**, HEAD **a3adfc8**. Log5: a3adfc8,6791b57,662e1d6,494b6bb,365cceb. Mốc662e1d6 trong prompt đã có hai commit chore padding được người dùng duyệt ở lượt trước; đây không phải thay đổi dở/ngoài phạm vi. Không reset/checkout/clean/stash hoặc tạo commit mã. Cuối lượt chỉ stage/commit khachthue.md theo yêu cầu, không sửa tài liệu tiếp sau commit; hash báo trong chat/git log.

**Source/test đã đọc:** AGENTS.md; khachthue.md §2/3/6/8/9, KT-12 và kết quả hiện hành; SRS UC-17/18/SM-06/FR/BR/NFR/SEC nêu trên; data2.md phần SuCo/DanhMucSuCo và migrations004/009/016; docs/AUTHZ_MATRIX.md, docs/INCIDENT_FORM.md. Backend src/app.js, routes/{mvp,tenant,meterReading}.routes.js, controllers/{tenant,meterReading}.controller.js, middleware/{auth,authorize,errorHandler}.js, config/{roleAccess,uploadFilesystem}.js, models/{schema,index}.js, services/{incident,ownership,propertyAccess,notification,auditLog,systemConfig,meterReading}.service.js, utils/apiResponse.js và package.json. Frontend tenant/tenant-incidents.tab.js, operations/{incidents.tab.js,incident-form.mjs,incidents-form.css}, core/api.js, shared/components/{view,tab-factory}.js và registry theo cấu trúc hiện hành. Test liên quan: incident-link.integration.test.js, incident-link-frontend.test.js, operations.integration.test.js, transaction-business-rules.test.js, stage6-spa-actions.test.js, management-integrity.integration.test.js, phần sự cố trong move-out-settlement.integration.test.js, schema-contract.test.js, incident-form.test.mjs; đối chiếu manifest/quyền. Đây là đọc source/test, **không phải kết quả chạy mới**.

### 24.2 Endpoint thực và quyền — kết luận tĩnh

src/app.js:68–71 mount tenantRoutes ở `/api`, meterReadingRoutes và mvpRoutes ở `/api/v1`; tất cả route dưới đây có JWT auth kiểm account/fingerprint theo KT-01/02. Không có controller sự cố riêng cho v1: mvp.routes.js gọi service trực tiếp. Sai role ở các route có authorize trả403; JWT mất hiệu lực401. Không được suy route đã an toàn chỉ từ filter phía frontend.

| Endpoint | Role / scope hiện tại | ID / giới hạn / mức độ |
|---|---|---|
| GET `/api/v1/incident-categories` | JWT hai vai trò; tenant chỉ dang_hoat_dong=true, Chủ trọ toàn bộ; thứ tự thu_tu/ten | Danh mục chung có chủ ý, chưa có giới hạn theo căn; không có ID đầu vào. |
| POST `/api/v1/incident-categories` | CHU_TRO; tạo mã/tên/thứ tự | Danh mục dùng chung, không mở CRUD danh mục trong KT-12. Không tự đổi quyền chung này. |
| POST `/api/v1/incidents` | JWT hai vai trò; **chỉ CHU_TRO assertOwned(room)**; tenant tin payload.roomId, không kiểm hợp đồng/current room | **Lỗ hổng cao:** tenant có UUID phòng khác cùng/chủ khác có thể tạo sự cố gắn phòng đó; list của chủ phòng đó sẽ nhận báo cáo sai. FK chỉ kiểm phòng tồn tại; room không tồn tại có thể lỗi DB500 thay404. Không có hợp đồng vẫn không bị chặn ở service. Chủ trọ phòng lạ/missing được assertOwned trả404 RESOURCE_NOT_FOUND. |
| GET `/api/v1/incidents` | Tenant where.ma_nguoi_gui=JWT account, da_xoa=false; Chủ trọ lấy ownedBuildings→rooms→where.ma_phong IN phòng sở hữu | Chủ trọ đã scope căn, bỏ filter vẫn không toàn hệ thống. Tenant chỉ sự cố mình báo, nhưng POST giả phòng làm dữ liệu sai liên kết. Không phân trang/filter trạng thái ở backend, trả nguyên model mọi cột; query không cho phép đổi where nhưng cũng không có allowlist query rõ. |
| PATCH `/api/v1/incidents/:id` | **Chỉ CHU_TRO**, service assertOwned(incident) rồi khóa row trước trạng thái/chi phí | Owner khác/ID missing404 RESOURCE_NOT_FOUND; own soft-deleted lại404 INCIDENT_NOT_FOUND: chưa đồng nhất mọi trường hợp. Tenant kể cả sự cố mình báo403; FR-129 chưa có. Không có route tiếp nhận/chi phí riêng: dùng body.status/cost/responsible/note. |
| DELETE `/api/v1/incidents/:id` | **Chỉ CHU_TRO**, assertOwned rồi khóa, bắt lý do; chỉ CHO_TIEP_NHAN chưa có xử lý/tài chính | Soft-delete, không phải hủy theo FR-130; own đã xóa404 INCIDENT_NOT_FOUND khác mã chung; foreign/missing404 RESOURCE_NOT_FOUND. Tenant403. Không xóa file vật lý trong service. |
| DELETE `/api/v1/incidents/:id/previous` | **Chỉ CHU_TRO**, assertOwned; không unlink khi đã hoàn tất/có chi phí | Foreign/missing/đã xóa dùng notFoundError404 RESOURCE_NOT_FOUND; tenant403. Không mở tính năng liên kết cho tenant. |
| GET `/api/v1/incidents/:id` và `/incidents/:id/image` | **CHƯA CÓ route** | Hiện chỉ app fallback404, không có contract RESOURCE_NOT_FOUND/guard detail hoặc ảnh để đánh giá. Không tuyên bố tenant/owner đang xem được ảnh qua endpoint này. |
| POST `/api/su-co` (legacy) | authorize(suCo.write) hiện cho **cả hai role**; controller tự chọn một HopDong DANG_HIEU_LUC/SAP_HET_HAN của JWT tenant, không tin roomId | Không chọn rõ khi nhiều hợp đồng, không kiểm ngày bắt đầu/kết thúc; lỗi không hợp đồng404 không mã chung. Tạo thẳng SuCo, không service/transaction/audit/thông báo, không validate priority/category đầy đủ. Nhận hinh_anh_url tùy ý. Phải đưa vào phạm vi bịt đường vòng; không chỉ vá v1. Chủ trọ không có tenant profile nên đây cũng là quyền khai báo không phù hợp nghiệp vụ route. |
| GET `/api/v1/private-files/:id` | Route **meter**, controller truy ChiSoDien/ownerReading/canRead | Không phục vụ SuCo.hinh_anh_url; không được dùng route này như thể đã hỗ trợ ảnh sự cố. |

**Chủ trọ:** create đã assertOwned(room); list đã scope căn; PATCH/DELETE/unlink đã assertOwned(incident) qua SuCo→PhongTro→CanTro. Không thấy cùng lỗ hổng list/ghi chéo chủ như meter trước KT-08A trong các đường này. Sai role403 và foreign/missing404 đã có ở service chính; own soft-deleted và fallback endpoint còn lệch mã. Đây là phân tích tĩnh, chưa thử hai tài khoản hoặc penetration test. Ảnh/detail chưa có route nên không nhận an toàn cho một chức năng chưa tồn tại. Ghi chi phí bắt đầu từ update đã kiểm owner; nhánh tenant chịu còn kiểm hợp đồng của người chịu bao phủ ngày báo và cùng phòng.

### 24.3 Payload, model và những gì khách thấy

**POST v1 thực tế:** `{roomId, type?, title?, priority?, description, imageUrl?, previousIncidentId?}`. Chỉ roomId và String(description).trim() có kiểm bắt buộc; type fallback type→title→KHAC nên thiếu loại vẫn qua (lệch FR-126); mô tả được lưu nguyên giá trị, chưa kiểm kiểu/string/max tại biên API. priority được route kiểm đúng **THAP/TRUNG_BINH/CAO/KHAN_CAP**, thiếu/rỗng default TRUNG_BINH; DB mucDoUuTien là STRING chứ không có CHECK enum. Category ma/type là STRING50, không FK DanhMucSuCo và không kiểm danh mục active khi gửi. Legacy không dùng validator priority v1. Schema giới hạn moTa1000, hinhAnhUrl500, type50, kết quả1000/thay thế255; vượt giới hạn hiện dựa DB, có nguy cơ500 thay lỗi validation. Unknown field không bị từ chối bằng whitelist.

**Các trường khách không được quyết định:** service build chỉ lấy vài trường, ma_nguoi_gui từ JWT, tenant trạng thái luôn CHO_TIEP_NHAN; payload.status/cost/responsible/ma_nguoi_gui hiện **bị bỏ qua**, không trực tiếp ghi sổ hoặc hoàn tất. previousIncidentId của tenant403. Tuy vậy cần từ chối400 rõ các trường cấm thay vì bỏ qua im lặng, đồng thời kiểm cả JSON/multipart/legacy và scope từ query/body/header. PATCH/DELETE hiện403 với tenant, không thể dùng để đổi chi phí. Không được mở tenant vào generic update vì hàm này là luồng tài chính Chủ trọ.

**Model/source schema:** SuCo có reporter account, room FK bắt buộc, loại/ưu tiên/mô tả, **một** đường dẫn ảnh nullable500, ba trạng thái hiện hành, ngày gửi/sửa/tiếp nhận/hoàn tất, kết quả/thay thế/chi phí/bên chịu, soft-delete reason/time/actor, previous incident. Không có bảng ảnh sự cố hay lịch sử tiến độ riêng; audit là nhật ký thao tác, không nên trả toàn audit cho tenant. DanhMucSuCo có mã unique, tên, active, thứ tự; không có API danh mục mức ưu tiên động, enum ưu tiên đang cố định route/UI.

**Tenant đọc:** GET list trả đủ raw SuCo: kết quả, thay thế, chi phí, đối tượng chịu, người tiếp nhận/xóa, lý do xóa, ID trước và hinh_anh_url thô. Không thấy cột “ghi chú nội bộ” riêng; **ket_qua_xu_ly là kết quả công khai theo UC-18**, không được tự ẩn cùng mọi chi phí. Cần DTO whitelist theo trạng thái: thông tin báo cáo/phòng căn đã kiểm, ảnh qua URL có guard, timestamp/status, khi DA_XU_LY trả kết quả và số tiền/bên chịu được phép. Khách chịu phí>0 hiển thị nhãn chờ khấu trừ cọc theo SRS, không tự tính hoặc cộng vào kỳ phiếu. Không đưa ID staff, metadata xóa nội bộ/đường dẫn file OS/financial row nội bộ vào DTO tenant. Nếu muốn lưu ghi chú riêng tư tách kết quả, hiện thiếu cột và cần duyệt riêng, không tự thêm trong KT-12.

**Frontend:** `/tenant/incidents` **đã có**, group tenant-operations order31 cạnh Chỉ số điện order30; hiện chỉ renderFormPage với ô nhập Mã phòng, loại tự do, priority enum và mô tả text. Không GET context/danh mục/list/detail, không file, sửa/hủy/tiến độ. renderFormPage không bảo đảm chống gửi đôi như các tab tenant đã đóng. Cần thay UI từ API thật, tái dùng api/postForm/getBlob, session401, thẻ/token/content-card, không tạo hệ đăng nhập khác. Màn Chủ trọ có lọc trạng thái phía client, tạo/tiếp nhận/hoàn tất/xóa, danh mục từ API và bộ chọn căn/phòng/người; chưa có xem ảnh/detail riêng hoặc “lưu phản hồi chưa hoàn tất”. Test thiếu previousIncidentId là **lỗi chức năng cũ trong13 baseline**, không tự sửa kèm KT-12.

### 24.4 Ảnh, private-files, filesystem và spam

- **Hiện không có upload ảnh sự cố:** v1 nhận imageUrl, legacy nhận hinh_anh_url thô; frontend không gửi file. Chưa có giới hạn một/nhiều ảnh ở transport, MIME/size, magic bytes/decode, tên file an toàn hay quyền đọc ảnh sự cố. Schema chỉ có một URL, nên một ảnh tùy chọn là phương án không thêm bảng/cột nếu được duyệt; nhiều ảnh/lịch sử ảnh là phạm vi khác cần thiết kế.
- App không mount express.static cho uploads. Không có endpoint mở ảnh sự cố để chứng minh “đoán URL là đọc được” hoặc “A đã đọc ảnh B”; cấu hình reverse proxy ngoài source chưa kiểm. URL tùy ý có thể là remote/đường dẫn không tin cậy, không chứng minh service đang fetch URL nên **không kết luận SSRF đã xảy ra**. Không được render/fetch URL khách khai thẳng trong UI mới.
- KT-08A có getUploadContext/createUploadContext chặn root, test OS-temp, symlink và mutation; storage guarded Multer đang **chỉ ở meterReading.routes.js**. Meter fileFilter kiểm MIME, tenantPreview kiểm header JPEG/PNG, policy từ maxFileSizeBytes. Incident hiện **chưa dùng upload context**, vì chưa có file I/O riêng. Không tái dùng OCR/token điện cho ảnh sự cố.
- Cleanup hiện chỉ quét root/meter, giữ file được **ChiSoDien** tham chiếu kể cả soft-deleted. Không có cleanup ảnh sự cố hoặc truy SuCo tham chiếu; không thể khẳng định “ảnh SuCo đã được bảo vệ”. Nếu legacy URL trỏ file trong meter nhưng không được ChiSoDien tham chiếu, guard đó không bảo vệ liên kết SuCo. Không đọc/quét/xóa ảnh thật để kiểm chứng giả thuyết. Đề xuất lưu bằng context dưới nhánh incidents riêng và chưa đặt cleanup định kỳ; mọi cleanup tương lai phải kiểm tham chiếu trước, không sửa cleanup meter trong KT-12 nếu không cần.
- NFR-019/SEC-09 yêu cầu JPEG/PNG ≤10MB/ảnh và kiểm loại thật. maxFileSizeBytes runtime hiện dùng điện, default10MiB nhưng cấu hình cho lên100MiB; **cần chốt** việc dùng chính sách riêng/cap10MiB cho incident hoặc thay nghĩa cấu hình chung, không tự đổi giới hạn điện/Chủ trọ. Khi được duyệt, authorize hợp đồng **trước ghi đĩa**, kiểm bytes thật (không chỉ đuôi/MIME), filename ngẫu nhiên/wx, file count1, dùng root OS-temp trong test; rollback DB phải dọn đúng file do request tạo bằng context, không xóa ảnh đang tham chiếu.
- Không thấy giới hạn tần suất/spam/idempotency cho POST incident trong route/service/app hoặc SRS UC-18. Hai POST giống nhau có thể tạo hai bản ghi; việc cùng phòng/loại/nội dung không tự đồng nghĩa trùng nghiệp vụ. Đề xuất chặn double submit ở UI; rate-limit định lượng hoặc ledger chống replay phải được chủ dự án chốt, không tự đặt số lần/phút, thêm unique/DDL hay hủy một sự cố hợp lệ. Concurrent sửa/hủy/tiếp nhận phải kiểm trạng thái dưới cùng khóa row, không dùng debounce client làm guard.

### 24.5 Vòng đời, chi phí, thông báo và khoảng trống SRS

**FR-129/130 chỉ đề xuất:** tenant chỉ sửa loại/priority/mô tả/ảnh của sự cố do JWT account mình báo khi row còn CHO_TIEP_NHAN, da_xoa=false; không sửa room/reporter/link/status/chi phí. Transaction assertOwned→lock row→kiểm lại trạng thái; nếu Chủ trọ vừa tiếp nhận trả409 mã riêng/thông báo UC18-E3, không ghi DB/audit/file; UI tải trạng thái mới, giữ nội dung draft trong bộ nhớ, file không lưu browser storage. Hủy cần confirm, chuyển **DA_HUY** và audit, giữ lịch sử cho chính người báo, ẩn khỏi list mặc định của owner; không xóa bản ghi/ảnh tài chính. Không mở lại DA_HUY hoặc DA_XU_LY; không dùng owner softDelete để thay FR-130. Quyền với báo cáo lịch sử sau hợp đồng chấm dứt cần chốt: đề xuất vẫn xem sự cố **do mình báo**, nhưng gửi mới chỉ hợp đồng hiện hành; sửa/hủy có cần hợp đồng còn hiện hành phải được duyệt rõ.

**Chủ trọ hiện tại:** create tự vào DANG_XU_LY; update CHO_TIEP_NHAN→DANG_XU_LY→DA_XU_LY, khóa row. Hoàn tất bắt note, cost hữu hạn≥0 và responsible hợp lệ; CHU_TRO tạo KhoanChi, KHACH_THUE tạo ChiPhiSuCoKhachThue CHO_KHAU_TRU theo hợp đồng cùng phòng tại ngày báo, không ghi phiếu; audit/notice trong transaction. Cost0 không tạo dòng tiền. Không đổi nhánh tiền này trong KT-12. FR-119 “lưu cập nhật chưa hoàn tất” chưa đủ: payload.note/replacement khi vẫn DANG_XU_LY hiện không được lưu; hai request tiếp nhận cùng lúc có thể cùng200 vì trạng thái DANG_XU_LY được chấp nhận như cập nhật. Đây là lệch UC-17/FR-115/119 cần ghi nhận/chốt phạm vi, không âm thầm làm lại màn Chủ trọ. Chủ trọ hủy khi đang xử lý theo UC17-A8 cũng chưa có (softDelete chỉ chờ), cần task riêng hoặc duyệt phạm vi bắt buộc.

**Thông báo:** create v1 chỉ save+audit, **không thông báo Chủ trọ**; legacy tạo thẳng, thông báo thành công trong response không có nghĩa đã tạo ThongBao. Tiếp nhận không tạo notice; hoàn tất mới createIdempotent KET_QUA_SU_CO gửi incident.ma_nguoi_gui trong cùng transaction với tài chính/audit. Nội dung chứa kết quả, không kèm ảnh/PII định danh. Đề xuất FR-128 tạo notice đến **getLandlordAccountForRoom→CanTro.maChuTro** ngay transaction gửi, khóa sự kiện riêng theo incident; không broadcast toàn chủ. Notice tiến độ/khách sửa/hủy có gửi thêm hay chỉ hoàn tất cần chốt theo SRS, không tự mở KT-13. KT-11 có ngoại lệ notice sau commit đã duyệt riêng; **không tự áp ngoại lệ đó cho incident**. Notice lỗi thì rollback nghiệp vụ theo quy tắc chung, UI giữ draft.

### 24.6 API/context/DTO đề xuất — chưa triển khai

1. **GET `/api/v1/me/incident-context`**, chỉ KHACH_THUE; không nhận tenantId/roomId từ query/body/header. Trả `{today, contracts:[{contractId,room:{id,name,buildingName},eligible,reasonCode}], priorities:[{code,label}], imagePolicy:{mimeTypes,maxBytes,maxFiles:1}}`. Phòng từ hợp đồng đúng JWT có trạng thái và ngày hiệu lực tại Asia/Ho_Chi_Minh. Không hợp đồng→200 contracts rỗng/eligible=false; sai role403. Danh mục dùng GET incident-categories hiện có; có thể trả cùng context nếu chủ dự án chọn, không nhân đôi nguồn enum. Nhiều hợp đồng: chọn contractId **từ context**, server assertOwned+kiểm ngày; không cho nhập UUID phòng tự do.
2. **Giữ POST `/api/v1/incidents` và GET list** để tái dùng client/Chủ trọ; tenant whitelist dự kiến `{contractId,type,priority,description}` và tối đa một `file` qua multipart nếu có ảnh; JSON không ảnh có thể giữ. Tenant không được truyền roomId/tenantId/imageUrl/status/cost/responsible/link. Owner payload hợp lệ hiện tại được giữ bằng nhánh role riêng. Legacy `/api/su-co` phải chuyển qua cùng service/validator và role thích hợp hoặc từ chối rõ, không còn đường ghi thiếu audit/thông báo. Quyết định tương thích phải duyệt trước code.
3. **GET `/api/v1/incidents/:id`** mới, cùng scope list/ownership; tenant DTO whitelist, owner DTO theo nhu cầu hồ sơ đúng căn. **GET `/api/v1/incidents/:id/image`** mới qua JWT, id là **incident ID**; owner assertOwned incident, tenant phải đúng reporter, root/context.check trước đọc file. Foreign/missing cùng404 RESOURCE_NOT_FOUND, sai role403; không ảnh trả lỗi tài nguyên thống nhất theo contract được duyệt, không lộ đường dẫn OS. Dùng api.getBlob/object URL/revoke, không gắn public URL trần, không dùng meter private-files nhầm tài nguyên.
4. **PATCH/DELETE `/api/v1/incidents/:id`** nếu được duyệt: tách branch tenant (sửa/hủy) khỏi update/softDelete owner; kiểm trạng thái server có row lock, actor/audit đúng. List tenant cần chế độ lịch sử DA_HUY; list owner mặc định không DA_HUY. Query filter/status/page/limit nếu bổ sung phải whitelist và test hai role, không đổi response owner ngoài phần bắt buộc/đã duyệt. Chưa tạo endpoint riêng mark-complete/cost cho khách.

### 24.7 Các quyết định/cổng chặn cần duyệt

| Cổng | Phát hiện / đề xuất cần chủ dự án chốt |
|---|---|
| **DDL trạng thái hủy** | data2.md:333 `ck_SuCo_1` chỉ CHO_TIEP_NHAN/DANG_XU_LY/DA_XU_LY; schema.js:134 là STRING nhưng không làm DB chấp nhận DA_HUY. **FR-130/BR-31 không thể làm đúng trạng thái bằng schema nguồn hiện tại.** Đề xuất tối thiểu chỉ mở CHECK này thêm DA_HUY, không thêm bảng/cột/index (vẫn39 bảng), migration idempotent+rollback/đồng bộ schema contract. Giữ da_xoa=false cho hủy tenant, audit trạng thái/thời điểm; ck_SuCo_5 giữ quy tắc soft-delete Chủ trọ. Rollback phải từ chối nếu còn DA_HUY, không tự đổi/xóa lịch sử. Chỉ là thiết kế, chưa viết/chạy SQL; DB dev chưa được kiểm nên không khẳng định constraint thực tế đã khác nguồn. |
| **Vị trí khu vực chung** | UC18-main/FR-191 yêu cầu, nhưng SuCo.maPhong NOT NULL và không có maCan/vị trí trực tiếp. Không được giả khu chung thành phòng khách hoặc bỏ FK. Chọn giới hạn KT-12 “Phòng của tôi”, ghi common-area task/DDL riêng; hoặc duyệt thiết kế quan hệ căn/vị trí riêng trước triển khai. Chưa đề xuất thêm cột cụ thể, chưa được phép làm DDL này. |
| **Phạm vi quyền/hợp đồng/response** | Duyệt context nhiều hợp đồng; contractId do khách chọn từ context nhưng phòng/server quyết; bảo vệ cả legacy. Chốt xem/sửa/hủy sự cố của chính reporter sau hết hợp đồng; whitelist tenant theo trạng thái, chi phí/kết quả công khai đúng UC-18; không thêm cột ghi chú nội bộ nếu chưa duyệt. |
| **Ảnh và giới hạn runtime** | Duyệt một ảnh tùy chọn, multipart cùng POST, route ảnh private mới, authorize trước lưu, context root incidents; chốt max10MiB theo NFR-019 và quan hệ với maxFileSizeBytes runtime có thể100MiB. Không đổi giới hạn điện/luồng OCR; không xóa ảnh tham chiếu, không cleanup ảnh thật hoặc tự chuyển upload ngoài repo. Nếu cần thư viện kiểm nội dung ảnh mạnh hơn signature, báo dependency trước. |
| **Phạm vi Chủ trọ/thông báo/chống lặp** | Chỉ thích nghi đọc ảnh/detail/hide DA_HUY và chặn ghi vào DA_HUY là bắt buộc cho tenant flow; giữ cách ghi chi phí/thu tiền. Lệch FR-115/119 và Chủ trọ hủy đang xử lý nên để task riêng nếu không duyệt thêm. Notice tạo→đúng chủ trong transaction; xác nhận có notice tiếp nhận/sửa/hủy hay chỉ tạo+hoàn tất. Không tự thêm policy rate-limit/ledger; chặn double submit và race sửa/hủy/tiếp nhận là bắt buộc. |

**Kết luận cổng:** Bước1 hoàn thành; **dừng trước Bước2**, cần duyệt ít nhất cổng DDL DA_HUY và phạm vi vị trí/ảnh/quyền ở trên. Không tự coi việc người dùng giao xác minh là phê duyệt ALTER CHECK, không dùng soft-delete để né SRS.

### 24.8 File dự kiến và test — chỉ kế hoạch

| Nhóm file dự kiến | Lý do / phạm vi |
|---|---|
| backend src/services/incident.service.js; src/routes/mvp.routes.js | Scope create tenant, DTO list/detail, context, validator và sửa/hủy tách role; giữ nhánh ghi tiền owner. Có thể thêm incident.validation.js/incidentUpload middleware mới để tránh nhồi route, phải báo tên chính xác trước code. |
| backend src/controllers/tenant.controller.js; src/routes/tenant.routes.js | Đóng đường legacy ghi thẳng/bỏ validation; không tự thay thông báo legacy khác. roleAccess.js chỉ nếu cần theo quyết định, không mở generic tenant write tài chính. |
| backend src/services/ownership.service.js; propertyAccess.service.js | **Tái dùng** assertOwned/getOwnedBuildingIds/getLandlordAccountForRoom; incident mapping đã có, mặc định không cần sửa. Chỉ nếu chốt common-area DDL làm thay mapper mới trình phạm vi bổ sung. |
| backend upload middleware/service ảnh mới; config/uploadFilesystem.js | Dùng getUploadContext sẵn, tối đa một file với authorize trước ghi, nội dung thật/size, private read và cleanup rollback; không mặc định sửa module guard filesystem dùng chung hoặc meter. Thư viện/endpoint ảnh phải báo trước code. |
| Nếu duyệt DDL: migrations/019_incident_cancel_status.sql + rollback; data2.md; models/schema.js và schema-contract/verify-migrations theo yêu cầu thực | **Chỉ CHECK DA_HUY**, chưa tạo file. Xác nhận số019 còn trống tại lúc bắt đầu; common-area không được lẫn vào migration nhỏ này. Chỉ disposable qua runner có guard, không áp lên dev/test giữ lại; engine verification theo AGENTS cần kế hoạch/môi trường được duyệt. |
| backend tests/kt12-tenant-incidents.test.js và .integration.test.js mới; manifest + docs/AUTHZ_MATRIX.md | Test scope/ảnh/state/race/rollback/legacy, cập nhật đủ endpoint/role; manifest và ma trận phải cùng commit route nếu về sau được phép commit. Fixture cũ chỉ chỉnh dữ liệu/contract nếu được duyệt, không nới assertion/13 lỗi baseline. |
| frontend tenant/tenant-incidents.tab.js, tenant-incident.model.mjs mới (+ CSS bố cục scoped nếu thật cần); tests/kt12-tenant-incidents.test.mjs mới | Danh mục/context/list/detail/trạng thái/form edit/cancel/upload theo SRS; cạnh điện, thẻ/token/UI hiện có, review/feedback/loading/empty/error/retry, draft memory/401, không lưu file hoặc PII vào storage. |
| frontend operations/incidents.tab.js/incident-form.mjs (tối thiểu sau duyệt) | Xem detail/ảnh tenant, ẩn hủy mặc định và guard thông báo trạng thái; không tự thêm previousIncidentId/lưu ghi chú/đổi nhánh tài chính cũ. |
| khachthue.md | Quyết định, bằng chứng, backlog và checklist người dùng; không sửa SRS. |

**Test dự kiến khi được duyệt:**

- Hai tenant cùng chủ/khác chủ; hợp đồng chưa bắt đầu/hết hạn/không có/nhiều hợp đồng; JWT/fingerprint401, sai role403. Room/incident foreign và missing cùng404 RESOURCE_NOT_FOUND/cùng cấu trúc; query/body/header tenantId/roomId không thay scope; legacy không bypass. Chủ trọ bỏ filter chỉ căn mình, detail/ảnh/PATCH/DELETE/nhánh cost đúng căn; ID sai bị từ chối trước file/DB/audit/notice.
- Thiếu loại/mô tả, unknown/inactive category, bốn ưu tiên/giá trị ngoài enum, type/độ dài; payload cấm status/cost/responsible/reporter/link bị từ chối rõ; không phát sinh KhoanChi/ChiPhiSuCoKhachThue/phiếu khi khách gửi/sửa/hủy. DTO tenant không staff IDs/delete metadata/đường dẫn OS/ghi chú thừa; không che mất kết quả và tiền được SRS cho xem.
- Multipart JPEG/PNG hợp lệ, MIME sai/đuôi giả/chỉ bytes giả/quá cỡ/nhiều file/tên traversal; upload song song tên không đè; ảnh thiếu là hợp lệ vì tùy chọn. Root OS-temp, reject không file/DB/audit, rollback dọn đúng file request và giữ ảnh cũ; private ảnh A/B và chủ A/B404, không public static; reference/cancel/history không bị cleanup nhầm. Spy/mocks không gọi OCR hay URL bên ngoài.
- Sửa/hủy chỉ CHO_TIEP_NHAN; race tenant edit/cancel với owner tiếp nhận dưới khóa: một chuyển trạng thái thắng, phía thua409 và không ghi. DA_HUY không mở lại, lịch sử khách còn/owner mặc định ẩn; edit lặp/optimistic revision nếu chọn phải test stale form. Concurrent POST không tự gán chính sách trùng chưa duyệt; UI double click chỉ một call, ghi rõ giới hạn retry server nếu chưa có ledger.
- Thông báo tạo đúng chủ sở hữu và hoàn tất đúng reporter, không broadcast chủ khác, unique event chống trùng, lỗi transaction rollback; GET snapshot không đổi DB/file/audit. Hồi quy owner tự tạo/tiếp nhận/hoàn tất với cost0/Chủ trọ chịu/khách chịu, giá/phiếu/cọc giữ nguyên; khấu trừ vẫn theo luồng thanh lý hiện tại.
- Frontend: danh sách/rỗng/lọc/chi tiết/từng trạng thái, danh mục thực và hợp đồng nhiều/một, ảnh preview/revoke không storage, lỗi giữ form/retry/khóa gửi đôi, 401, XSS mô tả/danh mục/kết quả, tên phòng/căn không raw UUID, focus/aria/mobile. Browser chéo Chủ trọ nếu chỉ một tài khoản ghi chưa kiểm thật, dùng test tự động hai chủ làm bằng chứng riêng.
- Phủ định dự kiến: bỏ scope tenant/owner; bỏ whitelist trường cấm/response; bỏ recheck CHO_TIEP_NHAN dưới lock; bỏ quyền private ảnh; bỏ byte/size validation và guard filesystem an toàn chỉ trên temp → từng test phải đỏ, khôi phục xanh, không giữ mã sai. Nếu DDL được duyệt: idempotent2 lần, CHECK DA_HUY/miền sai, rollback an toàn và39 bảng trên disposable, không ghi DB giữ lại. Invariants28 nhóm trước/sau, uploads thật chỉ đọc count/hash trước/sau theo mốc1 file/db5cda83…fed41cd; không dùng uploads thật làm fixture.

### 24.9 Báo cáo Bước1 và điểm dừng theo §6

**File sửa:** chỉ khachthue.md (§đầu/§6/§24). **Backend unit / frontend test / build / syntax test / integration / invariants / phủ định / browser-mobile:** **CHƯA CHẠY theo yêu cầu**. Mốc đã có trước lượt: unit231/244 đúng13 lỗi cũ, frontend138 đạt/1skip và build PASS ở chore §23; không coi là kết quả mới của KT-12. Regression Chủ trọ mới ở mức đọc source/test. Không kết nối DB/schema/OCR, không gọi API, không đọc hay thao tác uploads trong lượt này; count/hash1 file là mốc được giao, không tuyên bố đã đo lại. Không sửa mã/test/.env/SRS, không tạo migration. Không in hồ sơ/PII vào báo cáo.

**Git / commit:** người dùng yêu cầu tự commit riêng tài liệu Bước1: git add đúng khachthue.md, kiểm cached stat chỉ file này, message **docs: record KT-12 step 1 verification**; hash xem git log/báo cáo cuối, không sửa khachthue.md tiếp sau commit để ghi hash vòng lặp. Không push/merge. **Trạng thái:** KT-12 giữ **TODO — Bước1 hoàn thành, Bước2 BLOCKED chờ duyệt §24.7**; chưa có code để ghi PENDING_VERIFY. Không làm KT-13; dừng chờ duyệt phạm vi và DDL.

### 24.10 Bước2 đã được duyệt — tạm dừng trước kiểm động do canary (30/10/2026)

**Đầu lượt:** main/HEAD **d2800e0**, status sạch; người dùng duyệt năm quyết định trong file đính kèm. DDL chỉ mở ck_SuCo_1 thêm DA_HUY; khu vực chung hoãn sang backlog cần thiết kế vị trí/DDL. Contract hiện hành theo JWT mới được gửi/sửa/hủy, chỉ CHO_TIEP_NHAN được sửa/hủy; chính reporter vẫn xem sau hết hợp đồng. DTO tenant ẩn chi phí/bên chịu/staff/metadata nội bộ là **quyết định mới của chủ dự án**, khác phần hiển thị chi phí trong UC18-A3 đã ghi ở Bước1; không thay cách ghi tiền. Một ảnh tùy chọn, giới hạn min(10MiB,maxFileSizeBytes), private theo reporter/owner, thông báo tạo là phần phụ sau transaction và chỉ log mã an toàn khi lỗi. Chống gửi trùng đề xuất60 giây, chỉ pending cùng người/phòng/loại/ưu tiên/mô tả và cùng nội dung ảnh (nếu có), khóa transaction; không thêm ledger/DDL. Các quyết định này thay phần “chờ duyệt” Bước1, **không có nghĩa mã đã nghiệm thu**.

**Đã viết nhưng chưa kiểm:** migration019/rollback chỉ CHECK + data2.md/schema.js; service tenantIncident, incidentUpload middleware; phân nhánh tenant/owner ở mvp.routes và incident.service, bảo vệ legacy tenant controller/route; test backend unit/integration KT-12; ma trận quyền; frontend tab/model/CSS sự cố và helper ảnh private, chỉnh tối thiểu action ảnh/trạng thái Chủ trọ. Chưa hoàn tất test frontend, đồng bộ manifest (source hiện137 route, test còn mốc134) và hướng dẫn migration dev. Không được coi working tree hiện tại là bản sẵn sàng deploy, không áp migration lên dev/DB test giữ lại. Rollback dự kiến từ chối khi còn DA_HUY qua việc kiểm CHECK cũ, **chưa kiểm động**.

**Cổng an toàn trước test:** phép đọc canary phát hiện **2 file**, tổng SHA-256 **25311f4d7139c52dc9d5480ed7416eb98afeac414a3f095a86afc15d41cb8864**. Mốc được giao là **1 file**, SHA-256 **db5cda83020be259b7844e75a1b4637f27cd21fcc49d933fcfc2e44b7fed41cd**. **DỪNG trước mọi test/build/integration.** Đây là lần đo trước test của lượt này; không có cặp trước/sau cùng lượt để quy nguyên nhân. Không suy đoán ai tạo file hoặc coi biến động là hợp lệ khi người dùng chưa xác nhận. Không in tên/nội dung ảnh, không tự khôi phục/xóa/di chuyển file hay âm thầm thay baseline.

**Chưa chạy:** backend unit, frontend test/build, syntax check, migration/rollback, integration, invariants, phủ định, browser/mobile. Chưa khởi động app/runner, chưa kết nối bất kỳ DB, chưa kiểm disposable tồn tại, chưa đọc39 bảng/digest ql_phong_tro_test. Không gọi OCR/dịch vụ ngoài. Lượt này không ghi/xóa/di chuyển uploads thật; thay đổi sản phẩm chỉ là source chưa thực thi. Không sửa .env, không commit/push/KT-13.

**Cần tiếp tục sau xác nhận:** người dùng đối chiếu biến động uploads và xác nhận có chấp nhận mốc2 file/hash mới hay cần điều tra riêng. Sau đó mới hoàn tất manifest/test/tài liệu, canary mới trước/sau test, kiểm guard disposable chưa tồn tại, chạy các suite/DDL/invariants/phủ định đã duyệt và xác nhận39 bảng/dữ liệu test giữ lại chỉ đọc. KT-12 **BLOCKED do canary**, chưa chuyển PENDING_VERIFY, chưa đưa checklist nghiệm thu trình duyệt như thể đã hoàn tất triển khai. Giữ backlog cũ, thêm khu vực chung sự cố và giới hạn retry thông báo không có outbox bền vững.

### 24.11 Tiếp tục Bước2 trên mã dở — mã hoàn thiện, integration BLOCKED (30/10/2026)

**Task / FR / UC:** chỉ KT-12, UC-18/FR-124…131; đối chiếu FR-113…123. Theo prompt mới nhất, giữ các quyết định tại §24.10, không thay bằng phương án bỏ hủy/thêm WebP ở prompt trung gian. Không KT-13, không sửa nhánh tính/ghi tiền của Chủ trọ. **Git đầu lượt:** main/HEAD d2800e0, đúng10 tracked sửa +9 untracked thuộc KT-12; index rỗng. Đã đọc diff/source, không reset/stash/checkout/xóa file/migration để làm sạch. Tag local checkpoint-before-kt12 trỏ d2800e0.

**Mốc uploads mới được chủ dự án chấp nhận:** **2 file**, SHA-256 **25311f4d7139c52dc9d5480ed7416eb98afeac414a3f095a86afc15d41cb8864**. Thay mốc1 file/db5cda83…fed41cd theo các prompt tiếp tục có xác nhận mốc mới; không tự suy đoán tên/chủ thể/thời điểm upload ảnh thứ2 vì người dùng chưa cung cấp chi tiết đó. §24.10 giữ lịch sử lần dừng cũ, không còn là blocker canary hiện hành. Các lệnh kiểm và wrapper OS-temp đối chiếu mốc mới trước/sau; guard sản phẩm KT-08A và đường dẫn uploads mặc định không bị nới. Không dùng uploads thật làm fixture, không ghi/xóa/di chuyển ảnh thật.

**Rà soát19 file có sẵn trước sửa (đã nêu phạm vi trước code):**

| File có sẵn | Nội dung bản dở / đánh giá và phần hoàn thiện |
|---|---|
| data2.md | Đã mở đúng một CHECK thêm DA_HUY; giữ39 định nghĩa bảng, không thêm cột/index. |
| docs/AUTHZ_MATRIX.md | Đã có3 endpoint mới nhưng manifest chưa đồng bộ; nay137 route và mô tả role/scope/legacy/lịch sử hủy đồng bộ. |
| khachthue.md | Ghi điểm dừng canary cũ; nay bổ sung kết quả, mốc mới và blocker DB, không tick DONE. |
| backend src/controllers/tenant.controller.js | Legacy đã chuyển vào service chung, không còn ghi SuCo trực tiếp; whitelist alias/contractId, cấm URL/phạm vi/tiền. |
| backend src/models/schema.js | Bổ sung validate miền trạng thái SuCo, không đổi cột; thêm test schema/migration tĩnh. |
| backend src/routes/mvp.routes.js | Đã có context/detail/image và phân nhánh tenant; nay owner xem DA_HUY qua filter tường minh, vẫn scope căn và ẩn mặc định. |
| backend src/routes/tenant.routes.js | Legacy chỉ KHACH_THUE; owner403. Không mở generic tài chính cho tenant. |
| backend src/services/incident.service.js | Delegate tenant, cấm URL ảnh tùy ý, chặn mở lại DA_HUY; nay own soft-deleted dùng cùng RESOURCE_NOT_FOUND. Nhánh chi phí/hoàn tất giữ nguyên. |
| frontend operations/incidents.tab.js | Bản dở chỉ thêm ảnh/DA_HUY vào dropdown; nay ảnh private có khóa click/focus, có đường xem lịch sử hủy thật qua query cùng endpoint. |
| frontend tenant/tenant-incidents.tab.js | Form/list/sửa/hủy đã có khung; nay validate runtime, success toast, loading/error/retry/gửi đôi/session và giải phóng ảnh; vẫn chỉ draft memory. |
| migrations/019_incident_cancel_status.sql | Guard INFORMATION_SCHEMA, phát hiện engine, thay CHECK trong một ALTER; chưa kiểm áp2 lần trên DB. |
| migrations/rollback/019_incident_cancel_status.sql | Không rewrite/xóa lịch sử; CHECK cũ phải chặn khi còn DA_HUY; chưa kiểm động, không được áp lên dev. |
| backend src/middleware/incidentUpload.js | Multer memory, tối đa1 file/10MiB, sai role multipart403; policy runtime nhỏ hơn được service kiểm trước ghi. |
| backend src/services/tenantIncident.service.js | Hợp đồng/ngày theo JWT, DTO/cancel/dedup60s/ảnh và notice ngoài transaction đã có; bổ sung tên phòng/căn trong DTO an toàn, so nội dung chính xác khi dedup. |
| backend tests/kt12-tenant-incidents.integration.test.js | Bản dở dùng sequelize.query nhiều statement chưa phù hợp kết nối; sửa sang một kết nối mysql2 được guard đúng DB disposable. Bổ sung fixture hai chủ, nhiều hợp đồng, state/race/private/file snapshot/migration. **Chưa thực thi suite do lỗi kết nối guard.** |
| backend tests/kt12-tenant-incidents.test.js | Từ3 test tăng lên7: thêm biên mock model cho scope, ảnh, state/expired; không kết nối DB. |
| frontend operations/incident-image.mjs | Xem ảnh qua getBlob, Escape/hash/session-close và revoke; thêm chống mở lặp, close idempotent và trả focus. |
| frontend tenant/tenant-incident.css | Bố cục scoped dùng token, preview contain, filename ellipsis; thêm khoảng cách detail và xuống dòng mô tả. |
| frontend tenant/tenant-incident.model.mjs | Markup escape, enum server, payload whitelist; thêm detail bằng details/summary và validateDraft. Phát hiện selector hợp đồng ngoài form: test đỏ trước sửa, chuyển vào fieldset để gửi lựa chọn thực. |

**File bổ sung/đồng bộ trong lượt:** backend tests/authz-route-manifest.test.js, schema-contract.test.js, frontend-api-contract.test.js; frontend tests/kt12-tenant-incidents.test.mjs; docs/KT12_INCIDENT_MIGRATION.md. Tổng24 file thuộc KT-12. CT-014 cũ dò cấu trúc form cũ đã thay bằng kiểm thực `newDraft().priority`, bốn priority hợp lệ và loại ngoài miền bị chặn, giữ kiểm route backend; đây không phải một trong13 baseline. Harness này đi cùng commit frontend để không tạo test đỏ do thiếu model. Không sửa13 assertion baseline, không thêm giá trị PII thật vào log/test/tài liệu.

**Quyết định áp dụng và API cuối:**

| API | Role / scope / payload và kết quả |
|---|---|
| GET /api/v1/me/incident-context | KHACH_THUE; own contracts DANG_HIEU_LUC/SAP_HET_HAN có ngày hiệu lực tại Asia/Ho_Chi_Minh, danh mục active,4 enum priority/policy server; không hợp đồng trả danh sách rỗng. Owner403. Chỉ chọn contractId từ context khi nhiều hợp đồng. |
| POST /api/v1/incidents | Tenant `{contractId,type,priority,description}` + file tùy chọn; server suy phòng, foreign/missing contract404 RESOURCE_NOT_FOUND. Cấm roomId/tenantId/status/cost/responsible/URL/link/internal-note400 INCIDENT_FIELDS_FORBIDDEN. Owner JSON hợp lệ giữ room ownership/link như cũ, không nhận URL ảnh tùy ý. |
| GET /api/v1/incidents và /:id | Tenant chỉ reporter JWT, kể cả sau hết hợp đồng; DTO chỉ trường báo cáo/trạng thái/ngày/phòng/căn/phản hồi công khai/URL private/flags. Không staff, chi phí, bên chịu, ghi chú/xóa nội bộ hoặc đường dẫn OS. Owner theo căn; list mặc định ẩn DA_HUY, `?status=DA_HUY` chỉ mở lịch sử đúng căn. Detail foreign/missing404. |
| GET /api/v1/incidents/:id/image | Đúng reporter hoặc owner căn; check root/incidents/symlink bằng upload context trước đọc; Cache-Control private,no-store và nosniff, đúng MIME. Người khác/missing/không ảnh404 RESOURCE_NOT_FOUND, không public static. |
| PATCH /api/v1/incidents/:id | Tenant chỉ type/priority/description/removeImage + file tùy chọn; không đổi contract/room. Hợp đồng cùng phòng phải hiện hành và row CHO_TIEP_NHAN dưới transaction lock; hết hợp đồng/đã tiếp nhận/kết thúc409 INCIDENT_NOT_EDITABLE, foreign/missing404. Owner giữ nhánh xử lý/chi phí, cấm mở lại DA_HUY. |
| DELETE /api/v1/incidents/:id | Tenant không body, cùng điều kiện sửa, audit và DA_HUY/daXoa=false; không xóa hồ sơ/ảnh, không làm tiền. Owner soft-delete có lý do theo nghiệp vụ cũ; soft-deleted/missing/foreign thống nhất404. |
| POST /api/su-co | Chỉ tenant, alias `{contractId,loai_su_co,muc_do_uu_tien,noi_dung}` qua cùng mutate/validation/audit/notice/dedup; không còn nhận URL/roomId tự do hoặc ghi thẳng SuCo. Owner403; đây là thay đổi tương thích legacy có chủ ý. |

Gửi/sửa/hủy và audit cùng transaction; thứ tự khóa contract→room→incident để kiểm lại state, không tạo dòng tài chính. Dedup chỉ60 giây/cùng reporter/phòng/type/priority/mô tả chuẩn hóa trim và nội dung ảnh nếu có, chỉ CHO_TIEP_NHAN chưa xóa; lặp trả bản hiện có200 thay vì tạo201, không audit/notice lần2. Không phải ledger idempotency bền vững: sau cửa sổ hoặc nội dung khác có thể tạo sự cố mới. Notice tạo gửi đúng getLandlordAccountForRoom sau commit; lỗi chỉ log `[INCIDENT_NOTICE_FAILED]`, không làm mất sự cố, không có retry/outbox bền vững. Notice hoàn tất tới reporter giữ trong luồng Chủ trọ hiện có. Không tự thêm rule spam/tiền.

Ảnh chỉ JPEG/PNG, MIME/đuôi/header thật và giới hạn min(10MiB,runtime), reject trước ghi; tên ngẫu nhiên kèm digest nội dung, wx, không tin đường dẫn client. Context KT-08A buộc test root OS-temp. Ảnh cũ khi thay/bỏ/hủy được giữ, không chạy timer cleanup incidents; rollback nghiệp vụ chỉ dọn file mới do request tạo. Không đổi cleanup meter/ảnh tham chiếu. Không thêm WebP/khu vực chung/ghi chú nội bộ riêng hoặc DDL khác. UI hiển thị detail, response, ngày dd/mm/yyyy, hợp đồng tĩnh nếu một/select nếu nhiều, preview/ellipsis/revoke, trạng thái và quyền sửa/hủy do server trả; không tính tiền, không input trạng thái/tiền, không lưu ảnh/draft vào localStorage/sessionStorage.

**Kiểm chứng trong lượt và sau bốn commit mã/test:**

| Lớp | Trạng thái | Lệnh / kết quả thực |
|---|---|---|
| Syntax / diff | PASS | node --check toàn bộ17 JS/mjs đổi/thêm; git diff --check PASS. |
| Backend unit | FAIL chỉ baseline, không lỗi mới | `node --env-file=.env.test.local scripts/run-test-suite.js unit`: **239/252 pass,13 fail,0skip**; đối chiếu từng tên với baseline trước KT-11: **BASELINE_NAMES_IDENTICAL=13**. KT-12 unit7/7 và schema test019 mới1/1 đạt. Log OS-temp kt12-unit-all.log/kt12-unit-postcommit.log. |
| Frontend | PASS,1 skip cũ | `node --test --test-concurrency=1 tests/*.test.mjs`: **146 pass,0fail,1skip**,147 tổng; KT-12 mới8/8. Log kt12-frontend-all.log/kt12-frontend-postcommit.log. Không coi skip là đã kiểm live data. |
| Build | PASS | `npm run build`, log kt12-build.log/kt12-build-postcommit.log. |
| Phủ định | PASS đỏ→xanh, chỉ biên mock | Năm loader mutation chỉ trong bộ nhớ: bỏ scope hợp đồng→test scope đỏ; bỏ assertOwned ở read ảnh→private-image đỏ; bỏ state recheck→edit/cancel đỏ; spread raw row vào DTO→whitelist đỏ; bỏ magic guard→bytes đỏ. Chạy qua runner unit filter kt12; khôi phục7/7 xanh. Không sửa guard filesystem hoặc file sản phẩm để thử, không giữ NODE_OPTIONS trong shell. Log kt12-negative-{scope,image,state,dto,bytes}.log và kt12-unit-restored.log OS-temp. Không nhận đây là phép thử race DB. |
| Integration HTTP/migration | **BLOCKED** | Wrapper lệnh OS-temp truyền allowlist/cờ disposable/host127.0.0.1/cổng3306 rồi gọi **runner hiện có**, filter kt12; không thêm runner vào sản phẩm. Bị lỗi **ER_HOST_NOT_PRIVILEGED: Host 'localhost' is not allowed to connect to this MariaDB server** ngay mở kết nối để assertDatabaseAbsent. Không retry/đổi tài khoản/GRANT; không có CREATE/DROP hoặc schema query, không khởi động backend integration. Log kt12-integration-first.log. |
| Migration áp2 lần/rollback/CHECK/39 bảng | **BLOCKED kiểm động** | Test đã viết, SQL chưa được thực thi trên DB. Unit schema chỉ xác nhận nguồn39 bảng/miền model/SQL không sửa dữ liệu, không chứng minh DB thực. Chưa kiểm engine còn lại. |
| Invariants28 nhóm / snapshot DB race | **BLOCKED** | Runner chưa tới bootstrap/invariants/test; không ghi0 vi phạm. Chưa xác nhận disposable có/không tồn tại vì handshake guard bị từ chối; không tự xóa/dùng lại. ql_phong_tro_test không được kết nối, nên chưa đo lại39 bảng/digest trong lượt. Không đụng DB dev/phong_tro/phong_tro_copy_ci. |
| UI thật/mobile | CHƯA CHẠY | **Chờ người dùng xác nhận**; test renderer/DOM giả không thay kiểm trình duyệt hoặc hai Chủ trọ thật. |

**Uploads trước/sau tất cả lượt kiểm:** vẫn **2 file**, cùng SHA-256 **25311f4d7139c52dc9d5480ed7416eb98afeac414a3f095a86afc15d41cb8864**; kể cả lượt integration bị từ chối và các phép thử phủ định. Các thao tác ghi/xóa file của test chỉ ở thư mục tạm phiên runner. Canary không được bảo đảm khi mất điện/kill cưỡng bức, giữ backlog cũ.

**Test integration đã viết, chưa được chạy:** guard DB/migration2 lần và rollback, CHECK/status39 bảng; hai Chủ trọ/ba khách/nhiều hợp đồng;401/403/404, payload cấm, duplicate POST song song chỉ1 record, notice đúng owner, multipart hợp lệ/đuôi giả/bytes sai/quá cỡ/traversal, ảnh A/B/private owner, thay ảnh vẫn giữ file cũ, cleanup meter không xóa ảnh incidents tham chiếu, owner tiếp nhận/hoàn tất cost0 và DTO không tiền, cancel không soft-delete/race cancel–accept, legacy thống nhất, xem lịch sử khi hết hợp đồng nhưng sửa/hủy409, notice lỗi giữ sự cố với log an toàn. Snapshot theo digest không in hồ sơ. Không tuyên bố HTTP/race/rollback đạt chỉ vì unit xanh. Không chạy toàn bộ integration cũ; fixture operations/incident-link theo payload/JWT cũ có thể cần chỉnh setup theo contract mới, không nới assertion hoặc sửa previousIncidentId ngoài task.

**Migration/dev và rủi ro:** hướng dẫn SELECT trước/sau, Import/SOURCE migration019, Export, rollback phải chặn nếu còn DA_HUY tại **docs/KT12_INCIDENT_MIGRATION.md**. Lệnh áp dev chỉ là đề xuất, **CHƯA CHẠY**, chờ duyệt riêng và kiểm integration thành công; không promote/sync/seed DB thật. Không bật nghiệm thu hủy trên DB chưa mở CHECK vì code mới sẽ bị CHECK cũ từ chối. Không tự sửa quyền tài khoản MariaDB để vượt lỗi kết nối. Giữ nhánh tiền Chủ trọ; raw nội dung kết quả được xem là phản hồi công khai theo SRS, không có cột ghi chú nội bộ riêng để tự phân loại văn bản.

**Commit:** b030e46 migration/schema/test schema;399e024 backend/manifest/AUTHZ_MATRIX cùng route;d1d0b5b frontend + harness CT-014;162ba15 test KT-12 backend/integration/frontend. Mỗi nhóm stage đúng đường dẫn và xem cached stat/name trước commit. Tài liệu khachthue.md + docs/KT12_INCIDENT_MIGRATION.md là commit cuối riêng (hash xem git log/báo cáo), không sửa thêm file sau commit cuối, không push/merge. Sau bốn commit mã/test đã chạy lại unit/frontend/build/syntax/canary với kết quả như bảng trên. Giữ trạng thái **BLOCKED integration**, không DONE và chưa đủ bằng chứng chuyển PENDING_VERIFY.

**Checklist trình duyệt, chỉ thực hiện sau khi giải quyết blocker và duyệt áp schema dev:**

1. Khách một/nhiều hợp đồng: đúng căn/phòng, chọn hợp đồng khác thực sự gửi contractId đã chọn; không hợp đồng vẫn xem lịch sử, không gửi mới.
2. Báo sự cố không ảnh/có ảnh; danh mục/priority từ server, preview contain, tên dài ellipsis, format/dung lượng đúng policy, success toast và chỉ1 request khi bấm đôi.
3. Sai định dạng/quá cỡ/đuôi giả bị chặn, không có sự cố/file mới; ảnh không được lưu browser storage và revoke khi thay/đổi tab/hết phiên.
4. Xem Chi tiết sự cố, ngày dd/mm/yyyy, trạng thái và phản hồi; không thấy chi phí/bên chịu/staff/ghi chú nội bộ hoặc đường dẫn file.
5. Sửa/bỏ/thay ảnh khi CHO_TIEP_NHAN và hợp đồng còn hiệu lực; hủy có confirm→DA_HUY, vẫn có lịch sử. Chủ trọ vừa tiếp nhận thì lưu/hủy409; hết hợp đồng vẫn xem nhưng không sửa/hủy.
6. DevTools gửi roomId/status/cost/responsible/URL lạ→400; contractId người khác/missing→404 RESOURCE_NOT_FOUND. Khách khác/Chủ trọ khác không đọc detail/ảnh/PATCH/DELETE; nếu chỉ có một Chủ trọ ghi **chưa kiểm chéo thật**, không ghi đạt.
7. Chủ trọ nhận thông báo đúng căn, xem ảnh private, tiếp nhận/hoàn tất theo luồng cũ; khách thấy phản hồi. List owner mặc định ẩn hủy, nút Sự cố đã hủy mở đúng lịch sử căn mình, không có thao tác mở lại/ghi tiền cho khách.
8. Mạng lỗi/retry giữ form, gửi đôi không tạo lặp;401 theo KT-01; bàn phím/label/aria/focus/Escape và mobile. **Chờ người dùng xác nhận**, không tự tick đạt.

**Backlog giữ:** khu vực chung sự cố (cần thiết kế vị trí/DDL riêng), notice không có retry/outbox bền vững, idempotency ngoài cửa sổ60 giây; các lệch Chủ trọ FR-115/119/hủy đang xử lý/previousIncidentId chưa nằm trong phạm vi. Giữ toàn bộ backlog cũ về nước theo ngày vào/rời,30 ngày so với tháng lịch, ngày trả≤hết hạn, KT-08B, upload ngoài repo/canary mất điện, nợ sau thanh lý/bốn khác biệt debt-summary, snapshot giá lịch sử, hoàn vượt cọc/CHECK, cọc>0/≥0,13 lỗi baseline,bốn việc KT-02, fixture meter, khóa phiếu M+1, OCR thật và legacy gia hạn. Không làm KT-13; dừng chờ xử lý quyền kết nối test, kiểm integration và nghiệm thu.

### 24.12 Kiểm chứng động MariaDB và vá deadlock KT-12 (30/10/2026)

**Task / FR / UC / trạng thái:** chỉ KT-12, UC-18/FR-124…131. **BLOCKED — hồi quy integration chưa xanh**, không tick DONE. Kết nối MariaDB đã hoạt động; blocker ER_HOST_NOT_PRIVILEGED tại §24.11 là lịch sử, không còn là nguyên nhân dừng hiện hành. Trình duyệt/mobile: **chờ người dùng xác nhận (checklist §24.11)**; không ghi tác nhân đã kiểm UI.

**Git và an toàn:** đầu lượt main/HEAD `57263b1`, working tree sạch, đã chạy status/branch/log6. Dùng đúng tài khoản từ cấu hình runner hiện có; không đổi tài khoản, GRANT hoặc .env. Chỉ DB disposable `ql_phong_tro_tmp_kt01_ci` tại `127.0.0.1:3306`, allowlist/cờ disposable chính xác, kiểm chưa tồn tại trước và sau từng lượt qua `assertDatabaseAbsent`; runner tự tạo và chỉ dọn DB chính lượt đó tạo. Cả47/47 lượt quét đều có hai bằng chứng DB không tồn tại, không gián đoạn/để sót DB. Không kết nối DB dev, ql_phong_tro_test, phong_tro hoặc phong_tro_copy_ci; không khẳng định đã đo lại bảng/digest của các DB đó.

#### 24.12.1 Lỗi thật được tái hiện và sửa tối thiểu

- Ca HTTP race hủy–Chủ trọ tiếp nhận ban đầu trả **200/500**, thay vì **200/409**; tái hiện hai lần. Preloader chẩn đoán chỉ ghi mã an toàn xác nhận **ER_LOCK_DEADLOCK**, không xuất SQL/payload.
- Nguyên nhân: Chủ trọ khóa SuCo trước, trong khi tenant khóa hợp đồng/phòng trước SuCo; câu SELECT tenant có JOIN kèm FOR UPDATE còn kéo thêm khóa bảng liên quan. Hai luồng có thể chờ vòng nhau. `incident.service.js:20` thêm helper khóa hợp đồng/phòng trước SuCo cho create/update/unlink/delete Chủ trọ; `tenantIncident.service.js:55` bỏ JOIN trong đọc có khóa transaction, GET detail/list vẫn lấy nhãn căn/phòng.
- Không đổi trạng thái hợp lệ, giá, chi phí, đối tượng chịu phí, audit, API hoặc DDL. Chỉ hai service sản phẩm thay đổi.
- Test `kt12-tenant-incidents.integration.test.js` giữ assertion race hủy **[200,409]**, thêm race sửa–tiếp nhận: Chủ trọ200, tenant200 hoặc409 tùy thứ tự; trạng thái cuối DANG_XU_LY, sửa thắng thì mô tả được giữ. Thêm whitelist khóa DTO trên POST cạnh tranh, detail/list HTTP; không nới assertion cũ.
- Đỏ trước sửa → xanh sau sửa; bản test tăng cường đã chạy xanh trong lượt quét47 file sau tất cả phép thử phủ định. Commit mã **fce86f7**, commit test **f78f9ce**.

#### 24.12.2 Các lớp đã chạy

| Lớp | Lệnh / phạm vi thực tế | Kết quả |
|---|---|---|
| Backend unit | `node --env-file=.env.test.local scripts/run-test-suite.js unit` | **239/252 đạt,13 lỗi,0skip**. Đối chiếu từng tên với baseline: đủ13 tên giống hệt, không lỗi mới; giữ phân loại §9.3, gồm lỗi thật previousIncidentId. Không nới assertion. |
| Frontend | `node --test --test-concurrency=1 tests/*.test.mjs` | **146 đạt,0 lỗi,1skip**,147 tổng. Skip cũ: UI-1a live qlpt_authz_test API maps to direct owner-scoped SQL counts; không kết nối live DB cho ca này. |
| Build | `npm run build` trong frontend | **PASS**, Vite102 module; không coi build là kiểm trình duyệt. |
| Syntax / diff | `node --check` hai service và test integration đã sửa; `git diff --check` | **PASS**. |
| KT-12 HTTP riêng | Runner integration filter `kt12`; case `KT12 HTTP incident scope private multipart edit cancel race migration and owner regression` | **PASS1/1**, không skip, bản có cả hai race và whitelist mới. |
| Toàn bộ file integration | **47/47 file chạy lần lượt, mỗi file một lượt runner/DB riêng**, không AUTHZ_GROUP/AUTHZ_ROUTE | **111 test:82 đạt,29 lỗi,0skip;24 file xanh,23 file đỏ**. Không gọi đây là một lần chạy runner không lọc trên cùng DB. Danh sách phía dưới. |
| Migration019 | Trong case KT-12 trên DB disposable | **PASS**: áp2 lần, rollback khi chưa có hủy, áp lại;39 bảng; lưu DA_HUY được; giá trị ngoài miền bị CHECK chặn; rollback khi còn DA_HUY bị từ chối và digest dữ liệu không đổi; áp lại idempotent. Chỉ MariaDB của lượt này được kiểm động. |
| Invariants | Runner seed trước47/47 lượt; hậu kiểm24/47 lượt; KT-12 đủ trước/sau | Mọi nhóm đã chạy đều0. Runner trả sớm khi test đỏ nên **hậu kiểm23 lượt đỏ CHƯA CHẠY**, không báo toàn bộ regression đã được hậu kiểm. KT-12 đủ28 nhóm trước/sau PASS như bảng dưới. |
| Phủ định HTTP | Scope hợp đồng; quyền ảnh; state sửa/hủy; whitelist DTO | **4/4 đỏ đúng guard**, khôi phục lượt gốc xanh. Chi tiết dưới. |
| UI/mobile | Checklist trong §24.11 | **CHƯA CHẠY, chờ người dùng**. |

**Cách chạy và OCR:** wrapper OS-temp chỉ truyền biến môi trường rồi gọi `scripts/run-test-suite.js` hiện có; không thêm runner sản phẩm hoặc bỏ guard. Mỗi file có DB/OS-temp upload root riêng. Các fixture meter dùng OCR stub ở cổng loopback riêng nên được chạy tách lượt với OCR_BASE_URL đúng stub của file; không gọi OCR thật. Các file không dùng stub này dùng địa chỉ loopback không có nhà cung cấp. Chưa chứng minh một lệnh integration không lọc có thể đồng thời thỏa cấu hình OCR tường minh khác nhau giữa các fixture.

Lệnh thực tế từ backend (wrapper tồn tại trong OS-temp của máy này, không được commit và không phải hướng dẫn chuyển môi trường sang máy khác):

```powershell
node --env-file=.env.test.local "$env:TEMP\kt12-run-integration.cjs" kt12
node --env-file=.env.test.local "$env:TEMP\kt12-all-integration.cjs"
node --env-file=.env.test.local scripts/run-test-suite.js unit
```

Log OS-temp: `kt12-dynamic-target-first.log`, `kt12-dynamic-diagnostic.log` (đỏ/deadlock), `kt12-dynamic-target-after-lock.log` (xanh); `kt12-http-negative-{scope,image,state,dto}.log` và summary; `kt12-all-integration-summary.json` ghi kết quả47 file, guard/canary/invariants. Lượt quét chỉ giữ tên case, mã lỗi và so sánh an toàn; không đưa SQL/PII/token vào báo cáo.

**Kiểm lại sau commit mã/test, trước commit tài liệu cuối:** unit239/252 đúng13 tên cũ, frontend146 đạt/1skip, build PASS; syntax3 file/diff PASS; canary vẫn2 file/cùng hash. Log OS-temp: `kt12-dynamic-final-unit.log`, `kt12-dynamic-final-frontend.log`, `kt12-dynamic-final-build.log`. Không có sửa mã sau lượt HTTP đã xanh.

#### 24.12.3 HTTP đã kiểm và phép thử phủ định

Case KT-12 đã thực thi thật: hai Chủ trọ/ba khách/nhiều hợp đồng;401/403/404 đồng nhất; tenant không chọn roomId/đặt trạng thái/chi phí/bên chịu; duplicate POST song song chỉ1 record; notice đúng chủ; multipart hợp lệ/sai loại/quá cỡ/giả mạo đuôi/traversal; ảnh chéo tenant/owner bị404; thay ảnh giữ minh chứng cũ và cleanup meter không xóa ảnh incidents; Chủ trọ tiếp nhận/hoàn tất với cost0, phản hồi tenant và DTO không tài chính; hủy DA_HUY giữ lịch sử; cả race sửa–tiếp nhận/hủy–tiếp nhận; legacy chung luồng; hợp đồng hết hạn vẫn xem nhưng không sửa/hủy; lỗi notice không làm mất sự cố và chỉ log mã an toàn. Không suy từ nhánh cost0 rằng mọi nhánh tài chính Chủ trọ đã được nghiệm thu.

| Guard tạm bỏ bằng Module._compile trong bộ nhớ child test | Bằng chứng HTTP đỏ | Khôi phục |
|---|---|---|
| Scope khách trong activeWhere | Context trả thừa hợp đồng,19 thay vì1 | Lượt KT-12 mã gốc xanh |
| assertOwned/read ở image | Ảnh người khác200 thay vì404 | Lượt KT-12 mã gốc xanh |
| Recheck CHO_TIEP_NHAN | Sửa sau tiếp nhận200 thay vì409 | Lượt KT-12 mã gốc xanh |
| Whitelist DTO | Spread raw row làm assertion khóa DTO thất bại | Lượt KT-12 mã gốc xanh |

Mỗi probe đều test đỏ, DB được dọn, canary không đổi; NODE_OPTIONS chỉ truyền cho child cần thử, không giữ trong shell. Không sửa guard filesystem hay để mã guard sai trên đĩa. Sau probes, lượt KT-12 trong quét47 file đã xanh với loader tắt.

#### 24.12.4 Danh sách toàn bộ integration và các blocker còn lại

| File trong backend/tests | PASS | FAIL | SKIP | Case lỗi / so sánh ghi nhận theo file |
|---|---:|---:|---:|---|
| `00-legacy-cron.integration.test.js` | 1 | 0 | 0 | PASS |
| `01-cashflow-unassigned.integration.test.js` | 0 | 1 | 0 | FR-194 legacy chain expense remains in single-owner cashflow and is separately visible with two owners; actual: 401, expected: 200, |
| `audit-integrity.integration.test.js` | 1 | 0 | 0 | PASS |
| `audit-matrix.integration.test.js` | 2 | 0 | 0 | PASS |
| `authz-owner-regression.integration.test.js` | 2 | 1 | 0 | FR-073/079/164 owning landlord can confirm evidence and discount own bill; actual: 409, expected: 200, |
| `authz-phase1.integration.test.js` | 0 | 1 | 0 | PHASE 1 AUTHZ: Landlord A cannot read or modify Landlord B finance/contract resources; actual: 401, expected: 201, |
| `billing-lifecycle.integration.test.js` | 9 | 0 | 0 | PASS |
| `cashflow-export.integration.test.js` | 0 | 1 | 0 | FR-194 cashflow and XLSX contain only owned buildings and identical server amounts; actual: 401, expected: 201, |
| `co-tenant-detail.integration.test.js` | 0 | 2 | 0 | FR-166 detail is read-only and limited to owner and proposing tenant<br>FR-166 approval rejects each missing identity field and succeeds when complete; actual: 400, expected: 201, actual: 400, expected: 201, |
| `contract-lifecycle-transfer.integration.test.js` | 3 | 2 | 0 | FR-088 rejects renewal creation outside the real expiry window<br>FR-183 creates the initial meter reading atomically with the contract; actual: 400, expected: 409, |
| `contract-print.integration.test.js` | 0 | 1 | 0 | FR-184 owner can print only own contract; tenant forbidden and foreign/missing IDs opaque; actual: 401, expected: 201, |
| `contract-vietnam-day.integration.test.js` | 4 | 1 | 0 | FR-040 cron-promoted SAP_HET_HAN contract remains visible through the endpoint and only to its owner; actual: 401, expected: 201, |
| `finance.integration.test.js` | 2 | 1 | 0 | FR-143 partial payments use distinct keys, retry safely and serialize overpayment; actual: 409, expected: 201, |
| `focused-business-branches.integration.test.js` | 1 | 2 | 0 | UC-28 co-tenant proposal validates, deduplicates and admits only after approval<br>UC-15 move-out rejects incomplete input, settles once, and preserves lifecycle state; actual: 400, expected: 201, actual: 400, expected: 201, |
| `incident-link.integration.test.js` | 0 | 1 | 0 | FR-192 creation-only incident link enforces owner, room, completion and immutable old expense; actual: 401, expected: 201, |
| `kt02-password-session.integration.test.js` | 1 | 0 | 0 | PASS |
| `kt03-contract-read.integration.test.js` | 1 | 0 | 0 | PASS |
| `kt04-tenant-deposit.integration.test.js` | 9 | 0 | 0 | PASS |
| `kt05-tenant-billing.integration.test.js` | 8 | 0 | 0 | PASS |
| `kt06-debt-reconciliation.integration.test.js` | 1 | 0 | 0 | PASS |
| `kt07-meter-submission.integration.test.js` | 1 | 0 | 0 | PASS |
| `kt08a-meter-ownership.integration.test.js` | 1 | 0 | 0 | PASS |
| `kt08a-upload-http.integration.test.js` | 1 | 0 | 0 | PASS |
| `kt09-renewal-request.integration.test.js` | 1 | 0 | 0 | PASS |
| `kt10-move-out-request.integration.test.js` | 1 | 0 | 0 | PASS |
| `kt11-co-tenant-proposal.integration.test.js` | 1 | 0 | 0 | PASS |
| `kt12-tenant-incidents.integration.test.js` | 1 | 0 | 0 | PASS |
| `management-integrity.integration.test.js` | 4 | 0 | 0 | PASS |
| `meter-reading-types.integration.test.js` | 1 | 0 | 0 | PASS |
| `meter-reading.integration.test.js` | 0 | 1 | 0 | UC-09/UC-10 real API flow: OCR preview, submit, ownership, confirm and idempotency; actual: 409, expected: 200, |
| `move-out-request-lifecycle.integration.test.js` | 0 | 3 | 0 | FR-109 approval schedules move-out and due cron is locked/idempotent<br>FR-186 landlord revokes approval, tenant is forbidden, and rollback is atomic<br>BR-45 requires a reason for early approval and blocks revoke after liquidation; actual: 400, expected: 201, actual: 400, expected: 201, |
| `move-out-settlement.integration.test.js` | 5 | 0 | 0 | PASS |
| `move-out.integration.test.js` | 0 | 1 | 0 | UC-13/14/16/15 request approval and move-out settlement; expected: 0, |
| `mvp-lifecycle.integration.test.js` | 2 | 0 | 0 | PASS |
| `notification-integrity.integration.test.js` | 5 | 0 | 0 | PASS |
| `notification-ownership.integration.test.js` | 0 | 1 | 0 | FR-159 only the owning landlord receives reservation, contract and broadcast notifications; actual: 401, expected: 201, |
| `ocr-landlord.integration.test.js` | 1 | 0 | 0 | PASS |
| `operations.integration.test.js` | 0 | 1 | 0 | UC-08/17/18/19/25 operations flow and ownership; actual: 409, expected: 200, |
| `reservation-lifecycle.integration.test.js` | 8 | 0 | 0 | PASS |
| `reservation-read.integration.test.js` | 1 | 1 | 0 | FR-168/169 protected history and quote reads have validation and no writes; actual: 401, expected: 404, |
| `room-owner.integration.test.js` | 0 | 1 | 0 | FR-024/026 owner sees only owned rooms and opaque 404 for foreign building or room; actual: 401, expected: 200, |
| `schema-collation.integration.test.js` | 0 | 1 | 0 | schema contract: every table and foreign-key string pair uses utf8mb4_unicode_ci; actual: 39, expected: 37, |
| `schema-readiness.integration.test.js` | 2 | 0 | 0 | PASS |
| `system-config-screen.integration.test.js` | 0 | 2 | 0 | FR-200 lists only public settings and rejects tenant or unauthenticated access<br>FR-200 every setting validates, applies without restart, resets and audits exactly once; actual: 16, expected: 14, |
| `zz-dashboard-insights.integration.test.js` | 0 | 1 | 0 | UI-2a insights scopes two landlords, partitions bills, reconciles six cashflow months and enforces roles; actual: 401, expected: 200, |
| `zz-dashboard-summary.integration.test.js` | 1 | 1 | 0 | BE-1 dashboard summary partitions real rooms and periodic bills by landlord; actual: 401, expected: 200, |
| `zz-overdue-sync.integration.test.js` | 0 | 1 | 0 | FR-173 overdue list and debt match dashboard across Vietnam day boundary and owners; actual: 401, expected: 201, |

**Phân loại có bằng chứng, chưa tự sửa ngoài KT-12:**

- Nhóm401: `src/middleware/auth.js:31` bắt buộc passwordFingerprint; các fixture tự ký JWT cũ như `01-cashflow-unassigned.integration.test.js:38`, `cashflow-export.integration.test.js:17`, `incident-link.integration.test.js:15`, `contract-print.integration.test.js:15` thiếu claim đó. Không nới JWT/ownership để cho test qua. Chưa thay toàn bộ setup/khẳng định các bước sau xác thực trong các fixture đó đạt.
- `schema-collation.integration.test.js:11` còn đòi37 bảng, thực tế39. Đây là assertion schema cũ; kiểm collation/FK phía sau assertion đó **chưa được thực thi**, không báo collation đã đạt.
- `operations.integration.test.js:13–14` còn truyền kỳ hiện tại cho meter context và lượt này dừng **409/200 trước POST sự cố**; cần đối chiếu với quy tắc kỳ do server chọn của KT-07. Source POST phía sau còn payload roomId/title cũ, nhưng **không gán đó là nguyên nhân assertion đang đỏ** khi chưa chạy tới bước này.
- Các sai khác400/409/giá trị khác ở fixture co-tenant, hợp đồng, thu tiền, trả phòng, cấu hình và các assertion khác: bảng trên ghi đúng kết quả; **CHƯA KẾT LUẬN toàn bộ nguyên nhân hoặc baseline**. Cần chẩn đoán/cập nhật fixture theo contract đã chốt hoặc xác nhận lỗi thật riêng; không sửa service tiền, ngưỡng/kỳ hay nới assertion trong lượt này. Không nhập29 lỗi integration vào danh sách13 lỗi unit được chấp thuận.
- Vì còn29 lỗi regression và thiếu hậu kiểm23 lượt đỏ, điều kiện “mọi lớp tự động đạt” chưa thỏa. KT-12 giữ **BLOCKED**, không DONE dù case KT-12 đã xanh. Không có blocker kết nối MariaDB mới; không đổi tài khoản/quyền để vượt guard.

#### 24.12.5 Hai mốc invariants của lượt KT-12 đã xanh

Số trong ngoặc là số vi phạm; bảng này áp dụng cho lượt KT-12, không thay hậu kiểm bị thiếu ở23 file đỏ.

| Nhóm | Seed trước KT-12 | Sau KT-12 |
|---|---|---|
| `billDetailTotals` | PASS (0) | PASS (0) |
| `duplicateBills` | PASS (0) | PASS (0) |
| `roomCapacity` | PASS (0) | PASS (0) |
| `contractDeposits` | PASS (0) | PASS (0) |
| `incidentBranches` | PASS (0) | PASS (0) |
| `notificationKeys` | PASS (0) | PASS (0) |
| `depositRefunds` | PASS (0) | PASS (0) |
| `activeReservationRoomState` | PASS (0) | PASS (0) |
| `heldRoomWithoutReservation` | PASS (0) | PASS (0) |
| `reservationContractOverlap` | PASS (0) | PASS (0) |
| `recordedReceiptSnapshots` | PASS (0) | PASS (0) |
| `receiptSnapshotArithmetic` | PASS (0) | PASS (0) |
| `allocatedDiscounts` | PASS (0) | PASS (0) |
| `snapshotReportTotals` | PASS (0) | PASS (0) |
| `reportBuildingRevenue` | PASS (0) | PASS (0) |
| `reportBuildingGrossRevenue` | PASS (0) | PASS (0) |
| `reportBuildingDiscounts` | PASS (0) | PASS (0) |
| `reportReceiptDetailsTotal` | PASS (0) | PASS (0) |
| `reportRevenueByTypeTotal` | PASS (0) | PASS (0) |
| `buildingLandlord` | PASS (0) | PASS (0) |
| `landlordAccount` | PASS (0) | PASS (0) |
| `roomBuilding` | PASS (0) | PASS (0) |
| `contractBuilding` | PASS (0) | PASS (0) |
| `reservationBuilding` | PASS (0) | PASS (0) |
| `meterReadingBuilding` | PASS (0) | PASS (0) |
| `billBuilding` | PASS (0) | PASS (0) |
| `reportProfitArithmetic` | PASS (0) | PASS (0) |
| `reportExpenseAllocation` | PASS (0) | PASS (0) |

#### 24.12.6 Uploads, migration dev, bàn giao

**Uploads thật:** trước lượt đầu, trước/sau từng lượt runner (kể cả đỏ, probes) và sau lượt47 vẫn **2 file**, SHA-256 **25311f4d7139c52dc9d5480ed7416eb98afeac414a3f095a86afc15d41cb8864**. Chỉ đọc canary; mọi mutation file test dùng OS-temp do runner cấp. Không ghi/xóa/di chuyển uploads thật, không đổi baseline. Giữ giới hạn canary khi mất điện/kill cưỡng bức.

**Migration dev: CHƯA CHẠY**, không promote. Hướng dẫn Export/SELECT trước-sau/Import hoặc SOURCE/rollback tại `docs/KT12_INCIDENT_MIGRATION.md`; chỉ thực hiện sau chủ dự án duyệt riêng. Migration019 chỉ mở CHECK DA_HUY, không thêm DDL mới trong lượt xác minh này. Rollback còn lịch sử hủy phải bị từ chối, không tự xóa/đổi trạng thái để lách.

**Commit:** `fce86f7` sửa hai service; `f78f9ce` test HTTP. Tài liệu này và hướng dẫn migration được commit riêng cuối lượt, hash xem git log/báo cáo; không sửa thêm sau commit cuối, không push. Giữ toàn bộ backlog §24.11, gồm khu vực chung, notice/outbox, FR-115/119 và previousIncidentId. Không có quyết định tiền/DDL mới được tự chọn. Đề xuất tiếp theo: duyệt xử lý23 fixture/suite regression còn đỏ, chạy lại rồi mới quyết định đóng KT-12 và áp migration dev; **không làm KT-13**.

**Checklist người dùng sau khi riêng biệt duyệt áp019 lên dev:** báo có/không ảnh, xem ảnh/chi tiết; sửa/hủy khi chờ và409 sau tiếp nhận; thử ID/ảnh khách khác/Chủ trọ khác; đúng chủ nhận thông báo và khách thấy tiến độ; tải lại/lỗi mạng/401; mobile/bàn phím/Escape. Đây là việc **chờ người dùng xác nhận**, không phải bằng chứng UI đã đạt.

## 25. KT-13 — thông báo Khách thuê (31/10/2026) — PENDING_VERIFY

**Phạm vi đã duyệt:** UC-25/FR-159/162; chỉ inbox, quyền người nhận JWT, unread/read/read-all, chuông/route-policy/đích đã kiểm quyền và hồi quy Chủ trọ. KT-12 giữ trạng thái cũ; không tiếp tục đóng KT-12, không KT-14.

### 25.1 Quyết định giới hạn và KT-13B

**Mọi producer và ranh giới transaction giữ nguyên**, kể cả billingCron.service.js. Không thay chống trùng/gửi lại phiếu, da_gui, số lần gửi, audit, quy tắc tiền/thời hạn; không DDL/migration/.env.

**Tồn đọng có chủ ý:** lỗi tạo thông báo hiện vẫn có thể ảnh hưởng nghiệp vụ ở các producer trong transaction. **KT-13 không cô lập lỗi thông báo khỏi nghiệp vụ.**

**KT-13B là task riêng, Bước1 xác minh trước:** phân tích cô lập lỗi thông báo khỏi transaction nghiệp vụ, bắt đầu sendOne của billingCron.service.js và các producer tương tự; đối chiếu idempotency/gửi lại, cờ gửi, số lần gửi/audit trước khi đề xuất cách thay đổi. Chưa triển khai KT-13B.

### 25.2 Xác minh và thay đổi

Git đầu lượt main/768ee1d sạch; đã chạy status/branch/log5. Guard xác nhận DB disposable chưa tồn tại trước chuẩn bị,127.0.0.1:3306. Mốc uploads hiện hành2 file được đối chiếu trước/sau.

- Chuông đã trỏ shared inbox từ KT-01; cả hai roles có tab /notifications/inbox qua module-registry/route-policy. Không tạo hệ thống phiên/quyền song song.
- API cũ lọc người nhận nhưng không giới hạn, trả ORM đầy đủ; PATCH read thiếu mã404 chuẩn; shell suy dot từ list. Nay có pagination tối đa100/thứ tự timestamp+ID, DTO allowlist và unread count API.
- ThongBao không có cột thời điểm đọc: không thêm/bịa readAt; chỉ false→true, không đổi thời điểm tạo, retry không ghi lại khi đã đọc.
- DTO: ma_thong_bao, loai_thong_bao, noi_dung, thoi_diem_tao, da_doc, target; không trả recipient/khoaSuKien/FK/path/ORM metadata. Redact nhãn thông tin riêng tư và chuỗi liên hệ theo mẫu khi đọc, không sửa dữ liệu producer hoặc API chi tiết task khác. Không tuyên bố nhận diện hoàn hảo mọi PII trong free text.
- Chỉ ma_su_co có assertOwned incident thành công mới có target tab sự cố đúng vai trò. Frontend kiểm verified/resourceType/route-policy; không đưa ID chưa kiểm vào URL. Loại khác chỉ mark-read, không suy URL từ nội dung/event key.
- Giữ API client/session401 KT-01, lifecycle abort, escaped HTML, không lưu nội dung vào browser storage; dùng CSS inbox/nút/badge/token hiện có, thêm responsive/focus scoped.
- Source có producer gia hạn/trả phòng/người ở cùng/sự cố/chỉ số/phiếu/thu/broadcast và khoaSuKien. Chưa kiểm động các producer trong lượt này. HTTP logger chỉ method/status/duration; SQL/error metadata đã được dự án giảm dữ liệu nhạy cảm; không thêm log PII/token.

| Nhóm | File |
|---|---|
| Backend | src/services/notification.service.js; src/routes/mvp.routes.js (chỉ notification handlers); src/controllers/tenant.controller.js (legacy list) |
| Quyền/test backend | tests/authz-route-manifest.test.js; docs/AUTHZ_MATRIX.md:140 route/140 dòng; tests/kt13-notifications.test.js; tests/kt13-notifications.integration.test.js |
| Shared frontend | src/modules/notifications/inbox.tab.js, inbox-view.mjs, inbox.css; src/layout/app-shell.js, notification-bell.mjs |
| DOM/dependency/harness | package.json/package-lock.json (jsdom26.1.0 dev-only); tests/kt13-notifications.test.mjs; tests/kt01-session-routing.test.mjs, ui2-shell.test.mjs |
| Tài liệu | khachthue.md; không sửa producer, schema hay migration |

Backend/frontend paths trong bảng tính từ thư mục ứng dụng tương ứng. Harness cũ theo helper chuông/API count mới, giữ các kiểm tra quyền/session/contrast; không sửa13 baseline backend.

API đã viết, **chưa kiểm chứng HTTP**:

| Method/path | Contract/phạm vi |
|---|---|
| GET /api/v1/notifications | data[] + pagination; page/limit/status/q; principal JWT, whitelist, cap100 |
| GET /api/v1/notifications/unread-count | data.unreadCount chỉ principal; không nhận danh tính từ client |
| PATCH /api/v1/notifications/:id/read | assertOwned notification + recipient predicates trên UPDATE/SELECT, idempotent; cross/missing404 RESOURCE_NOT_FOUND |
| PATCH /api/v1/notifications/read | ID thiếu, cùng404 |
| PATCH /api/v1/notifications/read-all | Chỉ false của principal; changed/unreadCount; retry changed0 nếu không có thông báo mới |
| GET /api/thong-bao | Legacy dùng chung service/DTO/pagination |
| POST broadcast / các producer | Không sửa |

### 25.3 Bằng chứng tự động

| Lớp | Trước | Sau |
|---|---|---|
| Backend: node --env-file=.env.test.local scripts/run-test-suite.js unit |239/252,13 lỗi |**242/255, đúng tên13 lỗi cũ**,0skip; KT-13 mới3/3 |
| Frontend: node --test --test-concurrency=1 tests/*.test.mjs |146 đạt/1skip |**156 đạt,0lỗi,1skip cũ**,157 tổng; KT-13 DOM10/10 |
| npm run build frontend | — |**PASS** sau sửa frontend |
| node --check JS/MJS thay đổi; git diff --check | — |**PASS**, kể cả cú pháp file HTTP chưa chạy |
| Phủ định list scope | — | Bỏ recipient where chỉ trong bộ nhớ VM → unit list đỏ |
| Phủ định mark-read ownership | — | Bỏ assertOwned và recipient predicates chỉ trong VM → unit denied/idempotency đỏ |
| Phủ định route-policy inbox tenant | — | ESM loader child từ chối tenant → policy/bell DOM đỏ |
| Phủ định rollback | — | ESM loader child bỏ phục hồi state sau PATCH lỗi → DOM rollback đỏ |
| Khôi phục | — | Source gốc KT-13 unit3/3 và DOM xanh, không giữ mã sai/loader/NODE_OPTIONS trong phiên app |
| HTTP KT-13 / producer / hồi quy Chủ trọ | — |**CHƯA CHẠY — BLOCKED môi trường DB** |
| Invariants28 nhóm trước/sau | — |**CHƯA CHẠY**, không ghi0 vi phạm |
| Snapshot ql_phong_tro_test:39 bảng/digest trước-sau | — |**CHƯA XÁC MINH**, snapshot đọc không hoàn tất |
| Trình duyệt/mobile/OCR thật | — |**CHƯA KIỂM**, DOM không thay kiểm trình duyệt |

Hai case HTTP mới có approvedDisposableTarget trong test.before trước fixture: hai Chủ trọ/ba khách, scope/pagination/unread/read-all/idempotency/404, legacy, target/PII,401 và snapshot không ghi khi GET/từ chối. Chưa được thực thi; chưa thay thế kiểm producer thực tế của các task trước. Các guard backend mới hiện có bằng chứng unit VM, chưa có bằng chứng HTTP thật.

Log OS-temp: kt13-unit-before/after/restored.log; kt13-frontend-before/final.log; kt13-build.log; kt13-negative-{list,owner,route,rollback}.log và summary. jsdom chỉ dùng test; npm còn3 cảnh báo audit hiện hữu, không tự audit-fix.

### 25.4 Điểm dừng và bàn giao

- Disposable ql_phong_tro_tmp_kt01_ci đã được guard xác nhận chưa tồn tại lúc chuẩn bị. Sau đó **không chạy integration/CREATE/DROP/seed/migration** trong lượt KT-13, không tạo DB disposable cần dọn.
- Snapshot ql_phong_tro_test chỉ gửi truy vấn đọc trong transaction READ ONLY. Phiên đầu chờ lâu, agent dừng đúng client do mình tạo. Phiên có timeout10 giây báo **PROTOCOL_SEQUENCE_TIMEOUT**; client đọc cũng đã dừng. Không KILL session người khác, không sửa quyền/DB.
- Metadata chỉ đọc, lọc đúng ql_phong_tro_test, thấy **hai Query ở trạng thái Opening tables**. **Chưa kết luận nguyên nhân phía MariaDB**; không tự gọi là schema sai/corruption hoặc sửa nghiệp vụ để vượt lỗi. Không thử lặp integration sau tình trạng này.
- Không thực hiện lệnh ghi trên ql_phong_tro_test, nhưng **chưa có đủ digest để khẳng định dữ liệu trước/sau không đổi**. Không kết nối DB dev/phong_tro/phong_tro_copy_ci.
- Uploads thật vẫn **2 file**, SHA-256 **25311f4d7139c52dc9d5480ed7416eb98afeac414a3f095a86afc15d41cb8864** trước/sau các kiểm tra. Không ghi/xóa/di chuyển uploads thật; runner unit dùng OS-temp.
- **PENDING_VERIFY**, không DONE. Theo điều kiện commit của chủ dự án, **chưa stage/commit/push**; thay đổi chưa commit chỉ thuộc KT-13. Không reset/stash/xóa để làm sạch. Manifest và ma trận phải cùng commit backend khi đủ điều kiện.
- Khi DB hoạt động: đo snapshot bảo vệ, kiểm guard disposable chưa tồn tại, chạy HTTP KT-13 và hồi quy producer/Chủ trọ cần thiết, invariants28 nhóm/canary; sửa lỗi thật trong phạm vi; sau đó mới xét DONE/commit. Không dùng DB khác để lách guard/.env.
- Khi đủ bằng chứng để DONE phải ghi: **“Nghiệm thu bằng bằng chứng tự động; người dùng chưa kiểm trình duyệt/mobile; chưa kiểm OCR/dịch vụ ngoài”.** Hiện tự động chưa hoàn tất, không tuyên bố đã nghiệm thu.
- **Backlog kiểm trình duyệt thông báo:** bell hai vai trò, unread count, mark-read/mark-all, click điều hướng/mobile, gom checklist KT-14/KT-15; không bắt người dùng nghiệm thu riêng KT-13.
- Giữ toàn bộ backlog cũ và KT-13B. **Lỗi tạo thông báo trong producer transaction vẫn có thể ảnh hưởng nghiệp vụ, chưa được KT-13 cô lập.**
