# Các lỗi kiểm thử đã biết

## Rủi ro cần xem trước

- **Tiền · Cao · D70 đã tái hiện, chưa sửa.** PUT hợp đồng legacy đóng và mở lại đều trả 200. Sau bước đóng, fixture có 0 biên bản, phòng vẫn `DANG_THUE`, cọc `DA_NHAN`. POST phiếu thu legacy trả 201 với hợp đồng đã thanh lý hoặc kỳ đã khóa, tạo phiếu nháp còn nợ 100.000 đồng. [Rà đường ghi tiền](legacy-money-paths.md)
- **Tiền · Đã sửa D65/D68.** Xác nhận lại sau hoàn đủ từ 200 (`DA_NHAN`) chuyển sang 409 (`DA_HOAN`), tổng hoàn fixture giữ 2.500.000 đồng. D69 cung cấp SELECT để chủ hệ thống đối soát dữ liệu cũ. [Vòng đời và báo cáo cọc](deposit-lifecycle.md)
- **Phân quyền · Đã sửa Phase 8.** Vi phạm hợp đồng, ghi hồ sơ khách ở cả hai mount, tài khoản của khách nháp và các đường đọc đã nêu trong Phase 7 đều có kiểm phạm vi theo D61–D66. [Trạng thái từng phát hiện](authz-sweep.md)
- **Phân quyền · Đã sửa D56.** Route ghi phòng và cập nhật/xóa căn legacy dùng kiểm quyền có khóa trong transaction. Hồi quy trên bản sửa cho cùng 404 khi thiếu hoặc ngoài phạm vi. [Ca kiểm phòng legacy](../phong-tro-backend/tests/room-owner.integration.test.js)
- **Tiền · Đã sửa D55 trong `9bda4e5`.** Ngày kiểm tra 15/11, giá 100.000 đồng/người/tháng, hai người cư trú đến ngày kiểm tra và một người rời 16/11. Trước sửa tính **50.000 đồng**, sau sửa đúng **100.000 đồng** theo 15/30 ngày. Ca vào sau ngày kiểm tra trước đây còn bị CHECK ngày rời nhỏ hơn ngày vào. Sau sửa tính một người và giữ ngày cư trú hợp lệ. [Nghiệp vụ và biên ngày](moveout-lifecycle.md#tiền-nước-khi-quyết-toán-hồi-tố)
- **Phân quyền · đã sửa KT-08A.** KT-08A ở baseline cho phép phân biệt phản hồi của phòng ngoài phạm vi và thực thể thiếu hợp đồng. D51 thống nhất 404 ở ba đường nhập chỉ số.
- **Tiền · bất biến cũ.** `incidentBranches=2` xuất hiện trong fixture quyết toán. Truy vấn [check-invariants.js:11](../phong-tro-backend/scripts/check-invariants.js#L11) cộng dòng khoản phải thu sự cố và dòng khấu trừ được nối từ cùng khoản. Cần đối chiếu trạng thái khoản đã khấu trừ trước khi kết luận ghi tiền trùng. Chưa xác minh trên dữ liệu DEV.

Cột ước lượng tính theo ngày công cho tái hiện, sửa và kiểm thử. Đây là các tên trong baseline Phase 5B. Lượt toàn bộ Phase 5C xác nhận 11 lỗi integration và 6 lỗi unit trùng tên trong baseline, không có lỗi frontend. KT-08A chuyển sang đạt và được giữ trong bảng để ghi rõ thay đổi. [Kết quả Phase 5C](../PROGRESS.md#phase-5c--dọn-dẹp-và-tổng-kết)

Lượt nghiệm thu Phase 7 còn 10 lỗi integration, 6 lỗi unit và 0 lỗi frontend. KT12 chuyển sang đạt. [Kết quả Phase 7](../PROGRESS.md#phase-7--sửa-ba-lỗi-ưu-tiên-và-rà-quyền-ghi)

Lượt nghiệm thu Phase 8 còn cùng 10 lỗi integration, 5 lỗi unit và 0 lỗi frontend. Manifest chuyển sang đạt. [Kết quả Phase 8](../PROGRESS.md#phase-8--đóng-các-phát-hiện-phân-quyền-ghi)

Lượt nghiệm thu Phase 9 còn đúng 10 tên lỗi integration, 5 tên lỗi unit và 0 lỗi frontend. Bảy ca integration mới đạt. Hai ca D70 ghi nhận hành vi nghiệp vụ còn mở. [Kết quả Phase 9](../PROGRESS.md#phase-9--sửa-cọc-legacy-và-đóng-băng-bản-phát-hành)

## Integration

| Test | Phân loại | Mức | Ảnh hưởng | Hướng xử lý, ước lượng |
|---|---|---|---|---|
| FR-166 detail is read-only and limited to owner and proposing tenant · [test](../phong-tro-backend/tests/co-tenant-detail.integration.test.js#L9) | Hạ tầng test | Trung bình | Fixture ngày vào quá khứ chặn bước đọc và kiểm quyền. | Dùng ngày Việt Nam tương đối và tài khoản hoạt động để kiểm quyền, 0,5–1. |
| FR-166 approval rejects each missing identity field and succeeds when complete · [test](../phong-tro-backend/tests/co-tenant-detail.integration.test.js#L47) | Hạ tầng test | Trung bình | Không đo được bước duyệt thông tin bắt buộc. | Tạo hồ sơ ban đầu với ngày hợp lệ trước kiểm từng trường, 0,5. |
| FR-036 new tenant and contract commit together; landlord adds one co-tenant within capacity · [test](../phong-tro-backend/tests/contract-tenant-flow.integration.test.js#L8) | Kỳ vọng lỗi thời | Trung bình | Payload theo luồng cũ bị từ chối khi thêm người ở cùng. | Đối chiếu DTO phía UI rồi làm mới fixture đề xuất, 0,5–1. |
| UC-28 co-tenant proposal validates, deduplicates and admits only after approval · [test](../phong-tro-backend/tests/focused-business-branches.integration.test.js#L23) | Hạ tầng test | Trung bình | Ngày vào cố định khiến bước duyệt và chống trùng chưa được đo. | Dùng ngày tương đối và giữ các assertion nghiệp vụ, 0,5–1. |
| KT-03 contracts and violations are scoped to the tenant and landlord; expiring is landlord-only · [test](../phong-tro-backend/tests/kt03-contract-read.integration.test.js#L16) | Mơ hồ nghiệp vụ | Trung bình | Chi tiết hợp đồng thiếu đối tượng chứa tên căn mà ca kiểm kỳ vọng. | Chốt dữ liệu khách được nhìn thấy trước khi mở rộng DTO có kiểm quyền, 1–2. |
| KT-08A every owner meter route rejects cross-building access without DB audit or upload effects; own flow and evidence survive TTL · [test](../phong-tro-backend/tests/kt08a-meter-ownership.integration.test.js) | Bug thật, đã sửa D51 | Cao | Mã và thông điệp 404 khác nhau làm lộ sự khác biệt giữa không có quyền và thiếu hợp đồng. | Đã dùng phản hồi opaque chung và thêm test phòng trống, dưới 1. |
| KT09 scoped renewal packages race legacy rejection revalidation and shared-request regression · [test](../phong-tro-backend/tests/kt09-renewal-request.integration.test.js#L21) | Mơ hồ nghiệp vụ | Trung bình | Gói fixture bị từ chối khi duyệt, có thể ảnh hưởng yêu cầu gia hạn cũ. | Chốt cách xử lý gói legacy và xác minh lại giao dịch duyệt, 1–2. |
| KT11 HTTP owner scope masked PII duplicates capacity races review decision lifecycle and optional notice · [test](../phong-tro-backend/tests/kt11-co-tenant-proposal.integration.test.js#L46) | Mơ hồ nghiệp vụ | Trung bình | Payload bị chặn với 400 trước kiểm quyền 403. Kiểm tra PII ở các bước sau chưa được xác minh. | Tách ca đầu vào hợp lệ để kiểm quyền rồi đo thứ tự lỗi, 1–2. |
| KT12 HTTP incident scope private multipart edit cancel race migration and owner regression · [test](../phong-tro-backend/tests/kt12-tenant-incidents.integration.test.js#L44) | Bug thật, đã sửa D57 | Cao | POST sự cố legacy trả 400 do tùy chọn bị truyền vào tham số tệp. Ca tiếp nhận/hủy còn bộc lộ deadlock khi qua được bước legacy. | `73c710d` gọi đúng chữ ký, đồng nhất thứ tự khóa khi tiếp nhận. Bundle KT12 đã đạt trên MySQL test. |
| UC-09/UC-10 real API flow: OCR preview, submit, ownership, confirm and idempotency · [test](../phong-tro-backend/tests/meter-reading.integration.test.js#L27) | Mơ hồ nghiệp vụ | Trung bình | Kỳ OCR fixture gặp 409. Chưa xác nhận ảnh hưởng ca nhập hiện hành. | Đối chiếu kỳ và chỉ số đủ điều kiện qua API, 1–2. |
| FR-159 only the owning landlord receives reservation, contract and broadcast notifications · [test](../phong-tro-backend/tests/notification-ownership.integration.test.js#L11) | Kỳ vọng lỗi thời | Trung bình | Assertion đòi khóa sự kiện nội bộ trong phản hồi. Ca hiện tại chưa chứng minh sai người nhận. | Đối chiếu theo DB và DTO công khai đã định phạm vi, 0,5–1. |
| UC-08/17/18/19/25 operations flow and ownership · [test](../phong-tro-backend/tests/operations.integration.test.js#L10) | Mơ hồ nghiệp vụ | Trung bình | Luồng cũ dừng ở 409 đầu tiên, các thao tác sau chưa được kiểm. | Tách fixture theo công đoạn và xác minh lại điều kiện từng kỳ, 1–2. |

## Unit

| Test | Phân loại | Mức | Ảnh hưởng | Hướng xử lý, ước lượng |
|---|---|---|---|---|
| authz runner checks seed before server/tests and stops on invariant failure · [test](../phong-tro-backend/tests/authz-invariants-runner.test.js) | Kỳ vọng lỗi thời | Trung bình | Assertion tĩnh lệch cấu trúc runner. Cơ chế bảo vệ cần được kiểm tra độc lập. | Dùng stub để quan sát thứ tự và fail-fast, 1. |
| authz route manifest: inventory changes require explicit review · [test](../phong-tro-backend/tests/authz-route-manifest.test.js) | Kỳ vọng lỗi thời, đã sửa D67 | Trung bình | Số route cố định và ba dòng tài liệu thiếu làm baseline sai. | Phase 8 khớp 180 khai báo và kiểm loại phạm vi cho 103 route ghi. Bộ manifest tập trung đạt 4/4. |
| authz runner rejects a zero-match filter before resetting any database · [test](../phong-tro-backend/tests/authz-runner-filter.test.js) | Kỳ vọng lỗi thời | Trung bình | Regex tĩnh lệch runner tách file. Chưa ghi nhận thao tác reset từ bộ lọc rỗng. | Test CLI với DB stub, xác nhận chưa gọi reset, 0,5–1. |
| F.2 all billing paths use the date-aware occupancy helper · [test](../phong-tro-backend/tests/f-gap-regression.test.js#L33) | Kỳ vọng lỗi thời | Trung bình | Regex đòi lời gọi trực tiếp trong file sinh phiếu. Lập phiếu dùng helper qua `waterBreakdown`. D55 có kiểm theo hành vi thật, còn regex F.2 vẫn báo lỗi như baseline. | Thay assertion tĩnh bằng kiểm nghiệm hành vi sinh phiếu theo ngày, 0,5–1. |
| FR-195 contract screen pre-fills reservation and transfers only to server-listed vacant rooms · [test](../phong-tro-backend/tests/frontend-f5g3-contracts.test.js#L6) | Kỳ vọng lỗi thời | Trung bình | Mẫu mã giao diện không khớp assertion. Hành vi chọn phòng chưa được chứng minh bằng ca này. | Kiểm DOM với phản hồi API về phòng hợp lệ và chặn phòng có người, 0,5–1. |
| production upload mutations and referenced cleanup still work only inside a simulated OS-temp root · [test](../phong-tro-backend/tests/upload-filesystem.test.js#L65) | Hạ tầng test | Trung bình | Ca tiến trình con trên Windows thất bại. Chưa chứng minh sai đường dẫn truy cập production. | Tách thiết lập thư mục tạm và thu mã lỗi tiến trình, 0,5–1. |

## Frontend

Baseline 5A và 5B không có ca lỗi frontend. Ca bỏ qua được báo riêng trong kết quả test.
