# KT-09 — Áp dụng thủ công migration 018

Tác nhân không áp dụng trên DB dev, ql_phong_tro_test, phong_tro hoặc phong_tro_copy_ci. Các bước dưới do người dùng tự thực hiện sau khi chọn đúng DB và có bản sao lưu. Không sửa .env, không seed/sync.

## Trước khi áp dụng

Sao lưu DB qua phpMyAdmin và giữ bản ứng dụng trước KT-09 để có thể hoàn tác. Tạm dừng ghi yêu cầu/duyệt gia hạn trong lúc áp dụng. Chọn đúng DB dev của bạn trong phpMyAdmin; không dán lệnh vào DB khác.

Các câu sau chỉ đọc:

```sql
SELECT DATABASE() AS selected_database, VERSION() AS engine_version;
SELECT COUNT(*) AS table_count FROM information_schema.tables
 WHERE table_schema=DATABASE() AND table_type='BASE TABLE';
SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
 FROM information_schema.columns
 WHERE table_schema=DATABASE() AND table_name='YeuCauGiaHan';
SELECT CONSTRAINT_NAME, CONSTRAINT_TYPE FROM information_schema.table_constraints
 WHERE constraint_schema=DATABASE() AND table_name='YeuCauGiaHan';
SELECT COUNT(*) AS renewal_count FROM YeuCauGiaHan;
```

Kỳ vọng 39 bảng; xác nhận tên DB đúng trước khi tiếp tục. Nếu schema khác tài liệu, dừng đối chiếu, không tự chạy sync/seed.

## Áp dụng

Trong DB đã chọn, chạy nguyên nội dung [018_renewal_request_package.sql](../phong-tro-backend/migrations/018_renewal_request_package.sql). Script dùng DATABASE(), không có CREATE/DROP DATABASE và không cập nhật dữ liệu legacy. Script kiểm cột/CHECK bằng INFORMATION_SCHEMA trước khi thêm, có thể chạy lại. Chỉ thêm goiGiaHanThang TINYINT UNSIGNED NULL và CHECK cho 6/12/NULL; không khai báo DEFAULT hoặc index, không thêm bảng. Một số engine hiển thị implicit DEFAULT NULL cho cột nullable; script không gán default nghiệp vụ 6/12.

Đối chiếu lại các SELECT ở trên: vẫn 39 bảng, số request cũ không đổi, cột mới nullable và CHECK ck_YeuCauGiaHan_goiGiaHanThang tồn tại. Kiểm tra legacy bằng SELECT chỉ đọc:

```sql
SELECT y.maYeuCau, y.trangThai, gh.maHopDong, gh.goiGiaHanThang
FROM YeuCau y JOIN YeuCauGiaHan gh ON gh.maYeuCau=y.maYeuCau
WHERE y.trangThai='CHO_XU_LY' AND gh.goiGiaHanThang IS NULL;
SELECT COUNT(*) AS invalid_packages FROM YeuCauGiaHan
WHERE goiGiaHanThang IS NOT NULL AND goiGiaHanThang NOT IN (6,12);
```

Không tự backfill. Request cũ thiếu gói vẫn xem/từ chối được; duyệt nhận 409 LEGACY_RENEWAL_PACKAGE_MISSING. Chủ trọ từ chối có lý do rồi Khách thuê gửi lại để lưu gói. Sau khi schema đúng mới khởi động phiên bản KT-09 và kiểm tra trình duyệt. Không thử INSERT/UPDATE giá trị sai trên dữ liệu dev; việc đó dành cho DB disposable.

## Hoàn tác

Rollback **xóa thông tin gói đã lưu**. Dừng ghi, sao lưu đầy đủ request và cột gói trước; không chạy rollback chỉ để né lỗi nghiệp vụ. Chuyển về phiên bản ứng dụng trước KT-09 cùng kế hoạch khôi phục dữ liệu đã sao lưu, rồi người dùng tự chạy [rollback 018](../phong-tro-backend/migrations/rollback/018_renewal_request_package.sql) trên đúng DB đã chọn. Script phát hiện MariaDB để DROP CONSTRAINT, MySQL để DROP CHECK, kiểm tồn tại và chỉ xóa CHECK/cột của migration 018; chạy lặp không lỗi. Kiểm các SELECT cột/CHECK và số bảng/số request: cột/CHECK không còn, vẫn 39 bảng, dữ liệu request khác không đổi.

## Kiểm chứng tự động (chỉ disposable)

Runner được duyệt với TEST_VERIFY_KT09_MIGRATION=true gọi `verify-migrations.js --kt09-existing-disposable` **sau khi chính runner tạo DB vắng mặt từ đầu**. Verifier không tạo/xóa database; chỉ dùng DB allowlist ql_phong_tro_tmp_kt01_ci tại 127.0.0.1:3306, NODE_ENV=test và upload session OS-temp. Nó thử rollback hai lần, forward hai lần, giá trị 6/12/NULL và từ chối 7 trong transaction rollback; đối chiếu dữ liệu legacy và 39 bảng. Không chạy chế độ verifier lịch sử mặc định cho KT-09.

Kết quả chạy thực tế, engine và các bước chưa chạy ghi ở khachthue.md §20; việc có script không phải bằng chứng đã kiểm MariaDB/MySQL.
