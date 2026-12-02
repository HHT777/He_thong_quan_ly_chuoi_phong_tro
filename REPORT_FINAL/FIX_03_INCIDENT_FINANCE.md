# FIX-03 – Hoàn tất sự cố và xử lý chi phí

Nhánh `merge/tenant-overlay`. Checkpoint FIX-02 `6b81addd95d05bda1b3432629bcc0de2766d692a`. FIX-02 và FIX-03 ở trạng thái **IMPLEMENTED – PARTIALLY VERIFIED**. Kết quả unit/build đo trên worktree có các thay đổi đang làm của nhóm. FIX-03 chưa commit.

## Căn cứ TC-02-06

BR-18, BR-48, Q-04, CON-02, FR-122 và UC17-AC2 quy định khoản 65.000 đồng Khách chịu đi vào `ChiPhiSuCoKhachThue` ở trạng thái `CHO_KHAU_TRU`. Bảng liên kết sự cố và hợp đồng. Phòng phải trùng sự cố, người chịu phí là người đứng tên hợp đồng phù hợp tại ngày báo và hợp đồng còn chưa thanh lý. Phiếu 09/2026 và 10/2026 giữ nguyên. Phiếu 1.000.000 đồng không tăng thành 1.065.000 đồng. Cọc cũng giữ nguyên khi hoàn tất sự cố.

Phép tính trong `moveOut.service.js` lấy các dòng đang chờ dưới khóa hợp đồng, ghi mỗi dòng vào `KhoanKhauTru` và chuyển sang `DA_KHAU_TRU` trong cùng transaction. Unique theo `maChiPhiSuCo` và biên bản theo hợp đồng chặn khấu trừ lần hai. Tiền hoàn và nợ sau thanh lý tiếp tục lấy theo giá trị ròng bằng tiền cọc cộng tiền phòng trả trước được hoàn, trừ tổng khấu trừ. Khi cọc/hoàn trả không đủ thì tạo phần nợ sau thanh lý theo cơ chế hiện hành. Biên bản lưu snapshot và lịch sử. Cashflow tính số cọc thực dùng từ biên bản, giới hạn theo cọc ban đầu. Giao dịch bù công nợ từ cọc không sinh `KhoanThu` lần nữa.

`phantich.md` §BR-35/39 mô tả hoàn lại chi phí khách chịu không vào doanh thu. Quyết định hiện hành trong `AGENTS.md` ghi khấu trừ cọc vào doanh thu một lần qua biên bản, và `cashflowReport.service.js` thực hiện theo quyết định đó. Báo cáo này giữ cách tính đang được áp dụng. Không tách hoặc đổi quy tắc doanh thu theo từng loại khấu trừ trong FIX-03.

## Xác minh test case

| Test ID | Hiện tượng | Trạng thái xác minh | Root Cause | File đã sửa | Kết quả kiểm thử | Việc còn lại |
| --- | --- | --- | --- | --- | --- | --- |
| TC-02-04 | Chủ trọ chịu 30.000 đồng | CONFIRMED BUG một phần | Đã có nhánh khoản chi. Ghi chú ghép tiền tố có thể vượt cột, modal đóng dù API lỗi, Chi tiết thiếu người hoàn tất | Service sự cố, modal, render list | Unit kiểm transaction và 30.000, DOM kiểm lỗi giữ form và thành công chỉ còn Chi tiết | MySQL kiểm khoản chi, audit và hai request đồng thời |
| TC-02-05 | 0 đồng | CONFIRMED BUG một phần | Backend đã không phát sinh tài chính, nhưng UI buộc chọn khách và lý do ở nhánh Khách chịu | Biểu mẫu và validation | Unit và DOM đạt khi 0 đồng không cần khách chịu phí | MySQL kiểm không phát sinh tài chính |
| TC-02-06 | 65.000 đồng cộng vào phiếu tháng | OUTDATED TEST CASE | Expected cũ lệch BR-48. Backend đã ghi chờ khấu trừ, nhưng trước đây vẫn có thể chọn hợp đồng đã thanh lý | Service, TC và test quyết toán | Unit kiểm 65.000, bộ lọc hợp đồng và nhánh pending. Actual lịch sử không có trong repo, giữ nguyên tại nguồn | MySQL đối chiếu hai phiếu, cọc và quyết toán đủ/thiếu cọc |
| TC-02-07 | Chi phí âm/sai kiểu | CONFIRMED BUG một phần | Âm đã bị chặn. `Number(null)`, `Number("")` hoặc kiểu không phù hợp có thể thành 0 | Service, form | Unit và test payload đạt | Kiểm HTTP trực tiếp |
| TC-02-08 | Thiếu kết quả xử lý | CONFIRMED BUG một phần | Chuỗi trống đã bị chặn, nhưng kiểu dữ liệu khác bị ép chuỗi và chưa chặn quá độ dài schema | Service | Unit đạt | Kiểm HTTP và DB không đổi |
| TC-02-09 | Xóa sự cố không hợp lý | ALREADY IMPLEMENTED trong mã | Đã giới hạn trạng thái Chờ tiếp nhận, chưa có dữ liệu xử lý/tài chính và ghi mềm | Service, integration | Regression trạng thái chạy trong unit. Ca lưu lý do, người và thời điểm đã chuẩn bị | MySQL |
| TC-02-10 | Xóa thiếu lý do | ALREADY IMPLEMENTED cho chuỗi rỗng, tăng validation | Ép kiểu lý do chấp nhận giá trị lỗi | Service | Ca trắng/chặn kiểu có ở implementation. Integration đã chuẩn bị | MySQL |
| TC-03-15 | Sửa/hủy khoản chi từ sự cố | CONFIRMED BUG | UI đã ẩn tác vụ, API vẫn cho phép ghi | Controller quản lý khoản chi | Unit hai thao tác và ngoài phạm vi đạt. Bỏ guard làm test đỏ, khôi phục xanh | Kiểm API với dữ liệu MySQL |

## Đối chiếu tài chính

| Trường hợp | Phiếu thu | Công nợ | Khoản chi | Chi phí khách chịu | Tiền cọc | Doanh thu |
| --- | --- | --- | --- | --- | --- | --- |
| Chủ trọ chịu 30.000 | Giữ nguyên | Giữ nguyên | Một khoản 30.000 gắn căn và sự cố | Không tạo | Giữ nguyên | Giữ nguyên khi hoàn tất |
| Hoàn tất 0 | Giữ nguyên | Giữ nguyên | Không tạo | Không tạo | Giữ nguyên | Giữ nguyên |
| Khách chịu 65.000 khi hoàn tất | 09/10 giữ nguyên | Giữ nguyên | Không tạo | Một dòng 65.000 chờ khấu trừ theo hợp đồng | Giữ nguyên lúc hoàn tất | Giữ nguyên lúc hoàn tất |
| Quyết toán có khoản trên | Theo quy trình quyết toán hiện hành | Bù công nợ, phần thiếu thành nợ sau thanh lý khi có | Không tạo thêm khoản chi từ sự cố | Một dòng khấu trừ, chuyển đã khấu trừ | Hoàn phần dư hoặc 0 nếu không đủ | Chỉ ghi cọc thực dùng qua biên bản, không cộng lại giao dịch cọc |

## Mã nguồn và hợp đồng API

- Backend `src/services/incident.service.js`, `src/services/tenantIncident.service.js`, `src/controllers/management.controller.js`. PATCH hoàn tất đòi số tiền không âm, tối đa 2 chữ số thập phân và biểu diễn được trong miền số an toàn của các luồng tiền hiện tại. Chuỗi hoặc số hợp lệ được chuẩn hóa. Kết quả, thiết bị và căn cứ được kiểm kiểu/độ dài. Kiểm quyền, khóa dòng sự cố, xác minh trạng thái, unique các nhánh tiền và khóa sự kiện thông báo. Audit chứa người hoàn tất và thời điểm, không cần thêm cột.
- Owner GET chi tiết có thêm `completedByName` và `responsibleTenants` phù hợp khi Đang xử lý. Modal hiển thị báo cáo chỉ đọc, dùng route ảnh có xác thực và giữ dấu nghi trùng. Modal thất bại không đóng giả thành công. `PUT/DELETE /api/management/thu-chi/:id` trả 409 `INCIDENT_EXPENSE_LOCKED` cho khoản gắn sự cố thuộc quyền. Các khoản gắn căn ngoài phạm vi bị từ chối.
- Frontend `src/modules/operations/incidents.tab.js`, `incident-form.mjs`, `incident-owner-detail.mjs` và `src/shared/components/view.js`. Test `tests/fix01-incident-owner.test.mjs`, `tests/incident-form.test.mjs`. Backend test `tests/fix03-incident-finance.test.js`, `tests/fix03-incident-finance.integration.test.js` và `tests/move-out-settlement.integration.test.js`.
- Tài liệu `SRS.md` BR-INC-07, UC17/18/19, `usecase.md`, `docs/AUTHZ_MATRIX.md`, `REPORT_FINAL/TEST_CASES.md`. Activity và Sequence UC17 cần thể hiện ba nhánh tiền, từ chối trạng thái sai và rollback. Activity và Sequence UC19 thêm nhánh khoản chi chỉ xem. Activity và Sequence UC15 thể hiện dòng chờ → khấu trừ một lần, đủ/thiếu cọc và nguồn báo cáo. ERD/Class dùng schema hiện có, có thể chú thích actor từ audit.
- **Không cần migration.** Không sửa công thức quyết toán, không chỉnh phiếu hay dữ liệu lịch sử và không ghi dữ liệu tài chính thật.

## Kiểm thử và TODO

| Lệnh | Kết quả |
| --- | --- |
| Backend `npm.cmd run test:unit` | 293/293 đạt, gồm regression FIX-01/02. Kiểm tra upload trước/sau trùng hash, bộ quét `innerHTML` 0 vi phạm. |
| Frontend `node --test --test-concurrency=1 tests/*.test.mjs` | 187 đạt, 1 live DB bỏ qua, 0 lỗi. |
| Frontend `npm.cmd run build` | Đạt, 114 module. |
| `git diff --check` và `node --check` hai file integration FIX-03/quyết toán | Đạt. |

- MySQL và Browser/E2E **Blocked**. `node scripts/run-test-suite.js integration fix03-incident-finance` báo `Missing required integration-test variable: TEST_DB_NAME`. Probe test trả `connect ECONNREFUSED 127.0.0.1:3307`.
- Đã chuẩn bị ca MySQL cho ba nhánh, sai trạng thái, gửi lặp, hai request đồng thời, sở hữu, xóa mềm và fault injection ở tạo khoản chi, tạo khoản chờ, cập nhật sự cố. Đã thêm ca quyết toán đủ/thiếu cọc, ngăn tạo khoản chờ sau thanh lý, chống dòng khấu trừ lặp và đối chiếu doanh thu. Chưa chạy các ca này.
- TODO ngoài FIX-03: rà quyền khoản chi nhập tay cấp toàn chuỗi và quyền đọc danh sách Thu chi theo P2-2. UC18 mô tả hiển thị số tiền cho người chịu phí. API tenant hiện ưu tiên DTO kết quả đã lọc và chưa cung cấp số tiền riêng theo hợp đồng chịu trách nhiệm. Nếu bổ sung, phải giới hạn đối tượng chịu phí, không suy từ người gửi báo cáo.
- Rủi ro tích hợp còn lại gồm lock/rollback trên MySQL và trải nghiệm trình duyệt có dữ liệu thật của môi trường test. Bộ unit và JSDOM không thay cho hai bước này.
