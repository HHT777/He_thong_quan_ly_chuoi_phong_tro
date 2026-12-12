# Vị trí phụ thuộc MySQL

Phạm vi JavaScript gồm src, scripts, demo, docker-entrypoint.cjs và test backend. Nhóm schema quét file SQL được theo dõi và data2.md. Dấu vết là lần khớp hoặc dòng ứng viên theo từng nhóm, không đồng nghĩa số câu SQL thực.

Nhóm định danh đối chiếu chuỗi SQL với tên vật lý trong DDL. Dấu backtick JavaScript ngoài chuỗi SQL và comment đầu dòng DDL được loại. Danh sách là kiểm kê tĩnh. Chuỗi xây động, alias và nội dung trùng tên cần kiểm thủ công.

| Nhóm | Dấu vết | Dòng | File |
|---|---:|---:|---:|
| Sequelize mysql dialect | 1 | 1 | 1 |
| Driver mysql2 | 10 | 9 | 9 |
| Kết nối mysql2 | 15 | 15 | 8 |
| sequelize.query | 9 | 9 | 6 |
| literal | 2 | 2 | 1 |
| fn | 5 | 3 | 2 |
| IFNULL | 0 | 0 | 0 |
| DATE_FORMAT | 0 | 0 | 0 |
| GROUP_CONCAT | 0 | 0 | 0 |
| TIMESTAMPDIFF | 0 | 0 | 0 |
| CURDATE | 0 | 0 | 0 |
| NOW(3) | 0 | 0 | 0 |
| STR_TO_DATE | 0 | 0 | 0 |
| JSON_* | 1 | 1 | 1 |
| ON DUPLICATE KEY | 0 | 0 | 0 |
| INSERT IGNORE | 0 | 0 | 0 |
| FOR UPDATE | 0 | 0 | 0 |
| SKIP LOCKED / NOWAIT | 0 | 0 | 0 |
| LIMIT offset,count | 0 | 0 | 0 |
| LIMIT OFFSET | 2 | 2 | 2 |
| Advisory lock MySQL | 5 | 5 | 3 |
| information_schema | 18 | 18 | 6 |
| SHOW INDEX | 0 | 0 | 0 |
| Khóa ORM | 142 | 142 | 37 |
| Mức cô lập ORM | 14 | 14 | 8 |
| businessDate tại điểm gọi | 35 | 33 | 24 |
| DATEONLY Sequelize | 29 | 26 | 2 |
| Time zone runtime | 12 | 9 | 6 |
| DECIMAL(18,2) Sequelize | 1 | 1 | 1 |
| query driver thô trong script và entrypoint | 57 | 57 | 8 |
| IFNULL trong SQL theo dõi | 0 | 0 | 0 |
| DATE_FORMAT trong SQL theo dõi | 0 | 0 | 0 |
| GROUP_CONCAT trong SQL theo dõi | 0 | 0 | 0 |
| TIMESTAMPDIFF trong SQL theo dõi | 0 | 0 | 0 |
| CURDATE trong SQL theo dõi | 0 | 0 | 0 |
| NOW(3) trong SQL theo dõi | 0 | 0 | 0 |
| STR_TO_DATE trong SQL theo dõi | 13 | 13 | 1 |
| JSON_* trong SQL theo dõi | 1 | 1 | 1 |
| ON DUPLICATE KEY trong SQL theo dõi | 0 | 0 | 0 |
| INSERT IGNORE trong SQL theo dõi | 2 | 2 | 1 |
| FOR UPDATE trong SQL theo dõi | 0 | 0 | 0 |
| SKIP LOCKED / NOWAIT trong SQL theo dõi | 0 | 0 | 0 |
| LIMIT offset,count trong SQL theo dõi | 0 | 0 | 0 |
| SHOW INDEX trong SQL theo dõi | 0 | 0 | 0 |
| Lỗi MySQL và nhánh đọc mã driver | 18 | 9 | 9 |
| STORED GENERATED | 2 | 2 | 2 |
| CHECK trong SQL | 231 | 230 | 23 |
| DECIMAL(18,2) trong SQL | 98 | 97 | 14 |
| TINYINT(1) | 1 | 1 | 1 |
| TINYINT khác | 13 | 13 | 6 |
| BOOLEAN | 23 | 23 | 7 |
| DATETIME(3) | 14 | 14 | 4 |
| TIMESTAMP | 83 | 83 | 14 |
| ENUM | 0 | 0 | 0 |
| utf8mb4_unicode_ci | 132 | 132 | 23 |
| FOREIGN KEY | 203 | 201 | 24 |
| ON DELETE | 0 | 0 | 0 |
| ON UPDATE FK | 0 | 0 | 0 |
| Unique cờ NULL | 8 | 8 | 5 |
| Index prefix | 0 | 0 | 0 |
| information_schema migration | 145 | 145 | 36 |
| PREPARE migration | 144 | 144 | 34 |
| Test có SQL thô | 44 | 42 | 8 |
| Test dùng information_schema | 17 | 16 | 7 |
| Test dùng SHOW INDEX | 0 | 0 | 0 |
| Test có mã hoặc tên lỗi MySQL | 1 | 1 | 1 |
| Backtick trong SQL | 1773 | 1773 | 41 |
| Ứng viên camelCase không quote trong SQL | 763 | 763 | 54 |
| IF viết trong SQL | 161 | 161 | 37 |

## Danh mục theo file

Các số sau tên file là dòng mã. Các nhóm có thể trùng vị trí.

### Sequelize mysql dialect

- [phong-tro-backend/src/config/database.js](../phong-tro-backend/src/config/database.js#L11) · 11

### Driver mysql2

- [phong-tro-backend/demo/marker.cjs](../phong-tro-backend/demo/marker.cjs#L1) · 1
- [phong-tro-backend/demo/start.cjs](../phong-tro-backend/demo/start.cjs#L3) · 3
- [phong-tro-backend/docker-entrypoint.cjs](../phong-tro-backend/docker-entrypoint.cjs#L3) · 3
- [phong-tro-backend/scripts/check-invariants.js](../phong-tro-backend/scripts/check-invariants.js#L2) · 2
- [phong-tro-backend/scripts/run-test-suite.js](../phong-tro-backend/scripts/run-test-suite.js#L11) · 11
- [phong-tro-backend/scripts/unit-test-isolation.js](../phong-tro-backend/scripts/unit-test-isolation.js#L16) · 16
- [phong-tro-backend/scripts/verify-collation-upgrade.js](../phong-tro-backend/scripts/verify-collation-upgrade.js#L5) · 5
- [phong-tro-backend/scripts/verify-g2-migrations.js](../phong-tro-backend/scripts/verify-g2-migrations.js#L5) · 5
- [phong-tro-backend/scripts/verify-migrations.js](../phong-tro-backend/scripts/verify-migrations.js#L5) · 5

### Kết nối mysql2

- [phong-tro-backend/demo/marker.cjs](../phong-tro-backend/demo/marker.cjs#L5) · 5
- [phong-tro-backend/demo/start.cjs](../phong-tro-backend/demo/start.cjs#L19) · 19
- [phong-tro-backend/docker-entrypoint.cjs](../phong-tro-backend/docker-entrypoint.cjs#L47) · 47
- [phong-tro-backend/scripts/check-invariants.js](../phong-tro-backend/scripts/check-invariants.js#L36) · 36
- [phong-tro-backend/scripts/run-test-suite.js](../phong-tro-backend/scripts/run-test-suite.js#L104) · 104, 112, 144
- [phong-tro-backend/scripts/verify-collation-upgrade.js](../phong-tro-backend/scripts/verify-collation-upgrade.js#L122) · 122, 133, 148
- [phong-tro-backend/scripts/verify-g2-migrations.js](../phong-tro-backend/scripts/verify-g2-migrations.js#L67) · 67, 77
- [phong-tro-backend/scripts/verify-migrations.js](../phong-tro-backend/scripts/verify-migrations.js#L56) · 56, 65, 119

### sequelize.query

- [phong-tro-backend/demo/scenarios.cjs](../phong-tro-backend/demo/scenarios.cjs#L44) · 44
- [phong-tro-backend/src/services/dashboardInsights.service.js](../phong-tro-backend/src/services/dashboardInsights.service.js#L30) · 30
- [phong-tro-backend/src/services/dashboardSummary.service.js](../phong-tro-backend/src/services/dashboardSummary.service.js#L43) · 43, 49
- [phong-tro-backend/src/services/dbNamedLock.service.js](../phong-tro-backend/src/services/dbNamedLock.service.js#L6) · 6, 9
- [phong-tro-backend/src/services/paymentReconciliation.service.js](../phong-tro-backend/src/services/paymentReconciliation.service.js#L30) · 30, 59
- [phong-tro-backend/src/services/schemaReadiness.service.js](../phong-tro-backend/src/services/schemaReadiness.service.js#L20) · 20

### literal

- [phong-tro-backend/src/routes/mvp.routes.js](../phong-tro-backend/src/routes/mvp.routes.js#L600) · 600, 601

### fn

- [phong-tro-backend/src/services/accrualReport.service.js](../phong-tro-backend/src/services/accrualReport.service.js#L15) · 15
- [phong-tro-backend/src/services/thanhToan.service.js](../phong-tro-backend/src/services/thanhToan.service.js#L125) · 125, 126

### IFNULL

0 vị trí khớp trong phạm vi.

### DATE_FORMAT

0 vị trí khớp trong phạm vi.

### GROUP_CONCAT

0 vị trí khớp trong phạm vi.

### TIMESTAMPDIFF

0 vị trí khớp trong phạm vi.

### CURDATE

0 vị trí khớp trong phạm vi.

### NOW(3)

0 vị trí khớp trong phạm vi.

### STR_TO_DATE

0 vị trí khớp trong phạm vi.

### JSON_*

- [phong-tro-backend/demo/target.cjs](../phong-tro-backend/demo/target.cjs#L17) · 17

### ON DUPLICATE KEY

0 vị trí khớp trong phạm vi.

### INSERT IGNORE

0 vị trí khớp trong phạm vi.

### FOR UPDATE

0 vị trí khớp trong phạm vi.

### SKIP LOCKED / NOWAIT

0 vị trí khớp trong phạm vi.

### LIMIT offset,count

0 vị trí khớp trong phạm vi.

### LIMIT OFFSET

- [phong-tro-backend/scripts/run-test-suite.js](../phong-tro-backend/scripts/run-test-suite.js#L131) · 131
- [phong-tro-backend/src/services/paymentReconciliation.service.js](../phong-tro-backend/src/services/paymentReconciliation.service.js#L54) · 54

### Advisory lock MySQL

- [phong-tro-backend/demo/start.cjs](../phong-tro-backend/demo/start.cjs#L21) · 21
- [phong-tro-backend/docker-entrypoint.cjs](../phong-tro-backend/docker-entrypoint.cjs#L52) · 52, 66
- [phong-tro-backend/src/services/dbNamedLock.service.js](../phong-tro-backend/src/services/dbNamedLock.service.js#L6) · 6, 9

### information_schema

- [phong-tro-backend/demo/start.cjs](../phong-tro-backend/demo/start.cjs#L24) · 24
- [phong-tro-backend/docker-entrypoint.cjs](../phong-tro-backend/docker-entrypoint.cjs#L56) · 56
- [phong-tro-backend/scripts/verify-collation-upgrade.js](../phong-tro-backend/scripts/verify-collation-upgrade.js#L42) · 42, 52, 91, 100, 111, 112, 113
- [phong-tro-backend/scripts/verify-g2-migrations.js](../phong-tro-backend/scripts/verify-g2-migrations.js#L38) · 38, 41, 44, 46, 51, 72, 90
- [phong-tro-backend/scripts/verify-migrations.js](../phong-tro-backend/scripts/verify-migrations.js#L42) · 42
- [phong-tro-backend/src/services/schemaReadiness.service.js](../phong-tro-backend/src/services/schemaReadiness.service.js#L21) · 21

### SHOW INDEX

0 vị trí khớp trong phạm vi.

### Khóa ORM

- [phong-tro-backend/src/controllers/management.controller.js](../phong-tro-backend/src/controllers/management.controller.js#L71) · 71, 119
- [phong-tro-backend/src/controllers/meterReading.controller.js](../phong-tro-backend/src/controllers/meterReading.controller.js#L133) · 133, 154, 181, 211, 215
- [phong-tro-backend/src/jobs/cron.jobs.js](../phong-tro-backend/src/jobs/cron.jobs.js#L24) · 24
- [phong-tro-backend/src/routes/mvp.routes.js](../phong-tro-backend/src/routes/mvp.routes.js#L328) · 328, 340, 427, 433, 441, 450, 452
- [phong-tro-backend/src/services/accountLockTask.service.js](../phong-tro-backend/src/services/accountLockTask.service.js#L104) · 104, 106
- [phong-tro-backend/src/services/auth.service.js](../phong-tro-backend/src/services/auth.service.js#L59) · 59
- [phong-tro-backend/src/services/billAdjustment.service.js](../phong-tro-backend/src/services/billAdjustment.service.js#L23) · 23, 26
- [phong-tro-backend/src/services/billingAdjustmentDefinition.service.js](../phong-tro-backend/src/services/billingAdjustmentDefinition.service.js#L32) · 32, 47, 61
- [phong-tro-backend/src/services/billingCron.service.js](../phong-tro-backend/src/services/billingCron.service.js#L30) · 30
- [phong-tro-backend/src/services/coTenant.service.js](../phong-tro-backend/src/services/coTenant.service.js#L52) · 52, 83, 86, 89, 91, 126, 128, 140, 154, 157, 267
- [phong-tro-backend/src/services/contractViolation.service.js](../phong-tro-backend/src/services/contractViolation.service.js#L13) · 13
- [phong-tro-backend/src/services/debtLifecycle.service.js](../phong-tro-backend/src/services/debtLifecycle.service.js#L43) · 43
- [phong-tro-backend/src/services/hopDong.service.js](../phong-tro-backend/src/services/hopDong.service.js#L23) · 23, 39, 51, 63, 201
- [phong-tro-backend/src/services/incident.service.js](../phong-tro-backend/src/services/incident.service.js#L99) · 99, 114, 115, 175, 194, 213, 275
- [phong-tro-backend/src/services/khoanPhaiThu.service.js](../phong-tro-backend/src/services/khoanPhaiThu.service.js#L51) · 51, 52, 64, 192
- [phong-tro-backend/src/services/meterReading.service.js](../phong-tro-backend/src/services/meterReading.service.js#L103) · 103, 275, 283, 316
- [phong-tro-backend/src/services/meterReplacement.service.js](../phong-tro-backend/src/services/meterReplacement.service.js#L74) · 74, 79, 84
- [phong-tro-backend/src/services/moveOut.service.js](../phong-tro-backend/src/services/moveOut.service.js#L58) · 58, 59, 62, 63, 74, 79, 83, 87, 89, 92, 96, 134, 136, 138
- [phong-tro-backend/src/services/moveOutCancellation.service.js](../phong-tro-backend/src/services/moveOutCancellation.service.js#L32) · 32, 35, 37, 40, 102, 155
- [phong-tro-backend/src/services/moveOutRequest.service.js](../phong-tro-backend/src/services/moveOutRequest.service.js#L65) · 65, 87, 90, 118, 123, 124, 129, 135, 160, 166, 169, 175
- [phong-tro-backend/src/services/passwordResetRequest.service.js](../phong-tro-backend/src/services/passwordResetRequest.service.js#L24) · 24
- [phong-tro-backend/src/services/paymentEvidence.service.js](../phong-tro-backend/src/services/paymentEvidence.service.js#L62) · 62
- [phong-tro-backend/src/services/paymentLifecycle.service.js](../phong-tro-backend/src/services/paymentLifecycle.service.js#L39) · 39, 41, 145, 149, 192, 199, 214, 218
- [phong-tro-backend/src/services/paymentSession.service.js](../phong-tro-backend/src/services/paymentSession.service.js#L60) · 60, 64, 96
- [phong-tro-backend/src/services/paymentWebhook.service.js](../phong-tro-backend/src/services/paymentWebhook.service.js#L82) · 82, 83, 174
- [phong-tro-backend/src/services/periodLock.service.js](../phong-tro-backend/src/services/periodLock.service.js#L11) · 11, 18, 40
- [phong-tro-backend/src/services/phong.service.js](../phong-tro-backend/src/services/phong.service.js#L114) · 114
- [phong-tro-backend/src/services/renewalRequest.service.js](../phong-tro-backend/src/services/renewalRequest.service.js#L55) · 55, 73, 76
- [phong-tro-backend/src/services/requestConflict.service.js](../phong-tro-backend/src/services/requestConflict.service.js#L8) · 8, 13
- [phong-tro-backend/src/services/reservation.service.js](../phong-tro-backend/src/services/reservation.service.js#L65) · 65, 80, 97, 102, 119
- [phong-tro-backend/src/services/roomTransfer.service.js](../phong-tro-backend/src/services/roomTransfer.service.js#L21) · 21, 58, 65, 66
- [phong-tro-backend/src/services/supplierCost.service.js](../phong-tro-backend/src/services/supplierCost.service.js#L68) · 68, 89
- [phong-tro-backend/src/services/systemConfig.service.js](../phong-tro-backend/src/services/systemConfig.service.js#L135) · 135, 158
- [phong-tro-backend/src/services/tenantAccount.service.js](../phong-tro-backend/src/services/tenantAccount.service.js#L38) · 38, 46, 61, 67, 95, 99, 162
- [phong-tro-backend/src/services/tenantIncident.service.js](../phong-tro-backend/src/services/tenantIncident.service.js#L72) · 72, 94, 205
- [phong-tro-backend/src/services/thanhToan.service.js](../phong-tro-backend/src/services/thanhToan.service.js#L27) · 27
- [phong-tro-backend/src/services/utilityRates.service.js](../phong-tro-backend/src/services/utilityRates.service.js#L51) · 51

### Mức cô lập ORM

- [phong-tro-backend/src/services/accountLockTask.service.js](../phong-tro-backend/src/services/accountLockTask.service.js#L103) · 103
- [phong-tro-backend/src/services/moveOut.service.js](../phong-tro-backend/src/services/moveOut.service.js#L56) · 56
- [phong-tro-backend/src/services/moveOutCancellation.service.js](../phong-tro-backend/src/services/moveOutCancellation.service.js#L58) · 58
- [phong-tro-backend/src/services/paymentLifecycle.service.js](../phong-tro-backend/src/services/paymentLifecycle.service.js#L48) · 48, 100, 115, 140, 197, 208
- [phong-tro-backend/src/services/paymentSession.service.js](../phong-tro-backend/src/services/paymentSession.service.js#L17) · 17
- [phong-tro-backend/src/services/tenantAccount.service.js](../phong-tro-backend/src/services/tenantAccount.service.js#L116) · 116, 128
- [phong-tro-backend/src/services/tenantBilling.service.js](../phong-tro-backend/src/services/tenantBilling.service.js#L61) · 61
- [phong-tro-backend/src/services/tenantDeposit.service.js](../phong-tro-backend/src/services/tenantDeposit.service.js#L18) · 18

### businessDate tại điểm gọi

- [phong-tro-backend/demo/scenarios.cjs](../phong-tro-backend/demo/scenarios.cjs#L66) · 66
- [phong-tro-backend/src/jobs/cron.jobs.js](../phong-tro-backend/src/jobs/cron.jobs.js#L16) · 16
- [phong-tro-backend/src/routes/mvp.routes.js](../phong-tro-backend/src/routes/mvp.routes.js#L525) · 525
- [phong-tro-backend/src/services/accountLockTask.service.js](../phong-tro-backend/src/services/accountLockTask.service.js#L10) · 10
- [phong-tro-backend/src/services/coTenant.service.js](../phong-tro-backend/src/services/coTenant.service.js#L41) · 41, 196
- [phong-tro-backend/src/services/contractPrint.service.js](../phong-tro-backend/src/services/contractPrint.service.js#L37) · 37, 64
- [phong-tro-backend/src/services/dashboardInsights.service.js](../phong-tro-backend/src/services/dashboardInsights.service.js#L26) · 26
- [phong-tro-backend/src/services/dashboardSummary.service.js](../phong-tro-backend/src/services/dashboardSummary.service.js#L33) · 33
- [phong-tro-backend/src/services/debtLifecycle.service.js](../phong-tro-backend/src/services/debtLifecycle.service.js#L82) · 82
- [phong-tro-backend/src/services/electricitySuggestion.service.js](../phong-tro-backend/src/services/electricitySuggestion.service.js#L51) · 51
- [phong-tro-backend/src/services/hopDong.service.js](../phong-tro-backend/src/services/hopDong.service.js#L66) · 66, 245
- [phong-tro-backend/src/services/incident.service.js](../phong-tro-backend/src/services/incident.service.js#L177) · 177
- [phong-tro-backend/src/services/khoanPhaiThu.service.js](../phong-tro-backend/src/services/khoanPhaiThu.service.js#L201) · 201
- [phong-tro-backend/src/services/moveOut.service.js](../phong-tro-backend/src/services/moveOut.service.js#L32) · 32, 68, 140
- [phong-tro-backend/src/services/moveOutCancellation.service.js](../phong-tro-backend/src/services/moveOutCancellation.service.js#L11) · 11
- [phong-tro-backend/src/services/notificationTarget.service.js](../phong-tro-backend/src/services/notificationTarget.service.js#L81) · 81
- [phong-tro-backend/src/services/paymentLifecycle.service.js](../phong-tro-backend/src/services/paymentLifecycle.service.js#L17) · 17
- [phong-tro-backend/src/services/renewalRequest.service.js](../phong-tro-backend/src/services/renewalRequest.service.js#L19) · 19, 39
- [phong-tro-backend/src/services/reservation.service.js](../phong-tro-backend/src/services/reservation.service.js#L106) · 106
- [phong-tro-backend/src/services/roomTransfer.service.js](../phong-tro-backend/src/services/roomTransfer.service.js#L9) · 9
- [phong-tro-backend/src/services/supplierCost.service.js](../phong-tro-backend/src/services/supplierCost.service.js#L47) · 47
- [phong-tro-backend/src/services/tenantBilling.service.js](../phong-tro-backend/src/services/tenantBilling.service.js#L19) · 19
- [phong-tro-backend/src/services/tenantIncident.service.js](../phong-tro-backend/src/services/tenantIncident.service.js#L44) · 44, 83
- [phong-tro-backend/src/utils/businessDate.util.js](../phong-tro-backend/src/utils/businessDate.util.js#L3) · 3, 16, 21

### DATEONLY Sequelize

- [phong-tro-backend/src/models/NguoiO.js](../phong-tro-backend/src/models/NguoiO.js#L10) · 10, 14
- [phong-tro-backend/src/models/schema.js](../phong-tro-backend/src/models/schema.js#L47) · 47, 48, 50, 58, 59, 74, 79, 85, 86, 87, 106, 155, 157, 158, 173, 224, 240, 251, 256, 266, 281, 288, 294, 332

### Time zone runtime

- [phong-tro-backend/scripts/seed-inspect.js](../phong-tro-backend/scripts/seed-inspect.js#L135) · 135
- [phong-tro-backend/src/jobs/cron.jobs.js](../phong-tro-backend/src/jobs/cron.jobs.js#L40) · 40, 57
- [phong-tro-backend/src/services/billingCron.service.js](../phong-tro-backend/src/services/billingCron.service.js#L12) · 12, 23
- [phong-tro-backend/src/services/debtLifecycle.service.js](../phong-tro-backend/src/services/debtLifecycle.service.js#L11) · 11
- [phong-tro-backend/src/services/systemConfig.service.js](../phong-tro-backend/src/services/systemConfig.service.js#L3) · 3, 5
- [phong-tro-backend/src/utils/businessDate.util.js](../phong-tro-backend/src/utils/businessDate.util.js#L1) · 1

### DECIMAL(18,2) Sequelize

- [phong-tro-backend/src/models/schema.js](../phong-tro-backend/src/models/schema.js#L7) · 7

### query driver thô trong script và entrypoint

- [phong-tro-backend/demo/start.cjs](../phong-tro-backend/demo/start.cjs#L21) · 21, 23, 27
- [phong-tro-backend/demo/target.cjs](../phong-tro-backend/demo/target.cjs#L16) · 16
- [phong-tro-backend/docker-entrypoint.cjs](../phong-tro-backend/docker-entrypoint.cjs#L31) · 31, 52, 55, 59, 66
- [phong-tro-backend/scripts/check-invariants.js](../phong-tro-backend/scripts/check-invariants.js#L37) · 37, 40, 42, 46
- [phong-tro-backend/scripts/run-test-suite.js](../phong-tro-backend/scripts/run-test-suite.js#L96) · 96, 107, 109, 118, 130, 135, 146
- [phong-tro-backend/scripts/verify-collation-upgrade.js](../phong-tro-backend/scripts/verify-collation-upgrade.js#L42) · 42, 45, 51, 52, 86, 91, 100, 109, 125, 135, 150
- [phong-tro-backend/scripts/verify-g2-migrations.js](../phong-tro-backend/scripts/verify-g2-migrations.js#L38) · 38, 41, 44, 46, 51, 70, 72, 75, 79, 81, 89, 90
- [phong-tro-backend/scripts/verify-migrations.js](../phong-tro-backend/scripts/verify-migrations.js#L41) · 41, 57, 61, 63, 67, 68, 69, 70, 71, 95, 98, 99, 101, 102

### IFNULL trong SQL theo dõi

0 vị trí khớp trong phạm vi.

### DATE_FORMAT trong SQL theo dõi

0 vị trí khớp trong phạm vi.

### GROUP_CONCAT trong SQL theo dõi

0 vị trí khớp trong phạm vi.

### TIMESTAMPDIFF trong SQL theo dõi

0 vị trí khớp trong phạm vi.

### CURDATE trong SQL theo dõi

0 vị trí khớp trong phạm vi.

### NOW(3) trong SQL theo dõi

0 vị trí khớp trong phạm vi.

### STR_TO_DATE trong SQL theo dõi

- [phong-tro-backend/scripts/seed-history-2026.sql](../phong-tro-backend/scripts/seed-history-2026.sql#L146) · 146, 148, 183, 184, 231, 239, 254, 256, 283, 285, 295, 312, 314

### JSON_* trong SQL theo dõi

- [phong-tro-backend/migrations/013_billing_debt_lifecycle.sql](../phong-tro-backend/migrations/013_billing_debt_lifecycle.sql#L126) · 126

### ON DUPLICATE KEY trong SQL theo dõi

0 vị trí khớp trong phạm vi.

### INSERT IGNORE trong SQL theo dõi

- [phong-tro-backend/migrations/022_seed_incident_categories.sql](../phong-tro-backend/migrations/022_seed_incident_categories.sql#L2) · 2, 3

### FOR UPDATE trong SQL theo dõi

0 vị trí khớp trong phạm vi.

### SKIP LOCKED / NOWAIT trong SQL theo dõi

0 vị trí khớp trong phạm vi.

### LIMIT offset,count trong SQL theo dõi

0 vị trí khớp trong phạm vi.

### SHOW INDEX trong SQL theo dõi

0 vị trí khớp trong phạm vi.

### Lỗi MySQL và nhánh đọc mã driver

- [phong-tro-backend/demo/scenarios.cjs](../phong-tro-backend/demo/scenarios.cjs#L261) · 261
- [phong-tro-backend/scripts/verify-collation-upgrade.js](../phong-tro-backend/scripts/verify-collation-upgrade.js#L141) · 141
- [phong-tro-backend/src/controllers/meterReading.controller.js](../phong-tro-backend/src/controllers/meterReading.controller.js#L227) · 227
- [phong-tro-backend/src/middleware/errorHandler.js](../phong-tro-backend/src/middleware/errorHandler.js#L13) · 13
- [phong-tro-backend/src/services/meterReading.service.js](../phong-tro-backend/src/services/meterReading.service.js#L297) · 297
- [phong-tro-backend/src/services/meterReplacement.service.js](../phong-tro-backend/src/services/meterReplacement.service.js#L106) · 106
- [phong-tro-backend/src/services/notification.service.js](../phong-tro-backend/src/services/notification.service.js#L85) · 85
- [phong-tro-backend/src/utils/privacy.util.js](../phong-tro-backend/src/utils/privacy.util.js#L7) · 7
- [phong-tro-backend/tests/fix04-expense-validation.test.js](../phong-tro-backend/tests/fix04-expense-validation.test.js#L41) · 41

### STORED GENERATED

- [data2.md](../data2.md#L138) · 138
- [phong-tro-backend/tests/fixtures/legacy-25-schema.sql](../phong-tro-backend/tests/fixtures/legacy-25-schema.sql#L98) · 98

### CHECK trong SQL

- [data2.md](../data2.md#L47) · 47, 48, 85, 101, 102, 103, 104, 105, 117, 142, 143, 144, 145, 146, 147, 161, 162, 163, 164, 165, 166, 188, 189, 190, 202, 230, 231, 232, 233, 234, 235, 253, 254, 288, 289, 290, 291, 292, 293, 294, 295, 296, 297, 298, 299, 300, 301, 335, 336, 337, 338, 339, 345, 399, 401, 424, 425, 426, 427, 452, 453, 474, 475, 476, 493, 494, 495, 520, 521, 522, 523, 524, 525, 546, 570, 571, 572, 624, 625, 647, 648, 649, 650, 651, 671, 688, 702, 735, 736, 757, 758, 759, 788, 789, 825, 826, 827, 841, 883, 884, 902, 1639, 1668, 1669, 1670, 1671, 1672, 1673, 1690, 1691
- [phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql](../phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql#L18) · 18, 39, 40
- [phong-tro-backend/migrations/005_room_reservations.sql](../phong-tro-backend/migrations/005_room_reservations.sql#L6) · 6, 16, 17, 24
- [phong-tro-backend/migrations/010_contract_lifecycle_history.sql](../phong-tro-backend/migrations/010_contract_lifecycle_history.sql#L10) · 10
- [phong-tro-backend/migrations/011_room_transfer_history.sql](../phong-tro-backend/migrations/011_room_transfer_history.sql#L21) · 21, 22
- [phong-tro-backend/migrations/012_move_out_settlement.sql](../phong-tro-backend/migrations/012_move_out_settlement.sql#L60) · 60
- [phong-tro-backend/migrations/013_billing_debt_lifecycle.sql](../phong-tro-backend/migrations/013_billing_debt_lifecycle.sql#L56) · 56, 57, 58, 59, 63, 64, 116, 118, 119, 120, 121
- [phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql](../phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql#L12) · 12, 14
- [phong-tro-backend/migrations/017_bill_drafts_schedule.sql](../phong-tro-backend/migrations/017_bill_drafts_schedule.sql#L13) · 13, 29, 30, 48
- [phong-tro-backend/migrations/018_renewal_request_package.sql](../phong-tro-backend/migrations/018_renewal_request_package.sql#L6) · 6
- [phong-tro-backend/migrations/019_incident_cancel_status.sql](../phong-tro-backend/migrations/019_incident_cancel_status.sql#L6) · 6
- [phong-tro-backend/migrations/020_renewal_package_case_safe.sql](../phong-tro-backend/migrations/020_renewal_package_case_safe.sql#L14) · 14
- [phong-tro-backend/migrations/021_incident_cancel_case_safe.sql](../phong-tro-backend/migrations/021_incident_cancel_case_safe.sql#L8) · 8
- [phong-tro-backend/migrations/024_meter_replacement.sql](../phong-tro-backend/migrations/024_meter_replacement.sql#L23) · 23, 24, 25
- [phong-tro-backend/migrations/027_payment_surplus.sql](../phong-tro-backend/migrations/027_payment_surplus.sql#L15) · 15, 16, 17, 25
- [phong-tro-backend/migrations/028_account_lock_task.sql](../phong-tro-backend/migrations/028_account_lock_task.sql#L9) · 9
- [phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql#L25) · 25, 26, 27, 28, 29, 30, 47, 48
- [phong-tro-backend/migrations/031_move_out_cancellation.sql](../phong-tro-backend/migrations/031_move_out_cancellation.sql#L15) · 15, 17
- [phong-tro-backend/migrations/032_payment_simulator.sql](../phong-tro-backend/migrations/032_payment_simulator.sql#L23) · 23, 24, 45, 46, 47, 50
- [phong-tro-backend/migrations/rollback/019_incident_cancel_status.sql](../phong-tro-backend/migrations/rollback/019_incident_cancel_status.sql#L7) · 7
- [phong-tro-backend/migrations/rollback/027_payment_surplus.sql](../phong-tro-backend/migrations/rollback/027_payment_surplus.sql#L17) · 17
- [phong-tro-backend/migrations/rollback/032_payment_simulator.sql](../phong-tro-backend/migrations/rollback/032_payment_simulator.sql#L13) · 13
- [phong-tro-backend/tests/fixtures/legacy-25-schema.sql](../phong-tro-backend/tests/fixtures/legacy-25-schema.sql#L10) · 10, 11, 48, 64, 65, 66, 67, 68, 80, 102, 103, 104, 105, 106, 107, 121, 122, 123, 124, 125, 126, 143, 144, 145, 157, 178, 179, 180, 181, 182, 183, 196, 197, 213, 214, 215, 216, 217, 218, 219, 220, 221, 252, 253, 254, 255, 256, 302, 303, 304, 305, 319, 337, 338, 339, 380, 381, 400, 401, 402, 418

### DECIMAL(18,2) trong SQL

- [data2.md](../data2.md#L91) · 91, 92, 124, 125, 126, 131, 152, 155, 156, 198, 211, 213, 261, 262, 263, 280, 316, 407, 435, 465, 482, 504, 531, 553, 605, 606, 617, 618, 619, 620, 631, 638, 639, 658, 681, 724, 725, 726, 727, 745, 746, 747, 764, 765, 782, 810, 816, 1652, 1653
- [phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql](../phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql#L31) · 31
- [phong-tro-backend/migrations/005_room_reservations.sql](../phong-tro-backend/migrations/005_room_reservations.sql#L10) · 10, 11
- [phong-tro-backend/migrations/006_meter_reading_history.sql](../phong-tro-backend/migrations/006_meter_reading_history.sql#L17) · 17
- [phong-tro-backend/migrations/010_contract_lifecycle_history.sql](../phong-tro-backend/migrations/010_contract_lifecycle_history.sql#L8) · 8
- [phong-tro-backend/migrations/011_room_transfer_history.sql](../phong-tro-backend/migrations/011_room_transfer_history.sql#L10) · 10, 11, 12, 13
- [phong-tro-backend/migrations/012_move_out_settlement.sql](../phong-tro-backend/migrations/012_move_out_settlement.sql#L32) · 32, 33, 34, 35, 51
- [phong-tro-backend/migrations/013_billing_debt_lifecycle.sql](../phong-tro-backend/migrations/013_billing_debt_lifecycle.sql#L39) · 39, 81
- [phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql](../phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql#L5) · 5, 7
- [phong-tro-backend/migrations/024_meter_replacement.sql](../phong-tro-backend/migrations/024_meter_replacement.sql#L11) · 11, 12, 13
- [phong-tro-backend/migrations/027_payment_surplus.sql](../phong-tro-backend/migrations/027_payment_surplus.sql#L4) · 4
- [phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql#L9) · 9, 10
- [phong-tro-backend/migrations/032_payment_simulator.sql](../phong-tro-backend/migrations/032_payment_simulator.sql#L6) · 6, 36
- [phong-tro-backend/tests/fixtures/legacy-25-schema.sql](../phong-tro-backend/tests/fixtures/legacy-25-schema.sql#L54) · 54, 55, 87, 88, 89, 112, 115, 116, 153, 164, 166, 204, 205, 206, 236, 289, 311, 325, 369, 370, 387, 409

### TINYINT(1)

- [phong-tro-backend/migrations/023_notification_hide.sql](../phong-tro-backend/migrations/023_notification_hide.sql#L6) · 6

### TINYINT khác

- [data2.md](../data2.md#L344) · 344, 389, 437, 440, 470, 1661
- [phong-tro-backend/migrations/018_renewal_request_package.sql](../phong-tro-backend/migrations/018_renewal_request_package.sql#L4) · 4
- [phong-tro-backend/migrations/020_renewal_package_case_safe.sql](../phong-tro-backend/migrations/020_renewal_package_case_safe.sql#L8) · 8
- [phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql#L18) · 18
- [phong-tro-backend/migrations/031_move_out_cancellation.sql](../phong-tro-backend/migrations/031_move_out_cancellation.sql#L5) · 5
- [phong-tro-backend/migrations/032_payment_simulator.sql](../phong-tro-backend/migrations/032_payment_simulator.sql#L8) · 8, 11, 41

### BOOLEAN

- [data2.md](../data2.md#L44) · 44, 130, 223, 270, 274, 276, 278, 319, 580, 581, 615, 864
- [phong-tro-backend/migrations/006_meter_reading_history.sql](../phong-tro-backend/migrations/006_meter_reading_history.sql#L4) · 4
- [phong-tro-backend/migrations/009_system_configuration.sql](../phong-tro-backend/migrations/009_system_configuration.sql#L3) · 3
- [phong-tro-backend/migrations/010_contract_lifecycle_history.sql](../phong-tro-backend/migrations/010_contract_lifecycle_history.sql#L7) · 7
- [phong-tro-backend/migrations/012_move_out_settlement.sql](../phong-tro-backend/migrations/012_move_out_settlement.sql#L29) · 29
- [phong-tro-backend/migrations/013_billing_debt_lifecycle.sql](../phong-tro-backend/migrations/013_billing_debt_lifecycle.sql#L73) · 73, 75, 77, 79
- [phong-tro-backend/tests/fixtures/legacy-25-schema.sql](../phong-tro-backend/tests/fixtures/legacy-25-schema.sql#L8) · 8, 239, 347

### DATETIME(3)

- [data2.md](../data2.md#L45) · 45, 392, 393, 438, 441, 442, 467
- [phong-tro-backend/migrations/030_tenant_session_cutoff.sql](../phong-tro-backend/migrations/030_tenant_session_cutoff.sql#L2) · 2
- [phong-tro-backend/migrations/031_move_out_cancellation.sql](../phong-tro-backend/migrations/031_move_out_cancellation.sql#L8) · 8, 9
- [phong-tro-backend/migrations/032_payment_simulator.sql](../phong-tro-backend/migrations/032_payment_simulator.sql#L9) · 9, 12, 13, 38

### TIMESTAMP

- [data2.md](../data2.md#L196) · 196, 215, 220, 225, 240, 247, 248, 269, 271, 275, 277, 279, 311, 312, 313, 318, 321, 377, 408, 411, 413, 487, 510, 511, 512, 542, 559, 579, 636, 685, 698, 712, 729, 752, 767, 785, 786, 802, 818, 835, 853
- [phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql](../phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql#L8) · 8, 10, 34, 35, 53
- [phong-tro-backend/migrations/005_room_reservations.sql](../phong-tro-backend/migrations/005_room_reservations.sql#L11) · 11, 21
- [phong-tro-backend/migrations/006_meter_reading_history.sql](../phong-tro-backend/migrations/006_meter_reading_history.sql#L8) · 8, 18
- [phong-tro-backend/migrations/007_co_tenant_identity.sql](../phong-tro-backend/migrations/007_co_tenant_identity.sql#L17) · 17
- [phong-tro-backend/migrations/008_expense_soft_cancellation.sql](../phong-tro-backend/migrations/008_expense_soft_cancellation.sql#L5) · 5
- [phong-tro-backend/migrations/009_system_configuration.sql](../phong-tro-backend/migrations/009_system_configuration.sql#L2) · 2
- [phong-tro-backend/migrations/010_contract_lifecycle_history.sql](../phong-tro-backend/migrations/010_contract_lifecycle_history.sql#L10) · 10, 11
- [phong-tro-backend/migrations/011_room_transfer_history.sql](../phong-tro-backend/migrations/011_room_transfer_history.sql#L15) · 15
- [phong-tro-backend/migrations/012_move_out_settlement.sql](../phong-tro-backend/migrations/012_move_out_settlement.sql#L54) · 54
- [phong-tro-backend/migrations/013_billing_debt_lifecycle.sql](../phong-tro-backend/migrations/013_billing_debt_lifecycle.sql#L45) · 45, 46, 47, 72, 74, 76, 78, 80, 97, 103
- [phong-tro-backend/migrations/024_meter_replacement.sql](../phong-tro-backend/migrations/024_meter_replacement.sql#L18) · 18
- [phong-tro-backend/migrations/027_payment_surplus.sql](../phong-tro-backend/migrations/027_payment_surplus.sql#L9) · 9
- [phong-tro-backend/tests/fixtures/legacy-25-schema.sql](../phong-tro-backend/tests/fixtures/legacy-25-schema.sql#L151) · 151, 168, 173, 188, 231, 232, 233, 238, 241, 290, 293, 295, 346, 392

### ENUM

0 vị trí khớp trong phạm vi.

### utf8mb4_unicode_ci

- [data2.md](../data2.md#L30) · 30, 32, 49, 59, 71, 86, 106, 118, 148, 167, 191, 203, 236, 255, 302, 330, 340, 351, 362, 383, 403, 428, 456, 477, 496, 526, 547, 573, 590, 598, 626, 652, 672, 689, 703, 716, 737, 760, 773, 790, 804, 828, 842, 858, 868, 885, 903, 1641, 1674, 1692
- [phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql](../phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql#L6) · 6, 12, 24, 41, 55, 59
- [phong-tro-backend/migrations/005_room_reservations.sql](../phong-tro-backend/migrations/005_room_reservations.sql#L18) · 18, 25
- [phong-tro-backend/migrations/006_meter_reading_history.sql](../phong-tro-backend/migrations/006_meter_reading_history.sql#L6) · 6, 10, 21
- [phong-tro-backend/migrations/007_co_tenant_identity.sql](../phong-tro-backend/migrations/007_co_tenant_identity.sql#L4) · 4, 6, 7, 8, 9, 11, 12, 13, 15, 16
- [phong-tro-backend/migrations/008_expense_soft_cancellation.sql](../phong-tro-backend/migrations/008_expense_soft_cancellation.sql#L3) · 3, 4, 6
- [phong-tro-backend/migrations/009_system_configuration.sql](../phong-tro-backend/migrations/009_system_configuration.sql#L2) · 2, 3
- [phong-tro-backend/migrations/010_contract_lifecycle_history.sql](../phong-tro-backend/migrations/010_contract_lifecycle_history.sql#L9) · 9, 10, 11
- [phong-tro-backend/migrations/011_room_transfer_history.sql](../phong-tro-backend/migrations/011_room_transfer_history.sql#L23) · 23
- [phong-tro-backend/migrations/012_move_out_settlement.sql](../phong-tro-backend/migrations/012_move_out_settlement.sql#L10) · 10, 11, 17, 18, 25, 36, 41, 61
- [phong-tro-backend/migrations/013_billing_debt_lifecycle.sql](../phong-tro-backend/migrations/013_billing_debt_lifecycle.sql#L68) · 68, 101, 102
- [phong-tro-backend/migrations/014_notification_event_key.sql](../phong-tro-backend/migrations/014_notification_event_key.sql#L3) · 3
- [phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql](../phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql#L9) · 9
- [phong-tro-backend/migrations/016_incident_previous.sql](../phong-tro-backend/migrations/016_incident_previous.sql#L4) · 4
- [phong-tro-backend/migrations/017_bill_drafts_schedule.sql](../phong-tro-backend/migrations/017_bill_drafts_schedule.sql#L5) · 5, 31, 49
- [phong-tro-backend/migrations/024_meter_replacement.sql](../phong-tro-backend/migrations/024_meter_replacement.sql#L26) · 26
- [phong-tro-backend/migrations/026_payment_replacement.sql](../phong-tro-backend/migrations/026_payment_replacement.sql#L5) · 5
- [phong-tro-backend/migrations/027_payment_surplus.sql](../phong-tro-backend/migrations/027_payment_surplus.sql#L18) · 18
- [phong-tro-backend/migrations/028_account_lock_task.sql](../phong-tro-backend/migrations/028_account_lock_task.sql#L11) · 11
- [phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql#L31) · 31, 49, 51
- [phong-tro-backend/migrations/031_move_out_cancellation.sql](../phong-tro-backend/migrations/031_move_out_cancellation.sql#L19) · 19
- [phong-tro-backend/migrations/032_payment_simulator.sql](../phong-tro-backend/migrations/032_payment_simulator.sql#L27) · 27, 48
- [phong-tro-backend/tests/fixtures/legacy-25-schema.sql](../phong-tro-backend/tests/fixtures/legacy-25-schema.sql#L12) · 12, 22, 34, 49, 69, 81, 108, 127, 146, 158, 184, 198, 222, 257, 266, 274, 285, 306, 320, 340, 354, 362, 382, 403, 419

### FOREIGN KEY

- [data2.md](../data2.md#L57) · 57, 69, 82, 97, 115, 134, 136, 159, 182, 184, 200, 217, 219, 222, 227, 245, 250, 266, 287, 323, 325, 327, 329, 331, 347, 349, 355, 357, 376, 379, 381, 397, 398, 415, 417, 421, 448, 449, 450, 451, 490, 491, 492, 501, 515, 517, 534, 537, 539, 541, 561, 563, 566, 583, 585, 594, 596, 609, 612, 614, 642, 644, 661, 663, 667, 677, 679, 683, 700, 701, 714, 715, 731, 732, 733, 734, 755, 756, 769, 771, 779, 781, 820, 822, 837, 839, 844, 845, 855, 899, 900, 901, 1637, 1638, 1666, 1667, 1687, 1688, 1689, 1694
- [phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql](../phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql#L14) · 14, 37, 38
- [phong-tro-backend/migrations/005_room_reservations.sql](../phong-tro-backend/migrations/005_room_reservations.sql#L14) · 14, 15, 23, 24
- [phong-tro-backend/migrations/006_meter_reading_history.sql](../phong-tro-backend/migrations/006_meter_reading_history.sql#L12) · 12, 19, 20
- [phong-tro-backend/migrations/007_co_tenant_identity.sql](../phong-tro-backend/migrations/007_co_tenant_identity.sql#L18) · 18
- [phong-tro-backend/migrations/008_expense_soft_cancellation.sql](../phong-tro-backend/migrations/008_expense_soft_cancellation.sql#L7) · 7
- [phong-tro-backend/migrations/009_system_configuration.sql](../phong-tro-backend/migrations/009_system_configuration.sql#L2) · 2
- [phong-tro-backend/migrations/010_contract_lifecycle_history.sql](../phong-tro-backend/migrations/010_contract_lifecycle_history.sql#L10) · 10, 11
- [phong-tro-backend/migrations/011_room_transfer_history.sql](../phong-tro-backend/migrations/011_room_transfer_history.sql#L17) · 17, 18, 19, 20
- [phong-tro-backend/migrations/012_move_out_settlement.sql](../phong-tro-backend/migrations/012_move_out_settlement.sql#L21) · 21, 44, 57, 58, 59
- [phong-tro-backend/migrations/013_billing_debt_lifecycle.sql](../phong-tro-backend/migrations/013_billing_debt_lifecycle.sql#L53) · 53, 54, 55, 108, 109
- [phong-tro-backend/migrations/016_incident_previous.sql](../phong-tro-backend/migrations/016_incident_previous.sql#L8) · 8
- [phong-tro-backend/migrations/017_bill_drafts_schedule.sql](../phong-tro-backend/migrations/017_bill_drafts_schedule.sql#L11) · 11, 45, 46, 47
- [phong-tro-backend/migrations/024_meter_replacement.sql](../phong-tro-backend/migrations/024_meter_replacement.sql#L21) · 21, 22
- [phong-tro-backend/migrations/026_payment_replacement.sql](../phong-tro-backend/migrations/026_payment_replacement.sql#L7) · 7
- [phong-tro-backend/migrations/027_payment_surplus.sql](../phong-tro-backend/migrations/027_payment_surplus.sql#L12) · 12, 13, 14
- [phong-tro-backend/migrations/028_account_lock_task.sql](../phong-tro-backend/migrations/028_account_lock_task.sql#L7) · 7, 8
- [phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql#L23) · 23, 24, 44, 45, 46, 51
- [phong-tro-backend/migrations/031_move_out_cancellation.sql](../phong-tro-backend/migrations/031_move_out_cancellation.sql#L13) · 13, 14
- [phong-tro-backend/migrations/032_payment_simulator.sql](../phong-tro-backend/migrations/032_payment_simulator.sql#L19) · 19, 20, 21, 22
- [phong-tro-backend/migrations/rollback/025_payment_receipt_unique.sql](../phong-tro-backend/migrations/rollback/025_payment_receipt_unique.sql#L2) · 2
- [phong-tro-backend/migrations/rollback/026_payment_replacement.sql](../phong-tro-backend/migrations/rollback/026_payment_replacement.sql#L4) · 4
- [phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql#L14) · 14
- [phong-tro-backend/tests/fixtures/legacy-25-schema.sql](../phong-tro-backend/tests/fixtures/legacy-25-schema.sql#L20) · 20, 32, 45, 60, 78, 94, 96, 119, 137, 139, 155, 170, 172, 175, 193, 209, 243, 245, 247, 249, 262, 264, 270, 272, 281, 283, 297, 299, 314, 317, 330, 333, 349, 351, 358, 360, 373, 376, 378, 395, 397, 412, 414, 416

### ON DELETE

0 vị trí khớp trong phạm vi.

### ON UPDATE FK

0 vị trí khớp trong phạm vi.

### Unique cờ NULL

- [data2.md](../data2.md#L139) · 139, 396, 444, 1664
- [phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql#L21) · 21
- [phong-tro-backend/migrations/031_move_out_cancellation.sql](../phong-tro-backend/migrations/031_move_out_cancellation.sql#L12) · 12
- [phong-tro-backend/migrations/032_payment_simulator.sql](../phong-tro-backend/migrations/032_payment_simulator.sql#L15) · 15
- [phong-tro-backend/tests/fixtures/legacy-25-schema.sql](../phong-tro-backend/tests/fixtures/legacy-25-schema.sql#L99) · 99

### Index prefix

0 vị trí khớp trong phạm vi.

### information_schema migration

- [phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql](../phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql#L6) · 6, 8, 10, 12, 14, 16, 20, 22, 24
- [phong-tro-backend/migrations/005_room_reservations.sql](../phong-tro-backend/migrations/005_room_reservations.sql#L4) · 4
- [phong-tro-backend/migrations/006_meter_reading_history.sql](../phong-tro-backend/migrations/006_meter_reading_history.sql#L4) · 4, 6, 8, 10, 12, 14
- [phong-tro-backend/migrations/007_co_tenant_identity.sql](../phong-tro-backend/migrations/007_co_tenant_identity.sql#L4) · 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18
- [phong-tro-backend/migrations/008_expense_soft_cancellation.sql](../phong-tro-backend/migrations/008_expense_soft_cancellation.sql#L3) · 3, 4, 5, 6, 7
- [phong-tro-backend/migrations/010_contract_lifecycle_history.sql](../phong-tro-backend/migrations/010_contract_lifecycle_history.sql#L7) · 7, 8, 9
- [phong-tro-backend/migrations/012_move_out_settlement.sql](../phong-tro-backend/migrations/012_move_out_settlement.sql#L10) · 10, 11, 13, 15, 17, 18, 19, 20, 21, 23, 25, 29, 31, 32, 33, 34, 35, 36, 37, 40, 41, 42, 43, 44
- [phong-tro-backend/migrations/013_billing_debt_lifecycle.sql](../phong-tro-backend/migrations/013_billing_debt_lifecycle.sql#L72) · 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 99, 101, 102, 103, 106, 107, 108, 109, 115, 116, 118, 119, 120, 121
- [phong-tro-backend/migrations/014_notification_event_key.sql](../phong-tro-backend/migrations/014_notification_event_key.sql#L3) · 3, 6
- [phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql](../phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql#L5) · 5, 7, 9, 12, 14
- [phong-tro-backend/migrations/016_incident_previous.sql](../phong-tro-backend/migrations/016_incident_previous.sql#L4) · 4, 6, 8
- [phong-tro-backend/migrations/017_bill_drafts_schedule.sql](../phong-tro-backend/migrations/017_bill_drafts_schedule.sql#L5) · 5, 7, 9, 11, 13
- [phong-tro-backend/migrations/018_renewal_request_package.sql](../phong-tro-backend/migrations/018_renewal_request_package.sql#L4) · 4, 6
- [phong-tro-backend/migrations/019_incident_cancel_status.sql](../phong-tro-backend/migrations/019_incident_cancel_status.sql#L4) · 4, 5
- [phong-tro-backend/migrations/020_renewal_package_case_safe.sql](../phong-tro-backend/migrations/020_renewal_package_case_safe.sql#L5) · 5, 11
- [phong-tro-backend/migrations/021_incident_cancel_case_safe.sql](../phong-tro-backend/migrations/021_incident_cancel_case_safe.sql#L5) · 5
- [phong-tro-backend/migrations/023_notification_hide.sql](../phong-tro-backend/migrations/023_notification_hide.sql#L4) · 4
- [phong-tro-backend/migrations/024_meter_replacement.sql](../phong-tro-backend/migrations/024_meter_replacement.sql#L3) · 3
- [phong-tro-backend/migrations/025_payment_receipt_unique.sql](../phong-tro-backend/migrations/025_payment_receipt_unique.sql#L11) · 11
- [phong-tro-backend/migrations/026_payment_replacement.sql](../phong-tro-backend/migrations/026_payment_replacement.sql#L2) · 2
- [phong-tro-backend/migrations/027_payment_surplus.sql](../phong-tro-backend/migrations/027_payment_surplus.sql#L22) · 22
- [phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql#L51) · 51
- [phong-tro-backend/migrations/030_tenant_session_cutoff.sql](../phong-tro-backend/migrations/030_tenant_session_cutoff.sql#L1) · 1
- [phong-tro-backend/migrations/032_payment_simulator.sql](../phong-tro-backend/migrations/032_payment_simulator.sql#L50) · 50, 54
- [phong-tro-backend/migrations/rollback/018_renewal_request_package.sql](../phong-tro-backend/migrations/rollback/018_renewal_request_package.sql#L4) · 4, 6
- [phong-tro-backend/migrations/rollback/019_incident_cancel_status.sql](../phong-tro-backend/migrations/rollback/019_incident_cancel_status.sql#L6) · 6
- [phong-tro-backend/migrations/rollback/025_payment_receipt_unique.sql](../phong-tro-backend/migrations/rollback/025_payment_receipt_unique.sql#L4) · 4, 9, 15
- [phong-tro-backend/migrations/rollback/026_payment_replacement.sql](../phong-tro-backend/migrations/rollback/026_payment_replacement.sql#L2) · 2
- [phong-tro-backend/migrations/rollback/027_payment_surplus.sql](../phong-tro-backend/migrations/rollback/027_payment_surplus.sql#L3) · 3, 14
- [phong-tro-backend/migrations/rollback/028_account_lock_task.sql](../phong-tro-backend/migrations/rollback/028_account_lock_task.sql#L1) · 1
- [phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql#L2) · 2, 8, 14
- [phong-tro-backend/migrations/rollback/030_tenant_session_cutoff.sql](../phong-tro-backend/migrations/rollback/030_tenant_session_cutoff.sql#L1) · 1
- [phong-tro-backend/migrations/rollback/031_move_out_cancellation.sql](../phong-tro-backend/migrations/rollback/031_move_out_cancellation.sql#L1) · 1
- [phong-tro-backend/migrations/rollback/032_payment_simulator.sql](../phong-tro-backend/migrations/rollback/032_payment_simulator.sql#L2) · 2, 6, 13, 17
- [phong-tro-backend/scripts/merge-history-2026.sql](../phong-tro-backend/scripts/merge-history-2026.sql#L127) · 127, 132, 139, 144
- [phong-tro-backend/scripts/premerge-history-2026.sql](../phong-tro-backend/scripts/premerge-history-2026.sql#L171) · 171, 176, 185, 190

### PREPARE migration

- [phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql](../phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql#L7) · 7, 9, 11, 13, 15, 17, 21, 23, 25
- [phong-tro-backend/migrations/005_room_reservations.sql](../phong-tro-backend/migrations/005_room_reservations.sql#L5) · 5
- [phong-tro-backend/migrations/006_meter_reading_history.sql](../phong-tro-backend/migrations/006_meter_reading_history.sql#L5) · 5, 7, 9, 11, 13, 15
- [phong-tro-backend/migrations/007_co_tenant_identity.sql](../phong-tro-backend/migrations/007_co_tenant_identity.sql#L4) · 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19
- [phong-tro-backend/migrations/008_expense_soft_cancellation.sql](../phong-tro-backend/migrations/008_expense_soft_cancellation.sql#L3) · 3, 4, 5, 6, 8
- [phong-tro-backend/migrations/010_contract_lifecycle_history.sql](../phong-tro-backend/migrations/010_contract_lifecycle_history.sql#L7) · 7, 8, 9
- [phong-tro-backend/migrations/012_move_out_settlement.sql](../phong-tro-backend/migrations/012_move_out_settlement.sql#L10) · 10, 11, 13, 15, 17, 18, 19, 20, 21, 23, 25, 29, 31, 32, 33, 34, 35, 36, 37, 40, 41, 42, 43, 44
- [phong-tro-backend/migrations/013_billing_debt_lifecycle.sql](../phong-tro-backend/migrations/013_billing_debt_lifecycle.sql#L21) · 21, 32, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 99, 101, 102, 103, 106, 107, 108, 109, 115, 116, 118, 119, 120, 121
- [phong-tro-backend/migrations/014_notification_event_key.sql](../phong-tro-backend/migrations/014_notification_event_key.sql#L4) · 4, 7
- [phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql](../phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql#L6) · 6, 8, 10, 13, 15
- [phong-tro-backend/migrations/016_incident_previous.sql](../phong-tro-backend/migrations/016_incident_previous.sql#L5) · 5, 7, 9
- [phong-tro-backend/migrations/017_bill_drafts_schedule.sql](../phong-tro-backend/migrations/017_bill_drafts_schedule.sql#L6) · 6, 8, 10, 12, 14
- [phong-tro-backend/migrations/018_renewal_request_package.sql](../phong-tro-backend/migrations/018_renewal_request_package.sql#L5) · 5, 7
- [phong-tro-backend/migrations/019_incident_cancel_status.sql](../phong-tro-backend/migrations/019_incident_cancel_status.sql#L7) · 7
- [phong-tro-backend/migrations/020_renewal_package_case_safe.sql](../phong-tro-backend/migrations/020_renewal_package_case_safe.sql#L9) · 9, 15
- [phong-tro-backend/migrations/021_incident_cancel_case_safe.sql](../phong-tro-backend/migrations/021_incident_cancel_case_safe.sql#L9) · 9
- [phong-tro-backend/migrations/023_notification_hide.sql](../phong-tro-backend/migrations/023_notification_hide.sql#L7) · 7
- [phong-tro-backend/migrations/024_meter_replacement.sql](../phong-tro-backend/migrations/024_meter_replacement.sql#L27) · 27
- [phong-tro-backend/migrations/025_payment_receipt_unique.sql](../phong-tro-backend/migrations/025_payment_receipt_unique.sql#L23) · 23
- [phong-tro-backend/migrations/026_payment_replacement.sql](../phong-tro-backend/migrations/026_payment_replacement.sql#L8) · 8
- [phong-tro-backend/migrations/027_payment_surplus.sql](../phong-tro-backend/migrations/027_payment_surplus.sql#L27) · 27
- [phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql#L52) · 52
- [phong-tro-backend/migrations/030_tenant_session_cutoff.sql](../phong-tro-backend/migrations/030_tenant_session_cutoff.sql#L3) · 3
- [phong-tro-backend/migrations/032_payment_simulator.sql](../phong-tro-backend/migrations/032_payment_simulator.sql#L51) · 51, 55
- [phong-tro-backend/migrations/rollback/018_renewal_request_package.sql](../phong-tro-backend/migrations/rollback/018_renewal_request_package.sql#L5) · 5, 7
- [phong-tro-backend/migrations/rollback/019_incident_cancel_status.sql](../phong-tro-backend/migrations/rollback/019_incident_cancel_status.sql#L8) · 8
- [phong-tro-backend/migrations/rollback/025_payment_receipt_unique.sql](../phong-tro-backend/migrations/rollback/025_payment_receipt_unique.sql#L24) · 24
- [phong-tro-backend/migrations/rollback/026_payment_replacement.sql](../phong-tro-backend/migrations/rollback/026_payment_replacement.sql#L6) · 6
- [phong-tro-backend/migrations/rollback/027_payment_surplus.sql](../phong-tro-backend/migrations/rollback/027_payment_surplus.sql#L7) · 7, 21, 25
- [phong-tro-backend/migrations/rollback/028_account_lock_task.sql](../phong-tro-backend/migrations/rollback/028_account_lock_task.sql#L4) · 4, 8
- [phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql#L4) · 4, 10, 15, 19, 23
- [phong-tro-backend/migrations/rollback/030_tenant_session_cutoff.sql](../phong-tro-backend/migrations/rollback/030_tenant_session_cutoff.sql#L4) · 4, 9
- [phong-tro-backend/migrations/rollback/031_move_out_cancellation.sql](../phong-tro-backend/migrations/rollback/031_move_out_cancellation.sql#L4) · 4, 9
- [phong-tro-backend/migrations/rollback/032_payment_simulator.sql](../phong-tro-backend/migrations/rollback/032_payment_simulator.sql#L3) · 3, 7, 14, 18, 22, 26

### Test có SQL thô

- [phong-tro-backend/tests/00-legacy-cron.integration.test.js](../phong-tro-backend/tests/00-legacy-cron.integration.test.js#L36) · 36
- [phong-tro-backend/tests/kt12-tenant-incidents.integration.test.js](../phong-tro-backend/tests/kt12-tenant-incidents.integration.test.js#L52) · 52, 197
- [phong-tro-backend/tests/phase2-moveout-account.integration.test.js](../phong-tro-backend/tests/phase2-moveout-account.integration.test.js#L64) · 64, 66, 67, 69, 70, 97, 101, 113, 119, 120, 121, 124, 125, 127, 129, 131, 268
- [phong-tro-backend/tests/phase3a-supplier-costs.integration.test.js](../phong-tro-backend/tests/phase3a-supplier-costs.integration.test.js#L35) · 35, 37, 38, 40, 41, 43, 44
- [phong-tro-backend/tests/phase4-move-out-cancel.integration.test.js](../phong-tro-backend/tests/phase4-move-out-cancel.integration.test.js#L44) · 44, 46, 48, 50, 51, 53, 56, 59
- [phong-tro-backend/tests/phase5a-payment.integration.test.js](../phong-tro-backend/tests/phase5a-payment.integration.test.js#L84) · 84, 89, 138
- [phong-tro-backend/tests/schema-collation.integration.test.js](../phong-tro-backend/tests/schema-collation.integration.test.js#L7) · 7, 17
- [phong-tro-backend/tests/zz-dashboard-insights.integration.test.js](../phong-tro-backend/tests/zz-dashboard-insights.integration.test.js#L96) · 96, 114

### Test dùng information_schema

- [phong-tro-backend/tests/kt09-renewal-request.test.js](../phong-tro-backend/tests/kt09-renewal-request.test.js#L84) · 84
- [phong-tro-backend/tests/kt12-tenant-incidents.integration.test.js](../phong-tro-backend/tests/kt12-tenant-incidents.integration.test.js#L52) · 52, 196
- [phong-tro-backend/tests/phase2-moveout-account.integration.test.js](../phong-tro-backend/tests/phase2-moveout-account.integration.test.js#L64) · 64, 114, 127
- [phong-tro-backend/tests/phase3a-supplier-costs.integration.test.js](../phong-tro-backend/tests/phase3a-supplier-costs.integration.test.js#L35) · 35, 44
- [phong-tro-backend/tests/phase4-move-out-cancel.integration.test.js](../phong-tro-backend/tests/phase4-move-out-cancel.integration.test.js#L44) · 44, 51
- [phong-tro-backend/tests/phase5a-payment.integration.test.js](../phong-tro-backend/tests/phase5a-payment.integration.test.js#L90) · 90, 138
- [phong-tro-backend/tests/schema-collation.integration.test.js](../phong-tro-backend/tests/schema-collation.integration.test.js#L9) · 9, 22, 23, 25

### Test dùng SHOW INDEX

0 vị trí khớp trong phạm vi.

### Test có mã hoặc tên lỗi MySQL

- [phong-tro-backend/tests/fix04-expense-validation.test.js](../phong-tro-backend/tests/fix04-expense-validation.test.js#L41) · 41

### Backtick trong SQL

- [data2.md](../data2.md#L30) · 30, 33, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 51, 52, 53, 54, 55, 56, 57, 58, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 141, 142, 143, 144, 145, 146, 147, 150, 151, 152, 153, 154, 155, 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166, 169, 170, 171, 172, 173, 174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185, 186, 187, 188, 189, 190, 193, 194, 195, 196, 197, 198, 199, 200, 201, 202, 205, 206, 207, 208, 209, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222, 223, 224, 225, 226, 227, 228, 230, 231, 232, 233, 234, 235, 238, 239, 240, 241, 242, 243, 244, 245, 246, 247, 248, 249, 250, 251, 252, 253, 254, 257, 258, 259, 260, 261, 262, 263, 264, 265, 266, 267, 268, 269, 270, 271, 272, 273, 274, 275, 276, 277, 278, 279, 280, 281, 282, 283, 284, 285, 286, 287, 288, 289, 290, 291, 292, 293, 294, 295, 296, 297, 298, 299, 300, 301, 304, 305, 306, 307, 308, 309, 310, 311, 312, 313, 314, 315, 316, 317, 318, 319, 320, 321, 322, 323, 324, 325, 326, 327, 328, 329, 330, 331, 332, 333, 334, 335, 336, 337, 338, 339, 342, 343, 344, 345, 346, 347, 348, 349, 350, 353, 354, 355, 356, 357, 358, 359, 360, 361, 364, 365, 366, 367, 368, 369, 370, 371, 372, 373, 374, 375, 376, 377, 378, 379, 380, 381, 382, 385, 386, 387, 388, 389, 390, 391, 392, 393, 394, 395, 396, 397, 398, 399, 400, 401, 402, 405, 406, 407, 408, 409, 410, 411, 412, 413, 414, 415, 416, 417, 418, 419, 420, 421, 422, 423, 424, 425, 426, 427, 430, 431, 432, 433, 434, 435, 436, 437, 438, 439, 440, 441, 442, 443, 444, 445, 446, 447, 448, 449, 450, 451, 452, 453, 454, 455, 458, 459, 460, 461, 462, 463, 464, 465, 466, 467, 468, 469, 470, 471, 472, 473, 474, 475, 476, 479, 480, 481, 482, 483, 484, 485, 486, 487, 488, 489, 490, 491, 492, 493, 494, 495, 498, 499, 500, 501, 502, 503, 504, 505, 506, 507, 508, 509, 510, 511, 512, 513, 514, 515, 516, 517, 518, 519, 520, 521, 522, 523, 524, 525, 528, 529, 530, 531, 532, 533, 534, 535, 536, 537, 538, 539, 540, 541, 542, 543, 544, 545, 546, 549, 550, 551, 552, 553, 554, 555, 556, 557, 558, 559, 560, 561, 562, 563, 564, 565, 566, 567, 568, 569, 570, 571, 572, 575, 576, 577, 578, 579, 580, 581, 582, 583, 584, 585, 586, 587, 588, 589, 592, 593, 594, 595, 596, 597, 600, 601, 602, 603, 604, 605, 606, 607, 608, 609, 610, 611, 612, 613, 614, 615, 616, 617, 618, 619, 620, 621, 622, 623, 624, 625, 628, 629, 630, 631, 632, 633, 634, 635, 636, 637, 638, 639, 640, 641, 642, 643, 644, 645, 646, 647, 648, 649, 650, 651, 654, 655, 656, 657, 658, 659, 660, 661, 662, 663, 664, 665, 666, 667, 668, 669, 670, 671, 674, 675, 676, 677, 678, 679, 680, 681, 682, 683, 684, 685, 686, 687, 688, 691, 692, 693, 694, 695, 696, 697, 698, 699, 700, 701, 702, 705, 706, 707, 708, 709, 710, 711, 712, 713, 714, 715, 718, 719, 720, 721, 722, 723, 724, 725, 726, 727, 728, 729, 730, 731, 732, 733, 734, 735, 736, 739, 740, 741, 742, 743, 744, 745, 746, 747, 748, 749, 750, 751, 752, 753, 754, 755, 756, 757, 758, 759, 762, 763, 764, 765, 766, 767, 768, 769, 770, 771, 772, 775, 776, 777, 778, 779, 780, 781, 782, 783, 784, 785, 786, 787, 788, 789, 792, 793, 794, 795, 796, 797, 798, 799, 800, 801, 802, 803, 806, 807, 808, 809, 810, 811, 812, 813, 814, 815, 816, 817, 818, 819, 820, 821, 822, 823, 824, 825, 826, 827, 830, 831, 832, 833, 834, 835, 836, 837, 838, 839, 840, 841, 844, 845, 848, 849, 850, 851, 852, 853, 854, 855, 856, 857, 860, 861, 862, 863, 864, 865, 866, 867, 870, 871, 872, 873, 874, 875, 876, 877, 878, 879, 880, 881, 882, 883, 884, 887, 888, 889, 890, 891, 892, 893, 894, 895, 896, 897, 898, 899, 900, 901, 902, 908, 932, 936, 959, 965, 998, 1091, 1112, 1133, 1166, 1171, 1264, 1276, 1312, 1313, 1314, 1315, 1316, 1317, 1318, 1321, 1330, 1336, 1343, 1348, 1396, 1526, 1540, 1568, 1577, 1582, 1618, 1626, 1627, 1628, 1629, 1631, 1632, 1633, 1634, 1635, 1636, 1637, 1638, 1639, 1640, 1644, 1645, 1646, 1647, 1648, 1649, 1650, 1651, 1652, 1653, 1654, 1655, 1656, 1657, 1658, 1659, 1660, 1661, 1662, 1663, 1664, 1665, 1666, 1667, 1668, 1669, 1670, 1671, 1672, 1673, 1676, 1677, 1678, 1679, 1680, 1681, 1682, 1683, 1684, 1685, 1686, 1687, 1688, 1689, 1690, 1691, 1694, 1697, 1699, 1701, 1703, 1705, 1707, 1709, 1711, 1713, 1715, 1717, 1719, 1721, 1723, 1725, 1727, 1729, 1731, 1733, 1735, 1737, 1739, 1741, 1743, 1745
- [phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql](../phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql#L6) · 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 59
- [phong-tro-backend/migrations/005_room_reservations.sql](../phong-tro-backend/migrations/005_room_reservations.sql#L4) · 4, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 20, 21, 22, 23, 24
- [phong-tro-backend/migrations/006_meter_reading_history.sql](../phong-tro-backend/migrations/006_meter_reading_history.sql#L4) · 4, 6, 8, 10, 12, 14, 16, 17, 18, 19, 20
- [phong-tro-backend/migrations/007_co_tenant_identity.sql](../phong-tro-backend/migrations/007_co_tenant_identity.sql#L4) · 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18
- [phong-tro-backend/migrations/008_expense_soft_cancellation.sql](../phong-tro-backend/migrations/008_expense_soft_cancellation.sql#L3) · 3, 4, 5, 6, 7
- [phong-tro-backend/migrations/009_system_configuration.sql](../phong-tro-backend/migrations/009_system_configuration.sql#L2) · 2, 3
- [phong-tro-backend/migrations/010_contract_lifecycle_history.sql](../phong-tro-backend/migrations/010_contract_lifecycle_history.sql#L7) · 7, 8, 9, 10, 11
- [phong-tro-backend/migrations/011_room_transfer_history.sql](../phong-tro-backend/migrations/011_room_transfer_history.sql#L4) · 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22
- [phong-tro-backend/migrations/012_move_out_settlement.sql](../phong-tro-backend/migrations/012_move_out_settlement.sql#L10) · 10, 11, 12, 13, 15, 17, 18, 19, 20, 21, 23, 25, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 40, 41, 42, 43, 44, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60
- [phong-tro-backend/migrations/013_billing_debt_lifecycle.sql](../phong-tro-backend/migrations/013_billing_debt_lifecycle.sql#L14) · 14, 15, 16, 17, 18, 25, 26, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 63, 64, 65, 66, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 99, 101, 102, 103, 106, 107, 108, 109, 112, 113, 115, 116, 118, 119, 120, 121, 125, 126, 127, 128, 129, 130
- [phong-tro-backend/migrations/014_notification_event_key.sql](../phong-tro-backend/migrations/014_notification_event_key.sql#L3) · 3, 6
- [phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql](../phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql#L5) · 5, 7, 9, 12, 14, 19, 20, 21, 23, 24, 25, 26, 27, 28, 29, 30, 31
- [phong-tro-backend/migrations/016_incident_previous.sql](../phong-tro-backend/migrations/016_incident_previous.sql#L4) · 4, 6, 8
- [phong-tro-backend/migrations/017_bill_drafts_schedule.sql](../phong-tro-backend/migrations/017_bill_drafts_schedule.sql#L5) · 5, 7, 9, 11, 13, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48
- [phong-tro-backend/migrations/018_renewal_request_package.sql](../phong-tro-backend/migrations/018_renewal_request_package.sql#L4) · 4, 6
- [phong-tro-backend/migrations/019_incident_cancel_status.sql](../phong-tro-backend/migrations/019_incident_cancel_status.sql#L6) · 6
- [phong-tro-backend/migrations/020_renewal_package_case_safe.sql](../phong-tro-backend/migrations/020_renewal_package_case_safe.sql#L8) · 8, 14
- [phong-tro-backend/migrations/021_incident_cancel_case_safe.sql](../phong-tro-backend/migrations/021_incident_cancel_case_safe.sql#L8) · 8
- [phong-tro-backend/migrations/022_seed_incident_categories.sql](../phong-tro-backend/migrations/022_seed_incident_categories.sql#L3) · 3
- [phong-tro-backend/migrations/023_notification_hide.sql](../phong-tro-backend/migrations/023_notification_hide.sql#L6) · 6
- [phong-tro-backend/migrations/024_meter_replacement.sql](../phong-tro-backend/migrations/024_meter_replacement.sql#L5) · 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25
- [phong-tro-backend/migrations/025_payment_receipt_unique.sql](../phong-tro-backend/migrations/025_payment_receipt_unique.sql#L2) · 2, 3, 4, 5, 22
- [phong-tro-backend/migrations/026_payment_replacement.sql](../phong-tro-backend/migrations/026_payment_replacement.sql#L4) · 4, 5, 6, 7
- [phong-tro-backend/migrations/027_payment_surplus.sql](../phong-tro-backend/migrations/027_payment_surplus.sql#L1) · 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 24, 25, 26
- [phong-tro-backend/migrations/028_account_lock_task.sql](../phong-tro-backend/migrations/028_account_lock_task.sql#L1) · 1, 2, 3, 4, 5, 6, 7, 8, 9, 10
- [phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql#L1) · 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 51
- [phong-tro-backend/migrations/030_tenant_session_cutoff.sql](../phong-tro-backend/migrations/030_tenant_session_cutoff.sql#L2) · 2
- [phong-tro-backend/migrations/031_move_out_cancellation.sql](../phong-tro-backend/migrations/031_move_out_cancellation.sql#L1) · 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18
- [phong-tro-backend/migrations/032_payment_simulator.sql](../phong-tro-backend/migrations/032_payment_simulator.sql#L1) · 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 50, 54
- [phong-tro-backend/migrations/rollback/018_renewal_request_package.sql](../phong-tro-backend/migrations/rollback/018_renewal_request_package.sql#L4) · 4, 6
- [phong-tro-backend/migrations/rollback/019_incident_cancel_status.sql](../phong-tro-backend/migrations/rollback/019_incident_cancel_status.sql#L7) · 7
- [phong-tro-backend/migrations/rollback/025_payment_receipt_unique.sql](../phong-tro-backend/migrations/rollback/025_payment_receipt_unique.sql#L21) · 21, 22
- [phong-tro-backend/migrations/rollback/026_payment_replacement.sql](../phong-tro-backend/migrations/rollback/026_payment_replacement.sql#L4) · 4, 5
- [phong-tro-backend/migrations/rollback/027_payment_surplus.sql](../phong-tro-backend/migrations/rollback/027_payment_surplus.sql#L6) · 6, 16, 17, 18, 24
- [phong-tro-backend/migrations/rollback/028_account_lock_task.sql](../phong-tro-backend/migrations/rollback/028_account_lock_task.sql#L3) · 3, 7
- [phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql#L3) · 3, 9, 14, 18, 22
- [phong-tro-backend/migrations/rollback/030_tenant_session_cutoff.sql](../phong-tro-backend/migrations/rollback/030_tenant_session_cutoff.sql#L3) · 3, 8
- [phong-tro-backend/migrations/rollback/031_move_out_cancellation.sql](../phong-tro-backend/migrations/rollback/031_move_out_cancellation.sql#L3) · 3, 8
- [phong-tro-backend/migrations/rollback/032_payment_simulator.sql](../phong-tro-backend/migrations/rollback/032_payment_simulator.sql#L2) · 2, 6, 10, 13, 17, 21, 25
- [phong-tro-backend/tests/fixtures/legacy-25-schema.sql](../phong-tro-backend/tests/fixtures/legacy-25-schema.sql#L1) · 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 14, 15, 16, 17, 18, 19, 20, 21, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 129, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 141, 142, 143, 144, 145, 148, 149, 150, 151, 152, 153, 154, 155, 156, 157, 160, 161, 162, 163, 164, 165, 166, 167, 168, 169, 170, 171, 172, 173, 174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 186, 187, 188, 189, 190, 191, 192, 193, 194, 195, 196, 197, 200, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 224, 225, 226, 227, 228, 229, 230, 231, 232, 233, 234, 235, 236, 237, 238, 239, 240, 241, 242, 243, 244, 245, 246, 247, 248, 249, 250, 251, 252, 253, 254, 255, 256, 259, 260, 261, 262, 263, 264, 265, 268, 269, 270, 271, 272, 273, 276, 277, 278, 279, 280, 281, 282, 283, 284, 287, 288, 289, 290, 291, 292, 293, 294, 295, 296, 297, 298, 299, 300, 301, 302, 303, 304, 305, 308, 309, 310, 311, 312, 313, 314, 315, 316, 317, 318, 319, 322, 323, 324, 325, 326, 327, 328, 329, 330, 331, 332, 333, 334, 335, 336, 337, 338, 339, 342, 343, 344, 345, 346, 347, 348, 349, 350, 351, 352, 353, 356, 357, 358, 359, 360, 361, 364, 365, 366, 367, 368, 369, 370, 371, 372, 373, 374, 375, 376, 377, 378, 379, 380, 381, 384, 385, 386, 387, 388, 389, 390, 391, 392, 393, 394, 395, 396, 397, 398, 399, 400, 401, 402, 405, 406, 407, 408, 409, 410, 411, 412, 413, 414, 415, 416, 417, 418

### Ứng viên camelCase không quote trong SQL

- [data2.md](../data2.md#L1697) · 1697, 1699, 1701, 1703, 1705, 1707, 1709, 1711, 1713, 1715, 1717, 1719, 1721, 1723, 1725, 1727, 1729, 1731, 1733, 1735, 1737, 1739, 1741, 1743, 1745, 1748, 1749, 1750, 1753, 1754, 1755, 1756, 1757, 1760, 1761, 1762, 1765, 1766, 1767, 1768, 1772, 1773, 1774, 1777, 1778, 1779, 1780, 1781, 1784, 1785, 1786, 1787, 1788, 1791, 1794, 1795, 1796, 1797, 1798, 1799, 1800, 1801, 1804, 1805, 1806, 1807, 1808, 1809, 1812, 1813, 1814, 1815, 1816, 1817, 1818, 1819, 1822, 1823, 1826
- [docs/account-lock-legacy-report.sql](../docs/account-lock-legacy-report.sql#L3) · 3, 4, 5, 7, 8, 9, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21
- [phong-tro-backend/demo/scenarios.cjs](../phong-tro-backend/demo/scenarios.cjs#L45) · 45, 46, 47, 48, 49, 50
- [phong-tro-backend/demo/target.cjs](../phong-tro-backend/demo/target.cjs#L17) · 17
- [phong-tro-backend/docker-entrypoint.cjs](../phong-tro-backend/docker-entrypoint.cjs#L32) · 32
- [phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql](../phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql#L6) · 6, 8, 10, 12, 14, 16, 20, 22, 24
- [phong-tro-backend/migrations/005_room_reservations.sql](../phong-tro-backend/migrations/005_room_reservations.sql#L4) · 4
- [phong-tro-backend/migrations/006_meter_reading_history.sql](../phong-tro-backend/migrations/006_meter_reading_history.sql#L4) · 4, 6, 8, 10, 12, 14
- [phong-tro-backend/migrations/007_co_tenant_identity.sql](../phong-tro-backend/migrations/007_co_tenant_identity.sql#L4) · 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18
- [phong-tro-backend/migrations/008_expense_soft_cancellation.sql](../phong-tro-backend/migrations/008_expense_soft_cancellation.sql#L3) · 3, 4, 5, 6, 7
- [phong-tro-backend/migrations/010_contract_lifecycle_history.sql](../phong-tro-backend/migrations/010_contract_lifecycle_history.sql#L7) · 7, 8, 9
- [phong-tro-backend/migrations/012_move_out_settlement.sql](../phong-tro-backend/migrations/012_move_out_settlement.sql#L10) · 10, 11, 13, 15, 17, 18, 19, 20, 21, 23, 25, 29, 31, 32, 33, 34, 35, 36, 37, 40, 41, 42, 43, 44
- [phong-tro-backend/migrations/013_billing_debt_lifecycle.sql](../phong-tro-backend/migrations/013_billing_debt_lifecycle.sql#L72) · 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 99, 101, 102, 103, 106, 107, 108, 109, 115, 116, 118, 119, 120, 121
- [phong-tro-backend/migrations/014_notification_event_key.sql](../phong-tro-backend/migrations/014_notification_event_key.sql#L3) · 3, 6
- [phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql](../phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql#L5) · 5, 7, 9, 12, 14
- [phong-tro-backend/migrations/016_incident_previous.sql](../phong-tro-backend/migrations/016_incident_previous.sql#L4) · 4, 6, 8
- [phong-tro-backend/migrations/017_bill_drafts_schedule.sql](../phong-tro-backend/migrations/017_bill_drafts_schedule.sql#L5) · 5, 7, 9, 11, 13
- [phong-tro-backend/migrations/018_renewal_request_package.sql](../phong-tro-backend/migrations/018_renewal_request_package.sql#L4) · 4, 6
- [phong-tro-backend/migrations/019_incident_cancel_status.sql](../phong-tro-backend/migrations/019_incident_cancel_status.sql#L5) · 5
- [phong-tro-backend/migrations/023_notification_hide.sql](../phong-tro-backend/migrations/023_notification_hide.sql#L5) · 5
- [phong-tro-backend/migrations/024_meter_replacement.sql](../phong-tro-backend/migrations/024_meter_replacement.sql#L3) · 3
- [phong-tro-backend/migrations/025_payment_receipt_unique.sql](../phong-tro-backend/migrations/025_payment_receipt_unique.sql#L12) · 12, 15, 21
- [phong-tro-backend/migrations/026_payment_replacement.sql](../phong-tro-backend/migrations/026_payment_replacement.sql#L3) · 3
- [phong-tro-backend/migrations/027_payment_surplus.sql](../phong-tro-backend/migrations/027_payment_surplus.sql#L23) · 23
- [phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql#L51) · 51
- [phong-tro-backend/migrations/030_tenant_session_cutoff.sql](../phong-tro-backend/migrations/030_tenant_session_cutoff.sql#L1) · 1
- [phong-tro-backend/migrations/032_payment_simulator.sql](../phong-tro-backend/migrations/032_payment_simulator.sql#L50) · 50, 54
- [phong-tro-backend/migrations/rollback/018_renewal_request_package.sql](../phong-tro-backend/migrations/rollback/018_renewal_request_package.sql#L4) · 4, 6
- [phong-tro-backend/migrations/rollback/025_payment_receipt_unique.sql](../phong-tro-backend/migrations/rollback/025_payment_receipt_unique.sql#L5) · 5, 10, 12, 16, 17
- [phong-tro-backend/migrations/rollback/026_payment_replacement.sql](../phong-tro-backend/migrations/rollback/026_payment_replacement.sql#L3) · 3
- [phong-tro-backend/migrations/rollback/027_payment_surplus.sql](../phong-tro-backend/migrations/rollback/027_payment_surplus.sql#L3) · 3, 15
- [phong-tro-backend/migrations/rollback/028_account_lock_task.sql](../phong-tro-backend/migrations/rollback/028_account_lock_task.sql#L1) · 1
- [phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql#L2) · 2, 8, 14
- [phong-tro-backend/migrations/rollback/030_tenant_session_cutoff.sql](../phong-tro-backend/migrations/rollback/030_tenant_session_cutoff.sql#L1) · 1
- [phong-tro-backend/migrations/rollback/031_move_out_cancellation.sql](../phong-tro-backend/migrations/rollback/031_move_out_cancellation.sql#L1) · 1
- [phong-tro-backend/migrations/rollback/032_payment_simulator.sql](../phong-tro-backend/migrations/rollback/032_payment_simulator.sql#L2) · 2, 6, 13, 17
- [phong-tro-backend/scripts/check-invariants.js](../phong-tro-backend/scripts/check-invariants.js#L7) · 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 40, 42, 48, 49, 50, 51, 53, 54, 55, 56
- [phong-tro-backend/scripts/merge-history-2026.sql](../phong-tro-backend/scripts/merge-history-2026.sql#L21) · 21, 22, 23, 26, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 43, 44, 45, 46, 48, 51, 52, 55, 56, 59, 60, 61, 62, 63, 66, 67, 68, 79, 80, 81, 82, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 96, 97, 99, 100, 101, 102, 103, 104, 105, 106, 107, 109, 110, 111, 112, 113, 115, 116, 117, 119, 120, 121, 123, 124, 125, 126, 129, 130, 141, 142, 170, 171, 172, 175, 176, 177, 180, 181, 182, 185, 186, 187, 190, 191, 192, 195, 196, 197, 200, 201, 202, 206, 207, 208, 209, 210, 211, 212, 213
- [phong-tro-backend/scripts/premerge-history-2026.sql](../phong-tro-backend/scripts/premerge-history-2026.sql#L12) · 12, 13, 14, 17, 18, 19, 20, 22, 25, 26, 27, 30, 31, 32, 33, 46, 47, 48, 49, 55, 56, 57, 58, 63, 64, 69, 70, 73, 74, 75, 77, 78, 79, 80, 84, 85, 89, 90, 91, 92, 93, 96, 97, 100, 101, 102, 104, 107, 108, 110, 113, 114, 117, 118, 122, 124, 125, 126, 130, 131, 133, 134, 138, 139, 141, 143, 144, 148, 149, 151, 155, 156, 157, 158, 160, 161, 162, 163, 164, 165, 166, 167, 173, 174, 187, 188
- [phong-tro-backend/scripts/run-test-suite.js](../phong-tro-backend/scripts/run-test-suite.js#L96) · 96, 131, 136, 137
- [phong-tro-backend/scripts/seed-history-2026.sql](../phong-tro-backend/scripts/seed-history-2026.sql#L25) · 25, 26, 27, 28, 29, 30, 31, 33, 34, 35, 36, 37, 38, 40, 43, 44, 45, 46, 47, 48, 50, 51, 52, 54, 55, 56, 57, 58, 59, 60, 61, 62, 70, 74, 75, 76, 77, 85, 86, 87, 88, 97, 101, 102, 103, 104, 114, 115, 121, 122, 123, 124, 134, 135, 137, 138, 139, 140, 156, 157, 158, 180, 181, 182, 183, 184, 188, 189, 190, 201, 202, 205, 207, 208, 209, 210, 212, 217, 218, 226, 227, 228, 237, 238, 239, 240, 241, 248, 249, 250, 259, 260, 261, 278, 279, 280, 289, 290, 291, 292, 303, 304, 305, 306, 322, 323, 324, 327, 328, 330, 331, 333, 334
- [phong-tro-backend/scripts/verify-g2-migrations.js](../phong-tro-backend/scripts/verify-g2-migrations.js#L41) · 41, 44, 46
- [phong-tro-backend/scripts/verify-history-2026.sql](../phong-tro-backend/scripts/verify-history-2026.sql#L26) · 26, 27, 28, 29, 31, 35, 36, 38, 39, 43, 44, 45, 46, 47, 48, 51, 52, 53, 54, 55, 56, 67, 68, 69, 71, 72, 74, 75, 76, 77, 80, 81, 82, 83, 87, 88, 89, 95, 96, 99, 100, 101, 102, 104, 107, 108, 111, 112, 113, 114, 118, 119, 122, 123, 125, 126, 127, 129, 130, 131, 132
- [phong-tro-backend/scripts/verify-migrations.js](../phong-tro-backend/scripts/verify-migrations.js#L68) · 68, 69, 70, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 98, 99, 101, 102
- [phong-tro-backend/src/services/dashboardInsights.service.js](../phong-tro-backend/src/services/dashboardInsights.service.js#L46) · 46, 47, 48, 49, 64, 65, 66, 67, 68, 73, 74, 75, 76, 77, 78, 79, 80, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97
- [phong-tro-backend/src/services/dashboardSummary.service.js](../phong-tro-backend/src/services/dashboardSummary.service.js#L44) · 44, 45, 46, 47, 51, 52, 53, 54, 55, 56, 57, 58
- [phong-tro-backend/src/services/paymentReconciliation.service.js](../phong-tro-backend/src/services/paymentReconciliation.service.js#L31) · 31, 32, 33, 34, 35, 36, 37, 39, 40, 41, 42, 43, 44, 46, 47, 48, 49, 50, 51, 52, 53, 60, 61, 62, 63, 64, 65, 66
- [phong-tro-backend/tests/kt12-tenant-incidents.integration.test.js](../phong-tro-backend/tests/kt12-tenant-incidents.integration.test.js#L197) · 197
- [phong-tro-backend/tests/phase2-moveout-account.integration.test.js](../phong-tro-backend/tests/phase2-moveout-account.integration.test.js#L64) · 64, 114, 127
- [phong-tro-backend/tests/phase3a-supplier-costs.integration.test.js](../phong-tro-backend/tests/phase3a-supplier-costs.integration.test.js#L35) · 35
- [phong-tro-backend/tests/phase4-move-out-cancel.integration.test.js](../phong-tro-backend/tests/phase4-move-out-cancel.integration.test.js#L44) · 44, 53
- [phong-tro-backend/tests/phase5a-payment.integration.test.js](../phong-tro-backend/tests/phase5a-payment.integration.test.js#L138) · 138
- [phong-tro-backend/tests/upload-filesystem.test.js](../phong-tro-backend/tests/upload-filesystem.test.js#L77) · 77
- [phong-tro-backend/tests/zz-dashboard-insights.integration.test.js](../phong-tro-backend/tests/zz-dashboard-insights.integration.test.js#L96) · 96, 97, 98, 99, 100, 101, 102, 114, 115, 116, 117, 118

### IF viết trong SQL

- [phong-tro-backend/demo/start.cjs](../phong-tro-backend/demo/start.cjs#L22) · 22, 26, 30, 31, 37
- [phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql](../phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql#L6) · 6, 8, 10, 12, 14, 16, 20, 22, 24
- [phong-tro-backend/migrations/005_room_reservations.sql](../phong-tro-backend/migrations/005_room_reservations.sql#L4) · 4
- [phong-tro-backend/migrations/006_meter_reading_history.sql](../phong-tro-backend/migrations/006_meter_reading_history.sql#L4) · 4, 6, 8, 10, 12, 14
- [phong-tro-backend/migrations/007_co_tenant_identity.sql](../phong-tro-backend/migrations/007_co_tenant_identity.sql#L4) · 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18
- [phong-tro-backend/migrations/008_expense_soft_cancellation.sql](../phong-tro-backend/migrations/008_expense_soft_cancellation.sql#L3) · 3, 4, 5, 6, 7
- [phong-tro-backend/migrations/010_contract_lifecycle_history.sql](../phong-tro-backend/migrations/010_contract_lifecycle_history.sql#L7) · 7, 8, 9
- [phong-tro-backend/migrations/012_move_out_settlement.sql](../phong-tro-backend/migrations/012_move_out_settlement.sql#L10) · 10, 11, 13, 15, 17, 18, 19, 20, 21, 23, 25, 29, 31, 32, 33, 34, 35, 36, 37, 40, 41, 42, 43, 44
- [phong-tro-backend/migrations/013_billing_debt_lifecycle.sql](../phong-tro-backend/migrations/013_billing_debt_lifecycle.sql#L20) · 20, 31, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 99, 101, 102, 103, 106, 107, 108, 109, 115, 116, 118, 119, 120, 121
- [phong-tro-backend/migrations/014_notification_event_key.sql](../phong-tro-backend/migrations/014_notification_event_key.sql#L3) · 3, 6
- [phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql](../phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql#L5) · 5, 7, 9, 12, 14, 24, 25
- [phong-tro-backend/migrations/016_incident_previous.sql](../phong-tro-backend/migrations/016_incident_previous.sql#L4) · 4, 6, 8
- [phong-tro-backend/migrations/017_bill_drafts_schedule.sql](../phong-tro-backend/migrations/017_bill_drafts_schedule.sql#L5) · 5, 7, 9, 11, 13
- [phong-tro-backend/migrations/018_renewal_request_package.sql](../phong-tro-backend/migrations/018_renewal_request_package.sql#L4) · 4, 6
- [phong-tro-backend/migrations/019_incident_cancel_status.sql](../phong-tro-backend/migrations/019_incident_cancel_status.sql#L3) · 3, 6
- [phong-tro-backend/migrations/020_renewal_package_case_safe.sql](../phong-tro-backend/migrations/020_renewal_package_case_safe.sql#L4) · 4, 10
- [phong-tro-backend/migrations/021_incident_cancel_case_safe.sql](../phong-tro-backend/migrations/021_incident_cancel_case_safe.sql#L4) · 4
- [phong-tro-backend/migrations/023_notification_hide.sql](../phong-tro-backend/migrations/023_notification_hide.sql#L3) · 3
- [phong-tro-backend/migrations/024_meter_replacement.sql](../phong-tro-backend/migrations/024_meter_replacement.sql#L3) · 3
- [phong-tro-backend/migrations/025_payment_receipt_unique.sql](../phong-tro-backend/migrations/025_payment_receipt_unique.sql#L20) · 20
- [phong-tro-backend/migrations/026_payment_replacement.sql](../phong-tro-backend/migrations/026_payment_replacement.sql#L1) · 1
- [phong-tro-backend/migrations/027_payment_surplus.sql](../phong-tro-backend/migrations/027_payment_surplus.sql#L21) · 21
- [phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql#L51) · 51
- [phong-tro-backend/migrations/030_tenant_session_cutoff.sql](../phong-tro-backend/migrations/030_tenant_session_cutoff.sql#L1) · 1
- [phong-tro-backend/migrations/032_payment_simulator.sql](../phong-tro-backend/migrations/032_payment_simulator.sql#L50) · 50, 54
- [phong-tro-backend/migrations/rollback/018_renewal_request_package.sql](../phong-tro-backend/migrations/rollback/018_renewal_request_package.sql#L3) · 3, 4, 6
- [phong-tro-backend/migrations/rollback/019_incident_cancel_status.sql](../phong-tro-backend/migrations/rollback/019_incident_cancel_status.sql#L5) · 5, 7
- [phong-tro-backend/migrations/rollback/026_payment_replacement.sql](../phong-tro-backend/migrations/rollback/026_payment_replacement.sql#L1) · 1
- [phong-tro-backend/migrations/rollback/027_payment_surplus.sql](../phong-tro-backend/migrations/rollback/027_payment_surplus.sql#L6) · 6, 24
- [phong-tro-backend/migrations/rollback/028_account_lock_task.sql](../phong-tro-backend/migrations/rollback/028_account_lock_task.sql#L3) · 3
- [phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql#L3) · 3, 9, 14, 18, 22, 26
- [phong-tro-backend/migrations/rollback/030_tenant_session_cutoff.sql](../phong-tro-backend/migrations/rollback/030_tenant_session_cutoff.sql#L3) · 3
- [phong-tro-backend/migrations/rollback/031_move_out_cancellation.sql](../phong-tro-backend/migrations/rollback/031_move_out_cancellation.sql#L3) · 3
- [phong-tro-backend/migrations/rollback/032_payment_simulator.sql](../phong-tro-backend/migrations/rollback/032_payment_simulator.sql#L2) · 2, 6, 12, 13, 17, 21, 25
- [phong-tro-backend/scripts/check-invariants.js](../phong-tro-backend/scripts/check-invariants.js#L19) · 19, 21, 22, 23, 24, 25
- [phong-tro-backend/scripts/run-test-suite.js](../phong-tro-backend/scripts/run-test-suite.js#L128) · 128, 134
- [phong-tro-backend/scripts/verify-migrations.js](../phong-tro-backend/scripts/verify-migrations.js#L48) · 48, 102

## SQL được theo dõi

- [docs/account-lock-legacy-report.sql](../docs/account-lock-legacy-report.sql)
- [phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql](../phong-tro-backend/migrations/004_uuid_lifecycle_and_audit.sql)
- [phong-tro-backend/migrations/005_room_reservations.sql](../phong-tro-backend/migrations/005_room_reservations.sql)
- [phong-tro-backend/migrations/006_meter_reading_history.sql](../phong-tro-backend/migrations/006_meter_reading_history.sql)
- [phong-tro-backend/migrations/007_co_tenant_identity.sql](../phong-tro-backend/migrations/007_co_tenant_identity.sql)
- [phong-tro-backend/migrations/008_expense_soft_cancellation.sql](../phong-tro-backend/migrations/008_expense_soft_cancellation.sql)
- [phong-tro-backend/migrations/009_system_configuration.sql](../phong-tro-backend/migrations/009_system_configuration.sql)
- [phong-tro-backend/migrations/010_contract_lifecycle_history.sql](../phong-tro-backend/migrations/010_contract_lifecycle_history.sql)
- [phong-tro-backend/migrations/011_room_transfer_history.sql](../phong-tro-backend/migrations/011_room_transfer_history.sql)
- [phong-tro-backend/migrations/012_move_out_settlement.sql](../phong-tro-backend/migrations/012_move_out_settlement.sql)
- [phong-tro-backend/migrations/013_billing_debt_lifecycle.sql](../phong-tro-backend/migrations/013_billing_debt_lifecycle.sql)
- [phong-tro-backend/migrations/014_notification_event_key.sql](../phong-tro-backend/migrations/014_notification_event_key.sql)
- [phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql](../phong-tro-backend/migrations/015_receipt_revenue_snapshot.sql)
- [phong-tro-backend/migrations/016_incident_previous.sql](../phong-tro-backend/migrations/016_incident_previous.sql)
- [phong-tro-backend/migrations/017_bill_drafts_schedule.sql](../phong-tro-backend/migrations/017_bill_drafts_schedule.sql)
- [phong-tro-backend/migrations/018_renewal_request_package.sql](../phong-tro-backend/migrations/018_renewal_request_package.sql)
- [phong-tro-backend/migrations/019_incident_cancel_status.sql](../phong-tro-backend/migrations/019_incident_cancel_status.sql)
- [phong-tro-backend/migrations/020_renewal_package_case_safe.sql](../phong-tro-backend/migrations/020_renewal_package_case_safe.sql)
- [phong-tro-backend/migrations/021_incident_cancel_case_safe.sql](../phong-tro-backend/migrations/021_incident_cancel_case_safe.sql)
- [phong-tro-backend/migrations/022_seed_incident_categories.sql](../phong-tro-backend/migrations/022_seed_incident_categories.sql)
- [phong-tro-backend/migrations/023_notification_hide.sql](../phong-tro-backend/migrations/023_notification_hide.sql)
- [phong-tro-backend/migrations/024_meter_replacement.sql](../phong-tro-backend/migrations/024_meter_replacement.sql)
- [phong-tro-backend/migrations/025_payment_receipt_unique.sql](../phong-tro-backend/migrations/025_payment_receipt_unique.sql)
- [phong-tro-backend/migrations/026_payment_replacement.sql](../phong-tro-backend/migrations/026_payment_replacement.sql)
- [phong-tro-backend/migrations/027_payment_surplus.sql](../phong-tro-backend/migrations/027_payment_surplus.sql)
- [phong-tro-backend/migrations/028_account_lock_task.sql](../phong-tro-backend/migrations/028_account_lock_task.sql)
- [phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/029_supplier_costs_and_period_locks.sql)
- [phong-tro-backend/migrations/030_tenant_session_cutoff.sql](../phong-tro-backend/migrations/030_tenant_session_cutoff.sql)
- [phong-tro-backend/migrations/031_move_out_cancellation.sql](../phong-tro-backend/migrations/031_move_out_cancellation.sql)
- [phong-tro-backend/migrations/032_payment_simulator.sql](../phong-tro-backend/migrations/032_payment_simulator.sql)
- [phong-tro-backend/migrations/rollback/018_renewal_request_package.sql](../phong-tro-backend/migrations/rollback/018_renewal_request_package.sql)
- [phong-tro-backend/migrations/rollback/019_incident_cancel_status.sql](../phong-tro-backend/migrations/rollback/019_incident_cancel_status.sql)
- [phong-tro-backend/migrations/rollback/025_payment_receipt_unique.sql](../phong-tro-backend/migrations/rollback/025_payment_receipt_unique.sql)
- [phong-tro-backend/migrations/rollback/026_payment_replacement.sql](../phong-tro-backend/migrations/rollback/026_payment_replacement.sql)
- [phong-tro-backend/migrations/rollback/027_payment_surplus.sql](../phong-tro-backend/migrations/rollback/027_payment_surplus.sql)
- [phong-tro-backend/migrations/rollback/028_account_lock_task.sql](../phong-tro-backend/migrations/rollback/028_account_lock_task.sql)
- [phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql](../phong-tro-backend/migrations/rollback/029_supplier_costs_and_period_locks.sql)
- [phong-tro-backend/migrations/rollback/030_tenant_session_cutoff.sql](../phong-tro-backend/migrations/rollback/030_tenant_session_cutoff.sql)
- [phong-tro-backend/migrations/rollback/031_move_out_cancellation.sql](../phong-tro-backend/migrations/rollback/031_move_out_cancellation.sql)
- [phong-tro-backend/migrations/rollback/032_payment_simulator.sql](../phong-tro-backend/migrations/rollback/032_payment_simulator.sql)
- [phong-tro-backend/scripts/merge-history-2026.sql](../phong-tro-backend/scripts/merge-history-2026.sql)
- [phong-tro-backend/scripts/premerge-history-2026.sql](../phong-tro-backend/scripts/premerge-history-2026.sql)
- [phong-tro-backend/scripts/seed-history-2026.sql](../phong-tro-backend/scripts/seed-history-2026.sql)
- [phong-tro-backend/scripts/verify-history-2026.sql](../phong-tro-backend/scripts/verify-history-2026.sql)
- [phong-tro-backend/tests/fixtures/legacy-25-schema.sql](../phong-tro-backend/tests/fixtures/legacy-25-schema.sql)
- [data2.md](../data2.md)
