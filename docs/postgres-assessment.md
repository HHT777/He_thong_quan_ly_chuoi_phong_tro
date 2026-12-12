# Phase 6A — Đánh giá khả thi PostgreSQL

**Khuyến nghị NO-GO cho Phase 6B ở thời điểm đánh giá.** Chưa có yêu cầu vận hành bắt buộc chuyển hệ quản trị. Spike đã xác nhận các đường đối soát, báo cáo mặc định và khóa theo tên cần chuyển đổi, còn schema sinh từ model thiếu ràng buộc có thể ảnh hưởng nghiệp vụ. Giữ MySQL cho bản hiện tại. D52 yêu cầu duyệt riêng trước khi triển khai bất kỳ thay đổi PostgreSQL nào.

## Quyết định

Phase 6A đã được duyệt và D60 chốt giữ MySQL. Phase 6B đóng. Việc mở lại cần một yêu cầu vận hành bắt buộc, mục tiêu và nguồn lực được duyệt riêng, bản sao dữ liệu được phép sử dụng, tiêu chí đối soát tiền và phương án quay lui đã chốt. Điều kiện kiểm chứng ở phần chuyển dữ liệu áp dụng trước khi mở ghi trên đích.

## Kiểm kê

Quy mô dưới đây là số lần khớp hoặc số dòng ứng viên, có thể trùng nhau. S là sửa cục bộ, M là cần đối chiếu nhiều điểm gọi, L là cần thay đổi và kiểm thử liên luồng. Danh mục theo file và dòng, phạm vi quét, các mẫu không xuất hiện và phân biệt số dòng với số file nằm trong [postgres-inventory.md](postgres-inventory.md).

| Nhóm | Quy mô | Ví dụ | Độ khó |
|---|---|---|---|
| Dialect, driver và kết nối thô | 1 cấu hình dialect, 10 dấu vết mysql2 trên 9 file, 15 điểm tạo kết nối hoặc pool trên 8 file, 57 query driver ở scripts và entrypoint | [database.js:11](../phong-tro-backend/src/config/database.js#L11), [docker-entrypoint.cjs](../phong-tro-backend/docker-entrypoint.cjs), [run-test-suite.js:13](../phong-tro-backend/scripts/run-test-suite.js#L13), [check-invariants.js:11](../phong-tro-backend/scripts/check-invariants.js#L11) | M |
| SQL thô, hàm và cú pháp | 9 `sequelize.query` trên 6 file, 2 `literal`, 5 `fn`, 1 JSON_* runtime, 2 LIMIT OFFSET, 13 STR_TO_DATE và 2 INSERT IGNORE ở SQL. Kiểm kê ghi cả nhóm có 0 dấu vết, gồm dạng LIMIT offset,count và FOR UPDATE thô | [accrualReport.service.js:15](../phong-tro-backend/src/services/accrualReport.service.js#L15), [dashboardInsights.service.js:30](../phong-tro-backend/src/services/dashboardInsights.service.js#L30), [data2.md](../data2.md) | L |
| Tên vật lý và alias | 1.773 dòng có backtick trên 41 file, 763 dòng ứng viên camelCase thiếu quote trên 54 file. Cần duyệt tên trong chuỗi động và literal dữ liệu khi port | [paymentReconciliation.service.js:30](../phong-tro-backend/src/services/paymentReconciliation.service.js#L30), [dashboardSummary.service.js:43](../phong-tro-backend/src/services/dashboardSummary.service.js#L43), [check-invariants.js:11](../phong-tro-backend/scripts/check-invariants.js#L11) | L |
| Kiểu và ràng buộc schema | 2 GENERATED STORED, 231 CHECK, 98 DECIMAL(18,2), 1 TINYINT(1), 13 TINYINT khác, 23 BOOLEAN, 14 DATETIME(3), 83 TIMESTAMP, 29 DATEONLY trong ORM, 0 ENUM SQL, 8 unique theo cờ NULL | [data2.md:138](../data2.md#L138), [032_payment_simulator.sql:15](../phong-tro-backend/migrations/032_payment_simulator.sql#L15) | L |
| Collation, khóa ngoại và độ dài chỉ mục | 132 dấu vết `utf8mb4_unicode_ci`, 203 FOREIGN KEY, 0 index tiền tố và 0 hành động ON DELETE/ON UPDATE FK khai báo trong tập SQL quét. Cần đối chiếu hành vi mặc định, model và dữ liệu nhập | [data2.md:39](../data2.md#L39), [data2.md:64](../data2.md#L64), [data2.md:138](../data2.md#L138) | L |
| Transaction, lỗi và đồng thời | 142 điểm khóa hàng ORM trên 37 file, 14 điểm mức cô lập trên 8 file, 5 dấu vết khóa theo tên MySQL trên 3 file, 18 mẫu nhận diện lỗi MySQL hoặc đọc mã driver trên 9 file | [paymentLifecycle.service.js:48](../phong-tro-backend/src/services/paymentLifecycle.service.js#L48), [paymentSession.service.js:17](../phong-tro-backend/src/services/paymentSession.service.js#L17), [dbNamedLock.service.js:6](../phong-tro-backend/src/services/dbNamedLock.service.js#L6), [tenantBilling.service.js:61](../phong-tro-backend/src/services/tenantBilling.service.js#L61) | L |
| Ngày nghiệp vụ | 35 điểm tham chiếu businessDate và 12 dấu vết múi giờ runtime, cùng các điểm DATEONLY và kiểu timestamp trên | [businessDate.util.js:3](../phong-tro-backend/src/utils/businessDate.util.js#L3), [database.js](../phong-tro-backend/src/config/database.js) | L |
| Migration và seed | 29 up (004–032), 10 down, 6 SQL hỗ trợ và DDL/seed `data2.md`. 145 dấu vết information_schema và 144 PREPARE trong nhóm schema, 18 information_schema ở runtime | [data2.md](../data2.md), [migrations-to-apply.md](migrations-to-apply.md), [postgres-inventory.md](postgres-inventory.md) | L |
| Hạ tầng test | 8 file dùng SQL thô với 44 dấu vết, 7 file dùng information_schema với 17 dấu vết, 0 file dùng SHOW INDEX, 1 file dùng mã hoặc tên lỗi MySQL. Runner hiện khóa mục tiêu MySQL test | [run-test-suite.js:13](../phong-tro-backend/scripts/run-test-suite.js#L13), [testDatabaseSafety.js:15](../phong-tro-backend/src/config/testDatabaseSafety.js#L15) | L |
| Chuyển dữ liệu | Chưa đo dữ liệu vận hành. Cần xuất thử, kiểm ràng buộc, đối soát và diễn tập quay lui | [payment-lifecycle.md](payment-lifecycle.md), [system-improvements-summary.md](system-improvements-summary.md) | L |

Các định danh runtime dùng SQL thô cần xử lý tập trung gồm đối soát `ThanhToan`, dashboard tổng hợp và dashboard chi tiết, cùng các script kiểm bất biến, migration, seed và runner. PostgreSQL gập định danh thiếu dấu nháy kép về chữ thường. Quote đồng nhất tên vật lý và alias là lựa chọn ít làm đổi ánh xạ Sequelize trong đợt chuyển. Sau khi chuyển mới cân nhắc đặt tên lại như một công việc riêng. [Cú pháp định danh PostgreSQL 16](https://www.postgresql.org/docs/16/sql-syntax-lexical.html)

## Kết quả spike

Chạy PostgreSQL 16.11 trong `qlpt-pg-spike-db`, trên mạng riêng, xác nhận không có cổng host và có volume ẩn danh, cài `pg@8.16.3` và `pg-hstore@2.3.4` vào bản sao bỏ qua bởi Git. Dùng DDL/seed theo dõi trong repo và fixture tự tạo. Các lần chạy chẩn đoán kết thúc bằng một lượt đo sau khi sửa lại cách đầu dò ghi kết quả. Nhật ký lượt đo ở `tmp/phase6a-spike-final.log`.

| Phép thử | Kết quả | Xử lý nếu 6B được duyệt |
|---|---|---|
| Sequelize sync nguyên trạng | 42704 vì kiểu `tinyint` khi tạo `YeuCauGiaHan` | Định nghĩa kiểu theo ý nghĩa từng trường và tạo schema bằng DDL PostgreSQL |
| Sync với bốn kiểu đổi tạm sang SMALLINT trong bộ nhớ | Tạo 47 bảng, đếm 0 CHECK nghiệp vụ. Chèn trực tiếp được phiên PENDING thứ hai cho cùng phiếu | Chuyển ràng buộc từ DDL chuẩn và kiểm trực tiếp ở DB. Bốn trường đo là `YeuCauGiaHan.goi_gia_han_thang`, `DeNghiHuyTraPhong.dang_mo`, `PhienThanhToan.dang_cho`, `ChiPhiNhaCungCap.ban_hien_hanh` |
| Thử từng lệnh DDL/seed trong `data2.md` đến trước mục kiểm tra | 0/82 lệnh qua, 0 bảng. 79 lỗi cú pháp 42601 dừng tại backtick, 1 lỗi 42601 ở SET NAMES, 2 lỗi 42704 tại `time_zone` và `sql_mode`. Bỏ qua CREATE DATABASE, USE và cặp lệnh bọc transaction để đo độc lập | Viết DDL PostgreSQL có thứ tự phụ thuộc. Chuyển seed riêng và đo lại sau khi có schema. Kết quả đếm lỗi đầu tiên của mỗi lệnh |
| Ghi thu `recordConfirmedCash` | Phiếu 3.000.000 ghi nhận 1.000.000,25, còn 1.999.999,75, ngày biên nhận theo Việt Nam là 2026-11-05 | Thêm ca tiền lẻ tới biên độ lớn, hủy, thay thế, tiền thừa và rollback |
| Tạo phiên thanh toán | Tạo một phiên PENDING 500.000 trên fixture sau đổi kiểu | Kiểm lại unique, hai yêu cầu đồng thời, webhook lặp, hết hạn và giao dịch đến muộn |
| Báo cáo dòng tiền | Mặc định lỗi 42883 tại `LPAD(integer, integer, unknown)`. Nhánh chỉ tiền mặt trả đúng doanh thu 1.000.000,25 và chi 0 trên fixture | Chuyển/cast số tháng tường minh và đối chiếu cả phương pháp tiền mặt lẫn dồn tích |
| Đối soát | Lỗi 42P01 vì `ThanhToan` thiếu dấu nháy kép và bị gập thành `thanhtoan` | Quote tên bảng, tên cột, alias và chạy đối chiếu tổng có và không có bộ lọc |
| Khóa theo tên và lỗi unique | 42883 vì thiếu `GET_LOCK`. Thử vi phạm unique ghi 23505, câu sau trong cùng transaction ghi 25P02. PostgreSQL báo mặc định READ COMMITTED | Dùng khóa phạm vi transaction với thời hạn chờ rõ ràng hoặc khóa hàng phù hợp. Xử lý lỗi ngoài transaction hoặc dùng savepoint có chủ đích |
| Chữ hoa/thường và biên ngày | So sánh mẫu khác hoa/thường cho kết quả false. 2026-11-30 17:00 UTC sang giờ Việt Nam là 2026-12-01 | Chốt collation theo từng trường và thêm ca biên kỳ, không lấy múi giờ host làm ngày nghiệp vụ |

## Năm rủi ro lớn nhất

1. **Cao · Sổ tiền và ràng buộc.** Giữ `NUMERIC(18,2)` và độ chính xác ở driver, tránh tính tiền bằng số float. Bảo toàn CHECK, unique cho biên nhận và quy tắc tiền thừa chưa áp dụng. Cột generated hoặc partial unique index phải phản ánh đúng điều kiện có hiệu lực và cách xử lý NULL. [Ràng buộc PostgreSQL](https://www.postgresql.org/docs/16/ddl-constraints.html), [Chỉ mục partial](https://www.postgresql.org/docs/16/indexes-partial.html), [Cột generated](https://www.postgresql.org/docs/16/ddl-generated-columns.html)
2. **Cao · Đồng thời và retry.** InnoDB mặc định REPEATABLE READ, spike PostgreSQL dùng READ COMMITTED. Chốt mức cô lập cho từng transaction, thứ tự khóa khi ghi tiền/chốt phòng, timeout và retry giới hạn với 40P01/40001. Dùng 23505 để xác định xung đột theo tên constraint và kiểm thử hai kết nối thật. [MySQL 8.0 transaction isolation](https://dev.mysql.com/doc/refman/8.0/en/innodb-transaction-isolation-levels.html), [PostgreSQL transaction isolation](https://www.postgresql.org/docs/16/transaction-iso.html), [Khóa và deadlock](https://www.postgresql.org/docs/16/explicit-locking.html), [SQLSTATE](https://www.postgresql.org/docs/16/errcodes-appendix.html)
3. **Cao · SQL báo cáo và đối soát.** Quote định danh, đổi hàm và ép kiểu tường minh, kiểm NULL, thứ tự và phân trang. So sánh kết quả theo kỳ, phương pháp ghi nhận và phạm vi chủ trọ. Các lỗi LPAD và quan hệ thiếu quote đã xuất hiện trên spike.
4. **Cao · Lệch ngày nghiệp vụ và kỳ báo cáo.** Giữ `DATE` cho ngày lịch, `timestamptz` cho thời điểm và cân nhắc `timestamp(3)` cho giờ địa phương nếu đó là ý nghĩa thực. Xuất MySQL TIMESTAMP với múi giờ tường minh, kiểm datetime có mili giây và mốc 17:00 UTC để chuyển ngày Việt Nam đúng. [Kiểu thời gian PostgreSQL](https://www.postgresql.org/docs/16/datatype-datetime.html)
5. **Cao · Danh tính, trùng khóa và khóa ngoại.** Chọn quy tắc hoa/thường, dấu, khoảng trắng và Unicode cho tên tài khoản, giấy tờ và tìm kiếm; giữ số điện thoại dạng chuỗi với số 0 đầu. Đo xung đột trước khi dựng unique. Giữ so sánh phân biệt kiểu chữ cho mã sự kiện cần đối chiếu chính xác. Kiểm kích thước khóa trên dữ liệu dài nhất, bản ghi mồ côi và hành vi FK khi xóa/cập nhật. [Collation PostgreSQL](https://www.postgresql.org/docs/16/collation.html)

Rủi ro trung bình gồm phụ thuộc một runner MySQL, chi phí duy trì DDL hai hệ và khả năng chậm truy vấn sau chuyển. Rủi ro thấp hơn là thay cấu hình driver/kết nối riêng lẻ. Chưa có đo dung lượng, phân bố dữ liệu, tải thực tế, collation cấp cột trên hệ đang chạy, cửa sổ dừng dịch vụ hoặc RTO/RPO. Rủi ro tiền nước từ nghiệp vụ hồi tố được theo dõi riêng. [known-issues.md](known-issues.md)

## Phương án và điều kiện triển khai

| Phương án | Cách thực hiện | Điều kiện chọn |
|---|---|---|
| A · Hai dialect | Chọn bằng cấu hình môi trường, duy trì DDL và runner độc lập, chạy cùng bộ acceptance trên hai DB. Mỗi triển khai ghi vào đúng một DB, không ghi kép | Có nghĩa vụ hỗ trợ cả MySQL lẫn PostgreSQL và có người phụ trách cả hai bộ migration. Ước thêm 5–8 ngày công ban đầu và chi phí duy trì về sau |
| B · Chuyển hẳn | Dựng schema PostgreSQL, chuyển và xác minh dữ liệu trong môi trường cô lập, sau đó đổi một lần theo cửa sổ được duyệt. Giữ snapshot MySQL cho quay lui | Có yêu cầu vận hành đủ rõ để chấp nhận đợt chuyển và kế hoạch phục hồi. Ưu tiên B nếu chỉ cần chạy một dialect |

Nếu có yêu cầu bắt buộc và 6B được duyệt, thực hiện theo thứ tự dưới đây. Ước lượng B là **19–29 ngày công**, chưa tính thời gian chờ dữ liệu hoặc thời gian hệ thống ngừng phục vụ.

| Bước | Công việc | Ngày công |
|---|---|---:|
| 1 | DDL PostgreSQL riêng, chuyển kiểu, CHECK, unique, FK, thứ tự migration và rollback trên DB trắng | 4–6 |
| 2 | Chuyển SQL, scripts, startup, xử lý mã lỗi và khóa. Ổn định định dạng số và ngày | 5–8 |
| 3 | Chạy integration PostgreSQL, kiểm bất biến tiền, owner scope, rollback, các biên kỳ và ca đồng thời | 5–7 |
| 4 | Công cụ xuất/nhập, kiểm số liệu và hai lần diễn tập chuyển/quay lui | 3–5 |
| 5 | Chốt kế hoạch vận hành, diễn tập nghiệm thu và chuẩn bị cửa sổ chuyển đã duyệt | 2–3 |

### Chuyển và kiểm chứng dữ liệu

- Chỉ dùng bản sao được chủ hệ thống duyệt. Chụp snapshot nhất quán, ghi mốc dữ liệu và số kiểm soát. Đối chiếu thứ tự FK, chuẩn hóa kiểu theo cột. Ánh xạ `TINYINT(1)` thành boolean khi chỉ mang 0/1, giữ SMALLINT với CHECK khi là mã/ngưỡng. Giữ ID, bỏ giá trị cột generated khi nạp, đặt lại sequence theo ID lớn nhất sau nạp nếu có AUTO_INCREMENT.
- Ưu tiên script xuất theo lô có checksum và `COPY` vào staging có kiểm lỗi theo cột. Nạp lại từ staging vào DDL đích theo thứ tự phụ thuộc. Có thể so tốc độ với pgloader ở chế độ nạp dữ liệu vào schema đã duyệt, với cast tường minh và DB đích có thể tạo lại. Hai phương án đều cần bộ kiểm độc lập, không tự hợp nhất/xóa bản ghi gặp lỗi. [Tham chiếu pgloader cho MySQL](https://pgloader.readthedocs.io/en/latest/ref/mysql.html)
- So số dòng từng bảng, số NULL, ID, trùng khóa và FK mồ côi. So tổng tiền exact theo bảng, chủ trọ, căn, kỳ, loại và trạng thái. Kiểm đẳng thức phải thu = đã xác nhận + khấu trừ cọc + còn nợ, nợ không âm, một giao dịch có tối đa một khoản thu và tiền thừa treo chưa vào doanh thu. Kiểm báo cáo trước/sau theo fixture 3A với doanh thu 13.300.000, chi tiền mặt 3.580.000, lãi tiền mặt 9.720.000, chi dồn tích 3.830.000, phải trả 250.000, lãi dồn tích 9.470.000, chênh lệch điện 920.000 và nước 50.000. So chênh lệch đến từng bản ghi rồi mới duyệt. [payment-lifecycle.md](payment-lifecycle.md), [PROGRESS.md](../PROGRESS.md)
- Chạy lại ca hủy và thay thế giao dịch, tiền thừa, xác nhận/webhook đồng thời hoặc lặp, rollback sau lỗi giữa chừng, thanh lý và kiểm tra phân quyền. Chỉ cho phép chuyển khi các ca tài chính và phân quyền bắt buộc đạt, số đối soát khớp, hai lần diễn tập thành công và chủ hệ thống duyệt RTO/RPO.

### Quay lui

Trước khi mở ghi PostgreSQL, có thể giữ chế độ bảo trì, trỏ ứng dụng về snapshot MySQL đã kiểm, xác minh bất biến và mở lại ghi. Sau khi PostgreSQL đã nhận ghi, khóa ghi trước khi quyết định. Dùng nhật ký thay đổi và tác vụ replay có idempotency đã diễn tập để đưa các giao dịch mới về MySQL, đối chiếu toàn bộ khoản thu, nghĩa vụ và audit rồi mới mở lại. Nếu chưa chứng minh được cách replay giữ đủ giao dịch thì duy trì tạm dừng ghi và sửa tiến trên PostgreSQL theo phương án đã duyệt. Chính sách vận hành và thời gian phục hồi cần xác nhận riêng trước 6B.
