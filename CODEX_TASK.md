# CODEX_TASK.md — Nâng cấp hệ thống quản lý chuỗi phòng trọ

> Đặt file này ở thư mục gốc repo, cạnh `confirm.md`. Đọc `confirm.md` trước, file này là bản **đã chốt quyết định** và là kịch bản thực thi.

---

## 0. Vai trò và cách làm việc

Bạn là kỹ sư phần mềm đang nâng cấp hệ thống quản lý chuỗi phòng trọ (backend Node.js + Sequelize + MySQL, thư mục `phong-tro-backend/`). Làm theo đúng thứ tự các Phase bên dưới.

**Quy tắc bắt buộc**

1. **Đọc và xác minh trước khi sửa.** Với mỗi hạng mục, mở đúng file/hàm liên quan, xác nhận hiện trạng khớp với `confirm.md`. Nếu code khác mô tả, ghi chú sự khác biệt vào `PROGRESS.md` rồi làm theo code thực tế.
2. **Mỗi Phase một nhánh git** (`feat/phase-1-...`), commit nhỏ, message rõ ràng. Không gộp PostgreSQL với bất kỳ phase nào khác.
3. **Mọi thay đổi schema đi qua migration** có thể chạy lại và có `down`. Không sửa tay database.
4. **Mọi thao tác ghi tiền phải nằm trong một transaction** và có ràng buộc unique ở tầng DB, không chỉ kiểm tra ở tầng ứng dụng.
5. **Không xóa bản ghi nghiệp vụ.** Hủy/rút/đảo là đổi trạng thái kèm lịch sử.
6. **Viết test cho mọi quy tắc nghiệp vụ mới** (xem mục Kiểm thử của từng phase). Chạy toàn bộ test trước khi đánh dấu xong.
7. **Cập nhật `PROGRESS.md`** sau mỗi hạng mục: việc đã làm, file đã đổi, test đã chạy, điểm còn nghi ngờ.
8. **Khi gặp điều không chắc về nghiệp vụ, dừng và ghi câu hỏi vào `PROGRESS.md`** thay vì tự đoán. Với việc kỹ thuật nhỏ, tự quyết định và ghi lý do.

**Không được làm**

- Không chạy `docker compose down -v`, `DROP`, `TRUNCATE` hay xóa volume trên cấu hình thường.
- Không đụng vào dữ liệu thật; chỉ dùng DB test/demo.
- Không đổi dialect sang PostgreSQL ngoài Phase 6.
- Không thêm thư viện lớn khi chưa cần; nếu thêm, ghi lý do.
- Không bỏ qua bước tài chính (chỉ số điện cuối, kiểm kê, đối chiếu nợ/cọc) khi làm trả phòng ngay.

---

## 1. Các quyết định đã chốt

Đây là câu trả lời cho các điểm "cần xác nhận" trong `confirm.md`. Coi là yêu cầu, không đổi nếu chưa hỏi lại.

| #   | Quyết định               | Nội dung đã chốt                                                                                                                                                                                                   |
| --- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | Cách tính lợi nhuận      | Báo cáo hiển thị **đồng thời** (a) lợi nhuận dòng tiền = thực thu − thực chi, và (b) phải thu/phải trả theo kỳ. Chi phí điện/nước dùng **giá mua / hóa đơn nhà cung cấp**, tuyệt đối không dùng giá bán cho khách. |
| D2  | Nguồn chi phí nước       | Theo căn/kỳ, chọn một nguồn: `HOA_DON_NCC`, `DONG_HO_TONG`, `UOC_TINH`. Số `UOC_TINH` luôn gắn nhãn "ước tính", không trình bày như số thực đo. Không suy chi phí từ tiền nước thu khách.                          |
| D3  | Rút yêu cầu trả phòng    | `CHO_XU_LY`: khách rút trực tiếp. `DA_PHE_DUYET`: khách gửi **đề nghị hủy**, chủ trọ xác nhận. Không tự đảo trạng thái phòng, không xóa lịch sử.                                                                   |
| D4  | Quyền khách sau thanh lý | Chủ trọ **xác nhận mới khóa**. Trước khi khóa, khách chỉ xem (read-only) biên bản, hoàn cọc, nợ sau thanh lý. Chủ trọ có cách xuất chứng từ cho khách đã bị khóa.                                                  |
| D5  | Trả phòng ngay           | Chủ trọ duyệt lý do ngoại lệ rồi chọn "xử lý ngay hôm nay" → mở quyết toán ngay, không chờ job. Ngày không được ở quá khứ. Vẫn bắt buộc đủ các bước tài chính.                                                     |
| D6  | PostgreSQL               | Làm **cuối cùng**, nhánh riêng, sau khi nghiệp vụ tài chính ổn định. Chạy test hai môi trường trước khi bỏ MySQL.                                                                                                  |
| D7  | Reset demo               | Chỉ profile demo tự reset. Cấu hình thường giữ dữ liệu qua `docker compose up`.                                                                                                                                    |
| D8  | Bổ sung                  | Thêm audit log cho thao tác nhạy cảm, khóa kỳ báo cáo, và test đẳng thức đối soát.                                                                                                                                 |
| D9 | Minh chứng chờ quá lâu | Minh chứng `CHO_XAC_NHAN` không tự hết hạn. Sau 72 giờ, theo giá trị cấu hình, chỉ gắn cờ chờ quá lâu và nhắc chủ trọ. `HET_HAN` dành cho phiên cổng thanh toán giả lập Phase 5. |
| D10 | Giao dịch thay thế | `DA_HUY` là trạng thái cuối. Xác nhận lại sau hủy bằng một giao dịch mới liên kết tới giao dịch gốc. Giao dịch gốc giữ `DA_HUY`. |
| D11 | Tiền thừa | Khi tiền thực nhận vượt số nợ, kể cả nợ giảm trong lúc chờ xác nhận, chỉ áp dụng tối đa số nợ. Phần dư chờ đối soát để chủ trọ chọn bù phiếu sau, hoàn hoặc từ chối. Phần chưa áp dụng không tính doanh thu và nợ không được âm. Số tiền chủ trọ nhập nhầm tiếp tục bị từ chối để nhập lại. |
| D12 | Quyền sau thanh lý | Khi đã thanh lý và hết hợp đồng hiệu lực, khách chỉ xem chứng từ thanh lý, hoàn cọc, nợ sau thanh lý, thông báo, nộp minh chứng nợ sau thanh lý và dùng chức năng khiếu nại nếu đã có. Backend dùng danh sách route cho phép. |
| D13 | Xác nhận khóa | Chặn khóa khi còn hợp đồng hiệu lực khác. Nếu còn biên bản chưa hoàn tất, cọc chưa hoàn, nợ sau thanh lý hoặc tiền thừa chờ đối soát, cảnh báo và yêu cầu xác nhận kèm lý do lưu audit. |
| D14 | Lịch nhắc khóa | Nhắc ngay, sau 3 ngày rồi mỗi 7 ngày theo cấu hình môi trường. Chỉ nhắc chủ trọ phụ trách căn. Tự hủy tác vụ khi có hợp đồng hiệu lực mới. |
| D15 | Xử lý trả ngay | Chỉ chủ trọ sở hữu căn được xử lý yêu cầu đã duyệt. Lý do ít nhất 10 ký tự và lưu audit. Dùng ngày Việt Nam, từ chối ngày quá khứ và dùng chung nghiệp vụ với job để chống xử lý lặp. |
| D16 | Tài khoản khóa từ trước | Giữ nguyên trạng thái. Chỉ đếm tài khoản đã khóa còn biên bản, cọc hoặc nợ sau thanh lý chưa giải quyết và ghi kết quả vào PROGRESS. |
| D17 | Người đứng tên | Luồng khóa chỉ áp dụng tài khoản người đứng tên hợp đồng. Ghi câu hỏi riêng nếu phát hiện ảnh hưởng đến tài khoản người ở cùng. |
| D18 | Xuất chứng từ | Chủ trọ có route trả HTML in được kèm biên bản và bảng quyết toán. Giới hạn quyền theo căn. |
| D19 | Người ở cùng | Chưa có tài khoản riêng. Khi có, quyền và tác vụ khóa theo tư cách thành viên hợp đồng hiệu lực của từng tài khoản. |
| D20 | Kỳ và ngày trả NCC | Kỳ tháng Việt Nam YYYY-MM do chủ trọ chọn. DA_TRA cần ngày trả không ở tương lai. Dòng tiền theo ngày trả, phát sinh theo kỳ. |
| D21 | Chi phí NCC | Một bản hiện hành mỗi căn/kỳ/loại, unique với cờ nullable. Sửa theo phiên bản và audit, hủy giữ lịch sử. Số hóa đơn thực tế là nguồn sự thật, sai lệch đơn giá chỉ cảnh báo. |
| D22 | Khoản chi cùng kỳ | Dùng phân loại tin cậy để yêu cầu quyết định cùng khoản hoặc khác khoản kèm lý do. Không suy đoán theo nội dung ghi chú. |
| D23 | Ước tính | Hiển thị riêng trong báo cáo kỳ, loại khỏi dòng tiền. Chuyển sang hóa đơn thật bằng phiên bản mới. |
| D24 | Khóa kỳ | Theo căn/tháng Việt Nam đã kết thúc. Mở bằng lý do từ 10 ký tự. Chặn ghi và đảo khoản chi/thu theo các kỳ liên quan bằng guard dùng chung. |
| D25 | Báo cáo | Giữ trường dòng tiền hiện tại, cộng chi phí NCC thực trả. Thêm phải thu/phải trả theo kỳ, biên điện/nước và cảnh báo. |
| D26 | Phiên khách sau khóa | Lưu mốc phiên hợp lệ với độ chính xác mili giây. Mở khóa giữ mốc này. |
| D27 | Bất biến kỳ đã khóa | Bảo vệ phát hành/điều chỉnh phiếu và sửa chỉ số. Tiếp tục cho thanh lý, hoàn cọc và ghi thu hôm nay. |
| D28 | Gợi ý lượng điện | Đọc chỉ số xác nhận theo căn/kỳ, cộng các đoạn của đồng hồ thay giữa kỳ. Phần nước vẫn nhập tay. |
| D29 | Xác nhận chi phí | Chủ trọ nhập số tiền thực từ hóa đơn. Lưu phân rã gợi ý trong audit và yêu cầu ghi chú khi sửa lượng vượt ngưỡng. |
| D30 | Báo cáo kỳ khóa | Phân nhóm số đã chốt và số dư hiện tại kèm thời điểm xem. Giữ các trường cũ. |
| D31 | Thao tác ảnh hưởng kỳ khóa | Cảnh báo theo kỳ, căn và số phiếu khi thanh lý hồi tố hoặc chuyển căn. Ghi xác nhận có chủ đích vào audit. |
| D32 | Phiên khi mở khóa | Đặt mốc phiên tại thời điểm mở khóa trong cùng transaction, kể cả tài khoản có mốc NULL. |
| D33 | Phiên khi đổi mật khẩu | Đặt mốc cùng transaction cho mọi vai trò và cấp token mới cho phiên vừa đổi. |
| D34 | Rút và đề nghị hủy | Khách rút yêu cầu đang chờ. Yêu cầu đã duyệt cần đề nghị hủy và chủ trọ quyết định trước khi phòng vào xử lý. |
| D35 | Đích thông báo | Kiểm quyền lại khi đọc, cấp đích theo vai trò và giải thích khi tài nguyên đã hủy hoặc quyền thay đổi. |
| D36 | Báo cáo hỗn hợp | Đưa vào backlog nhãn kỳ khóa cho phạm vi có cả kỳ mở và kỳ khóa. |
| D37 | Căn gốc của phiếu | Backlog đóng băng căn trên phiếu. Cần migration và quy tắc điền dữ liệu lịch sử. |
| D38 | Kiểm thử frontend | Tách mỗi file vào một tiến trình, concurrency 1. Bổ sung kiểm thử thuần cho Phase 4. |
| D39 | Cổng MOCKPAY | Chỉ bật rõ ràng ngoài production. Xác minh HMAC trên byte gốc với mốc thời gian và secret cấu hình. |
| D40 | Phiên chờ duy nhất | Một phiên PENDING mỗi phiếu, ràng buộc tại MySQL. Hết hạn không thay đổi sổ tiền. |
| D41 | SUCCESS đến trễ | Phiên EXPIRED vẫn ghi thu và cảnh báo. Phiên FAILED hoặc sai thông tin chuyển đối soát thủ công. |
| D42 | Đối soát webhook | Unique provider và eventId. Ghi thu qua Phase 1 trong cùng transaction với phiên, sự kiện, audit và thông báo. |
| D43 | Đối soát lệch mã phiếu | Ghi thu vào phiếu của phiên sau xác nhận có chủ đích và lý do từ 10 ký tự. Audit lưu cả hai mã. |
| D44 | Liên kết sự kiện | Đưa liên kết mở thẳng sự kiện từ thông báo vào backlog. |
| D45 | Cô lập demo | Compose độc lập, project, database, cổng loopback và volume riêng. |
| D46 | MOCKPAY trong demo | Cờ bật vẫn bắt buộc. Production cho phép mount khi APP_PROFILE=demo. |
| D47 | Reset có bảo vệ | Xác thực project, database và marker trước khi xử lý hai volume demo trong danh sách trắng. |
| D48 | Thời gian demo | Kịch bản dùng ngày theo mốc reset. Đồng hồ giả lập toàn cục đưa vào backlog. |
| D49 | Kịch bản demo | Seed qua service, mã ổn định, báo cáo có giá trị kỳ vọng và kiểm tra bất biến. |
| D50 | Dữ liệu demo | Tài khoản giả, mật khẩu và secret sinh ngẫu nhiên, ảnh cục bộ và uploads riêng. |
| D51 | Phản hồi 404 đồng nhất | Đường nhập chỉ số của chủ trọ dùng phản hồi 404 chung cho tài nguyên ngoài phạm vi, thiếu hoặc phòng thiếu hợp đồng hiệu lực. |
| D52 | Đánh giá PostgreSQL | Phase 6A kiểm kê mã và chạy spike cô lập. Quyết định đổi dialect thuộc Phase 6B sau duyệt riêng. |
| D53 | File mẫu môi trường | Commit file mẫu sau khi quét. Khóa xác thực để trống và giữ default vận hành theo danh sách cho phép. |
| D54 | Báo cáo tổng kết | Ánh xạ mười mục trong confirm.md với phase, bằng chứng kiểm thử, migration và mã kịch bản. |
| D55 | Tiền nước thanh lý hồi tố | Tính theo thời gian cư trú vào ngày kiểm tra. Người vào ngày kiểm tra được tính, người rời đúng ngày kiểm tra không tính. Giữ kết quả khi kiểm tra ngày hiện tại và giữ nguyên quyết toán đã lưu. |
| D56 | Quyền ghi phòng legacy | Kiểm sở hữu căn/phòng trong cùng transaction có khóa với thao tác ghi. Đồng nhất 404 khi tài nguyên ngoài phạm vi hoặc không tồn tại. |
| D57 | Tạo sự cố legacy | Gọi đúng chữ ký service dùng chung, giữ hợp đồng API cho cả hai đường. |
| D58 | Rà quyền ghi | Đối chiếu route, vai trò, service và phạm vi đối tượng. Ngoài nhóm lỗi A1, ghi nhận phạm vi và đề xuất để duyệt riêng. |
| D59 | Giữ nguyên các lỗi test còn lại | Không sửa các lỗi test còn lại (integration, unit đã phân loại trong known-issues.md) trong Phase 7; chúng đã có phân loại và ước lượng. |
| D60 | Giữ MySQL | Dừng chuyển dialect sau đánh giá 6A. Mở lại 6B khi có yêu cầu vận hành bắt buộc và quyết định triển khai được duyệt riêng. |
| D61 | Chủ sở hữu khách nháp | Migration 033 thêm maChuTroTao có FK, chỉ mục và cho phép NULL. Hai mount tạo khách ghi chủ trọ hiện tại. Khách chưa có hợp đồng, chủ tạo NULL hoặc khác người gọi trả 404 khi sửa/xóa. Không gán lại dữ liệu cũ. |
| D62 | Quyền ghi khách có hợp đồng | Chỉ sửa khi tất cả hợp đồng thuộc người gọi. Không có hợp đồng thuộc người gọi trả 404. Có cả hợp đồng ngoài phạm vi trả 409 CUSTOMER_SHARED. Giữ quy tắc cấm xóa khách có lịch sử hợp đồng. |
| D63 | Quyền ghi vi phạm hợp đồng | Kiểm sở hữu trong transaction có khóa hợp đồng. Ngoài phạm vi trả 404. Giữ DTO và audit. Đọc chỉ trong phạm vi. |
| D64 | Tài khoản của khách chưa có hợp đồng | Khóa và đặt lại mật khẩu chỉ cho chủ trọ tạo hồ sơ. Với khách có hợp đồng tiếp tục kiểm theo hợp đồng. |
| D65 | Đồng thời ở cọc legacy | Phase 8 đo trên fixture đúng quyền. Phase 9 xử lý theo D68 và giữ truy vấn chẩn đoán D69. |
| D66 | Đọc legacy theo phạm vi | Lọc căn, khách, hợp đồng liên quan và vi phạm trong truy vấn. Trả DTO tối thiểu với cấu trúc công khai hiện tại. |
| D67 | Phạm vi route ghi | Manifest yêu cầu owner, self, public hoặc global cho từng route ghi và kiểm tra tự động. Bổ sung POST đơn giá điện nước vào ma trận. |
| D68 | Trạng thái và khóa cọc legacy | Kiểm quyền, khóa, đọc trạng thái và ghi cùng transaction. Cọc đã hoàn hoặc khấu trừ toàn bộ là trạng thái cuối. Từ chối chuyển sai bằng 409 chung. |
| D69 | Đối soát cọc cũ | Cung cấp truy vấn SELECT phát hiện lệch và kiểm bằng fixture MySQL. Dữ liệu lịch sử do chủ hệ thống quyết định sau đối soát. |
| D70 | Các đường ghi tiền legacy khác | Rà khóa, trạng thái cuối, transaction và audit. Báo cáo và kiểm chứng rủi ro để chủ hệ thống duyệt riêng. |
| D71 | Đóng băng bản phát hành | Hoàn tất Phase 9, lưu ghi chú phát hành, checklist nâng cấp, kết quả nghiệm thu và hạn chế. |
| D72 | Hướng dẫn bảo vệ đồ án | Viết dàn ý, kịch bản demo 10–15 phút và 20 câu hỏi có bằng chứng trong repo. |

---

## 2. Kịch bản nghiệp vụ đã chốt (để làm theo)

### 2.1 Vòng đời phiếu thu → thanh toán → công nợ (Phase 1)

**Thuật ngữ hiển thị trên UI**

- **Phiếu thu** = chứng từ yêu cầu trả tiền (chưa phải tiền về).
- **Biên nhận** = bằng chứng đã thu, chỉ sinh khi giao dịch được xác nhận.

**Trạng thái giao dịch (`GiaoDichThanhToan`)**

```
CHO_XAC_NHAN --(chủ trọ xác nhận)--> DA_XAC_NHAN
CHO_XAC_NHAN --(từ chối)----------> TU_CHOI
DA_XAC_NHAN  --(hủy giao dịch)-----> DA_HUY   (đảo KhoanThu, mở lại nợ)
```

Chỉ `DA_XAC_NHAN` mới tạo `KhoanThu`. `CHO_XAC_NHAN` không tính vào tiền đã thu.

**Đẳng thức đối soát phải luôn đúng cho từng phiếu**

```
tổng_phải_thu = tiền_đã_xác_nhận + khấu_trừ_cọc + còn_nợ
```

**Quy tắc**

- Một giao dịch ↔ tối đa **một** `KhoanThu` (unique ở DB).
- Hủy giao dịch: đảo `KhoanThu` và tăng lại `so_tien_con_no` trong **cùng transaction**.
- Trả một phần: giảm nợ theo số xác nhận. Trả thừa: không tự ghi âm nợ; tạo cảnh báo "thừa tiền" để chủ trọ xử lý.
- Nợ sau thanh lý tách riêng; "Đã đóng" hàng loạt không áp dụng cho loại này, ghi thu thủ công thì được.
- Màn hình đối soát theo **mã phiếu + mã giao dịch**, lọc được: lệch số, chờ xác nhận quá lâu, giao dịch bị hủy.

### 2.2 Trả phòng và khóa tài khoản (Phase 2)

**Hai trạng thái tách biệt**

- Trạng thái _quy trình trả phòng_ (hiển thị): `CHO_XU_LY → DA_PHE_DUYET (chờ trả phòng) → DANG_XU_LY_TRA_PHONG → HOAN_TAT`.
- Trạng thái _pháp lý hợp đồng_: chỉ thành `DA_THANH_LY` khi quyết toán xong.

**Trả phòng ngay**: sau khi duyệt, chủ trọ thấy nút "Xử lý ngay hôm nay" → chuyển phòng `DANG_XU_LY_TRA_PHONG` và mở quyết toán ngay (dùng chung service với job, không nhân bản logic).

**Khóa tài khoản**

- Bỏ đoạn tự set `TaiKhoan.trang_thai = DA_KHOA` trong `moveOut.service.js`.
- Sau quyết toán, nếu tài khoản **không còn hợp đồng hiệu lực nào khác** → tạo tác vụ "Cần xác nhận khóa" theo **tài khoản** (không theo hợp đồng), có link tới hồ sơ tài khoản và biên bản thanh lý.
- Chủ trọ bấm "Khóa tài khoản" (có hộp xác nhận) → mới đổi sang `DA_KHOA`. Tác vụ biến mất khi `DA_KHOA`, không phải khi đã đọc.
- Nhắc lại định kỳ nếu chưa xử lý. Có audit log.
- Trước khi khóa, hệ thống cảnh báo nếu còn biên bản/hoàn cọc/nợ sau thanh lý chưa xong; chủ trọ vẫn quyết định được nhưng phải xác nhận có chủ đích.

### 2.3 Chi phí điện/nước và lợi nhuận (Phase 3A)

- Bảng mới (tên gợi ý `ChiPhiNhaCungCap`): `buildingId`, `ky`, `loai` (`DIEN`/`NUOC`), `nguon`, `luong`, `don_gia`, `so_tien`, `phien_ban`, `trang_thai_xac_nhan`, `ghi_chu`, `created_by`.
- **Unique** `(buildingId, ky, loai)` cho bản đang hiệu lực; chỉnh sửa tạo phiên bản mới, giữ lịch sử.
- **Bước 3a (làm trước):** chủ trọ nhập tay hóa đơn điện/nước theo căn/kỳ.
- Sửa `cashflowReport.service.js`: `totalExpenses` = `KhoanChi` + `ChiPhiNhaCungCap` đã xác nhận, không đếm trùng. Báo cáo tách rõ: doanh thu thực thu, chi phí thực trả, lợi nhuận dòng tiền, và phải thu/phải trả theo kỳ.
- **Khóa kỳ**: kỳ đã chốt không cho sửa trực tiếp; chỉ điều chỉnh có lịch sử.

### 2.3b Gợi ý lượng điện từ chỉ số (Phase 3B)

- Tổng hợp kWh theo căn và kỳ từ chỉ số **đã xác nhận**, gồm chốt trả phòng và thay đồng hồ. Đối chiếu với đồng hồ tổng nếu chủ trọ cung cấp số kWh. Theo D28–D29, chỉ gợi ý lượng điện. Chủ trọ nhập số tiền thực khi xác nhận, hệ thống ghi bản chụp phân rã trong audit.

### 2.4 Rút yêu cầu và thông báo (Phase 4)

- Endpoint mới cho khách rút yêu cầu trả phòng ở `CHO_XU_LY` → trạng thái `DA_RUT` (giữ bản ghi).
- Ở `DA_PHE_DUYET`: khách tạo "đề nghị hủy" → chủ trọ xác nhận/từ chối, thông báo hai bên.
- Ma trận thông báo: loại → vai trò nhận → ID bản ghi → màn hình chi tiết. Backend sinh `target` **sau khi kiểm quyền sở hữu**; UI điều hướng theo `target`. Ưu tiên `PHIEU_THU`, `CONG_NO`, `THANH_TOAN`. Bản ghi đã hủy/xóa thì mở lịch sử kèm giải thích. Thông báo truyền tin chung được phép không có đích.

### 2.5 Cổng thanh toán giả lập (Phase 5A)

- Luồng: khách chọn phiếu + số tiền → tạo giao dịch `PENDING` → bộ mô phỏng gửi webhook `SUCCESS`/`FAILED`/`EXPIRED`.
- Chỉ `SUCCESS` **đã xác thực** mới ghi `GiaoDichThanhToan` + `KhoanThu` + giảm nợ trong một transaction.
- Bảo vệ: chữ ký (HMAC), kiểm tra số tiền/mã phiếu, unique `(provider, event_id)` chống lặp, xử lý webhook đến trễ/lặp. Giữ kênh tiền mặt/ảnh minh chứng thủ công.
### 2.6 Chế độ demo (Phase 5B)

- Chế độ demo: Compose profile riêng, cờ reset, kiểm tra đúng DB/container demo trước khi xóa, reset cả DB lẫn `uploads`, seed theo phiên bản, ID ổn định, ngày giả lập.
- Mock bổ sung: đồng hồ tổng căn, hóa đơn điện/nước theo tháng, webhook thành công/thất bại/trùng, trả phòng đúng hạn/sớm/rút, tài khoản chờ khóa, công nợ một phần và sau thanh lý, kèm kết quả báo cáo kỳ vọng.

---

## 3. Checklist thực thi

Đánh dấu `[x]` khi xong và ghi vào `PROGRESS.md`.

### Phase 0 — Chuẩn bị [x]

- [x] Đọc `confirm.md` và file này; tạo `PROGRESS.md`
- [x] Chạy test hiện có, ghi lại baseline (số pass/fail). Integration chờ cấu hình MySQL test.
- [x] Liệt kê model liên quan: `ThanhToan`, `ChiTietThanhToan`, `GiaoDichThanhToan`, `KhoanThu`, `KhoanChi`, `TaiKhoan`
- [x] Xác minh từng khẳng định "hiện trạng" trong `confirm.md` với code; ghi chỗ lệch
- [x] Xác minh và dùng lại cơ chế **audit log** dùng chung đã có (ai, làm gì, bản ghi nào, trước/sau, lúc nào)

### Phase 1 — Công nợ và đối soát (P0) [x]

- [x] Vẽ state machine giao dịch vào `docs/payment-lifecycle.md`
- [x] Migration: unique `KhoanThu` theo `giao_dich_id`
- [x] Service xác nhận / từ chối / hủy giao dịch trong một transaction
- [x] Hủy giao dịch đảo `KhoanThu` và mở lại nợ
- [x] Xử lý trả một phần, trả thừa (cảnh báo), gửi lại phiếu, nợ quá hạn, nợ sau thanh lý
- [x] Đổi nhãn UI: "Phiếu thu" vs "Biên nhận"
- [x] Màn hình/endpoint đối soát theo mã phiếu + mã giao dịch
- [x] **Test**: đẳng thức đối soát đúng sau các kịch bản thanh toán; hai xác nhận đồng thời chỉ tạo một `KhoanThu`; hủy rồi xác nhận bằng giao dịch thay thế

### Phase 2 — Trả phòng và khóa tài khoản (P0) [x]

- [x] Tách trạng thái quy trình trả phòng khỏi trạng thái hợp đồng; hiển thị "Đã duyệt, chờ trả phòng"
- [x] Nút "Xử lý ngay hôm nay", dùng chung service với job; chặn ngày quá khứ
- [x] Giữ đủ bước: chỉ số điện cuối, kiểm kê, đối chiếu nợ/cọc, xác nhận cuối
- [x] Gỡ tự khóa tài khoản trong `moveOut.service.js`
- [x] Tác vụ "Cần xác nhận khóa" theo tài khoản + nhắc định kỳ + link hồ sơ/biên bản
- [x] Endpoint khóa có xác nhận, cảnh báo biên bản/cọc/nợ chưa xong, ghi audit
- [x] Khách chưa bị khóa xem dữ liệu thanh lý trong chế độ giới hạn. Chủ trọ xuất chứng từ in được.
- [x] **Test**: chặn khóa khi còn hợp đồng hiệu lực, đóng tác vụ khi khóa hoặc có hợp đồng mới, và kiểm tra đủ bước tài chính khi trả ngay.

### Phase 3A — Chi phí điện/nước nhà cung cấp, lợi nhuận và khóa kỳ (P0) [x]

- [x] Migration + model `ChiPhiNhaCungCap` với một bản hiện hành duy nhất theo `(buildingId, ky, loai)` và lịch sử phiên bản
- [x] API + UI nhập tay hóa đơn điện/nước theo căn/kỳ (có nguồn `HOA_DON_NCC` / `DONG_HO_TONG` / `UOC_TINH`)
- [x] Cộng chi phí NCC thực trả vào dòng tiền, xử lý đánh dấu thay thế `KhoanChi` theo D22
- [x] Báo cáo dòng tiền, phải thu/phải trả theo kỳ và biên điện nước
- [x] Gắn nhãn "ước tính" cho nguồn `UOC_TINH`
- [x] Khóa, mở khóa kỳ và ghi audit
- [x] Test giá bán, ghi trùng, điều chỉnh, dòng tiền và báo cáo kỳ theo số kỳ vọng

### Phase 3B — Gợi ý lượng điện từ chỉ số (P1) [x]

- [x] Cô lập unit khỏi dotenv và kết nối MySQL.
- [x] Thu hồi phiên khách cũ khi khóa và bảo vệ các đường ghi phiếu, chỉ số của kỳ đã khóa.
- [x] Tài liệu, API, tab chi phí và kiểm thử cho gợi ý kWh, đối chiếu đồng hồ tổng và lưu bản chụp khi xác nhận.
- [x] Đối chiếu lượt kiểm thử toàn bộ với baseline và ghi kết quả vào `PROGRESS.md`.

### Phase 4 — Rút yêu cầu và thông báo (P1) [x]

- [x] Endpoint khách rút yêu cầu trả phòng ở `CHO_XU_LY` (`DA_RUT`, giữ bản ghi)
- [x] Luồng "đề nghị hủy" cho yêu cầu đã duyệt + chủ trọ xác nhận + thông báo hai bên
- [x] Lập `docs/notification-matrix.md` (loại → vai trò → ID → màn hình)
- [x] Backend cấp `target` sau kiểm quyền cho `PHIEU_THU`, `CONG_NO`, `THANH_TOAN` trước, rồi các loại còn lại
- [x] UI điều hướng theo `target` và xử lý bản ghi đã hủy/xóa
- [x] **Test** chặn đích thông báo của người khác và rút trực tiếp sau khi đã duyệt

### Phase 5A — Cổng thanh toán giả lập và webhook (P1) [x]

- [x] Mô-đun cổng thanh toán giả lập + webhook `SUCCESS`/`FAILED`/`EXPIRED`
- [x] Chữ ký HMAC, kiểm tra số tiền/mã phiếu, unique `(provider, event_id)`
- [x] Chỉ `SUCCESS` đã xác thực mới ghi giao dịch + `KhoanThu` + giảm nợ (một transaction)
- [x] Nhật ký đối soát webhook với xử lý đến trễ và gửi lặp
- [x] **Test** webhook lặp, sai chữ ký, ghi thu đúng và rollback

### Phase 5B — Demo reset và kịch bản demo (P2) [x]

- [x] Compose demo độc lập và cờ reset có kiểm tra project, DB, marker, volume.
- [x] Reset DB và `uploads`. Seed theo phiên bản với ID ổn định và ngày tương đối.
- [x] Bộ kịch bản demo và kết quả báo cáo kỳ vọng.
- [x] Kiểm chứng cấu hình Compose thường giữ dữ liệu và hai lần seed tự kiểm khớp nhau.

### Phase 5C — Dọn dẹp và tổng kết

- [x] D51 đồng nhất 404 và kiểm thử phòng thiếu hợp đồng.
- [x] Quét và cập nhật file mẫu D53.
- [x] Ghi lỗi còn lại, tổng kết D54 và hướng dẫn migration dùng chung.
- [x] So sánh một lượt kiểm thử đầy đủ với baseline Phase 5B.

### Phase 6A — Đánh giá PostgreSQL (P2)

- [x] Kiểm kê phụ thuộc MySQL và bằng chứng truy vấn theo vị trí.
- [x] Đo spike trên bản sao cô lập, kiểm schema, seed và đường dịch vụ.
- [x] Ghi đánh giá, chi phí, điều kiện GO/NO-GO và dọn đối tượng spike.

### Phase 6B — Chuyển PostgreSQL (đóng theo D60)

- [ ] Nhánh `feat/postgres-migration` riêng
- [ ] Thêm `pg`, cấu hình dialect qua biến môi trường
- [ ] Chuyển migration, seed, kiểu dữ liệu, khóa, truy vấn raw
- [ ] Script đối chiếu dữ liệu: tiền, UUID, ngày giờ, số dòng
- [ ] Chạy toàn bộ test trên cả MySQL và PostgreSQL
- [ ] Chỉ bỏ MySQL sau khi hai bên đều pass

### Phase 7 — Sửa ba lỗi ưu tiên và rà quyền ghi [x]

- [x] D56 kiểm quyền ghi phòng và các đường lân cận cùng lỗi.
- [x] D55 tính tiền nước theo ngày kiểm tra khi thanh lý hồi tố.
- [x] D57 sửa gọi service ở đường tạo sự cố legacy.
- [x] D58 lập báo cáo rà quyền ghi và ghi rõ phạm vi kiểm chứng.
- [x] Chạy toàn bộ kiểm thử, ghi nhận các lỗi test còn lại theo D59.

### Phase 8 — Đóng các phát hiện phân quyền ghi [x]

- [x] Ghi giới hạn bằng chứng D56 và kết quả bộ HTTP đọc trên bản sao cũ.
- [x] D63 kiểm quyền vi phạm hợp đồng.
- [x] D61–D62 áp dụng 033 trên MySQL test và kiểm quyền hồ sơ khách.
- [x] D64 kiểm quyền khóa và đặt lại mật khẩu.
- [x] D66 giới hạn các đường đọc, D65 đo đồng thời cọc, D67 kiểm phạm vi route.
- [x] Đối chiếu toàn bộ kiểm thử và cập nhật báo cáo.

### Phase 9 — Sửa cọc legacy và đóng băng bản phát hành [x]

- [x] D68 khóa và kiểm chuyển trạng thái cọc legacy.
- [x] D69 báo cáo nhất quán chỉ đọc và kiểm bằng fixture.
- [x] D70 rà các đường ghi tiền legacy còn lại.
- [x] D71–D72 hoàn tất tài liệu nghiệm thu, nâng cấp và bảo vệ đồ án.

---

## 4. Tiêu chí hoàn thành mỗi Phase

- Toàn bộ checklist của phase đã `[x]`.
- Test mới + test cũ đều pass; không giảm so với baseline Phase 0.
- Migration chạy được cả `up` và `down` trên DB trống.
- `PROGRESS.md` ghi: việc đã làm, file đổi, lệnh test, rủi ro còn lại, câu hỏi chờ chủ hệ thống.
- Không còn đường ghi tiền nào bên ngoài transaction.

## 5. Mẫu `PROGRESS.md`

```markdown
## Phase X — <tên>

- Trạng thái: đang làm / xong / bị chặn
- Đã làm:
- File đã đổi:
- Test đã chạy (lệnh + kết quả):
- Lệch so với confirm.md:
- Câu hỏi cần chủ hệ thống xác nhận:
- Rủi ro còn lại:
```

## 6. Khi bắt đầu

1. Hoàn thành **Phase 0**, báo cáo trong `PROGRESS.md`.
2. Làm tuần tự Phase 1 → 6. Không nhảy phase, trừ khi `PROGRESS.md` ghi lý do.
3. Kết thúc mỗi phase, dừng lại tóm tắt để chủ hệ thống duyệt trước khi sang phase tiếp theo.
