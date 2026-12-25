# Hợp đồng API

Hợp đồng giữa frontend và backend. Hai bên code theo file này; thiếu hoặc sai thì dừng và hỏi, không tự sửa. Quy tắc nghiệp vụ nằm ở [FSD](analysis/02-fsd.md), không chép lại ở đây. Quyền theo từng vai trò: [ma trận quyền](permission-matrix.md).

## 1. Quy ước

- Gốc: `/api`. JSON, UTF-8, tên trường `camelCase`. Gửi token qua `Authorization: Bearer <token>`.
- Cột Quyền: "Công khai", "Đăng nhập", hoặc mã quyền. "`A` hoặc `B`" nghĩa là có một trong hai.
- Ngày: `yyyy-MM-dd`. Thời điểm: ISO 8601 có múi giờ, ví dụ `2027-01-15T09:30:00+07:00`. Tiền: số nguyên VND.
- `id` là số, trừ người dùng (`id` là UUID của Keycloak) và vai trò (dùng tên).
- PUT gửi đủ mọi trường sửa được. Trường không bắt buộc mà trống thì gửi `null`.
- Mã thành công: GET, PUT 200; POST tạo mới 201; DELETE và thao tác không trả dữ liệu 204. Ngoại lệ ghi ở từng API.

**Phân trang.** Tham số `page` (từ 0), `size` (mặc định 20, lớn hơn 100 thì cắt về 100), `sort` dạng `field,asc` hoặc `field,desc`. `page` âm, `size` nhỏ hơn 1 hoặc `sort` không được hỗ trợ: 400. Kết quả:

```json
{ "items": [], "page": 0, "size": 20, "totalItems": 0, "totalPages": 0 }
```

**Lỗi.** Mọi lỗi cùng một dạng. `message` là tiếng Việt, hiển thị được ngay. `errors` có một phần tử cho mỗi trường sai hoặc mỗi lý do từ chối; không có thì là mảng rỗng.

```json
{
  "status": 400,
  "code": "BORROW_NOT_ALLOWED",
  "message": "Độc giả không đủ điều kiện mượn",
  "errors": [
    { "field": null, "code": "CARD_EXPIRED", "message": "Thẻ đã hết hạn" },
    { "field": null, "code": "UNPAID_FINE", "message": "Còn khoản phạt chưa đóng" }
  ]
}
```

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Dữ liệu sai định dạng, thiếu, ngoài khoảng |
| 400 | Mã nghiệp vụ (mục 9) | Vi phạm quy định |
| 401 | `UNAUTHENTICATED` | Thiếu token, token sai hoặc hết hạn |
| 403 | `FORBIDDEN` | Thiếu quyền |
| 404 | `NOT_FOUND` | Không có, hoặc không thuộc về người gọi |
| 405 | `METHOD_NOT_ALLOWED` | Đường dẫn có nhưng không nhận phương thức này |
| 409 | `CONFLICT` hoặc mã nghiệp vụ | Trùng dữ liệu, đang được sử dụng, đã xử lý rồi |
| 500 | `INTERNAL_ERROR` | Lỗi không lường trước, không lộ chi tiết |
| 502 | `KEYCLOAK_UNAVAILABLE` | Keycloak không phản hồi; không có gì thay đổi |

**File tải về** (export, báo cáo, biên nhận): trả nhị phân kèm `Content-Disposition`. Export theo bộ lọc nhận đúng tham số lọc của danh sách tương ứng, bỏ qua phân trang.

## 2. Tài khoản của tôi

| API | Quyền | FR | SCR |
|---|---|---|---|
| `GET /api/me` | Đăng nhập | FR-03 | SCR-05 |
| `PUT /api/me/profile` | Đăng nhập | FR-23 | SCR-05 |
| `GET /api/me/recommendations` | Đăng nhập | FR-17 | SCR-02 |
| `GET /api/me/notifications` | Đăng nhập | FR-40 | SCR-05 |
| `GET /api/me/notifications/unread-count` | Đăng nhập | FR-40 | SCR-05 |
| `POST /api/me/notifications/{id}/read` | Đăng nhập | FR-40 | SCR-05 |
| `POST /api/me/notifications/read-all` | Đăng nhập | FR-40 | SCR-05 |

`GET /api/me`: giao diện gọi ngay sau đăng nhập. Người có vai trò `READER` chưa có hồ sơ thì hệ thống tạo hồ sơ trong lần gọi này (vẫn trả 200).

```json
{
  "id": "5f0c…", "username": "docgia01", "email": "docgia01@example.com", "fullName": "Nguyễn An",
  "roles": ["READER"],
  "permissions": ["LOAN_VIEW_OWN", "LOAN_RENEW_OWN", "RESERVATION_OWN"],
  "reader": {
    "id": 12, "cardNumber": "DG000012", "fullName": "Nguyễn An", "email": "docgia01@example.com",
    "phone": null, "type": "STUDENT", "cardExpiryDate": "2027-12-23", "status": "ACTIVE"
  }
}
```

- `reader` là `null` khi không có hồ sơ độc giả.
- Hồ sơ trùng email (CH-07): hồ sơ có cùng email mà chưa gắn tài khoản thì gắn vào tài khoản này, chỉ khi email đã xác minh. Email đã gắn tài khoản khác: `reader` là `null` và `readerIssue` là `EMAIL_IN_USE`; giao diện báo liên hệ thủ thư. Bình thường không có `readerIssue`.
- `PUT /api/me/profile`: gửi `{ fullName, phone }`, trả `reader`. Không có hồ sơ: 404. Trường khác gửi lên thì bỏ qua.
- `recommendations`: tham số `limit` (mặc định 8, tối đa 20). Trả mảng thẻ sách (mục 4). Không có hồ sơ độc giả thì trả sách được mượn nhiều.
- Thông báo: `{ id, type, title, content, createdAt, read }`, mới nhất trước, phân trang như mục 1. `type` là `DUE_SOON`, `OVERDUE`, `RESERVATION_READY` hoặc `SYSTEM`. Đánh dấu đã đọc: 204; thông báo của người khác: 404. `unread-count` trả `{ "count": 3 }`.

## 3. Vai trò, quyền, người dùng, nhật ký

| API | Quyền | FR | SCR |
|---|---|---|---|
| `GET /api/roles` | `ROLE_MANAGE` hoặc `USER_MANAGE` | FR-06 | SCR-15, SCR-16 |
| `POST /api/roles` | `ROLE_MANAGE` | FR-06 | SCR-16 |
| `PUT /api/roles/{name}` | `ROLE_MANAGE` | FR-06 | SCR-16 |
| `DELETE /api/roles/{name}` | `ROLE_MANAGE` | FR-06 | SCR-16 |
| `GET /api/permissions` | `ROLE_MANAGE` | FR-07 | SCR-16 |
| `GET /api/role-permissions` | `ROLE_MANAGE` | FR-07 | SCR-16 |
| `PUT /api/roles/{name}/permissions` | `ROLE_MANAGE` | FR-07 | SCR-16 |
| `GET /api/users` | `USER_MANAGE` | FR-08 | SCR-15 |
| `POST /api/users` | `USER_MANAGE` | FR-08 | SCR-15 |
| `GET /api/users/{id}` | `USER_MANAGE` | FR-08 | SCR-15 |
| `PUT /api/users/{id}` | `USER_MANAGE` | FR-08 | SCR-15 |
| `PUT /api/users/{id}/enabled` | `USER_MANAGE` | FR-09 | SCR-15 |
| `PUT /api/users/{id}/roles` | `USER_MANAGE` | FR-09 | SCR-15 |
| `POST /api/users/{id}/reset-password` | `USER_MANAGE` | FR-09 | SCR-15 |
| `GET /api/audit-logs` | `AUDIT_VIEW` | FR-10 | SCR-18 |

- Vai trò: `{ name, description, system }`; `system` là `true` với `ADMIN`, `LIBRARIAN`, `READER`. Danh sách không phân trang. POST gửi `{ name, description }`; PUT gửi `{ description }`; cả hai trả về vai trò. Tên khớp `^[A-Z][A-Z0-9_]{2,30}$`; vai trò có tên không khớp (vai trò nội bộ của Keycloak) coi như không tồn tại. Xóa vai trò hệ thống: 400 `SYSTEM_ROLE`.
- `GET /api/permissions`: mảng `{ code, name, module }`.
- `GET /api/role-permissions`: mảng `{ roleName, permissionCodes }`, mỗi vai trò một phần tử, kể cả vai trò chưa có quyền.
- `PUT /api/roles/{name}/permissions`: gửi `{ permissionCodes: [...] }`, thay toàn bộ quyền của **một** vai trò. Bỏ `ROLE_MANAGE` khỏi `ADMIN`: 400 `ADMIN_ROLE_MANAGE_REQUIRED`. Trả về `{ roleName, permissionCodes }` sau khi lưu. Mã quyền không có: 400 `VALIDATION_ERROR`, `errors[].code` là `UNKNOWN_PERMISSION`.
- Người dùng: `{ id, username, email, firstName, lastName, enabled, roles, createdAt }`. Lọc: `q`, `role`, `enabled`.
- POST người dùng: `{ username, email, firstName, lastName, temporaryPassword, roles }`; `temporaryPassword` từ 8 ký tự, `roles` ít nhất một. PUT: `{ email, firstName, lastName }`; tên đăng nhập không sửa được.
- `enabled`: gửi `{ enabled }`. Tự khóa mình: 400 `CANNOT_LOCK_SELF`. Khóa thì đồng thời kết thúc các phiên Keycloak của người đó.
- `roles`: gửi `{ roles: [...] }`, thay toàn bộ, ít nhất một.
- Chống leo thang quyền (CH-08): người không có `ROLE_MANAGE` chỉ được gán hoặc thu hồi vai trò mà mọi quyền của nó họ đều có; ngược lại 403. Không ai tự thu hồi vai trò `ADMIN` của mình: 400 `CANNOT_REMOVE_OWN_ADMIN`. Áp dụng cả khi tạo người dùng.
- Mở rộng CH-08: người không có `ROLE_MANAGE` không được sửa thông tin, khóa, mở khóa hay đặt lại mật khẩu của người có vai trò chứa quyền mà mình không có: 403. Tự sửa thông tin của mình thì được.
- `reset-password`: Keycloak gửi email, trả 204. Tài khoản đang bị khóa: 400 `USER_DISABLED`. Chưa có email: 400 `USER_EMAIL_MISSING`.
- Nhật ký: `{ id, occurredAt, username, action, entityType, entityId, detail, ipAddress }`, mới nhất trước. Lọc: `username`, `action`, `from`, `to` (ngày, tính cả hai đầu).

## 4. Danh mục và sách

| API | Quyền | FR | SCR |
|---|---|---|---|
| `GET /api/categories` | Công khai | FR-11 | SCR-03, SCR-07, SCR-08 |
| `POST /api/categories` | `BOOK_MANAGE` | FR-11 | SCR-08 |
| `PUT /api/categories/{id}` | `BOOK_MANAGE` | FR-11 | SCR-08 |
| `DELETE /api/categories/{id}` | `BOOK_MANAGE` | FR-11 | SCR-08 |
| `GET /api/authors` | Công khai | FR-11 | SCR-03, SCR-07, SCR-08 |
| `POST /api/authors` | `BOOK_MANAGE` | FR-11 | SCR-08 |
| `PUT /api/authors/{id}` | `BOOK_MANAGE` | FR-11 | SCR-08 |
| `DELETE /api/authors/{id}` | `BOOK_MANAGE` | FR-11 | SCR-08 |
| `GET /api/publishers` | Công khai | FR-11 | SCR-03, SCR-07, SCR-08 |
| `POST /api/publishers` | `BOOK_MANAGE` | FR-11 | SCR-08 |
| `PUT /api/publishers/{id}` | `BOOK_MANAGE` | FR-11 | SCR-08 |
| `DELETE /api/publishers/{id}` | `BOOK_MANAGE` | FR-11 | SCR-08 |
| `GET /api/books` | Công khai | FR-15 | SCR-02, SCR-03, SCR-07 |
| `GET /api/books/{id}` | Công khai | FR-16 | SCR-04, SCR-07 |
| `GET /api/books/{id}/similar` | Công khai | FR-16 | SCR-04 |
| `POST /api/books` | `BOOK_MANAGE` | FR-12 | SCR-07 |
| `PUT /api/books/{id}` | `BOOK_MANAGE` | FR-12 | SCR-07 |
| `DELETE /api/books/{id}` | `BOOK_MANAGE` | FR-12 | SCR-07 |
| `GET /api/books/{id}/cover` | Công khai | FR-13 | SCR-02, SCR-03, SCR-04, SCR-06, SCR-07 |
| `PUT /api/books/{id}/cover` | `BOOK_MANAGE` | FR-13 | SCR-07 |
| `GET /api/books/{id}/copies` | `BOOK_VIEW` | FR-14 | SCR-07 |
| `POST /api/books/{id}/copies` | `BOOK_MANAGE` | FR-14 | SCR-07 |
| `PUT /api/copies/{id}` | `BOOK_MANAGE` | FR-14 | SCR-07 |
| `DELETE /api/copies/{id}` | `BOOK_MANAGE` | FR-14 | SCR-07 |
| `GET /api/books/import-template` | `BOOK_IMPORT` | FR-18 | SCR-07 |
| `POST /api/books/import` | `BOOK_IMPORT` | FR-18 | SCR-07 |
| `GET /api/books/export` | `BOOK_IMPORT` | FR-19 | SCR-07 |

- Danh mục: `{ id, name, description }`. Lọc `q`; phân trang, mặc định theo tên. Trùng tên hoặc đang được dùng: 409.
- `GET /api/books`: lọc `q`, `categoryId`, `authorId`, `publisherId`, `yearFrom`, `yearTo`, `available` (`true` là chỉ còn sách). `sort`: `title`, `publishYear`, `createdAt`; mặc định `createdAt,desc`. "Sách mới" ở trang chủ dùng API này với `size=8`.
- Thẻ sách: `{ id, isbn, title, authors: [{id, name}], category: {id, name}, publisher: {id, name}, publishYear, coverUrl, totalCopies, availableCopies }`. `coverUrl` là `null` khi chưa có ảnh.
- Chi tiết sách: thẻ sách thêm `description`, `price`.
- `similar`: tham số `limit` (mặc định 8, tối đa 20), trả mảng thẻ sách.
- POST, PUT sách: `{ isbn, title, authorIds, categoryId, publisherId, publishYear, description, price }`, trả chi tiết sách.
- `PUT …/cover`: `multipart/form-data`, trường `file`, trả 204. Sai loại hoặc quá 2 MB: 400 `INVALID_FILE`.
- Bản sao: `{ id, barcode, shelfLocation, status }`. POST gửi `{ barcode, shelfLocation }`, trạng thái ban đầu `AVAILABLE`. PUT gửi `{ shelfLocation, status }`. Kết quả có thể là `RESERVED` nếu có người đang chờ (FR-31).
- PUT bản sao đổi trạng thái sang hoặc khỏi `BORROWED`, `RESERVED`: 400 `COPY_STATUS_NOT_EDITABLE`. Giữ nguyên trạng thái đó và chỉ sửa kệ thì được.

**Import.** `multipart/form-data`: `file`, `skipInvalidRows` (mặc định `false`). Cột theo thứ tự: ISBN, Tên sách, Tác giả, Thể loại, Nhà xuất bản, Năm, Giá, Mô tả, Mã vạch, Vị trí kệ. Nhiều tác giả hoặc nhiều mã vạch cách nhau bằng dấu `;`. Mã vạch được để trống. Tác giả, thể loại, nhà xuất bản phải có sẵn trong danh mục; ISBN hoặc mã vạch đã có, hoặc trùng trong file, là lỗi dòng.

Đọc được file thì luôn trả 200 kèm kết quả, kể cả khi không ghi dòng nào. File hỏng, sai mẫu, quá 5 MB: 400 `INVALID_FILE`.

```json
{ "importedRows": 0, "skippedRows": 0, "errors": [ { "row": 5, "message": "Giá sách phải lớn hơn 0" } ] }
```

`row` là số dòng trong Excel, dòng tiêu đề là 1.

## 5. Độc giả

| API | Quyền | FR | SCR |
|---|---|---|---|
| `GET /api/readers` | `READER_VIEW` | FR-20 | SCR-09 |
| `GET /api/readers/{id}` | `READER_VIEW` | FR-20 | SCR-09 |
| `POST /api/readers` | `READER_MANAGE` | FR-21 | SCR-09 |
| `PUT /api/readers/{id}` | `READER_MANAGE` | FR-21 | SCR-09 |
| `POST /api/readers/{id}/extend-card` | `READER_MANAGE` | FR-21 | SCR-09 |
| `PUT /api/readers/{id}/status` | `READER_MANAGE` | FR-21 | SCR-09 |
| `GET /api/readers/export` | `READER_VIEW` | FR-22 | SCR-09 |

- Độc giả: `{ id, cardNumber, fullName, email, phone, type, cardExpiryDate, status, openLoanCount, unpaidFineCount }`. Lọc: `q`, `type`, `status`. `sort`: `cardNumber`, `fullName`, `cardExpiryDate`.
- POST: `{ fullName, email, phone, type, cardExpiryDate }`. PUT: `{ fullName, email, phone, type }`; hạn thẻ chỉ đổi qua gia hạn. Trùng email: 409.
- `extend-card`: gửi `{ months }` từ 1 đến 48, trả độc giả (200). Thẻ còn hạn thì cộng từ hạn cũ, đã hết hạn thì cộng từ hôm nay.
- `status`: gửi `{ status }` là `ACTIVE` hoặc `LOCKED`.

## 6. Quy định, mượn, trả

| API | Quyền | FR | SCR |
|---|---|---|---|
| `GET /api/loan-rules` | Đăng nhập | FR-24 | SCR-17 |
| `PUT /api/loan-rules` | `ROLE_MANAGE` | FR-24 | SCR-17 |
| `GET /api/loans/eligibility` | `LOAN_CREATE` | FR-25 | SCR-10 |
| `POST /api/loans` | `LOAN_CREATE` | FR-26 | SCR-10 |
| `GET /api/loans` | `LOAN_CREATE` | FR-27 | SCR-12 |
| `GET /api/loans/{id}` | `LOAN_CREATE` | FR-27 | SCR-12 |
| `GET /api/loans/export` | `LOAN_CREATE` | FR-39 | SCR-12 |
| `GET /api/reservations` | `LOAN_CREATE` | FR-27 | SCR-12 |
| `GET /api/loan-items/open` | `LOAN_RETURN` | FR-28 | SCR-11 |
| `POST /api/returns` | `LOAN_RETURN` | FR-29 | SCR-11 |

- Quy định: đủ 8 trường tên như FSD mục 5: `{ loanDays, maxBooksStudent, maxBooksLecturer, finePerDay, damageFineRate, lostFineRate, holdDays, maxRenewals }`.
- `eligibility?cardNumber=DG000012`: thiếu `cardNumber` 400, thẻ không tồn tại 404. Không đủ điều kiện vẫn trả 200, `eligible` là `false`:

```json
{
  "reader": { "id": 12, "cardNumber": "DG000012", "fullName": "Nguyễn An", "type": "STUDENT", "cardExpiryDate": "2027-12-23", "status": "ACTIVE" },
  "openLoanCount": 2, "maxBooks": 5, "unpaidFineCount": 1, "eligible": false,
  "reasons": [ { "code": "UNPAID_FINE", "message": "Còn khoản phạt chưa đóng" } ]
}
```

- `POST /api/loans`: gửi `{ cardNumber, barcodes: [...] }`, tối đa 100 mã; mã trùng so không phân biệt hoa thường. Không đủ điều kiện: 400 `BORROW_NOT_ALLOWED` kèm mọi lý do. Bản sao lỗi: 400 `COPY_NOT_AVAILABLE`, mỗi mã vạch sai một phần tử `errors`, `field` là `barcodes[i]`. Trả phiếu mượn.
- Bản sao `RESERVED` chỉ người đang được giữ chính bản đó mới mượn được. Người có đặt trước `READY` mượn một bản `AVAILABLE` khác cùng đầu sách thì đặt trước cũng hoàn tất, bản đang giữ chuyển cho người kế tiếp.
- Phiếu mượn: `{ id, reader: {id, cardNumber, fullName}, borrowedDate, createdBy, status, overdue, items: [lượt mượn] }`; `status` là `OPEN` hoặc `RETURNED`. Danh sách trả `itemCount` thay cho `items`.
- Lượt mượn: `{ id, book: {id, title, coverUrl}, barcode, borrowedDate, dueDate, renewalCount, returnedAt, returnCondition, overdueDays }`.
- Lọc `GET /api/loans`: `readerQuery` (tên, mã thẻ, email), `status`, `overdue` (`false` là không còn cuốn nào quá hạn). Mới nhất trước.
- `GET /api/reservations`: lọc `status`. Phần tử: `{ id, book: {id, title}, reader: {id, cardNumber, fullName}, queuePosition, status, holdUntil, createdAt }`; `queuePosition` chỉ có khi `WAITING`.
- `loan-items/open?barcode=…`: `{ item: lượt mượn, loanId, reader: {id, cardNumber, fullName}, overdueDays, estimatedLateFee }`.
- `POST /api/returns` (200): gửi `{ items: [ { loanItemId, condition } ] }`, `condition` là `GOOD`, `DAMAGED`, `LOST`. Trả `{ items: [lượt mượn], fines: [khoản phạt], totalFine }`. Sách đã trả: 400 `ALREADY_RETURNED`.

## 7. Độc giả tự phục vụ

| API | Quyền | FR | SCR |
|---|---|---|---|
| `GET /api/me/loan-items` | `LOAN_VIEW_OWN` | FR-32 | SCR-06 |
| `GET /api/me/fines` | `LOAN_VIEW_OWN` | FR-32 | SCR-06 |
| `POST /api/me/loan-items/{id}/renew` | `LOAN_RENEW_OWN` | FR-33 | SCR-06 |
| `GET /api/me/reservations` | `RESERVATION_OWN` | FR-30 | SCR-06 |
| `POST /api/me/reservations` | `RESERVATION_OWN` | FR-30 | SCR-04 |
| `POST /api/me/reservations/{id}/cancel` | `RESERVATION_OWN` | FR-30 | SCR-06 |
| `GET /api/books/{id}/reservation-eligibility` | `RESERVATION_OWN` | FR-30 | SCR-04 |

- Người có quyền nhưng không có hồ sơ độc giả (ví dụ Admin): danh sách trả rỗng; đặt trước trả 400 `READER_PROFILE_REQUIRED`.
- `loan-items?status=OPEN` hoặc `RETURNED`, bỏ trống là tất cả: lượt mượn thêm `daysRemaining` (âm là quá hạn), `renewable`, `renewBlockReasons: [{code, message}]`.
- `renew` (200): trả lượt mượn với hạn mới. Từ chối: 400 `RENEW_NOT_ALLOWED` kèm mọi lý do.
- `GET /api/me/fines`: trang khoản phạt (mục 8) thêm trường `totalUnpaid`.
- `POST /api/me/reservations`: gửi `{ bookId }`. Từ chối: 400 `RESERVE_NOT_ALLOWED` kèm mọi lý do. Trả đặt trước, dạng như `GET /api/reservations` (mục 6).
- `cancel` (200): trả đặt trước. Không còn hiệu lực: 400 `RESERVATION_NOT_ACTIVE`.
- `reservation-eligibility`: `{ eligible, reasons: [{code, message}], activeReservation }`; `activeReservation` là đặt trước đang có của người này hoặc `null`.

## 8. Phạt, dashboard, báo cáo

| API | Quyền | FR | SCR |
|---|---|---|---|
| `GET /api/fines` | `FINE_MANAGE` | FR-34 | SCR-13 |
| `POST /api/fines/{id}/pay` | `FINE_MANAGE` | FR-35 | SCR-13 |
| `GET /api/fines/{id}/receipt` | `FINE_MANAGE` | FR-36 | SCR-13 |
| `GET /api/dashboard/summary` | `REPORT_VIEW` | FR-37 | SCR-14 |
| `GET /api/dashboard/loans-by-month` | `REPORT_VIEW` | FR-37 | SCR-14 |
| `GET /api/dashboard/top-books` | `REPORT_VIEW` | FR-37 | SCR-14 |
| `GET /api/dashboard/category-share` | `REPORT_VIEW` | FR-37 | SCR-14 |
| `GET /api/reports/{type}` | `REPORT_VIEW` | FR-38 | SCR-14 |

- Khoản phạt: `{ id, reader: {id, cardNumber, fullName}, book: {id, title}, barcode, type, amount, status, createdAt, paidAt, paidBy }`; `type` là `LATE`, `DAMAGED`, `LOST`. Lọc: `status`, `readerQuery`.
- `pay` (200): không gửi nội dung, trả khoản phạt. Đã thu: 409 `FINE_ALREADY_PAID`.
- `receipt`: PDF, tên file `bien-nhan-{id}.pdf`. Chưa thu: 400 `FINE_NOT_PAID`.
- `summary`: `{ totalBooks, totalCopies, borrowedCopies, overdueItems, activeReaders, unpaidFineAmount }`. Độc giả hoạt động: thẻ `ACTIVE` và còn hạn.
- `loans-by-month`: 12 tháng gần nhất, `[{ month: "2027-01", count }]`, tháng không có lượt mượn vẫn có với `count` bằng 0. `top-books`: 10 phần tử `[{ bookId, title, loanCount }]`. `category-share`: `[{ categoryId, name, loanCount }]`, tính theo lượt mượn.
- `reports/{type}`: `type` là `loans`, `overdue`, `fines`; `format` là `pdf` hoặc `xlsx`; `from`, `to` bắt buộc trừ `overdue`, kỳ tối đa 366 ngày. Tên file `bao-cao-{type}.{format}`.

## 9. Mã lý do nghiệp vụ

Dùng trong `errors`, `reasons`, `renewBlockReasons`.

| Mã | Thông báo | Mượn | Đặt trước | Gia hạn |
|---|---|:-:|:-:|:-:|
| `CARD_LOCKED` | Thẻ đã bị khóa | ✓ | ✓ | ✓ |
| `CARD_EXPIRED` | Thẻ đã hết hạn | ✓ | ✓ | ✓ |
| `UNPAID_FINE` | Còn khoản phạt chưa đóng | ✓ | ✓ | ✓ |
| `HAS_OVERDUE_LOAN` | Đang giữ sách quá hạn | ✓ | ✓ | |
| `MAX_BOOKS_REACHED` | Đã đạt hoặc sẽ vượt số sách tối đa | ✓ | | |
| `BOOK_AVAILABLE` | Sách còn bản sẵn sàng, không cần đặt trước | | ✓ | |
| `ALREADY_RESERVED` | Đã đặt trước sách này | | ✓ | |
| `ALREADY_BORROWING` | Đang mượn sách này | | ✓ | |
| `ITEM_RETURNED` | Sách đã trả | | | ✓ |
| `ITEM_OVERDUE` | Sách đã quá hạn | | | ✓ |
| `MAX_RENEWALS_REACHED` | Đã hết số lần gia hạn | | | ✓ |
| `BOOK_HAS_WAITING_RESERVATION` | Có người đang chờ sách này | | | ✓ |

Gia hạn một cuốn chưa quá hạn không bị chặn vì cuốn khác quá hạn, đúng theo FR-33.

## 10. FR không có API riêng

| FR | Thực hiện ở đâu |
|---|---|
| FR-01, FR-02 | Trang Keycloak và `keycloak-js` |
| FR-04 | Lớp bảo mật chung của mọi API |
| FR-05 | Frontend, dựa trên `permissions` của `GET /api/me` |
| FR-31, FR-41 | Tác vụ hẹn giờ; kết quả thấy qua API đặt trước và thông báo |

## 11. Suy ra khi viết hợp đồng

FSD không nói rõ các điểm sau; đã chọn cách đơn giản nhất. Muốn khác thì sửa trước khi code.

- Import không tự tạo tác giả, thể loại, nhà xuất bản mới, để lỗi chính tả không sinh ra danh mục trùng.
- Gia hạn thẻ đã hết hạn thì tính từ hôm nay.
- Tỷ trọng thể loại tính theo lượt mượn, không theo số đầu sách.
- Khóa tài khoản kết thúc luôn các phiên đang mở.
