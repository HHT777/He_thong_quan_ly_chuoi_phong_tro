# Ma trận truy vết FINAL QA

FR và BR theo SRS hiện hành. **P** là IMPLEMENTED – PARTIALLY VERIFIED, có mã và bằng chứng tự động một phần. **B** là BLOCKED ở lớp nghiệp vụ tích hợp. **N** là NEED CONFIRMATION. Tên tệp rút gọn để tra theo module.

| Use Case | FR | BR | Frontend | Backend | Database | Test | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- | --- |
| UC-01 Đặt lại mật khẩu | 012–019,197 | 30,36,37 | Login, Yêu cầu | auth, passwordResetRequest, tenantAccount | TaiKhoan, YeuCau | kt02, password-reset | P/B |
| UC-02 Tài khoản khách | 001–010 | 01,17,37,49 | accounts.tab | tenantAccount | TaiKhoan, KhachThue | authz-phase1 | P/B |
| UC-03 Căn | 020–023 | Scope theo căn | management | management.controller, ownership | CanTro | authz ownership | P/B |
| UC-04 Phòng | 024–029 | 10,15 | Phòng | phong.routes, management | PhongTro, TaiSan | authz, FINAL QA scope | P/B |
| UC-05 Khách thuê | 030–034 | Scope theo hợp đồng | Khách thuê | management, ownership | KhachThue, HopDong | authz | P/B |
| UC-06 Hợp đồng | 035–046,180–184,199 | 11,20,21,22,38,40,41 | contracts.tab | hopDong, contractLifecycle, contractPrint | HopDong, lịch sử | contract-print, authz | P/B |
| UC-07 Xem hợp đồng | 047–049 | 13,14 | rental-info.tab | hopDong, tenantDeposit | HopDong, TienCoc | kt03, kt04 | P/B |
| UC-08 Đề xuất ở cùng | 050–054 | 23,43 | tenant-co-tenants | coTenant | DeXuatBanCungPhong, ThanhVienPhong | kt11, co-tenant-detail | P/B |
| UC-09 Gửi chỉ số điện | 055–062 | 04 | tenant-meter | meterReading | ChiSoDien | kt07, kt14 | P/B |
| UC-10 Quản lý điện | 063–070 | 04,11 | meter-readings.tab | meterReading, OCR | ChiSoDien, ThayDongHoDien | ocr-landlord, kt08a | P/B, độ chính xác OCR chưa đo |
| UC-11 Quản lý thanh toán | 071–080,171–173 | 19,25,34,46 | payments.tab | paymentEvidence, paymentLifecycle, paymentConfirmation | ThanhToan, GiaoDichThanhToan, KhoanThu | payment-evidence, billing-lifecycle | P/B |
| UC-12 Theo dõi thanh toán | 081–086 | 13,25,33 | tenant-finance, tenant-payment-evidence | tenantBilling, khoanPhaiThu, paymentEvidence | ThanhToan, GiaoDichThanhToan | kt05, fix06-tenant-evidence | P/B |
| UC-13 Gia hạn | 087–090,185 | 21,30 | tenant-renewal | renewalRequest | YeuCauGiaHan, LichSuGiaHanHopDong | kt09 | P/B |
| UC-14 Yêu cầu trả phòng | 091–094,186 | 30,45 | tenant-requests | moveOutRequest | YeuCauTraPhong | kt10 | P/B |
| UC-15 Thanh lý | 095–104,187–190 | 06,17,22–24,38,39,48 | move-outs | moveOut, deposit refund | BienBanTraPhong, KhoanKhauTru, TienCoc, GiaoDichHoanCoc | move-out-settlement | P/B |
| UC-16 Phê duyệt yêu cầu | 105–112 | 21,30,36,45 | requests.tab | mvp, renewalRequest, moveOutRequest | YeuCau, bảng con | request-workflow, kt09/10 | P/B |
| UC-17 Chủ trọ xử lý sự cố | 113–123,191,192 | 07,18,31,48,50 | incidents.tab | incident | SuCo, KhoanChi, ChiPhiSuCoKhachThue, audit_log | FIX-01/03, incident-link | P/B |
| UC-18 Khách báo sự cố | 124–131 | 31,32 | tenant-incidents | tenantIncident | SuCo, ThongBao, audit_log | kt12, FIX-02 | P/B |
| UC-19 Báo cáo, khoản chi | 132–143,193–194 | 07,08,12,44 | report, cashflow.tab | cashflowReport, management | KhoanThu, KhoanChi, BienBanTraPhong | cashflow-export, fix04 | P/B; N đối với quy ước chi chung nhiều chủ |
| UC-20 Lập/gửi phiếu | 144–157,181 | 03,26–29,47 | bills-v2 | billGeneration, billingCron | ThanhToan, ChiTietThanhToan, NhatKyLapPhieu | billing-lifecycle, billing-vnd-rounding | P/B |
| UC-22 Điều chỉnh | 175–176 | 03,09,42,47 | bills-v2 | billAdjustment, billingAdjustmentDefinition | KhoanDieuChinh, ChiTietThanhToan | focused-business-branches, kt06 | P/B |
| UC-23 Công nợ | 165,196 | 19,33,34,46 | debts.tab | debtLifecycle, thanhToan | ThanhToan, KhoanThu | kt06, billing-lifecycle, FINAL QA scope | P/B |
| UC-24 Phiên | 011,197,198 | Quy tắc mật khẩu | core/session, login | auth, JWT middleware | TaiKhoan | kt01, kt02 | P/B |
| UC-25 Thông báo | 159,162 | Khóa sự kiện/người nhận | inbox, notification-bell | notification | ThongBao | kt13, notification-ownership | P/B |
| UC-26 Giữ phòng | 167–170 | 05,41 | reservations | reservation | DatGiuPhong, LichSuGiaHanGiuPhong, KhoanThu | reservation-lifecycle, FINAL QA scope | P/B |
| UC-27 Chuyển phòng | 195 | 16,22,38 | contracts | hopDong, contractLifecycle | HopDong, PhongTro, LichSuChuyenPhong | authz-phase1 | P/B |
| UC-28 Duyệt ở cùng | 177–179 | 23,43 | requests, co-tenants | coTenant | ThanhVienPhong, DeXuatBanCungPhong | co-tenant, billing-lifecycle | P/B |
| UC-29 Job | 153,158,168,172/173,186 | 19,21,41,45 | Cấu hình | cron.jobs, billingCron, debtLifecycle | ThanhToan, ThongBao, NhatKyLapPhieu | billing-lifecycle, FINAL QA scope | P/B; N quyền chạy lập phiếu toàn hệ thống |

UC-21 đã gộp vào UC-11. FR-200 thuộc cấu hình hệ thống và được đối chiếu cùng UC-29 qua `systemConfig.service.js`, tab cấu hình và `system-config` tests. UC-19 dùng doanh thu thực nhận để tính lợi nhuận trong contract hiện hành; BR-44 còn câu mô tả doanh thu trước giảm trừ, cần làm rõ tên chỉ tiêu khi cập nhật tài liệu.
