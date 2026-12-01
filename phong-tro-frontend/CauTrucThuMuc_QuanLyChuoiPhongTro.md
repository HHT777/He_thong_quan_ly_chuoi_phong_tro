# CẤU TRÚC FRONTEND ĐÃ CHỐT — HỆ THỐNG QUẢN LÝ CHUỖI PHÒNG TRỌ

> Trạng thái: đã chốt thiết kế giai đoạn 1. Tài liệu này là đích cấu trúc cho giai đoạn tái tổ chức frontend; chưa tự động đồng nghĩa các file trong cây đã được tạo.

## 1. Quyết định đã chốt

| Hạng mục | Quyết định |
| --- | --- |
| Kiến trúc frontend | Một Vite application duy nhất, có app shell dùng chung thay cho nhiều trang HTML độc lập. |
| Điều hướng | Hash route (`#/...`) để chạy ổn định cả khi dùng Vite và không cần web server cấu hình rewrite. |
| Bất động sản | Phân cấp rõ: **Căn trọ → Phòng → Nội thất/tài sản phòng**. |
| Sidebar chủ trọ | 6 mục: Tổng quan, Bất động sản, Cư dân & Hợp đồng, Tài chính, Vận hành, Thông báo. |
| Sidebar khách thuê | 5 mục: Thông tin thuê, Tài chính, Điện & vận hành, Yêu cầu, Thông báo. |
| Chức năng ngoài `usecase.md` | Giữ: cọc, người ở cùng, công nợ, giảm trừ/điều chỉnh, thanh lý, tài khoản khách thuê, jobs nhắc nợ. |
| Thông báo | Có thêm chức năng chủ trọ gửi thông báo hàng loạt cho cư dân. |
| Duyệt yêu cầu | Tự động cập nhật hợp đồng/trạng thái phòng khi gia hạn hoặc trả phòng được duyệt. |
| `member.html` | Giữ độc lập, không thuộc app quản lý phòng trọ. |
| URL cũ | Giữ redirect trong thời gian chuyển đổi; không xóa trang cũ trước khi kiểm thử tương đương. |

## 2. Ràng buộc chung

- Không xóa bất kỳ chức năng đang chạy nào chỉ vì không có trong `usecase.md`.
- `usecase.md` là tài liệu tham khảo; nguồn đầy đủ là use case + UI hiện có + API/backend hiện có.
- Layout không chứa logic nghiệp vụ. Sidebar, router và app shell chỉ đọc metadata của module.
- Mỗi chức năng/tab mới là một file `*.tab.js` trong `src/modules/`; module registry tự phát hiện file đó. Không sửa layout hoặc sidebar khi thêm tab.
- Tất cả màn hình phải kiểm tra quyền theo vai trò trước khi hiển thị dữ liệu hoặc thao tác.
- Không dùng đường dẫn tương đối kiểu lồng `pages/pages/...`; mọi điều hướng nội bộ đi qua router.

## 3. Cây thư mục đích

```text
phong-tro-frontend/
├── index.html                              # Điểm vào duy nhất của ứng dụng Vite.
├── member.html                             # Trang giới thiệu nhóm, độc lập với app nghiệp vụ.
├── public/
│   ├── favicon.ico                         # Biểu tượng trình duyệt.
│   └── images/                             # Logo và ảnh tĩnh được phục vụ nguyên trạng.
├── src/
│   ├── main.js                             # Khởi tạo ứng dụng, phiên đăng nhập và app shell.
│   ├── core/
│   │   ├── api.js                          # HTTP client, base URL, token, chuẩn hóa lỗi API.
│   │   ├── session.js                      # Đăng nhập, đăng xuất và trạng thái người dùng.
│   │   ├── permissions.js                  # Kiểm tra quyền UI theo vai trò/quyền API.
│   │   ├── router.js                       # Hash route, bảo vệ route và điều hướng tập trung.
│   │   ├── module-registry.js              # Tự quét `modules/**/*.tab.js` bằng Vite glob.
│   │   └── legacy-redirects.js             # Bản đồ URL HTML cũ sang route mới.
│   ├── layout/
│   │   ├── app-shell.js                    # Khung cố định: sidebar, navbar, nội dung, footer.
│   │   ├── sidebar.js                      # Sinh menu theo role và metadata module.
│   │   ├── navbar.js                       # Tiêu đề, menu tài khoản, chuông thông báo.
│   │   ├── tabs.js                         # Tab dùng chung cho các nhóm chức năng.
│   │   └── empty-state.js                  # Trạng thái rỗng/lỗi/chưa có quyền nhất quán.
│   ├── shared/
│   │   ├── components/
│   │   │   ├── data-table.js               # Bảng, tìm kiếm, phân trang, sort.
│   │   │   ├── modal.js                    # Hộp thoại xác nhận và form.
│   │   │   ├── badge.js                    # Badge trạng thái theo enum nghiệp vụ.
│   │   │   ├── toast.js                    # Thông báo thành công/lỗi.
│   │   │   └── form-fields.js              # Input, select, date, currency dùng chung.
│   │   ├── formatters/
│   │   │   ├── currency.js                 # Định dạng tiền VND.
│   │   │   ├── date.js                     # Định dạng ngày và kỳ hóa đơn.
│   │   │   └── status.js                   # Nhãn/màu trạng thái nghiệp vụ.
│   │   ├── validators/
│   │   │   └── forms.js                    # Validate phía client.
│   │   └── styles/
│   │       ├── tokens.css                  # Màu sắc, font, khoảng cách, breakpoint.
│   │       ├── base.css                    # Reset và kiểu nền.
│   │       ├── layout.css                  # App shell, responsive sidebar, main content.
│   │       └── components.css              # Kiểu chung cho table, modal, card, button.
│   ├── modules/
│   │   ├── overview/
│   │   │   └── dashboard.tab.js            # Dashboard chủ trọ: phòng, doanh thu, công nợ, cảnh báo.
│   │   ├── properties/
│   │   │   ├── buildings.tab.js            # Quản lý căn trọ.
│   │   │   ├── rooms.tab.js                # Quản lý phòng thuộc căn trọ.
│   │   │   └── assets.tab.js               # Nội thất/tài sản thuộc từng phòng.
│   │   ├── residents-contracts/
│   │   │   ├── residents.tab.js            # Khách thuê/cư dân.
│   │   │   ├── accounts.tab.js             # Tạo, khóa/mở, reset tài khoản khách thuê.
│   │   │   ├── contracts.tab.js            # Hợp đồng, gia hạn và cảnh báo hết hạn.
│   │   │   ├── deposits.tab.js             # Tiền cọc, xác nhận và hoàn cọc.
│   │   │   ├── co-tenants.tab.js           # Người ở cùng và trạng thái cư trú.
│   │   │   └── requests.tab.js             # Phê duyệt/từ chối yêu cầu gia hạn, trả phòng.
│   │   ├── finance/
│   │   │   ├── bills.tab.js                # Hóa đơn/khoản phải thu theo kỳ.
│   │   │   ├── payments.tab.js             # Ghi nhận và theo dõi thanh toán.
│   │   │   ├── debts.tab.js                # Công nợ quá hạn.
│   │   │   ├── cashflow.tab.js             # Thu chi/chi phí vận hành.
│   │   │   ├── adjustments.tab.js          # Giảm trừ và điều chỉnh hóa đơn có audit.
│   │   │   └── reports.tab.js              # Doanh thu, chi phí, lợi nhuận, so sánh căn trọ.
│   │   ├── operations/
│   │   │   ├── meter-readings.tab.js       # Chỉ số điện, OCR, xác nhận, chỉnh sửa/xóa.
│   │   │   ├── incidents.tab.js            # Tiếp nhận và xử lý sự cố.
│   │   │   └── move-outs.tab.js            # Trả phòng, kiểm tra, khấu trừ cọc, thanh lý.
│   │   ├── notifications/
│   │   │   ├── inbox.tab.js                # Hộp thư cá nhân, đánh dấu đã đọc.
│   │   │   └── broadcast.tab.js            # Chủ trọ gửi thông báo hàng loạt cho cư dân.
│   │   └── tenant/
│   │       ├── rental-info.tab.js          # Thông tin thuê, hợp đồng, người ở cùng.
│   │       ├── tenant-finance.tab.js       # Hóa đơn, lịch sử thanh toán và công nợ của khách.
│   │       ├── tenant-meter.tab.js         # Gửi ảnh công tơ, OCR và xác nhận chỉ số điện.
│   │       ├── tenant-requests.tab.js      # Yêu cầu gia hạn và trả phòng.
│   │       └── tenant-incidents.tab.js     # Khách thuê tạo/theo dõi sự cố.
│   └── legacy/
│       └── redirect-page.js                # Script redirect dùng tạm cho các HTML cũ.
├── pages/                                 # Chỉ giữ trang redirect trong giai đoạn chuyển đổi.
├── package.json                           # Scripts Vite, dependency và cấu hình dev/build.
└── vite.config.js                         # Cấu hình Vite/proxy API khi chạy phát triển.
```

## 4. Quy ước một tab/module

Mỗi file `*.tab.js` phải export metadata và hàm render. `module-registry.js` tự phát hiện các file này nên thêm tab mới không đụng đến app shell.

```js
export default {
  id: "properties-assets",
  module: "properties",
  route: "/properties/assets",
  title: "Nội thất & tài sản",
  menuLabel: "Bất động sản",
  tabLabel: "Nội thất & tài sản",
  roles: ["CHU_TRO"],
  render: async (context) => {},
};
```

## 5. Menu chính

### Chủ trọ

1. **Tổng quan**
2. **Bất động sản** — Căn trọ, Phòng, Nội thất & tài sản
3. **Cư dân & Hợp đồng** — Cư dân, Tài khoản, Hợp đồng, Cọc, Người ở cùng, Yêu cầu
4. **Tài chính** — Hóa đơn, Thanh toán, Công nợ, Thu chi, Điều chỉnh, Báo cáo
5. **Vận hành** — Chỉ số điện, Sự cố, Trả phòng & thanh lý
6. **Thông báo** — Hộp thư, Gửi thông báo

`Cài đặt` và `Đổi mật khẩu` nằm trong menu tài khoản ở navbar, không là mục sidebar riêng.

### Khách thuê

1. **Thông tin thuê** — Hồ sơ thuê, hợp đồng, người ở cùng
2. **Tài chính** — Khoản phải trả, lịch sử thanh toán
3. **Điện & vận hành** — Nhập chỉ số điện, gửi/theo dõi sự cố
4. **Yêu cầu** — Gia hạn hợp đồng, trả phòng
5. **Thông báo** — Hộp thư cá nhân

## 6. Luồng tự động sau phê duyệt

### Duyệt gia hạn hợp đồng

```text
Khách gửi yêu cầu gia hạn
  → Chủ trọ phê duyệt
  → cập nhật thời hạn hợp đồng
  → ghi audit log
  → tạo thông báo kết quả cho khách thuê
```

### Duyệt yêu cầu trả phòng

```text
Khách gửi yêu cầu trả phòng
  → Chủ trọ phê duyệt
  → chuyển hợp đồng/phòng sang trạng thái chờ trả phòng
  → tạo tác vụ thanh lý
  → tạo thông báo kết quả cho khách thuê
  → sau khi thanh lý: kết thúc hợp đồng, cập nhật phòng trống, xử lý cọc
```

Các cập nhật trên phải thực hiện theo transaction ở backend để tránh duyệt thành công một phần.

## 7. Bản đồ di chuyển từ cấu trúc hiện tại

| File/trang hiện tại | Đích mới | Cách chuyển đổi |
| --- | --- | --- |
| `index.html`, `pages/login.html` | `index.html`, `core/session.js` | Gộp entry; trang cũ redirect. |
| `pages/dashboard.html` | `modules/overview/dashboard.tab.js` | Chuyển thành tab Tổng quan. |
| `pages/can-tro.html` | `modules/properties/buildings.tab.js` | Chuyển thành tab Căn trọ. |
| `pages/phong.html` | `modules/properties/rooms.tab.js` | Chuyển thành tab Phòng. |
| Chưa có màn hình riêng | `modules/properties/assets.tab.js` | Bổ sung UI tài sản/nội thất khi API sẵn sàng. |
| `pages/khach-thue.html` | `modules/residents-contracts/residents.tab.js` | Chuyển thành tab Cư dân. |
| `pages/hop-dong.html` | `modules/residents-contracts/contracts.tab.js` | Chuyển thành tab Hợp đồng. |
| `pages/coc.html` | `modules/residents-contracts/deposits.tab.js` | Chuyển thành tab Tiền cọc. |
| `pages/tien-phong.html` | `modules/finance/bills.tab.js` | Chuyển thành tab Hóa đơn. |
| `pages/thanh-toan.html` | `modules/finance/payments.tab.js` | Chuyển thành tab Thanh toán. |
| `pages/cong-no.html` | `modules/finance/debts.tab.js` | Chuyển thành tab Công nợ. |
| `pages/thu-chi.html` | `modules/finance/cashflow.tab.js` | Chuyển thành tab Thu chi. |
| `pages/bao-cao.html` | `modules/finance/reports.tab.js` | Chuyển thành tab Báo cáo. |
| `pages/dien-nuoc.html` | `modules/operations/meter-readings.tab.js` | Chuyển thành tab Chỉ số điện. |
| `pages/su-co.html` | `modules/operations/incidents.tab.js` | Chuyển thành tab Sự cố. |
| `pages/tra-phong.html` | `modules/operations/move-outs.tab.js` | Chuyển thành tab Trả phòng. |
| `pages/thong-bao.html` | `modules/notifications/inbox.tab.js` | Chuyển thành hộp thư chủ trọ. |
| `pages/cai-dat.html` | Menu tài khoản/navbar | Chuyển thành màn hình cài đặt tài khoản. |
| `pages/khach-thue/thong-tin-thue.html` | `modules/tenant/rental-info.tab.js` | Gộp thông tin thuê và hợp đồng khách. |
| `pages/khach-thue/hop-dong.html` | `modules/tenant/rental-info.tab.js` | Thành tab nội bộ Hợp đồng. |
| `pages/khach-thue/tien-phai-tra.html` | `modules/tenant/tenant-finance.tab.js` | Gộp với thanh toán khách thuê. |
| `pages/khach-thue/thanh-toan.html` | `modules/tenant/tenant-finance.tab.js` | Thành tab nội bộ Lịch sử thanh toán. |
| `pages/khach-thue/nhap-chi-so-dien.html` | `modules/tenant/tenant-meter.tab.js` | Chuyển thành tab Điện. |
| `pages/khach-thue/su-co.html` | `modules/tenant/tenant-incidents.tab.js` | Chuyển thành tab Sự cố. |
| `pages/khach-thue/yeu-cau-gia-han.html` | `modules/tenant/tenant-requests.tab.js` | Thành tab nội bộ Gia hạn. |
| `pages/khach-thue/yeu-cau-tra-phong.html` | `modules/tenant/tenant-requests.tab.js` | Thành tab nội bộ Trả phòng. |
| `pages/khach-thue/thong-bao.html` | `modules/notifications/inbox.tab.js` | Dùng chung inbox, lọc theo người nhận. |
| `components/sidebar.html`, `navbar.html`, `footer.html` | `layout/` | Chuyển dần thành app shell và component JS. |
| `connectedPages.page.js` | Các file tab nghiệp vụ | Tách logic theo module, bỏ phụ thuộc `data-active-page`. |
| `managementForms.page.js`, `mvpForms.page.js` | Các tab tương ứng | Đưa form vào đúng module, không chèn động theo tên trang. |
| `member.html` | `member.html` | Giữ độc lập, không chuyển vào `src/`. |

## 8. Nguyên tắc xóa và tương thích

1. Không xóa bất kỳ `pages/*.html` cũ nào ở đợt chuyển đổi đầu tiên.
2. Chỉ thay bằng redirect khi module mới đã đạt tương đương và được kiểm thử.
3. Chỉ xóa file legacy sau khi URL cũ đã được dùng ổn định qua ít nhất một vòng kiểm thử/duyệt.
4. API cũ đang được frontend sử dụng phải được giữ hoặc có lớp adapter trong `core/api.js` trước khi đổi endpoint.

## 9. Phạm vi backend cần phối hợp ở giai đoạn triển khai

- Thống nhất model/schema chuẩn theo database mới; không dùng song song model legacy và schema mới lâu dài.
- Bổ sung API nội thất/tài sản phòng.
- Bổ sung API gửi thông báo hàng loạt và lưu người nhận/đọc.
- Hoàn thiện API sửa/xóa chỉ số điện theo use case đã có.
- Hoàn thiện API sửa/xóa sự cố theo use case đã có.
- Khi duyệt gia hạn/trả phòng, cập nhật dữ liệu liên quan trong một transaction và tạo thông báo/audit log.

---

_Tài liệu này là chuẩn tổ chức cho giai đoạn triển khai tiếp theo. Mọi thay đổi về module hoặc route phải cập nhật tài liệu trước khi thực hiện._
