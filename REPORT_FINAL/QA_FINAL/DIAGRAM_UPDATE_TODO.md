# Sơ đồ cần cập nhật

| Loại | UC | Nội dung |
| --- | --- | --- |
| Activity | UC-17 | Một Chi tiết, Tiếp nhận xác nhận phân loại, audit giữ nguyên văn bản/ảnh. Hoàn tất tách Chủ chịu, Khách chịu, chi phí 0. |
| Activity | UC-18 | Gửi lặp kỹ thuật, nghi trùng nghiệp vụ, quyền xem báo cáo cũ và xác nhận tiếp tục. |
| Activity | UC-11 và UC-12 | Nộp, xem trước, xác nhận hoặc hủy lần thu, ảnh quyền truy cập, lỗi tệp, tải lại số dư/lịch sử. |
| Activity | UC-19/23 | Chi theo căn/chuỗi, hủy có lý do, chọn nhiều khoản thu và nhánh lỗi từng khoản, quá hạn/snapshot. |
| Sequence | UC-17/18 | JWT, khóa chống trùng, audit trước/sau, lưu ảnh riêng và thông báo theo sự kiện. Tách transaction hoàn tất sự cố khỏi quyết toán. |
| Sequence | UC-11/12/23 | Multipart, replay, fetch ảnh kèm JWT, khóa phiếu, ghi KhoanThu/audit và rollback, đọc lại sau xác nhận/hủy. |
| Sequence | UC-19 | Cập nhật phạm vi trong cùng bản ghi, bỏ chi đã hủy, tổng chi và lợi nhuận cập nhật qua báo cáo. |
| Class | UC-11/12/26 | Nếu đang vẽ tầng service, đối chiếu PaymentEvidence và phương thức giới hạn phạm vi giữ phòng. |
| ERD | Toàn hệ thống | Chỉ sửa khi schema versioned và schema MySQL test xác nhận khác sơ đồ đang dùng. FINAL QA không thêm DDL. |
