# Ma trận quyền

Vai trò × quyền × màn hình × API với **dữ liệu khởi tạo**. Nguồn gốc: quyền ở [FSD](analysis/02-fsd.md) mục 3, màn hình ở [00](analysis/00-ma-tran-truy-vet.md) mục 4, API ở [hợp đồng API](api-contract.md). Cách kiểm tra quyền hoạt động: [kiến trúc](architecture.md) mục 4.

Đây là kết quả mong đợi cho test phân quyền (NFR-04). `python scripts/kiem-tra-truy-vet.py` báo lỗi khi bảng dưới lệch với ba nguồn trên.

## 1. Cách đọc

- "✓": được phép đi qua lớp kiểm tra quyền. Kết quả sau đó có thể là 2xx, 400, 404 hoặc 409 tùy dữ liệu.
- "401": chưa đăng nhập. "403": đã đăng nhập nhưng thiếu quyền.
- Người có nhiều vai trò: được phép nếu một vai trò được phép.
- Admin đổi được ma trận ở SCR-16, khi đó kết quả thực tế khác bảng này. Test phải chạy trên dữ liệu khởi tạo.
- Vai trò mới tạo chưa có quyền nào: chỉ dùng được dòng "Công khai" và "Đăng nhập".

## 2. Màn hình

Khách vào màn hình cần đăng nhập thì được chuyển sang trang đăng nhập. Thiếu quyền thì hiện trang 403.

| Màn hình | Quyền vào | Khách | ADMIN | LIBRARIAN | READER |
|---|---|:-:|:-:|:-:|:-:|
| SCR-01 Đăng nhập, đăng ký, quên mật khẩu (giao diện Keycloak) | Công khai | ✓ | ✓ | ✓ | ✓ |
| SCR-02 Trang chủ | Công khai | ✓ | ✓ | ✓ | ✓ |
| SCR-03 Tra cứu sách | Công khai | ✓ | ✓ | ✓ | ✓ |
| SCR-04 Chi tiết sách | Công khai | ✓ | ✓ | ✓ | ✓ |
| SCR-05 Tài khoản và thông báo | Đăng nhập | Đăng nhập | ✓ | ✓ | ✓ |
| SCR-06 Sách của tôi: đang mượn, lịch sử, đặt trước, phạt | `LOAN_VIEW_OWN` | Đăng nhập | ✓ | 403 | ✓ |
| SCR-07 Quản lý sách và bản sao | `BOOK_VIEW` | Đăng nhập | ✓ | ✓ | 403 |
| SCR-08 Danh mục: thể loại, tác giả, nhà xuất bản | `BOOK_MANAGE` | Đăng nhập | ✓ | ✓ | 403 |
| SCR-09 Quản lý độc giả | `READER_VIEW` | Đăng nhập | ✓ | ✓ | 403 |
| SCR-10 Lập phiếu mượn | `LOAN_CREATE` | Đăng nhập | ✓ | ✓ | 403 |
| SCR-11 Trả sách | `LOAN_RETURN` | Đăng nhập | ✓ | ✓ | 403 |
| SCR-12 Phiếu mượn và đặt trước | `LOAN_CREATE` | Đăng nhập | ✓ | ✓ | 403 |
| SCR-13 Thu tiền phạt | `FINE_MANAGE` | Đăng nhập | ✓ | ✓ | 403 |
| SCR-14 Dashboard và báo cáo | `REPORT_VIEW` | Đăng nhập | ✓ | ✓ | 403 |
| SCR-15 Quản lý người dùng | `USER_MANAGE` | Đăng nhập | ✓ | 403 | 403 |
| SCR-16 Vai trò và ma trận quyền | `ROLE_MANAGE` | Đăng nhập | ✓ | 403 | 403 |
| SCR-17 Quy định mượn | `ROLE_MANAGE` | Đăng nhập | ✓ | 403 | 403 |
| SCR-18 Nhật ký hoạt động | `AUDIT_VIEW` | Đăng nhập | ✓ | 403 | 403 |

SCR-06: tab "Đặt trước" cần thêm `RESERVATION_OWN`, nút "Gia hạn" cần `LOAN_RENEW_OWN`. SCR-07: nút ghi cần `BOOK_MANAGE`, nút Excel cần `BOOK_IMPORT`. SCR-09: nút ghi cần `READER_MANAGE`. SCR-11: link thu phạt cần `FINE_MANAGE`.

## 3. API

81 API.

| API | Quyền | Khách | ADMIN | LIBRARIAN | READER |
|---|---|:-:|:-:|:-:|:-:|
| `GET /api/me` | Đăng nhập | 401 | ✓ | ✓ | ✓ |
| `PUT /api/me/profile` | Đăng nhập | 401 | ✓ | ✓ | ✓ |
| `GET /api/me/recommendations` | Đăng nhập | 401 | ✓ | ✓ | ✓ |
| `GET /api/me/notifications` | Đăng nhập | 401 | ✓ | ✓ | ✓ |
| `GET /api/me/notifications/unread-count` | Đăng nhập | 401 | ✓ | ✓ | ✓ |
| `POST /api/me/notifications/{id}/read` | Đăng nhập | 401 | ✓ | ✓ | ✓ |
| `POST /api/me/notifications/read-all` | Đăng nhập | 401 | ✓ | ✓ | ✓ |
| `GET /api/roles` | `ROLE_MANAGE` hoặc `USER_MANAGE` | 401 | ✓ | 403 | 403 |
| `POST /api/roles` | `ROLE_MANAGE` | 401 | ✓ | 403 | 403 |
| `PUT /api/roles/{name}` | `ROLE_MANAGE` | 401 | ✓ | 403 | 403 |
| `DELETE /api/roles/{name}` | `ROLE_MANAGE` | 401 | ✓ | 403 | 403 |
| `GET /api/permissions` | `ROLE_MANAGE` | 401 | ✓ | 403 | 403 |
| `GET /api/role-permissions` | `ROLE_MANAGE` | 401 | ✓ | 403 | 403 |
| `PUT /api/roles/{name}/permissions` | `ROLE_MANAGE` | 401 | ✓ | 403 | 403 |
| `GET /api/users` | `USER_MANAGE` | 401 | ✓ | 403 | 403 |
| `POST /api/users` | `USER_MANAGE` | 401 | ✓ | 403 | 403 |
| `GET /api/users/{id}` | `USER_MANAGE` | 401 | ✓ | 403 | 403 |
| `PUT /api/users/{id}` | `USER_MANAGE` | 401 | ✓ | 403 | 403 |
| `PUT /api/users/{id}/enabled` | `USER_MANAGE` | 401 | ✓ | 403 | 403 |
| `PUT /api/users/{id}/roles` | `USER_MANAGE` | 401 | ✓ | 403 | 403 |
| `POST /api/users/{id}/reset-password` | `USER_MANAGE` | 401 | ✓ | 403 | 403 |
| `GET /api/audit-logs` | `AUDIT_VIEW` | 401 | ✓ | 403 | 403 |
| `GET /api/categories` | Công khai | ✓ | ✓ | ✓ | ✓ |
| `POST /api/categories` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `PUT /api/categories/{id}` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `DELETE /api/categories/{id}` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `GET /api/authors` | Công khai | ✓ | ✓ | ✓ | ✓ |
| `POST /api/authors` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `PUT /api/authors/{id}` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `DELETE /api/authors/{id}` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `GET /api/publishers` | Công khai | ✓ | ✓ | ✓ | ✓ |
| `POST /api/publishers` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `PUT /api/publishers/{id}` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `DELETE /api/publishers/{id}` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `GET /api/books` | Công khai | ✓ | ✓ | ✓ | ✓ |
| `GET /api/books/{id}` | Công khai | ✓ | ✓ | ✓ | ✓ |
| `GET /api/books/{id}/similar` | Công khai | ✓ | ✓ | ✓ | ✓ |
| `POST /api/books` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `PUT /api/books/{id}` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `DELETE /api/books/{id}` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `GET /api/books/{id}/cover` | Công khai | ✓ | ✓ | ✓ | ✓ |
| `PUT /api/books/{id}/cover` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `GET /api/books/{id}/copies` | `BOOK_VIEW` | 401 | ✓ | ✓ | 403 |
| `POST /api/books/{id}/copies` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `PUT /api/copies/{id}` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `DELETE /api/copies/{id}` | `BOOK_MANAGE` | 401 | ✓ | ✓ | 403 |
| `GET /api/books/import-template` | `BOOK_IMPORT` | 401 | ✓ | ✓ | 403 |
| `POST /api/books/import` | `BOOK_IMPORT` | 401 | ✓ | ✓ | 403 |
| `GET /api/books/export` | `BOOK_IMPORT` | 401 | ✓ | ✓ | 403 |
| `GET /api/readers` | `READER_VIEW` | 401 | ✓ | ✓ | 403 |
| `GET /api/readers/{id}` | `READER_VIEW` | 401 | ✓ | ✓ | 403 |
| `POST /api/readers` | `READER_MANAGE` | 401 | ✓ | ✓ | 403 |
| `PUT /api/readers/{id}` | `READER_MANAGE` | 401 | ✓ | ✓ | 403 |
| `POST /api/readers/{id}/extend-card` | `READER_MANAGE` | 401 | ✓ | ✓ | 403 |
| `PUT /api/readers/{id}/status` | `READER_MANAGE` | 401 | ✓ | ✓ | 403 |
| `GET /api/readers/export` | `READER_VIEW` | 401 | ✓ | ✓ | 403 |
| `GET /api/loan-rules` | Đăng nhập | 401 | ✓ | ✓ | ✓ |
| `PUT /api/loan-rules` | `ROLE_MANAGE` | 401 | ✓ | 403 | 403 |
| `GET /api/loans/eligibility` | `LOAN_CREATE` | 401 | ✓ | ✓ | 403 |
| `POST /api/loans` | `LOAN_CREATE` | 401 | ✓ | ✓ | 403 |
| `GET /api/loans` | `LOAN_CREATE` | 401 | ✓ | ✓ | 403 |
| `GET /api/loans/{id}` | `LOAN_CREATE` | 401 | ✓ | ✓ | 403 |
| `GET /api/loans/export` | `LOAN_CREATE` | 401 | ✓ | ✓ | 403 |
| `GET /api/reservations` | `LOAN_CREATE` | 401 | ✓ | ✓ | 403 |
| `GET /api/loan-items/open` | `LOAN_RETURN` | 401 | ✓ | ✓ | 403 |
| `POST /api/returns` | `LOAN_RETURN` | 401 | ✓ | ✓ | 403 |
| `GET /api/me/loan-items` | `LOAN_VIEW_OWN` | 401 | ✓ | 403 | ✓ |
| `GET /api/me/fines` | `LOAN_VIEW_OWN` | 401 | ✓ | 403 | ✓ |
| `POST /api/me/loan-items/{id}/renew` | `LOAN_RENEW_OWN` | 401 | ✓ | 403 | ✓ |
| `GET /api/me/reservations` | `RESERVATION_OWN` | 401 | ✓ | 403 | ✓ |
| `POST /api/me/reservations` | `RESERVATION_OWN` | 401 | ✓ | 403 | ✓ |
| `POST /api/me/reservations/{id}/cancel` | `RESERVATION_OWN` | 401 | ✓ | 403 | ✓ |
| `GET /api/books/{id}/reservation-eligibility` | `RESERVATION_OWN` | 401 | ✓ | 403 | ✓ |
| `GET /api/fines` | `FINE_MANAGE` | 401 | ✓ | ✓ | 403 |
| `POST /api/fines/{id}/pay` | `FINE_MANAGE` | 401 | ✓ | ✓ | 403 |
| `GET /api/fines/{id}/receipt` | `FINE_MANAGE` | 401 | ✓ | ✓ | 403 |
| `GET /api/dashboard/summary` | `REPORT_VIEW` | 401 | ✓ | ✓ | 403 |
| `GET /api/dashboard/loans-by-month` | `REPORT_VIEW` | 401 | ✓ | ✓ | 403 |
| `GET /api/dashboard/top-books` | `REPORT_VIEW` | 401 | ✓ | ✓ | 403 |
| `GET /api/dashboard/category-share` | `REPORT_VIEW` | 401 | ✓ | ✓ | 403 |
| `GET /api/reports/{type}` | `REPORT_VIEW` | 401 | ✓ | ✓ | 403 |

## 4. Quy tắc ngoài bảng

| Quy tắc | Kết quả | Nguồn |
|---|---|---|
| Đọc, sửa dữ liệu của độc giả khác qua `/api/me/**` | 404 | FR-32, FR-33, NFR-05 |
| Bỏ `ROLE_MANAGE` khỏi `ADMIN` | 400 | FR-07 |
| Xóa `ADMIN`, `LIBRARIAN`, `READER` | 400 | FR-06 |
| Tự khóa tài khoản của mình | 400 | FR-09 |
| Không có `ROLE_MANAGE` mà gán vai trò có quyền mình không có | 403 | FR-09, CH-08 |
| Không có `ROLE_MANAGE` mà sửa, khóa, mở khóa, đặt lại mật khẩu người có quyền mình không có | 403 | FR-08, FR-09, CH-08 |
| Tự thu hồi vai trò `ADMIN` của mình | 400 | FR-09, CH-08 |

## 5. Phải test

1. Mỗi dòng ở mục 3 với cả 4 cột.
2. Tạo vai trò mới, cấp một quyền: gọi được đúng API của quyền đó, API khác trả 403.
3. Thu hồi một quyền khi người dùng đang đăng nhập: lần gọi kế tiếp trả 403 với cùng token.
4. Token hết hạn, sai chữ ký, sai issuer: 401.
