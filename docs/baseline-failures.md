# Lỗi có sẵn trước Phase 1

Baseline trên Node.js `v24.19.0`, commit nghiệp vụ `851714f`. Backend đạt 300/307 test. Frontend đạt 191/197 test, 5 lỗi và 1 bỏ qua. Các tên dưới đây khớp kết quả chạy lại trên nhánh Phase 1 trước khi sửa code.

## Backend

| Test | Kết quả quan sát |
|---|---|
| `authz runner checks seed before server/tests and stops on invariant failure` | Assertion về thứ tự seed, kiểm tra bất biến và khởi động server thất bại với source runner hiện tại. |
| `authz route manifest: inventory changes require explicit review` | Số route hiện hành đã lệch số route kỳ vọng của manifest trước khi Phase 1 thêm route. |
| `authz runner rejects a zero-match filter before resetting any database` | Assertion kiểm tra thứ tự lọc test và bước reset database thất bại với source runner hiện tại. |
| `F.2 all billing paths use the date-aware occupancy helper` | Một đường tính tiền không khớp mẫu lời gọi `countBillableOccupants` kèm `atDate` mà test yêu cầu. |
| `FR-195 contract screen pre-fills reservation and transfers only to server-listed vacant rooms` | Assertion mong `escapeHtml(item.detail)` trong màn hình hợp đồng. Source hiện tại không khớp mẫu. |
| `production upload mutations and referenced cleanup still work only inside a simulated OS-temp root` | Tiến trình con trả `status: null` thay cho `0` trong môi trường hiện tại. |
| `upload canary exit handler runs even when a child action calls process.exit` | Tiến trình con trả `status: null` thay cho `7` trong môi trường hiện tại. |

## Frontend

Phase 4 chạy chung tiến trình, đạt 197/203, lỗi 5 ca dưới đây và bỏ qua 1 ca. Với runner Phase 5A tách từng file, cả 5 ca chuyển sang đạt. Lượt tách đầu tiên đạt 200/203, lộ 2 ca KT-06 mất biến toàn cục `window` mà các file khác từng cung cấp ngầm. Sửa cách đọc hash với giá trị mặc định rỗng trong mã giao diện, giữ nguyên các kỳ vọng test.

| Test | Kết quả quan sát |
|---|---|
| `KT-01 login failure keeps credentials and does not emit session expiry` | Stub `window` thiếu `addEventListener`. |
| `KT-01 validates stored session against profile and cleans both keys on protected 401` | Stub `window` thiếu `addEventListener`. |
| `KT-01 stale request 401 cannot log out a newer session, while 403 keeps the current form session` | Lỗi nhận được liên quan đến `window.dispatchEvent` thay cho thông báo phiên hết hạn mà test mong đợi. |
| `KT-01 HTML and blob requests share 401 session cleanup` | Stub `window` thiếu `addEventListener`. |
| `KT-02 password API replaces the stored JWT without exposing its claim in user data` | Assertion trên kết quả cập nhật phiên thất bại. Chưa cô lập nguyên nhân. |
