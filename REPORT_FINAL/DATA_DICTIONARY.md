# Từ điển dữ liệu đối chiếu

Nguồn: `data2.md` (40 lệnh CREATE TABLE tại thời điểm lập báo cáo). Đây là DDL văn bản; chưa xác nhận schema DB đang chạy. Default dưới đây là DEFAULT của SQL, không suy từ ORM.

## 1. TaiKhoan

Bảng `TaiKhoan`; khóa chính: `primary key (`maTaiKhoan`)`. Có 6 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maTaiKhoan | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| tenDangNhap | varchar(15) | NOT NULL, UNIQUE | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| matKhauHash | varchar(255) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| vaiTro | varchar(30) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThai | varchar(30) | NOT NULL, CHECK | 'HOAT_DONG' | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| batBuocDoiMatKhau | boolean | NOT NULL | true | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `unique key `uq_TaiKhoan_tenDangNhap` (`tenDangNhap`)`; `primary key (`maTaiKhoan`)`; `constraint `ck_TaiKhoan_1` check (`vaiTro` in ('CHU_TRO', 'KHACH_THUE'))`; `constraint `ck_TaiKhoan_2` check (`trangThai` in ('HOAT_DONG', 'DA_KHOA'))`

## 2. ChuTro

Bảng `ChuTro`; khóa chính: `primary key (`maChuTro`)`. Có 4 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maChuTro | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| hoTen | varchar(100) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soDienThoai | varchar(15) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maTaiKhoan | varchar(36) | NOT NULL, UNIQUE, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `unique key `uq_ChuTro_maTaiKhoan` (`maTaiKhoan`)`; `constraint `fk_ChuTro_maTaiKhoan` foreign key (`maTaiKhoan`) references `TaiKhoan` (`maTaiKhoan`)`; `primary key (`maChuTro`)`

## 3. KhachThue

Bảng `KhachThue`; khóa chính: `primary key (`maKhachThue`)`. Có 5 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maKhachThue | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| hoTen | varchar(100) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soDienThoai | varchar(15) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soGiayTo | varchar(20) | NOT NULL, UNIQUE | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maTaiKhoan | varchar(36) | NULL, UNIQUE, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `unique key `uq_KhachThue_soGiayTo` (`soGiayTo`)`; `unique key `uq_KhachThue_maTaiKhoan` (`maTaiKhoan`)`; `constraint `fk_KhachThue_maTaiKhoan` foreign key (`maTaiKhoan`) references `TaiKhoan` (`maTaiKhoan`)`; `primary key (`maKhachThue`)`

## 4. CanTro

Bảng `CanTro`; khóa chính: `primary key (`maCan`)`. Có 8 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maCan | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| tenCan | varchar(100) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| diaChi | varchar(255) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| moTa | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| quyDinhChung | varchar(255) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| hinhAnhTongQuanUrl | varchar(500) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThai | varchar(30) | NOT NULL, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maChuTro | varchar(36) | NOT NULL, FK, INDEX | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_CanTro_maChuTro` foreign key (`maChuTro`) references `ChuTro` (`maChuTro`)`; `primary key (`maCan`)`; `key `ix_CanTro_1` (`maChuTro`, `trangThai`)`; `constraint `ck_CanTro_1` check (`trangThai` in ('HOAT_DONG', 'NGUNG_HOAT_DONG'))`

## 5. PhongTro

Bảng `PhongTro`; khóa chính: `primary key (`maPhong`)`. Có 8 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maPhong | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soPhong | varchar(255) | NOT NULL, UNIQUE | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| dienTich | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| giaThue | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soNguoiToiDa | integer | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| noiThatMoTa | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThai | varchar(30) | NOT NULL, INDEX, CHECK | 'TRONG' | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maCan | varchar(36) | NOT NULL, FK, UNIQUE, INDEX | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_PhongTro_maCan` foreign key (`maCan`) references `CanTro` (`maCan`)`; `primary key (`maPhong`)`; `unique key `uq_PhongTro_ky1` (`maCan`, `soPhong`)`; `key `ix_PhongTro_1` (`maCan`, `trangThai`)`; `constraint `ck_PhongTro_1` check (`giaThue` >= 0)`; `constraint `ck_PhongTro_2` check (`soNguoiToiDa` >= 0)`; `constraint `ck_PhongTro_3` check (`trangThai` in ('TRONG', 'DA_GIU', 'DANG_THUE', 'DANG_XU_LY_TRA_PHONG', 'NGUNG_SU_DUNG'))`; `constraint `ck_PhongTro_4` check (`dienTich` > 0)`; `constraint `ck_PhongTro_5` check (`soNguoiToiDa` > 0)`

## 6. TaiSan

Bảng `TaiSan`; khóa chính: `primary key (`maTaiSan`)`. Có 6 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maTaiSan | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| tenTaiSan | varchar(100) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soLuong | integer | NOT NULL, CHECK | 1 | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| tinhTrang | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ghiChu | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maPhong | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_TaiSan_maPhong` foreign key (`maPhong`) references `PhongTro` (`maPhong`)`; `primary key (`maTaiSan`)`; `constraint `ck_TaiSan_1` check (`soLuong` >= 0)`

## 7. HopDong

Bảng `HopDong`; khóa chính: `primary key (`maHopDong`)`. Có 15 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maHopDong | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayBatDau | date | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayKetThuc | date | NOT NULL, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| giaThue | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| donGiaDien | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| donGiaNuoc | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| dieuKhoan | varchar(255) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThai | varchar(30) | NOT NULL, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayThanhLy | date | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| daCoBanGiayKy | boolean | NOT NULL | false | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| phiDichVu | decimal(18,2) | NOT NULL | 0 | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| goiGiaHanChoPhep | varchar(20) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maKhachThue | varchar(36) | NOT NULL, FK, INDEX | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maPhong | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maPhongDangThue | varchar(36) | NULL, UNIQUE | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_HopDong_maKhachThue` foreign key (`maKhachThue`) references `KhachThue` (`maKhachThue`)`; `constraint `fk_HopDong_maPhong` foreign key (`maPhong`) references `PhongTro` (`maPhong`)`; `primary key (`maHopDong`)`; `unique key `uq_HopDong_maPhongDangThue` (`maPhongDangThue`)`; `key `ix_HopDong_1` (`maKhachThue`, `trangThai`)`; `key `ix_HopDong_2` (`ngayKetThuc`, `trangThai`)`; `constraint `ck_HopDong_1` check (`giaThue` >= 0)`; `constraint `ck_HopDong_2` check (`donGiaDien` >= 0)`; `constraint `ck_HopDong_3` check (`donGiaNuoc` >= 0)`; `constraint `ck_HopDong_4` check (`trangThai` in ('DANG_HIEU_LUC', 'SAP_HET_HAN', 'HET_HAN', 'DA_THANH_LY'))`; `constraint `ck_HopDong_5` check (`ngayKetThuc` > `ngayBatDau`)`; `constraint `ck_HopDong_6` check ((`trangThai` = 'DA_THANH_LY' and `ngayThanhLy` is not null and `ngayThanhLy` >= `ngayBatDau`) or (`trangThai` <> 'DA_THANH_LY' and `ngayThanhLy` is null))`

## 8. TienCoc

Bảng `TienCoc`; khóa chính: `primary key (`maTienCoc`)`. Có 7 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maTienCoc | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTienCoc | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayNhanCoc | date | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThai | varchar(30) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTienDaHoan | decimal(18,2) | NOT NULL, CHECK | 0 | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTienDaKhauTru | decimal(18,2) | NOT NULL, CHECK | 0 | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maHopDong | varchar(36) | NOT NULL, UNIQUE, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `unique key `uq_TienCoc_maHopDong` (`maHopDong`)`; `constraint `fk_TienCoc_maHopDong` foreign key (`maHopDong`) references `HopDong` (`maHopDong`)`; `primary key (`maTienCoc`)`; `constraint `ck_TienCoc_1` check (`soTienCoc` >= 0)`; `constraint `ck_TienCoc_2` check (`soTienDaHoan` >= 0)`; `constraint `ck_TienCoc_3` check (`soTienDaKhauTru` >= 0)`; `constraint `ck_TienCoc_4` check (`trangThai` in ('CHUA_NHAN', 'DA_NHAN', 'DA_HOAN', 'DA_KHAU_TRU_MOT_PHAN', 'DA_KHAU_TRU_TOAN_BO'))`; `constraint `ck_TienCoc_5` check (`soTienDaHoan` + `soTienDaKhauTru` <= `soTienCoc`)`; `constraint `ck_TienCoc_6` check ((`trangThai` = 'CHUA_NHAN' and `ngayNhanCoc` is null and `soTienDaHoan` = 0 and `soTienDaKhauTru` = 0) or (`trangThai` <> 'CHUA_NHAN' and `ngayNhanCoc` is not null))`

## 9. ThanhVienPhong

Bảng `ThanhVienPhong`; khóa chính: `primary key (`maThanhVienPhong`)`. Có 13 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maThanhVienPhong | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| hoTen | varchar(100) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soDienThoai | varchar(15) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayVao | date | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayRoi | date | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThaiCuTru | varchar(50) | NOT NULL, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soGiayTo | varchar(50) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngaySinh | date | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| gioiTinh | varchar(20) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| diaChiThuongTru | varchar(255) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| quanHe | varchar(80) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maPhong | varchar(36) | NOT NULL, FK, INDEX | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maHopDong | varchar(36) | NOT NULL, FK, INDEX | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_ThanhVienPhong_maPhong` foreign key (`maPhong`) references `PhongTro` (`maPhong`)`; `constraint `fk_ThanhVienPhong_maHopDong` foreign key (`maHopDong`) references `HopDong` (`maHopDong`)`; `primary key (`maThanhVienPhong`)`; `key `ix_ThanhVienPhong_1` (`maPhong`, `trangThaiCuTru`)`; `key `ix_ThanhVienPhong_2` (`maHopDong`, `trangThaiCuTru`)`; `constraint `ck_ThanhVienPhong_1` check (`trangThaiCuTru` in ('DANG_O', 'DA_ROI'))`; `constraint `ck_ThanhVienPhong_2` check (`ngayRoi` is null or `ngayRoi` >= `ngayVao`)`; `constraint `ck_ThanhVienPhong_3` check ((`trangThaiCuTru` = 'DANG_O' and `ngayRoi` is null) or (`trangThaiCuTru` = 'DA_ROI' and `ngayRoi` is not null))`

## 10. ViPhamHopDong

Bảng `ViPhamHopDong`; khóa chính: `primary key (`maViPham`)`. Có 6 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maViPham | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| noiDung | varchar(1000) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayGhiNhan | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| dieuKhoanLienQuan | varchar(255) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| mucPhat | decimal(18,2) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maHopDong | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_ViPhamHopDong_maHopDong` foreign key (`maHopDong`) references `HopDong` (`maHopDong`)`; `primary key (`maViPham`)`; `constraint `ck_ViPhamHopDong_1` check (`mucPhat` >= 0)`

## 11. ChiSoDien

Bảng `ChiSoDien`; khóa chính: `primary key (`maChiSo`)`. Có 18 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maChiSo | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thang | integer | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nam | integer | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| loaiChiSo | varchar(30) | NOT NULL | 'DINH_KY' | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| khoaNghiepVu | varchar(100) | NOT NULL | 'DINH_KY' | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| chiSoMoi | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| anhCongToUrl | varchar(500) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| donGiaApDung | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThaiXacNhan | varchar(30) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayGhiNhan | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiGhiNhanId | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiXacNhanId | varchar(36) | NULL, FK, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayXacNhan | timestamp | NULL, CHECK | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maPhong | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| daXoa | boolean | NOT NULL | false | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDoXoa | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayXoa | timestamp | NULL | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiXoaId | varchar(36) | NULL, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_ChiSoDien_nguoiGhiNhanId` foreign key (`nguoiGhiNhanId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `fk_ChiSoDien_nguoiXacNhanId` foreign key (`nguoiXacNhanId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `fk_ChiSoDien_maPhong` foreign key (`maPhong`) references `PhongTro` (`maPhong`)`; `constraint `fk_ChiSoDien_nguoiXoaId` foreign key (`nguoiXoaId`) references `TaiKhoan` (`maTaiKhoan`)`; `primary key (`maChiSo`)`; `constraint `ck_ChiSoDien_1` check (`thang` between 1 and 12)`; `constraint `ck_ChiSoDien_2` check (`donGiaApDung` >= 0)`; `constraint `ck_ChiSoDien_3` check (`trangThaiXacNhan` in ('CHO_XAC_NHAN', 'DA_XAC_NHAN'))`; `constraint `ck_ChiSoDien_4` check (`nam` > 0)`; `constraint `ck_ChiSoDien_5` check (`chiSoMoi` >= 0)`; `constraint `ck_ChiSoDien_6` check ((`trangThaiXacNhan` = 'CHO_XAC_NHAN' and `nguoiXacNhanId` is null and `ngayXacNhan` is null) or (`trangThaiXacNhan` = 'DA_XAC_NHAN' and `nguoiXacNhanId` is not null and `ngayXacNhan` is not null))`

## 12. YeuCau

Bảng `YeuCau`; khóa chính: `primary key (`maYeuCau`)`. Có 10 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maYeuCau | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayGui | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| noiDung | varchar(1000) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThai | varchar(30) | NOT NULL, INDEX, CHECK | 'CHO_XU_LY' | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| loaiYeuCau | varchar(30) | NOT NULL, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maKhachThue | varchar(36) | NOT NULL, FK, INDEX | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDoXuLy | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayDuyet | timestamp | NULL | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayRutDuyet | timestamp | NULL | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiXuLyId | varchar(36) | NULL, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_YeuCau_maKhachThue` foreign key (`maKhachThue`) references `KhachThue` (`maKhachThue`)`; `constraint `fk_YeuCau_nguoiXuLyId` foreign key (`nguoiXuLyId`) references `TaiKhoan` (`maTaiKhoan`)`; `primary key (`maYeuCau`)`; `key `ix_YeuCau_1` (`maKhachThue`, `trangThai`, `loaiYeuCau`)`; `constraint `ck_YeuCau_1` check (`loaiYeuCau` in ('GIA_HAN', 'TRA_PHONG', 'DE_XUAT_BAN_CUNG_PHONG'))`; `constraint `ck_YeuCau_2` check (`trangThai` in ('CHO_XU_LY', 'DA_PHE_DUYET', 'TU_CHOI', 'DA_RUT'))`

## 13. ThanhToan

Bảng `ThanhToan`; khóa chính: `primary key (`maThanhToan`)`. Có 22 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maThanhToan | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thang | integer | NOT NULL, UNIQUE, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nam | integer | NOT NULL, UNIQUE, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| tongPhaiTra | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| tongDaThanhToan | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTienConNo | decimal(18,2) | NOT NULL, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThai | varchar(30) | NOT NULL, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maHopDong | varchar(36) | NOT NULL, FK, UNIQUE | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| loaiThanhToan | varchar(30) | NOT NULL, UNIQUE, INDEX | 'DINH_KY' | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maBienBanTraPhong | varchar(36) | NULL, UNIQUE | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayLap | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| daGui | boolean | NOT NULL, INDEX, CHECK | false | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayGui | timestamp | NULL, CHECK | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiGuiId | varchar(36) | NULL, INDEX, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soLanGui | integer | NOT NULL, CHECK | 0 | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| daNhacHan | boolean | NOT NULL, INDEX, CHECK | false | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayNhacHan | timestamp | NULL, CHECK | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| quaHan | boolean | NOT NULL, INDEX, CHECK | false | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayQuaHan | timestamp | NULL, CHECK | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| daChotCongNo | boolean | NOT NULL, INDEX, CHECK | false | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayChotCongNo | timestamp | NULL, CHECK | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTienChotCongNo | decimal(18,2) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_ThanhToan_maHopDong` foreign key (`maHopDong`) references `HopDong` (`maHopDong`)`; `primary key (`maThanhToan`)`; `unique key `uq_ThanhToan_ky_loai` (`maHopDong`, `thang`, `nam`, `loaiThanhToan`)`; `unique key `uq_ThanhToan_maBienBanTraPhong` (`maBienBanTraPhong`)`; `key `ix_ThanhToan_1` (`trangThai`, `nam`, `thang`)`; `key `ix_ThanhToan_tac_vu` (`loaiThanhToan`, `nam`, `thang`, `soTienConNo`, `daGui`, `daNhacHan`, `quaHan`, `daChotCongNo`)`; `key `ix_ThanhToan_nguoiGuiId` (`nguoiGuiId`)`; `constraint `fk_ThanhToan_nguoiGuiId` foreign key (`nguoiGuiId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `ck_ThanhToan_017_lan_gui` check (`soLanGui` >= 0)`; `constraint `ck_ThanhToan_1` check (`thang` between 1 and 12)`; `constraint `ck_ThanhToan_2` check (`soTienConNo` >= 0)`; `constraint `ck_ThanhToan_3` check (`trangThai` in ('CHUA_THANH_TOAN', 'THANH_TOAN_MOT_PHAN', 'DA_THANH_TOAN'))`; `constraint `ck_ThanhToan_4` check (`nam` > 0)`; `constraint `ck_ThanhToan_5` check (`tongPhaiTra` >= 0)`; `constraint `ck_ThanhToan_6` check (`tongDaThanhToan` >= 0)`; `constraint `ck_ThanhToan_7` check (`tongDaThanhToan` <= `tongPhaiTra`)`; `constraint `ck_ThanhToan_8` check (`soTienConNo` = `tongPhaiTra` - `tongDaThanhToan`)`; `constraint `ck_ThanhToan_9` check ((`tongDaThanhToan` = `tongPhaiTra` and `trangThai` = 'DA_THANH_TOAN') or (`tongPhaiTra` > 0 and `tongDaThanhToan` = 0 and `trangThai` = 'CHUA_THANH_TOAN') or (`tongDaThanhToan` > 0 and `tongDaThanhToan` < `tongPhaiTra` and `trangThai` = 'THANH_TOAN_MOT_PHAN'))`; `constraint `ck_ThanhToan_013_gui` check ((`daGui`=false and `ngayGui` is null) or (`daGui`=true and `ngayGui` is not null))`; `constraint `ck_ThanhToan_013_nhac` check ((`daNhacHan`=false and `ngayNhacHan` is null) or (`daNhacHan`=true and `ngayNhacHan` is not null))`; `constraint `ck_ThanhToan_013_qua_han` check ((`quaHan`=false and `ngayQuaHan` is null) or (`quaHan`=true and `ngayQuaHan` is not null))`; `constraint `ck_ThanhToan_013_chot_no` check ((`daChotCongNo`=false and `ngayChotCongNo` is null and `soTienChotCongNo` is null) or (`daChotCongNo`=true and `ngayChotCongNo` is not null and `soTienChotCongNo` is not null and `soTienChotCongNo` >= 0))`

## 14. SuCo

Bảng `SuCo`; khóa chính: `primary key (`maSuCo`)`. Có 22 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maSuCo | varchar(36) | NOT NULL, FK, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| loaiSuCo | varchar(50) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| mucDoUuTien | varchar(255) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| moTa | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| hinhAnhUrl | varchar(500) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThai | varchar(30) | NOT NULL, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayGui | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayChinhSua | timestamp | NULL | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayTiepNhan | timestamp | NULL | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ketQuaXuLy | varchar(1000) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thietBiThayThe | varchar(255) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| chiPhiSuaChua | decimal(18,2) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| doiTuongChiuPhi | varchar(255) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayHoanTat | timestamp | NULL, CHECK | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| daXoa | boolean | NOT NULL, INDEX, CHECK | false | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDoXoa | varchar(1000) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayXoa | timestamp | NULL, CHECK | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiTiepNhanId | varchar(36) | NULL, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiXoaId | varchar(36) | NULL, FK, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maNguoiGui | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maPhong | varchar(36) | NOT NULL, FK, INDEX | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maSuCoTruoc | varchar(36) | NULL, FK, INDEX | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_SuCo_nguoiTiepNhanId` foreign key (`nguoiTiepNhanId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `fk_SuCo_nguoiXoaId` foreign key (`nguoiXoaId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `fk_SuCo_maNguoiGui` foreign key (`maNguoiGui`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `fk_SuCo_maPhong` foreign key (`maPhong`) references `PhongTro` (`maPhong`)`; `constraint `fk_SuCo_maSuCoTruoc` foreign key (`maSuCoTruoc`) references `SuCo` (`maSuCo`)`; `primary key (`maSuCo`)`; `key `ix_SuCo_1` (`maPhong`, `daXoa`, `trangThai`)`; `key `ix_SuCo_maSuCoTruoc` (`maSuCoTruoc`)`; `constraint `ck_SuCo_1` check (`trangThai` in ('CHO_TIEP_NHAN','DANG_XU_LY','DA_XU_LY','DA_HUY'))`; `constraint `ck_SuCo_2` check (`chiPhiSuaChua` is null or `chiPhiSuaChua` >= 0)`; `constraint `ck_SuCo_3` check (`doiTuongChiuPhi` is null or `doiTuongChiuPhi` in ('CHU_TRO','KHACH_THUE'))`; `constraint `ck_SuCo_4` check (`trangThai` <> 'DA_XU_LY' or (`ketQuaXuLy` is not null and `chiPhiSuaChua` is not null and `doiTuongChiuPhi` is not null and `ngayHoanTat` is not null))`; `constraint `ck_SuCo_5` check (`daXoa` = false or (`trangThai` = 'CHO_TIEP_NHAN' and `lyDoXoa` is not null and `ngayXoa` is not null and `nguoiXoaId` is not null))`

## 15. YeuCauGiaHan

Bảng `YeuCauGiaHan`; khóa chính: `primary key (`maYeuCau`)`. Có 4 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| ngayKetThucDeXuat | date | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| goiGiaHanThang | tinyint | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maYeuCau | varchar(36) | NOT NULL, FK, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maHopDong | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `ck_YeuCauGiaHan_goiGiaHanThang` check (`goiGiaHanThang` is null or `goiGiaHanThang` in (6,12))`; `constraint `fk_YeuCauGiaHan_maYeuCau` foreign key (`maYeuCau`) references `YeuCau` (`maYeuCau`)`; `constraint `fk_YeuCauGiaHan_maHopDong` foreign key (`maHopDong`) references `HopDong` (`maHopDong`)`; `primary key (`maYeuCau`)`

## 16. YeuCauTraPhong

Bảng `YeuCauTraPhong`; khóa chính: `primary key (`maYeuCau`)`. Có 5 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maYeuCau | varchar(36) | NOT NULL, FK, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maHopDong | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayTraDuKien | date | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayTraDaDuyet | date | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDoTraSom | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_YeuCauTraPhong_maYeuCau` foreign key (`maYeuCau`) references `YeuCau` (`maYeuCau`)`; `constraint `fk_YeuCauTraPhong_maHopDong` foreign key (`maHopDong`) references `HopDong` (`maHopDong`)`; `primary key (`maYeuCau`)`

## 17. DeXuatBanCungPhong

Bảng `DeXuatBanCungPhong`; khóa chính: `primary key (`maYeuCau`)`. Có 14 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| hoTenNguoiDeXuat | varchar(255) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soDienThoaiNguoiDeXuat | varchar(15) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| noiDungBoSung | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soGiayTo | varchar(50) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngaySinh | date | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| gioiTinh | varchar(20) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| diaChiThuongTru | varchar(255) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| quanHe | varchar(80) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayBatDauO | date | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDoTuChoi | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiXuLyId | varchar(36) | NULL, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayXuLy | timestamp | NULL | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maYeuCau | varchar(36) | NOT NULL, FK, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maPhong | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_DeXuatBanCungPhong_nguoiXuLyId` foreign key (`nguoiXuLyId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `fk_DeXuatBanCungPhong_maYeuCau` foreign key (`maYeuCau`) references `YeuCau` (`maYeuCau`)`; `constraint `fk_DeXuatBanCungPhong_maPhong` foreign key (`maPhong`) references `PhongTro` (`maPhong`)`; `primary key (`maYeuCau`)`

## 18. GiaoDichThanhToan

Bảng `GiaoDichThanhToan`; khóa chính: `primary key (`maGiaoDich`)`. Có 11 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maGiaoDich | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTien | decimal(18,2) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thoiDiemGhiNhan | timestamp | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| minhChungUrl | varchar(500) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThaiXacNhan | varchar(30) | NOT NULL, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thoiDiemXacNhan | timestamp | NULL, CHECK | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDoHuy | varchar(1000) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayHuy | timestamp | NULL, CHECK | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiHuyId | varchar(36) | NULL, FK, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maThanhToan | varchar(36) | NOT NULL, FK, INDEX | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguonThanhToan | varchar(30) | NOT NULL | 'THU_TIEN' | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_GiaoDichThanhToan_nguoiHuyId` foreign key (`nguoiHuyId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `fk_GiaoDichThanhToan_maThanhToan` foreign key (`maThanhToan`) references `ThanhToan` (`maThanhToan`)`; `primary key (`maGiaoDich`)`; `key `ix_GiaoDichThanhToan_1` (`maThanhToan`, `trangThaiXacNhan`)`; `constraint `ck_GiaoDichThanhToan_1` check (`soTien` >= 0)`; `constraint `ck_GiaoDichThanhToan_2` check (`trangThaiXacNhan` in ('CHO_XAC_NHAN', 'DA_XAC_NHAN', 'TU_CHOI', 'DA_HUY'))`; `constraint `ck_GiaoDichThanhToan_3` check (`trangThaiXacNhan` not in ('DA_XAC_NHAN','DA_HUY') or (`soTien` is not null and `soTien` > 0 and `thoiDiemXacNhan` is not null))`; `constraint `ck_GiaoDichThanhToan_4` check (`trangThaiXacNhan` <> 'DA_HUY' or (`lyDoHuy` is not null and `ngayHuy` is not null and `nguoiHuyId` is not null))`

## 19. KhoanDieuChinh

Bảng `KhoanDieuChinh`; khóa chính: `primary key (`maKhoanDieuChinh`)`. Có 16 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maKhoanDieuChinh | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maHopDong | varchar(36) | NOT NULL, FK, INDEX | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| loaiKhoan | varchar(30) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| tenLyDo | varchar(255) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTien | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| cheDo | varchar(20) | NOT NULL, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thangApDung | integer | NULL, INDEX, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| namApDung | integer | NULL, INDEX, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayBatDau | date | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThai | varchar(20) | NOT NULL, INDEX, CHECK | 'DANG_AP_DUNG' | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayTao | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayCapNhat | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayTat | timestamp | NULL, CHECK | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDoTat | varchar(1000) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiTaoId | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiCapNhatId | varchar(36) | NULL, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_KhoanDieuChinh_hopDong` foreign key (`maHopDong`) references `HopDong` (`maHopDong`)`; `constraint `fk_KhoanDieuChinh_nguoiTao` foreign key (`nguoiTaoId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `fk_KhoanDieuChinh_nguoiCapNhat` foreign key (`nguoiCapNhatId`) references `TaiKhoan` (`maTaiKhoan`)`; `primary key (`maKhoanDieuChinh`)`; `key `ix_KhoanDieuChinh_ap_dung` (`maHopDong`, `trangThai`, `cheDo`, `namApDung`, `thangApDung`)`; `constraint `ck_KhoanDieuChinh_1` check (`loaiKhoan` in ('PHI_PHAT_SINH','GIAM_TRU'))`; `constraint `ck_KhoanDieuChinh_2` check (`soTien` > 0)`; `constraint `ck_KhoanDieuChinh_3` check (`cheDo` in ('CO_DINH','THEO_KY'))`; `constraint `ck_KhoanDieuChinh_4` check ((`cheDo`='THEO_KY' and `thangApDung` between 1 and 12 and `namApDung` > 0 and `ngayBatDau` is null) or (`cheDo`='CO_DINH' and `thangApDung` is null and `namApDung` is null and `ngayBatDau` is not null))`; `constraint `ck_KhoanDieuChinh_5` check (`trangThai` in ('DANG_AP_DUNG','DA_TAT'))`; `constraint `ck_KhoanDieuChinh_6` check ((`trangThai`='DANG_AP_DUNG' and `ngayTat` is null and `lyDoTat` is null) or (`trangThai`='DA_TAT' and `ngayTat` is not null and `lyDoTat` is not null))`

## 20. ChiTietThanhToan

Bảng `ChiTietThanhToan`; khóa chính: `primary key (`maChiTiet`)`. Có 9 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maChiTiet | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| loaiKhoan | varchar(30) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTien | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| dienGiai | varchar(255) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maThanhToan | varchar(36) | NOT NULL, FK, INDEX, UNIQUE | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maSuCo | varchar(36) | NULL, UNIQUE, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maKhoanDieuChinh | varchar(36) | NULL, FK, UNIQUE | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiThucHienId | varchar(36) | NULL, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thoiDiemTao | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_ChiTietThanhToan_maThanhToan` foreign key (`maThanhToan`) references `ThanhToan` (`maThanhToan`)`; `unique key `uq_ChiTietThanhToan_maSuCo` (`maSuCo`)`; `constraint `fk_ChiTietThanhToan_maSuCo` foreign key (`maSuCo`) references `SuCo` (`maSuCo`)`; `constraint `fk_ChiTietThanhToan_khoanDieuChinh` foreign key (`maKhoanDieuChinh`) references `KhoanDieuChinh` (`maKhoanDieuChinh`)`; `constraint `fk_ChiTietThanhToan_nguoiThucHien` foreign key (`nguoiThucHienId`) references `TaiKhoan` (`maTaiKhoan`)`; `primary key (`maChiTiet`)`; `key `ix_ChiTietThanhToan_maThanhToan` (`maThanhToan`)`; `unique key `uq_ChiTietThanhToan_dieu_chinh` (`maThanhToan`, `maKhoanDieuChinh`)`; `constraint `ck_ChiTietThanhToan_013` check ((`loaiKhoan` in ('GIAM_TRU','DIEU_CHINH_GIAM') and `soTien` < 0) or (`loaiKhoan` in ('TIEN_PHONG','TIEN_DIEN','TIEN_NUOC','PHI_DICH_VU','PHI_PHAT_SINH','DIEU_CHINH_TANG','NO_SAU_THANH_LY','SUA_CHUA') and `soTien` >= 0))`

## 21. KhoanChi

Bảng `KhoanChi`; khóa chính: `primary key (`maKhoanChi`)`. Có 12 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maKhoanChi | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| loaiKhoanChi | varchar(50) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTien | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayPhatSinh | date | NOT NULL, INDEX | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| phamVi | varchar(30) | NOT NULL, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ghiChu | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThai | varchar(30) | NOT NULL | 'HIEU_LUC' | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDoHuy | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayHuy | timestamp | NULL | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiHuyId | varchar(36) | NULL, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maCan | varchar(36) | NULL, FK, INDEX, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maSuCo | varchar(36) | NULL, UNIQUE, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_KhoanChi_nguoiHuyId` foreign key (`nguoiHuyId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `fk_KhoanChi_maCan` foreign key (`maCan`) references `CanTro` (`maCan`)`; `unique key `uq_KhoanChi_maSuCo` (`maSuCo`)`; `constraint `fk_KhoanChi_maSuCo` foreign key (`maSuCo`) references `SuCo` (`maSuCo`)`; `primary key (`maKhoanChi`)`; `key `ix_KhoanChi_1` (`maCan`, `ngayPhatSinh`)`; `key `ix_KhoanChi_2` (`phamVi`, `ngayPhatSinh`)`; `constraint `ck_KhoanChi_1` check (`soTien` >= 0)`; `constraint `ck_KhoanChi_2` check (`phamVi` in ('CAN_TRO', 'TOAN_CHUOI'))`; `constraint `ck_KhoanChi_3` check ((`phamVi` = 'CAN_TRO' and `maCan` is not null) or (`phamVi` = 'TOAN_CHUOI' and `maCan` is null))`

## 22. ThongBao

Bảng `ThongBao`; khóa chính: `primary key (`maThongBao`)`. Có 9 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maThongBao | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| loaiThongBao | varchar(50) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| noiDung | varchar(1000) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thoiDiemTao | timestamp | NOT NULL, INDEX | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| daDoc | boolean | NOT NULL, INDEX | false | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| daAn | boolean | NOT NULL | false | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maSuCo | varchar(36) | NULL, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maTaiKhoan | varchar(36) | NOT NULL, FK, INDEX, UNIQUE | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| khoaSuKien | varchar(150) | NULL, UNIQUE | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_ThongBao_maSuCo` foreign key (`maSuCo`) references `SuCo` (`maSuCo`)`; `constraint `fk_ThongBao_maTaiKhoan` foreign key (`maTaiKhoan`) references `TaiKhoan` (`maTaiKhoan`)`; `primary key (`maThongBao`)`; `key `ix_ThongBao_1` (`maTaiKhoan`, `daDoc`, `thoiDiemTao`)`; `unique key `uq_ThongBao_maTaiKhoan_khoaSuKien` (`maTaiKhoan`, `khoaSuKien`)`

## 23. SuCoTaiSan

Bảng `SuCoTaiSan`; khóa chính: `primary key (`maSuCo`, `maTaiSan`)`. Có 2 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maSuCo | varchar(36) | NOT NULL, FK, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maTaiSan | varchar(36) | NOT NULL, FK, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_SuCoTaiSan_maSuCo` foreign key (`maSuCo`) references `SuCo` (`maSuCo`)`; `constraint `fk_SuCoTaiSan_maTaiSan` foreign key (`maTaiSan`) references `TaiSan` (`maTaiSan`)`; `primary key (`maSuCo`, `maTaiSan`)`

## 24. BienBanTraPhong

Bảng `BienBanTraPhong`; khóa chính: `primary key (`maBienBan`)`. Có 17 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maBienBan | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayKiemTra | date | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| tinhTrangPhong | varchar(1000) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ghiChu | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| tongKhoanKhauTru | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTienCocDuocHoan | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maHopDong | varchar(36) | NOT NULL, UNIQUE, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maYeuCauTraPhong | varchar(36) | NULL, UNIQUE, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiLapId | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| laDuLieuLegacy | boolean | NOT NULL | false | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayQuyetToan | date | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| tienCocBanDau | decimal(18,2) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| tienPhongTraTruocDuocHoan | decimal(18,2) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| giaTriQuyetToanRong | decimal(18,2) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTienNoSauThanhLy | decimal(18,2) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| congThucQuyetToan | varchar(255) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| snapshotJson | json | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `unique key `uq_BienBanTraPhong_maHopDong` (`maHopDong`)`; `constraint `fk_BienBanTraPhong_maHopDong` foreign key (`maHopDong`) references `HopDong` (`maHopDong`)`; `unique key `uq_BienBanTraPhong_maYeuCauTraPhong` (`maYeuCauTraPhong`)`; `constraint `fk_BienBanTraPhong_maYeuCauTraPhong` foreign key (`maYeuCauTraPhong`) references `YeuCauTraPhong` (`maYeuCau`)`; `constraint `fk_BienBanTraPhong_nguoiLapId` foreign key (`nguoiLapId`) references `TaiKhoan` (`maTaiKhoan`)`; `primary key (`maBienBan`)`; `constraint `ck_BienBanTraPhong_1` check (`soTienCocDuocHoan` >= 0)`; `constraint `ck_BienBanTraPhong_2` check (`tongKhoanKhauTru` >= 0)`

## 25. KhoanThu

Bảng `KhoanThu`; khóa chính: `primary key (`maKhoanThu`)`. Có 13 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maKhoanThu | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| loaiKhoanThu | varchar(50) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTien | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayGhiNhan | date | NOT NULL, INDEX | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ghiChu | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThaiGhiNhan | varchar(50) | NOT NULL, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDoHuy | varchar(1000) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayHuy | timestamp | NULL, CHECK | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maGiaoDichThanhToan | varchar(36) | NULL, UNIQUE, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| doanhThuGop | decimal(18,2) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| giamTruPhanBo | decimal(18,2) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguonSnapshot | varchar(20) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maCan | varchar(36) | NOT NULL, FK, INDEX | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `unique key `uq_KhoanThu_maGiaoDichThanhToan` (`maGiaoDichThanhToan`)`; `constraint `fk_KhoanThu_maGiaoDichThanhToan` foreign key (`maGiaoDichThanhToan`) references `GiaoDichThanhToan` (`maGiaoDich`)`; `constraint `fk_KhoanThu_maCan` foreign key (`maCan`) references `CanTro` (`maCan`)`; `primary key (`maKhoanThu`)`; `key `ix_KhoanThu_1` (`maCan`, `ngayGhiNhan`, `trangThaiGhiNhan`)`; `constraint `ck_KhoanThu_1` check (`soTien` >= 0)`; `constraint `ck_KhoanThu_2` check (`trangThaiGhiNhan` in ('HIEU_LUC', 'DA_HUY'))`; `constraint `ck_KhoanThu_3` check (`trangThaiGhiNhan` <> 'DA_HUY' or (`lyDoHuy` is not null and `ngayHuy` is not null))`; `constraint `ck_KhoanThu_015_nguon` check (`nguonSnapshot` is null or `nguonSnapshot` in ('GHI_NHAN','SUY_DIEN'))`; `constraint `ck_KhoanThu_015_snapshot` check ((`nguonSnapshot` is null and `doanhThuGop` is null and `giamTruPhanBo` is null) or (`nguonSnapshot` is not null and `doanhThuGop` is not null and `giamTruPhanBo` is not null and `doanhThuGop` >= 0 and `giamTruPhanBo` >= 0 and (`nguonSnapshot` <> 'GHI_NHAN' or `doanhThuGop` - `giamTruPhanBo` = `soTien`)))`

## 26. KhoanKhauTru

Bảng `KhoanKhauTru`; khóa chính: `primary key (`maKhauTru`)`. Có 10 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maKhauTru | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| loaiKhauTru | varchar(50) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDo | varchar(1000) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTien | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ghiChu | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maBienBanTraPhong | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maTaiSan | varchar(36) | NULL, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soLuongTaiSan | integer | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maViPham | varchar(36) | NULL, UNIQUE, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maChiPhiSuCo | varchar(36) | NULL, UNIQUE | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_KhoanKhauTru_maBienBanTraPhong` foreign key (`maBienBanTraPhong`) references `BienBanTraPhong` (`maBienBan`)`; `constraint `fk_KhoanKhauTru_maTaiSan` foreign key (`maTaiSan`) references `TaiSan` (`maTaiSan`)`; `unique key `uq_KhoanKhauTru_maViPham` (`maViPham`)`; `constraint `fk_KhoanKhauTru_maViPham` foreign key (`maViPham`) references `ViPhamHopDong` (`maViPham`)`; `unique key `uq_KhoanKhauTru_maChiPhiSuCo` (`maChiPhiSuCo`)`; `primary key (`maKhauTru`)`; `constraint `ck_KhoanKhauTru_1` check (`soTien` >= 0)`

## 27. GiaoDichHoanCoc

Bảng `GiaoDichHoanCoc`; khóa chính: `primary key (`maGiaoDichHoanCoc`)`. Có 8 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maGiaoDichHoanCoc | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maBienBanTraPhong | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maTienCoc | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayHoan | date | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTien | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiGhiNhanId | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| khoaChongTrung | varchar(100) | NOT NULL, UNIQUE | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thoiDiemTao | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_GiaoDichHoanCoc_bienBan` foreign key (`maBienBanTraPhong`) references `BienBanTraPhong` (`maBienBan`)`; `constraint `fk_GiaoDichHoanCoc_tienCoc` foreign key (`maTienCoc`) references `TienCoc` (`maTienCoc`)`; `constraint `fk_GiaoDichHoanCoc_nguoiGhiNhan` foreign key (`nguoiGhiNhanId`) references `TaiKhoan` (`maTaiKhoan`)`; `primary key (`maGiaoDichHoanCoc`)`; `unique key `uq_GiaoDichHoanCoc_khoaChongTrung` (`khoaChongTrung`)`; `constraint `ck_GiaoDichHoanCoc_1` check (`soTien` > 0)`

## 28. LichSuGiaHanHopDong

Bảng `LichSuGiaHanHopDong`; khóa chính: `primary key (`maLichSu`)`. Có 7 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maLichSu | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maHopDong | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayKetThucCu | date | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayKetThucMoi | date | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soThang | integer | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiDuyetId | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thoiDiemDuyet | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `primary key (`maLichSu`)`; `constraint `fk_LichSuGiaHanHopDong_hopDong` foreign key (`maHopDong`) references `HopDong` (`maHopDong`)`; `constraint `fk_LichSuGiaHanHopDong_nguoiDuyet` foreign key (`nguoiDuyetId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `ck_LichSuGiaHanHopDong_1` check (`soThang` in (6, 12))`

## 29. LichSuSuaHopDong

Bảng `LichSuSuaHopDong`; khóa chính: `primary key (`maLichSu`)`. Có 7 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maLichSu | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maHopDong | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| truocJson | json | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| sauJson | json | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDo | varchar(1000) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiSuaId | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thoiDiemSua | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `primary key (`maLichSu`)`; `constraint `fk_LichSuSuaHopDong_hopDong` foreign key (`maHopDong`) references `HopDong` (`maHopDong`)`; `constraint `fk_LichSuSuaHopDong_nguoiSua` foreign key (`nguoiSuaId`) references `TaiKhoan` (`maTaiKhoan`)`

## 30. LichSuChuyenPhong

Bảng `LichSuChuyenPhong`; khóa chính: `primary key (`maLichSu`)`. Có 11 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maLichSu | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maHopDong | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maPhongCu | varchar(36) | NOT NULL, FK, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maPhongMoi | varchar(36) | NOT NULL, FK, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayChuyen | date | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| giaThueCu | decimal(18,2) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| giaThueMoi | decimal(18,2) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| chiSoDienCuoiPhongCu | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| chiSoDienDauPhongMoi | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiThucHienId | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thoiDiemTao | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `primary key (`maLichSu`)`; `constraint `fk_LichSuChuyenPhong_hopDong` foreign key (`maHopDong`) references `HopDong` (`maHopDong`)`; `constraint `fk_LichSuChuyenPhong_phongCu` foreign key (`maPhongCu`) references `PhongTro` (`maPhong`)`; `constraint `fk_LichSuChuyenPhong_phongMoi` foreign key (`maPhongMoi`) references `PhongTro` (`maPhong`)`; `constraint `fk_LichSuChuyenPhong_nguoiThucHien` foreign key (`nguoiThucHienId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `ck_LichSuChuyenPhong_1` check (`maPhongCu` <> `maPhongMoi`)`; `constraint `ck_LichSuChuyenPhong_2` check (`chiSoDienCuoiPhongCu` >= 0 and `chiSoDienDauPhongMoi` >= 0)`

## 31. ThayDongHoDien

Bảng `ThayDongHoDien`; khóa chính: `primary key (`maThayDongHo`)`. Có 13 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maThayDongHo | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maPhong | varchar(36) | NOT NULL, UNIQUE, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nam | integer | NOT NULL, UNIQUE, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thang | integer | NOT NULL, UNIQUE, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayThay | date | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| chiSoCuoiCu | decimal(18,2) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| sanLuongCuUocTinh | decimal(18,2) | NULL, CHECK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| chiSoDauMoi | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDo | varchar(1000) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| anhDongHoCuUrl | varchar(500) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| anhDongHoMoiUrl | varchar(500) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiTaoId | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thoiDiemTao | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `primary key (`maThayDongHo`)`; `unique key `uq_ThayDongHoDien_phong_ky` (`maPhong`, `nam`, `thang`)`; `constraint `fk_ThayDongHoDien_maPhong` foreign key (`maPhong`) references `PhongTro` (`maPhong`)`; `constraint `fk_ThayDongHoDien_nguoiTaoId` foreign key (`nguoiTaoId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `ck_ThayDongHoDien_period` check (`nam` > 0 and `thang` between 1 and 12)`; `constraint `ck_ThayDongHoDien_values` check (`chiSoDauMoi` >= 0 and (`chiSoCuoiCu` is null or `chiSoCuoiCu` >= 0) and (`sanLuongCuUocTinh` is null or `sanLuongCuUocTinh` >= 0))`; `constraint `ck_ThayDongHoDien_source` check ((`chiSoCuoiCu` is not null and `sanLuongCuUocTinh` is null) or (`chiSoCuoiCu` is null and `sanLuongCuUocTinh` is not null))`

## 32. LichSuChinhSuaChiSoDien

Bảng `LichSuChinhSuaChiSoDien`; khóa chính: `primary key (`maLichSu`)`. Có 7 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maLichSu | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| chiSoCu | decimal(18,2) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| chiSoMoi | decimal(18,2) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDo | varchar(1000) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thoiDiemSua | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiSuaId | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maChiSo | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_LichSuChinhSuaChiSoDien_nguoiSuaId` foreign key (`nguoiSuaId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `fk_LichSuChinhSuaChiSoDien_maChiSo` foreign key (`maChiSo`) references `ChiSoDien` (`maChiSo`)`; `primary key (`maLichSu`)`

## 33. ChiPhiSuCoKhachThue

Bảng `ChiPhiSuCoKhachThue`; khóa chính: `primary key (`maChiPhiSuCo`)`. Có 8 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maChiPhiSuCo | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maSuCo | varchar(36) | NOT NULL, UNIQUE, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maHopDong | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTien | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| canCuTrachNhiem | varchar(1000) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThai | varchar(30) | NOT NULL, CHECK | 'CHO_KHAU_TRU' | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayGhiNhan | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayKhauTru | timestamp | NULL | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `unique key `uq_ChiPhiSuCoKhachThue_maSuCo` (`maSuCo`)`; `constraint `fk_ChiPhiSuCoKhachThue_maSuCo` foreign key (`maSuCo`) references `SuCo` (`maSuCo`)`; `constraint `fk_ChiPhiSuCoKhachThue_maHopDong` foreign key (`maHopDong`) references `HopDong` (`maHopDong`)`; `primary key (`maChiPhiSuCo`)`; `constraint `ck_ChiPhiSuCoKhachThue_1` check (`soTien` >= 0)`; `constraint `ck_ChiPhiSuCoKhachThue_2` check (`trangThai` in ('CHO_KHAU_TRU', 'DA_KHAU_TRU', 'DA_HUY'))`

## 34. audit_log

Bảng `audit_log`; khóa chính: `primary key (`id`)`. Có 10 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| id | bigint | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| actor_id | varchar(36) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| action | varchar(100) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| entity_type | varchar(100) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| entity_id | varchar(100) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| before_json | json | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| after_json | json | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| reason | text | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| correlation_id | varchar(100) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| created_at | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `primary key (`id`)`

## 35. DatGiuPhong

Bảng `DatGiuPhong`; khóa chính: `primary key (`maDatGiu`)`. Có 14 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maDatGiu | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| hoTenNguoiGiu | varchar(100) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soDienThoai | varchar(15) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTienGiu | decimal(18,2) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayNhan | date | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| hanGiu | date | NOT NULL, INDEX, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| dieuKien | varchar(1000) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ghiChu | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThai | varchar(30) | NOT NULL, INDEX, CHECK | 'DANG_GIU' | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soTienHoan | decimal(18,2) | NOT NULL, CHECK | 0 | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDoHuy | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayHuy | timestamp | NULL | null | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiThucHienId | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maPhong | varchar(36) | NOT NULL, FK, INDEX | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_DatGiuPhong_nguoiThucHienId` foreign key (`nguoiThucHienId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `fk_DatGiuPhong_maPhong` foreign key (`maPhong`) references `PhongTro` (`maPhong`)`; `primary key (`maDatGiu`)`; `key `ix_DatGiuPhong_1` (`maPhong`, `trangThai`, `hanGiu`)`; `constraint `ck_DatGiuPhong_1` check (`soTienGiu` >= 0 and `soTienHoan` >= 0 and `soTienHoan` <= `soTienGiu`)`; `constraint `ck_DatGiuPhong_2` check (`hanGiu` > `ngayNhan`)`; `constraint `ck_DatGiuPhong_3` check (`trangThai` in ('DANG_GIU', 'DA_HUY', 'DA_CHUYEN_THANH_HOP_DONG'))`

## 36. LichSuGiaHanGiuPhong

Bảng `LichSuGiaHanGiuPhong`; khóa chính: `primary key (`maLichSu`)`. Có 7 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maLichSu | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| hanCu | date | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| hanMoi | date | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| lyDo | varchar(1000) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thoiDiemTao | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiThucHienId | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maDatGiu | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_LichSuGiaHanGiuPhong_nguoiThucHienId` foreign key (`nguoiThucHienId`) references `TaiKhoan` (`maTaiKhoan`)`; `constraint `fk_LichSuGiaHanGiuPhong_maDatGiu` foreign key (`maDatGiu`) references `DatGiuPhong` (`maDatGiu`)`; `primary key (`maLichSu`)`; `constraint `ck_LichSuGiaHanGiuPhong_1` check (`hanMoi` > `hanCu`)`

## 37. CauHinhHeThong

Bảng `CauHinhHeThong`; khóa chính: `primary key (`maCauHinh`)`. Có 6 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maCauHinh | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| khoa | varchar(100) | NOT NULL, UNIQUE | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| giaTri | json | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| moTa | varchar(500) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ngayCapNhat | timestamp | NOT NULL | current_timestamp | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| nguoiCapNhatId | varchar(36) | NOT NULL, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `constraint `fk_CauHinhHeThong_nguoiCapNhatId` foreign key (`nguoiCapNhatId`) references `TaiKhoan` (`maTaiKhoan`)`; `primary key (`maCauHinh`)`; `unique key `uq_CauHinhHeThong_khoa` (`khoa`)`

## 38. DanhMucSuCo

Bảng `DanhMucSuCo`; khóa chính: `primary key (`maDanhMuc`)`. Có 5 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maDanhMuc | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ma | varchar(50) | NOT NULL, UNIQUE | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ten | varchar(100) | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| dangHoatDong | boolean | NOT NULL | true | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thuTu | integer | NOT NULL | 0 | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `primary key (`maDanhMuc`)`; `unique key `uq_DanhMucSuCo_ma` (`ma`)`

## 39. NhatKyLapPhieu

Bảng `NhatKyLapPhieu`; khóa chính: `primary key (`maLanChay`)`. Có 10 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maLanChay | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ky | char(7) | NOT NULL, UNIQUE | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| thoiDiemHen | datetime | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| batDau | datetime | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ketThuc | datetime | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| trangThai | varchar(20) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soPhieuLap | integer | NOT NULL, CHECK | 0 | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soPhongBoQua | integer | NOT NULL, CHECK | 0 | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| soPhongLoi | integer | NOT NULL, CHECK | 0 | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| phamViJson | json | NOT NULL | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `primary key (`maLanChay`)`; `unique key `uq_NhatKyLapPhieu_ky` (`ky`)`; `constraint `ck_NhatKyLapPhieu_trangThai` check (`trangThai` in ('DANG_CHAY','HOAN_TAT','LOI'))`; `constraint `ck_NhatKyLapPhieu_soLuong` check (`soPhieuLap` >= 0 and `soPhongBoQua` >= 0 and `soPhongLoi` >= 0)`

## 40. ChiTietNhatKyLapPhieu

Bảng `ChiTietNhatKyLapPhieu`; khóa chính: `primary key (`maChiTiet`)`. Có 7 cột. Mục đích nghiệp vụ cần đối chiếu với quan hệ và giao diện tương ứng.

| Tên cột | Kiểu SQL | Ràng buộc trực tiếp | Default SQL | NULL | Ý nghĩa |
| --- | --- | --- | --- | --- | --- |
| maChiTiet | varchar(36) | NOT NULL, PK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maLanChay | varchar(36) | NOT NULL, UNIQUE, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maPhong | varchar(36) | NOT NULL, UNIQUE, INDEX, FK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maHopDong | varchar(36) | NULL, INDEX, FK | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| ketQua | varchar(20) | NOT NULL, CHECK | — | Không | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| maLyDo | varchar(60) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |
| dienGiai | varchar(255) | NULL | — | Có | [CẦN ĐIỀN: diễn giải nghiệp vụ] |

Ràng buộc cấp bảng: `primary key (`maChiTiet`)`; `unique key `uq_ChiTietNhatKyLapPhieu_lan_phong` (`maLanChay`,`maPhong`)`; `key `ix_ChiTietNhatKyLapPhieu_phong` (`maPhong`)`; `key `ix_ChiTietNhatKyLapPhieu_hopDong` (`maHopDong`)`; `constraint `fk_ChiTietNhatKyLapPhieu_lan` foreign key (`maLanChay`) references `NhatKyLapPhieu` (`maLanChay`)`; `constraint `fk_ChiTietNhatKyLapPhieu_phong` foreign key (`maPhong`) references `PhongTro` (`maPhong`)`; `constraint `fk_ChiTietNhatKyLapPhieu_hopDong` foreign key (`maHopDong`) references `HopDong` (`maHopDong`)`; `constraint `ck_ChiTietNhatKyLapPhieu_ketQua` check (`ketQua` in ('DA_LAP','BO_QUA','LOI'))`

## Giới hạn đối chiếu

Các migration 022–024 đang là file chưa theo dõi trong cây làm việc và DB thật không được truy cập. Cần so sánh DDL này với schema thực tế trước khi nộp.
