# Phase 7 — Rà quyền ghi API

Đã đối chiếu **103 khai báo POST, PUT, PATCH và DELETE** trong 10 tệp router đang được mount từ [app.js](../phong-tro-backend/src/app.js), gồm **112 đường dẫn HTTP** nếu tính 9 bí danh management riêng. Cách lấy danh sách dùng mẫu router trực tiếp của [route manifest](../phong-tro-backend/tests/authz-route-manifest.test.js#L64), sau đó kiểm vai trò và lần từ controller tới điều kiện sở hữu hoặc phạm vi trong service. [Ma trận hiện tại](AUTHZ_MATRIX.md) khớp 102/103 khai báo ghi. POST đơn giá điện nước có trong mã và được rà dưới đây. Không có thay đổi đăng ký route trong Phase 7.

**Còn 2 khai báo mức Cao xác định từ mã và 1 khai báo Cao có điều kiện**. Tính bí danh management là 3 đường dẫn mức Cao và 2 đường dẫn Cao có điều kiện. Mức Cao dùng khi đường ghi có đối tượng thuộc phạm vi chủ trọ khác hoặc có khả năng thay đổi hồ sơ nháp dùng chung. Mức Trung bình dùng cho các điểm đọc ngoài phạm vi bắt gặp trong lúc đối chiếu. Mức Thấp đánh dấu cấu hình/danh mục toàn cục. Dấu “—” biểu thị có kiểm tra phù hợp với luồng đã đọc, hoặc luồng tự phục vụ, công khai hay mô phỏng có ranh giới riêng.

Bảng là kết quả rà phòng thủ từ mã. Các phát hiện B2 chưa được chạy tái hiện qua HTTP và chưa xác minh trên dữ liệu vận hành. Hồi quy HTTP của A1 được chạy trên mã đã sửa tại [room-owner.integration.test.js](../phong-tro-backend/tests/room-owner.integration.test.js). Việc xác định quyền của hồ sơ nháp/khách ở nhiều căn vẫn cần nghiệp vụ. Tác vụ nền gọi nội bộ, quyền ở DB, cấu hình proxy và các đường GET khác ngoài ghi chú được để ngoài phạm vi dò lần này.

## Phát hiện cần xử lý riêng

| Phát hiện | Mức | Hướng sửa | Ước lượng |
|---|---|---|---|
| Ghi vi phạm hợp đồng thiếu kiểm sở hữu ở service, có thể làm sai hồ sơ và dữ liệu dùng khi quyết toán. | Cao | Kiểm sở hữu hợp đồng được khóa trong transaction trước khi lưu vi phạm/audit, rà quyền đọc liên quan. [Service](../phong-tro-backend/src/services/contractViolation.service.js#L12) | 1–2 ngày |
| Sửa khách thuê legacy tra trực tiếp hồ sơ dùng chung, có thể thay thông tin khách thuộc một chủ trọ khác. | Cao | Chốt phạm vi chỉnh sửa thông tin danh tính khi khách có nhiều hợp đồng. Kiểm phạm vi và khóa trước ghi ở cả hai mount. [Controller](../phong-tro-backend/src/controllers/management.controller.js#L212) | 2–4 ngày |
| Xóa khách thuê legacy cấm xóa người có lịch sử hợp đồng, nhưng hồ sơ nháp chưa có ranh giới chủ trọ. | Cao có điều kiện | Chốt chủ sở hữu hồ sơ nháp và dữ liệu legacy. Ràng buộc theo chủ thể trước khi cho thao tác hoặc chuyển sang trạng thái ngừng sử dụng. [Controller](../phong-tro-backend/src/controllers/management.controller.js#L227) | 2–4 ngày sau khi chốt |
| Hồ sơ khách không có hợp đồng dùng chung ngoại lệ trong kiểm sở hữu tài khoản. Cần phân biệt tài khoản legacy không có hợp đồng với hồ sơ nháp hợp lệ. | Cần chốt | Dùng nguồn sở hữu chính thức cho hồ sơ chưa có hợp đồng và chặn tác vụ khóa/đặt lại ngoài phạm vi đó. [Kiểm sở hữu](../phong-tro-backend/src/services/ownership.service.js) · [Service tài khoản](../phong-tro-backend/src/services/tenantAccount.service.js#L124) | 1–3 ngày sau khi chốt |
| Đọc căn legacy, chi tiết khách legacy và danh sách vi phạm còn thiếu lọc chủ trọ trong một số đường. Điểm đọc khách có quét quan hệ hồ sơ. | Trung bình | Thêm lọc theo chủ sở hữu ngay ở truy vấn và trả DTO tối thiểu. [Controller quản lý](../phong-tro-backend/src/controllers/management.controller.js#L75) · [Đọc vi phạm](../phong-tro-backend/src/routes/mvp.routes.js#L210) | 1–3 ngày |
| Bốn khai báo cọc legacy có guard sở hữu nhưng một số đường tách kiểm tra và ghi, không có transaction bao toàn bộ nghiệp vụ tiền. | Theo dõi tính toàn vẹn | Tách việc củng cố transaction cọc, kiểm ghi đồng thời và ràng buộc đối soát. [Service cọc](../phong-tro-backend/src/services/datCoc.service.js) | 2–4 ngày |

## Bảng kiểm theo từng khai báo

Đường dẫn cột đầu tương đối với tiền tố ghi ở mỗi nhóm. Cột cuối chỉ đánh dấu phát hiện hoặc hạng mục đã sửa trong A1. Cột thực thi dẫn tới điều kiện trong mã.

### auth.routes.js · `/api/auth`

| Khai báo | Thực thi | Kiểm phạm vi | Mức |
|---|---|---|---|
| [POST `/login`](../phong-tro-backend/src/routes/auth.routes.js#L8) | [auth.controller.js:6](../phong-tro-backend/src/controllers/auth.controller.js#L6) | Tự xác thực bằng thông tin đăng nhập | — |
| [POST `/password-reset-requests`](../phong-tro-backend/src/routes/auth.routes.js#L9) | [auth.controller.js:30](../phong-tro-backend/src/controllers/auth.controller.js#L30) | Công khai theo danh tính và trạng thái tài khoản | — |
| [POST `/register-khach-thue`](../phong-tro-backend/src/routes/auth.routes.js#L13) | [auth.controller.js:44](../phong-tro-backend/src/controllers/auth.controller.js#L44) | Công khai, tạo danh tính mới | — |

### datCoc.routes.js · `/api/dat-coc`

| Khai báo | Thực thi | Kiểm phạm vi | Mức |
|---|---|---|---|
| [POST `/`](../phong-tro-backend/src/routes/datCoc.routes.js#L12) | [datCoc.service.js:7](../phong-tro-backend/src/services/datCoc.service.js#L7) | Có, hợp đồng | — |
| [PUT `/:id`](../phong-tro-backend/src/routes/datCoc.routes.js#L27) | [datCoc.service.js:32](../phong-tro-backend/src/services/datCoc.service.js#L32) | Có, cọc và hợp đồng qua getDatCocById. Rà riêng giao dịch tiền legacy | — |
| [POST `/:id/confirm`](../phong-tro-backend/src/routes/datCoc.routes.js#L32) | [datCoc.service.js:32](../phong-tro-backend/src/services/datCoc.service.js#L32) | Có, cọc và hợp đồng qua getDatCocById. Rà riêng giao dịch tiền legacy | — |
| [POST `/:id/cancel`](../phong-tro-backend/src/routes/datCoc.routes.js#L37) | [datCoc.service.js:32](../phong-tro-backend/src/services/datCoc.service.js#L32) | Có, cọc và hợp đồng qua getDatCocById. Rà riêng giao dịch tiền legacy | — |

### hopDong.routes.js · `/api/hop-dong`

| Khai báo | Thực thi | Kiểm phạm vi | Mức |
|---|---|---|---|
| [POST `/`](../phong-tro-backend/src/routes/hopDong.routes.js#L12) | [hopDong.service.js:21](../phong-tro-backend/src/services/hopDong.service.js#L21) | Có, phòng, khách hiện hữu và phòng của phiếu giữ | — |
| [POST `/:id/transfers`](../phong-tro-backend/src/routes/hopDong.routes.js#L37) | [roomTransfer.service.js:60](../phong-tro-backend/src/services/roomTransfer.service.js#L60) | Có, hợp đồng và phòng đích | — |
| [PUT `/:id`](../phong-tro-backend/src/routes/hopDong.routes.js#L47) | [hopDong.service.js:201](../phong-tro-backend/src/services/hopDong.service.js#L201) | Có, hợp đồng | — |
| [POST `/:id/renew`](../phong-tro-backend/src/routes/hopDong.routes.js#L52) | [hopDong.routes.js:55](../phong-tro-backend/src/routes/hopDong.routes.js#L55) | Đường trực tiếp khóa 409, không ghi | — |

### khoanPhaiThu.routes.js · `/api/khoan-phai-thu`

| Khai báo | Thực thi | Kiểm phạm vi | Mức |
|---|---|---|---|
| [POST `/`](../phong-tro-backend/src/routes/khoanPhaiThu.routes.js#L16) | [khoanPhaiThu.service.js:47](../phong-tro-backend/src/services/khoanPhaiThu.service.js#L47) | Có, hợp đồng | — |
| [POST `/payment/create`](../phong-tro-backend/src/routes/khoanPhaiThu.routes.js#L42) | [thanhToan.service.js:11](../phong-tro-backend/src/services/thanhToan.service.js#L11) | Có, phiếu thuộc chủ trọ | — |
| [POST `/payment/:id/confirm`](../phong-tro-backend/src/routes/khoanPhaiThu.routes.js#L57) | [paymentLifecycle.service.js:47](../phong-tro-backend/src/services/paymentLifecycle.service.js#L47) | Có, giao dịch và phiếu | — |

### management.routes.js · `/api/management và bí danh /api`

| Khai báo | Thực thi | Kiểm phạm vi | Mức |
|---|---|---|---|
| [POST `/can-tro`](../phong-tro-backend/src/routes/management.routes.js#L14) | [management.controller.js:98](../phong-tro-backend/src/controllers/management.controller.js#L98) | Có, căn mới gán hồ sơ của người gọi | — |
| [PUT `/can-tro/:id`](../phong-tro-backend/src/routes/management.routes.js#L20) | [management.controller.js:117](../phong-tro-backend/src/controllers/management.controller.js#L117) · [ownership.service.js:57](../phong-tro-backend/src/services/ownership.service.js#L57) | Có sau D56, căn trong transaction có khóa | Đã sửa |
| [DELETE `/can-tro/:id`](../phong-tro-backend/src/routes/management.routes.js#L25) | [management.controller.js:117](../phong-tro-backend/src/controllers/management.controller.js#L117) · [ownership.service.js:57](../phong-tro-backend/src/services/ownership.service.js#L57) | Có sau D56, căn trong transaction có khóa | Đã sửa |
| [POST `/khach-thue`](../phong-tro-backend/src/routes/management.routes.js#L36) | [management.controller.js:197](../phong-tro-backend/src/controllers/management.controller.js#L197) | Tạo hồ sơ chưa có hợp đồng, chưa có mô hình phạm vi cho bản nháp | Cần chốt |
| [PUT `/khach-thue/:id`](../phong-tro-backend/src/routes/management.routes.js#L42) | [management.controller.js:212](../phong-tro-backend/src/controllers/management.controller.js#L212) | Thiếu, ghi hồ sơ khách đã thuộc phạm vi chủ trọ khác theo hợp đồng | Cao |
| [DELETE `/khach-thue/:id`](../phong-tro-backend/src/routes/management.routes.js#L47) | [management.controller.js:227](../phong-tro-backend/src/controllers/management.controller.js#L227) | Thiếu, chỉ chặn khách có lịch sử hợp đồng, hồ sơ nháp dùng chung | Cao có điều kiện |
| [POST `/thu-chi`](../phong-tro-backend/src/routes/management.routes.js#L58) | [management.controller.js:25](../phong-tro-backend/src/controllers/management.controller.js#L25) · [management.controller.js:61](../phong-tro-backend/src/controllers/management.controller.js#L61) | Có, căn và khoản chi, toàn chuỗi giới hạn một chủ trọ | — |
| [PUT `/thu-chi/:id`](../phong-tro-backend/src/routes/management.routes.js#L63) | [management.controller.js:25](../phong-tro-backend/src/controllers/management.controller.js#L25) · [management.controller.js:61](../phong-tro-backend/src/controllers/management.controller.js#L61) | Có, căn và khoản chi, toàn chuỗi giới hạn một chủ trọ | — |
| [DELETE `/thu-chi/:id`](../phong-tro-backend/src/routes/management.routes.js#L68) | [management.controller.js:25](../phong-tro-backend/src/controllers/management.controller.js#L25) · [management.controller.js:61](../phong-tro-backend/src/controllers/management.controller.js#L61) | Có, căn và khoản chi, toàn chuỗi giới hạn một chủ trọ | — |

### meterReading.routes.js · `/api/v1`

| Khai báo | Thực thi | Kiểm phạm vi | Mức |
|---|---|---|---|
| [POST `/me/meter-reading-ocr-previews`](../phong-tro-backend/src/routes/meterReading.routes.js#L103) | [meterReading.controller.js:39](../phong-tro-backend/src/controllers/meterReading.controller.js#L39) · [meterReading.service.js:152](../phong-tro-backend/src/services/meterReading.service.js#L152) | Có, khách và phòng theo hợp đồng | — |
| [POST `/meter-readings/ocr-previews`](../phong-tro-backend/src/routes/meterReading.routes.js#L104) | [meterReading.routes.js:51](../phong-tro-backend/src/routes/meterReading.routes.js#L51) | Có, phòng và hợp đồng trước khi ghi ảnh | — |
| [POST `/me/meter-readings`](../phong-tro-backend/src/routes/meterReading.routes.js#L105) | [meterReading.controller.js:39](../phong-tro-backend/src/controllers/meterReading.controller.js#L39) · [meterReading.service.js:152](../phong-tro-backend/src/services/meterReading.service.js#L152) | Có, khách và phòng theo hợp đồng | — |
| [POST `/meter-readings/ocr-submit`](../phong-tro-backend/src/routes/meterReading.routes.js#L106) | [meterReading.service.js:300](../phong-tro-backend/src/services/meterReading.service.js#L300) | Có, token theo người gửi và quyền phòng | — |
| [POST `/meter-replacements`](../phong-tro-backend/src/routes/meterReading.routes.js#L107) | [meterReplacement.service.js:73](../phong-tro-backend/src/services/meterReplacement.service.js#L73) | Có, phòng | — |
| [POST `/utility-rates`](../phong-tro-backend/src/routes/meterReading.routes.js#L113) | [utilityRates.service.js:40](../phong-tro-backend/src/services/utilityRates.service.js#L40) | Có, căn và phòng | — |
| [PATCH `/meter-readings/:readingId`](../phong-tro-backend/src/routes/meterReading.routes.js#L115) | [meterReading.controller.js:126](../phong-tro-backend/src/controllers/meterReading.controller.js#L126) | Có, bản ghi chỉ số | — |
| [DELETE `/meter-readings/:readingId`](../phong-tro-backend/src/routes/meterReading.routes.js#L116) | [meterReading.controller.js:175](../phong-tro-backend/src/controllers/meterReading.controller.js#L175) | Có, bản ghi chỉ số | — |
| [POST `/meter-readings/:readingId/confirmations`](../phong-tro-backend/src/routes/meterReading.routes.js#L117) | [meterReading.controller.js:147](../phong-tro-backend/src/controllers/meterReading.controller.js#L147) | Có, bản ghi chỉ số | — |
| [POST `/meter-readings/:readingId/correction-requests`](../phong-tro-backend/src/routes/meterReading.routes.js#L118) | [meterReading.controller.js:168](../phong-tro-backend/src/controllers/meterReading.controller.js#L168) | Có, bản ghi chỉ số | — |
| [POST `/meter-readings/manual`](../phong-tro-backend/src/routes/meterReading.routes.js#L119) | [meterReading.controller.js:203](../phong-tro-backend/src/controllers/meterReading.controller.js#L203) | Có, phòng và hợp đồng | — |

### mvp.routes.js · `/api/v1`

| Khai báo | Thực thi | Kiểm phạm vi | Mức |
|---|---|---|---|
| [POST `/supplier-costs/:buildingId/:period/:type`](../phong-tro-backend/src/routes/mvp.routes.js#L76) | [supplierCost.service.js:86](../phong-tro-backend/src/services/supplierCost.service.js#L86) | Có, căn của hóa đơn NCC | — |
| [PUT `/supplier-costs/:buildingId/:period/:type`](../phong-tro-backend/src/routes/mvp.routes.js#L77) | [supplierCost.service.js:86](../phong-tro-backend/src/services/supplierCost.service.js#L86) | Có, căn của hóa đơn NCC | — |
| [POST `/supplier-costs/:buildingId/:period/:type/cancel`](../phong-tro-backend/src/routes/mvp.routes.js#L78) | [supplierCost.service.js:86](../phong-tro-backend/src/services/supplierCost.service.js#L86) | Có, căn của hóa đơn NCC | — |
| [POST `/supplier-costs/:buildingId/:period/:type/pay`](../phong-tro-backend/src/routes/mvp.routes.js#L79) | [supplierCost.service.js:86](../phong-tro-backend/src/services/supplierCost.service.js#L86) | Có, căn của hóa đơn NCC | — |
| [POST `/period-locks/:buildingId/:period/lock`](../phong-tro-backend/src/routes/mvp.routes.js#L80) | [periodLock.service.js:38](../phong-tro-backend/src/services/periodLock.service.js#L38) | Có, căn | — |
| [POST `/period-locks/:buildingId/:period/unlock`](../phong-tro-backend/src/routes/mvp.routes.js#L84) | [periodLock.service.js:38](../phong-tro-backend/src/services/periodLock.service.js#L38) | Có, căn | — |
| [POST `/me/bills/:id/evidence`](../phong-tro-backend/src/routes/mvp.routes.js#L101) | [mvp.routes.js:101](../phong-tro-backend/src/routes/mvp.routes.js#L101) | Có, khách và phiếu trước khi lưu minh chứng | — |
| [PATCH `/account/password`](../phong-tro-backend/src/routes/mvp.routes.js#L140) | [mvp.routes.js:140](../phong-tro-backend/src/routes/mvp.routes.js#L140) | Có, chỉ tài khoản đang đăng nhập | — |
| [POST `/accounts`](../phong-tro-backend/src/routes/mvp.routes.js#L147) | [tenantAccount.service.js:57](../phong-tro-backend/src/services/tenantAccount.service.js#L57) | Có, hồ sơ khách và điều kiện hợp đồng | — |
| [PATCH `/accounts/:id/status`](../phong-tro-backend/src/routes/mvp.routes.js#L156) | [tenantAccount.service.js:124](../phong-tro-backend/src/services/tenantAccount.service.js#L124) · [tenantAccount.service.js:157](../phong-tro-backend/src/services/tenantAccount.service.js#L157) | Có qua khách và hợp đồng. Trường hợp khách không có hợp đồng cần quy tắc riêng | Cần chốt |
| [POST `/accounts/reset-password`](../phong-tro-backend/src/routes/mvp.routes.js#L163) | [tenantAccount.service.js:124](../phong-tro-backend/src/services/tenantAccount.service.js#L124) · [tenantAccount.service.js:157](../phong-tro-backend/src/services/tenantAccount.service.js#L157) | Có qua khách và hợp đồng. Trường hợp khách không có hợp đồng cần quy tắc riêng | Cần chốt |
| [POST `/reservations`](../phong-tro-backend/src/routes/mvp.routes.js#L171) | [reservation.service.js:60](../phong-tro-backend/src/services/reservation.service.js#L60) | Có, phòng | — |
| [PATCH `/reservations/:id/extend`](../phong-tro-backend/src/routes/mvp.routes.js#L189) | [reservation.service.js:76](../phong-tro-backend/src/services/reservation.service.js#L76) | Có, phiếu giữ phòng | — |
| [POST `/reservations/:id/cancel`](../phong-tro-backend/src/routes/mvp.routes.js#L192) | [reservation.service.js:76](../phong-tro-backend/src/services/reservation.service.js#L76) | Có, phiếu giữ phòng | — |
| [PUT `/system-config/:key`](../phong-tro-backend/src/routes/mvp.routes.js#L198) | [systemConfig.service.js:124](../phong-tro-backend/src/services/systemConfig.service.js#L124) | Theo cấu hình toàn cục, kiểm căn nếu chọn phạm vi lịch | Thấp |
| [POST `/system-config/:key/reset`](../phong-tro-backend/src/routes/mvp.routes.js#L204) | [systemConfig.service.js:124](../phong-tro-backend/src/services/systemConfig.service.js#L124) | Theo cấu hình toàn cục, kiểm căn nếu chọn phạm vi lịch | Thấp |
| [POST `/incident-categories`](../phong-tro-backend/src/routes/mvp.routes.js#L209) | [mvp.routes.js:209](../phong-tro-backend/src/routes/mvp.routes.js#L209) | Danh mục toàn cục | Thấp |
| [POST `/contracts/:id/violations`](../phong-tro-backend/src/routes/mvp.routes.js#L216) | [contractViolation.service.js:6](../phong-tro-backend/src/services/contractViolation.service.js#L6) | Thiếu, tra hợp đồng theo khóa và thêm vi phạm | Cao |
| [POST `/discounts`](../phong-tro-backend/src/routes/mvp.routes.js#L220) | [billAdjustment.service.js:20](../phong-tro-backend/src/services/billAdjustment.service.js#L20) | Có, phiếu | — |
| [POST `/bills/:id/adjustments`](../phong-tro-backend/src/routes/mvp.routes.js#L233) | [billAdjustment.service.js:20](../phong-tro-backend/src/services/billAdjustment.service.js#L20) | Có, phiếu | — |
| [POST `/billing-adjustments`](../phong-tro-backend/src/routes/mvp.routes.js#L238) | [billingAdjustmentDefinition.service.js:28](../phong-tro-backend/src/services/billingAdjustmentDefinition.service.js#L28) | Có, hợp đồng/định nghĩa điều chỉnh | — |
| [PATCH `/billing-adjustments/:id`](../phong-tro-backend/src/routes/mvp.routes.js#L241) | [billingAdjustmentDefinition.service.js:28](../phong-tro-backend/src/services/billingAdjustmentDefinition.service.js#L28) | Có, hợp đồng/định nghĩa điều chỉnh | — |
| [POST `/billing-adjustments/:id/toggle`](../phong-tro-backend/src/routes/mvp.routes.js#L244) | [billingAdjustmentDefinition.service.js:28](../phong-tro-backend/src/services/billingAdjustmentDefinition.service.js#L28) | Có, hợp đồng/định nghĩa điều chỉnh | — |
| [POST `/bills/preview`](../phong-tro-backend/src/routes/mvp.routes.js#L248) | [billGeneration.service.js:70](../phong-tro-backend/src/services/billGeneration.service.js#L70) | Có, lọc căn và hợp đồng | — |
| [POST `/bills/send-preview`](../phong-tro-backend/src/routes/mvp.routes.js#L255) | [billingCron.service.js:28](../phong-tro-backend/src/services/billingCron.service.js#L28) · [billingCron.service.js:62](../phong-tro-backend/src/services/billingCron.service.js#L62) | Có, phiếu theo chủ trọ | — |
| [POST `/bills/send`](../phong-tro-backend/src/routes/mvp.routes.js#L258) | [billingCron.service.js:28](../phong-tro-backend/src/services/billingCron.service.js#L28) · [billingCron.service.js:62](../phong-tro-backend/src/services/billingCron.service.js#L62) | Có, phiếu theo chủ trọ | — |
| [PUT `/bills/schedule`](../phong-tro-backend/src/routes/mvp.routes.js#L264) | [systemConfig.service.js:146](../phong-tro-backend/src/services/systemConfig.service.js#L146) | Có với căn yêu cầu, lịch lưu theo khóa cấu hình toàn cục | Thấp |
| [POST `/bills/generate`](../phong-tro-backend/src/routes/mvp.routes.js#L268) | [billGeneration.service.js:70](../phong-tro-backend/src/services/billGeneration.service.js#L70) | Có, lọc căn và hợp đồng | — |
| [POST `/bills/:id/mark-paid`](../phong-tro-backend/src/routes/mvp.routes.js#L280) | [paymentLifecycle.service.js:190](../phong-tro-backend/src/services/paymentLifecycle.service.js#L190) | Có, phiếu hoặc căn | — |
| [POST `/bills/mark-all-paid`](../phong-tro-backend/src/routes/mvp.routes.js#L281) | [paymentLifecycle.service.js:190](../phong-tro-backend/src/services/paymentLifecycle.service.js#L190) | Có, phiếu hoặc căn | — |
| [POST `/payments/:id/cancel`](../phong-tro-backend/src/routes/mvp.routes.js#L282) | [paymentLifecycle.service.js:35](../phong-tro-backend/src/services/paymentLifecycle.service.js#L35) · [paymentLifecycle.service.js:134](../phong-tro-backend/src/services/paymentLifecycle.service.js#L134) | Có, giao dịch nguồn và phiếu đích nếu dùng tiền thừa | — |
| [POST `/payments/:id/reject`](../phong-tro-backend/src/routes/mvp.routes.js#L283) | [paymentLifecycle.service.js:35](../phong-tro-backend/src/services/paymentLifecycle.service.js#L35) · [paymentLifecycle.service.js:134](../phong-tro-backend/src/services/paymentLifecycle.service.js#L134) | Có, giao dịch nguồn và phiếu đích nếu dùng tiền thừa | — |
| [POST `/payments/:id/replace`](../phong-tro-backend/src/routes/mvp.routes.js#L286) | [paymentLifecycle.service.js:35](../phong-tro-backend/src/services/paymentLifecycle.service.js#L35) · [paymentLifecycle.service.js:134](../phong-tro-backend/src/services/paymentLifecycle.service.js#L134) | Có, giao dịch nguồn và phiếu đích nếu dùng tiền thừa | — |
| [POST `/payments/:id/surplus/resolve`](../phong-tro-backend/src/routes/mvp.routes.js#L289) | [paymentLifecycle.service.js:35](../phong-tro-backend/src/services/paymentLifecycle.service.js#L35) · [paymentLifecycle.service.js:134](../phong-tro-backend/src/services/paymentLifecycle.service.js#L134) | Có, giao dịch nguồn và phiếu đích nếu dùng tiền thừa | — |
| [POST `/jobs/debt-lifecycle`](../phong-tro-backend/src/routes/mvp.routes.js#L301) | [debtLifecycle.service.js:61](../phong-tro-backend/src/services/debtLifecycle.service.js#L61) | Có, căn theo người gọi | — |
| [POST `/jobs/close-overdue-debt`](../phong-tro-backend/src/routes/mvp.routes.js#L302) | [debtLifecycle.service.js:61](../phong-tro-backend/src/services/debtLifecycle.service.js#L61) | Có, căn theo người gọi | — |
| [POST `/jobs/remind-due-bills`](../phong-tro-backend/src/routes/mvp.routes.js#L303) | [debtLifecycle.service.js:61](../phong-tro-backend/src/services/debtLifecycle.service.js#L61) | Có, căn theo người gọi | — |
| [POST `/jobs/billing`](../phong-tro-backend/src/routes/mvp.routes.js#L304) | [billingCron.service.js:91](../phong-tro-backend/src/services/billingCron.service.js#L91) | Có, tác vụ chủ trọ chỉ dùng căn trong phạm vi | — |
| [POST `/assets`](../phong-tro-backend/src/routes/mvp.routes.js#L316) | [mvp.routes.js:316](../phong-tro-backend/src/routes/mvp.routes.js#L316) | Có, phòng và tài sản, cả phòng đích nếu đổi | — |
| [PUT `/assets/:id`](../phong-tro-backend/src/routes/mvp.routes.js#L325) | [mvp.routes.js:316](../phong-tro-backend/src/routes/mvp.routes.js#L316) | Có, phòng và tài sản, cả phòng đích nếu đổi | — |
| [DELETE `/assets/:id`](../phong-tro-backend/src/routes/mvp.routes.js#L339) | [mvp.routes.js:316](../phong-tro-backend/src/routes/mvp.routes.js#L316) | Có, phòng và tài sản, cả phòng đích nếu đổi | — |
| [POST `/me/move-out-requests/:id/withdraw`](../phong-tro-backend/src/routes/mvp.routes.js#L349) | [moveOutCancellation.service.js:28](../phong-tro-backend/src/services/moveOutCancellation.service.js#L28) | Có, yêu cầu và hợp đồng | — |
| [POST `/me/move-out-requests/:id/cancellation-proposals`](../phong-tro-backend/src/routes/mvp.routes.js#L352) | [moveOutCancellation.service.js:28](../phong-tro-backend/src/services/moveOutCancellation.service.js#L28) | Có, yêu cầu và hợp đồng | — |
| [PATCH `/move-outs/cancellation-proposals/:id`](../phong-tro-backend/src/routes/mvp.routes.js#L358) | [moveOutCancellation.service.js:28](../phong-tro-backend/src/services/moveOutCancellation.service.js#L28) | Có, yêu cầu và hợp đồng | — |
| [POST `/requests`](../phong-tro-backend/src/routes/mvp.routes.js#L361) | [renewalRequest.service.js:50](../phong-tro-backend/src/services/renewalRequest.service.js#L50) · [moveOutRequest.service.js:66](../phong-tro-backend/src/services/moveOutRequest.service.js#L66) · [coTenant.service.js:72](../phong-tro-backend/src/services/coTenant.service.js#L72) | Có, hợp đồng của khách hoặc dùng danh tính JWT | — |
| [PATCH `/requests/:id`](../phong-tro-backend/src/routes/mvp.routes.js#L421) | [mvp.routes.js:421](../phong-tro-backend/src/routes/mvp.routes.js#L421) | Có, yêu cầu và phạm vi riêng trong nhánh người ở cùng | — |
| [POST `/requests/:id/revoke`](../phong-tro-backend/src/routes/mvp.routes.js#L492) | [moveOutRequest.service.js:113](../phong-tro-backend/src/services/moveOutRequest.service.js#L113) · [moveOutRequest.service.js:159](../phong-tro-backend/src/services/moveOutRequest.service.js#L159) | Có, yêu cầu và hợp đồng trong xử lý ngay | — |
| [POST `/move-outs/requests/:id/start-today`](../phong-tro-backend/src/routes/mvp.routes.js#L498) | [moveOutRequest.service.js:113](../phong-tro-backend/src/services/moveOutRequest.service.js#L113) · [moveOutRequest.service.js:159](../phong-tro-backend/src/services/moveOutRequest.service.js#L159) | Có, yêu cầu và hợp đồng trong xử lý ngay | — |
| [POST `/move-outs/:contractId/settle`](../phong-tro-backend/src/routes/mvp.routes.js#L543) | [moveOut.service.js:54](../phong-tro-backend/src/services/moveOut.service.js#L54) · [moveOut.service.js:145](../phong-tro-backend/src/services/moveOut.service.js#L145) | Có, hợp đồng hoặc biên bản | — |
| [POST `/move-outs/:id/deposit-refunds`](../phong-tro-backend/src/routes/mvp.routes.js#L565) | [moveOut.service.js:54](../phong-tro-backend/src/services/moveOut.service.js#L54) · [moveOut.service.js:145](../phong-tro-backend/src/services/moveOut.service.js#L145) | Có, hợp đồng hoặc biên bản | — |
| [POST `/incidents`](../phong-tro-backend/src/routes/mvp.routes.js#L578) | [tenantIncident.service.js:180](../phong-tro-backend/src/services/tenantIncident.service.js#L180) | Có, hợp đồng của khách | — |
| [DELETE `/incidents/:id/previous`](../phong-tro-backend/src/routes/mvp.routes.js#L585) | [incident.service.js:97](../phong-tro-backend/src/services/incident.service.js#L97) | Có, sự cố | — |
| [PATCH `/incidents/:id`](../phong-tro-backend/src/routes/mvp.routes.js#L610) | [incident.service.js:207](../phong-tro-backend/src/services/incident.service.js#L207) · [tenantIncident.service.js:180](../phong-tro-backend/src/services/tenantIncident.service.js#L180) | Có, sự cố theo căn hoặc người gửi | — |
| [DELETE `/incidents/:id`](../phong-tro-backend/src/routes/mvp.routes.js#L622) | [incident.service.js:207](../phong-tro-backend/src/services/incident.service.js#L207) · [tenantIncident.service.js:180](../phong-tro-backend/src/services/tenantIncident.service.js#L180) | Có, sự cố theo căn hoặc người gửi | — |
| [POST `/co-tenants`](../phong-tro-backend/src/routes/mvp.routes.js#L644) | [coTenant.service.js:72](../phong-tro-backend/src/services/coTenant.service.js#L72) · [coTenant.service.js:121](../phong-tro-backend/src/services/coTenant.service.js#L121) | Có, khách tự khai hoặc căn của chủ trọ | — |
| [PATCH `/co-tenants/:id`](../phong-tro-backend/src/routes/mvp.routes.js#L659) | [coTenant.service.js:264](../phong-tro-backend/src/services/coTenant.service.js#L264) | Có, thành viên qua phòng | — |
| [PATCH `/notifications/read-all`](../phong-tro-backend/src/routes/mvp.routes.js#L670) | [notification.service.js:61](../phong-tro-backend/src/services/notification.service.js#L61) | Có, người nhận thông báo là người gọi | — |
| [PATCH `/notifications/read`](../phong-tro-backend/src/routes/mvp.routes.js#L671) | [notification.service.js:61](../phong-tro-backend/src/services/notification.service.js#L61) | Có, người nhận thông báo là người gọi | — |
| [PATCH `/notifications/:id/read`](../phong-tro-backend/src/routes/mvp.routes.js#L672) | [notification.service.js:61](../phong-tro-backend/src/services/notification.service.js#L61) | Có, người nhận thông báo là người gọi | — |
| [DELETE `/notifications/:id`](../phong-tro-backend/src/routes/mvp.routes.js#L677) | [notification.service.js:61](../phong-tro-backend/src/services/notification.service.js#L61) | Có, người nhận thông báo là người gọi | — |
| [POST `/notifications/broadcast`](../phong-tro-backend/src/routes/mvp.routes.js#L681) | [mvp.routes.js:681](../phong-tro-backend/src/routes/mvp.routes.js#L681) | Có, tài khoản nhận được lọc theo hợp đồng và căn sở hữu | — |

### paymentSimulator.routes.js · `/api/v1/payment-simulator`

| Khai báo | Thực thi | Kiểm phạm vi | Mức |
|---|---|---|---|
| [POST `/webhook`](../phong-tro-backend/src/routes/paymentSimulator.routes.js#L23) | [paymentWebhook.service.js:92](../phong-tro-backend/src/services/paymentWebhook.service.js#L92) | Chữ ký webhook và đối chiếu phiên, phiếu, số tiền | — |
| [POST `/bills/:id/sessions`](../phong-tro-backend/src/routes/paymentSimulator.routes.js#L36) | [paymentSession.service.js:55](../phong-tro-backend/src/services/paymentSession.service.js#L55) | Có, chủ thể trên hợp đồng của phiếu | — |
| [POST `/sessions/:id/events`](../phong-tro-backend/src/routes/paymentSimulator.routes.js#L42) | [paymentSession.service.js:79](../phong-tro-backend/src/services/paymentSession.service.js#L79) | Có, phiên của khách trước khi tạo sự kiện | — |
| [PATCH `/events/:id`](../phong-tro-backend/src/routes/paymentSimulator.routes.js#L52) | [paymentWebhook.service.js:162](../phong-tro-backend/src/services/paymentWebhook.service.js#L162) | Có, phiếu liên quan | — |

### phong.routes.js · `/api/phong`

| Khai báo | Thực thi | Kiểm phạm vi | Mức |
|---|---|---|---|
| [POST `/`](../phong-tro-backend/src/routes/phong.routes.js#L12) | [phong.service.js:15](../phong-tro-backend/src/services/phong.service.js#L15) · [ownership.service.js:57](../phong-tro-backend/src/services/ownership.service.js#L57) | Có sau D56, căn có khóa chia sẻ khi thêm phòng | Đã sửa |
| [PUT `/:id`](../phong-tro-backend/src/routes/phong.routes.js#L27) | [phong.service.js:7](../phong-tro-backend/src/services/phong.service.js#L7) · [phong.service.js:111](../phong-tro-backend/src/services/phong.service.js#L111) | Có sau D56, khóa phòng và kiểm căn trong transaction | Đã sửa |
| [DELETE `/:id`](../phong-tro-backend/src/routes/phong.routes.js#L32) | [phong.service.js:7](../phong-tro-backend/src/services/phong.service.js#L7) · [phong.service.js:111](../phong-tro-backend/src/services/phong.service.js#L111) | Có sau D56, khóa phòng và kiểm căn trong transaction | Đã sửa |

### tenant.routes.js · `/api`

| Khai báo | Thực thi | Kiểm phạm vi | Mức |
|---|---|---|---|
| [POST `/su-co`](../phong-tro-backend/src/routes/tenant.routes.js#L13) | [tenant.controller.js:13](../phong-tro-backend/src/controllers/tenant.controller.js#L13) · [tenantIncident.service.js:180](../phong-tro-backend/src/services/tenantIncident.service.js#L180) | Có, hợp đồng của khách qua service chung | — |
