# Test case và kết quả chạy

Mỗi sprint thêm test case của các FR trong sprint. Kế hoạch và cách đặt mã ở [test-plan.md](test-plan.md). Chỉ ghi "Đạt" khi đã chạy thật.

## 1. Sprint 1 (FR-01 đến FR-07)

Chạy ngày 2026-12-23, trên `develop` sau khi merge PR 11.

| Cách kiểm | Ký hiệu | Kết quả |
|---|---|---|
| Test tự động backend: `./mvnw clean verify`, PostgreSQL thật qua Testcontainers | Tự động | 130 test đạt, 0 lỗi, 0 bỏ qua; phủ dòng lớp service 98,9% |
| Test tự động frontend: `npm test` | Tự động FE | 71 test đạt |
| Script gọi API trên hệ thống chạy bằng Docker Compose, cơ sở dữ liệu trống, token Keycloak thật | Hệ thống | 25 mục đạt |
| Chrome và Edge thật (Playwright), trên cùng hệ thống | Trình duyệt | 70 mục đạt trên hai trình duyệt |

### FR-01, FR-02 Đăng nhập, đăng ký

Hai FR này không có ticket `[QA]` riêng.

| Nội dung | Cách kiểm | Kết quả |
|---|---|---|
| Đăng nhập PKCE rồi quay lại đúng trang đang mở | Trình duyệt | Đạt |
| Để yên hơn 5 phút, token tự làm mới, không phải đăng nhập lại | Trình duyệt | Đạt |
| Tải lại trang vẫn giữ phiên; `localStorage`, `sessionStorage` trống | Trình duyệt | Đạt |
| Đăng xuất rồi mở trang cần đăng nhập thì phải nhập lại mật khẩu | Trình duyệt | Đạt |
| Sai mật khẩu 5 lần thì bị khóa tạm, thông báo tiếng Việt | Hệ thống | Đạt |
| Đăng ký, xác minh email, có vai trò `READER`; email trùng và mật khẩu không khớp báo rõ | Hệ thống | Đạt |
| Quên mật khẩu qua email; mật khẩu cũ không dùng được nữa | Hệ thống | Đạt |

### FR-03 Hồ sơ độc giả (CQ2-31)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-03-01 | `GET /api/me`: khách 401; ba vai trò 200, đúng mã quyền | Tự động, Hệ thống | Đạt |
| TC-03-02 | `READER` mới có đúng một hồ sơ, kể cả khi gọi đồng thời | Tự động, Hệ thống (8 lần gọi cùng lúc) | Đạt |
| TC-03-03 | Hồ sơ lập sẵn, email đã xác minh: gắn vào hồ sơ đó | Tự động | Đạt |
| TC-03-04 | Email chưa xác minh: không gắn | Tự động | Đạt |
| TC-03-05 | Email thuộc hồ sơ của tài khoản khác: không tạo, trả `EMAIL_IN_USE` | Tự động | Đạt |

### FR-04 Phân quyền API (CQ2-34)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-04-01 | Mỗi API đã có × khách, `ADMIN`, `LIBRARIAN`, `READER` đúng ma trận | Tự động, Hệ thống | Đạt |
| TC-04-02 | Token hết hạn, sai chữ ký, sai issuer: 401 | Tự động | Đạt |
| TC-04-03 | Hai vai trò: được phép nếu một vai trò được phép | Tự động | Đạt |
| TC-04-04 | Đường dẫn không khai báo, không có token: 401 | Tự động | Đạt |
| TC-04-05 | Dữ liệu quyền khởi tạo khớp FSD mục 3 | Tự động | Đạt |

### FR-05 Menu và chặn trang (CQ2-37)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-05-01 | Menu của khách và ba vai trò, chỉ gồm màn hình đã có | Tự động FE, Trình duyệt | Đạt |
| TC-05-02 | Thiếu quyền: 403; khách: trang đăng nhập; đường dẫn lạ: 404 | Tự động FE, Trình duyệt | Đạt |
| TC-05-03 | Vai trò mới chưa có quyền: chỉ thấy mục công khai và "Tài khoản và thông báo" | Kiểm tay, tài khoản tạm chỉ có vai trò mới | Đạt |
| TC-05-04 | 1440 px và 375 px: trang không tràn ngang | Trình duyệt | Đạt |

### FR-06 Vai trò (CQ2-40)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-06-01 | Bốn API theo ma trận; người chỉ có `USER_MANAGE` xem được, không ghi được | Tự động, Hệ thống (ba vai trò và khách) | Đạt |
| TC-06-02 | Tên sai mẫu 400, trùng 409, xóa vai trò hệ thống 400 | Tự động, Hệ thống | Đạt |
| TC-06-03 | Vai trò mới không có quyền nào | Tự động, Hệ thống | Đạt |
| TC-06-04 | Xóa rồi tạo lại cùng tên: không còn quyền cũ | Tự động, Hệ thống | Đạt |
| TC-06-05 | Keycloak ngừng phản hồi khi xóa: 502 sau 5 giây, quyền giữ nguyên | Tự động, Hệ thống | Đạt |

### FR-07 Ma trận quyền (CQ2-6)

| Mã | Nội dung | Cách kiểm | Kết quả |
|---|---|---|---|
| TC-07-01 | Ba API: khách 401, `LIBRARIAN` và `READER` 403, `ADMIN` được phép | Tự động, Hệ thống | Đạt |
| TC-07-02 | Vai trò được cấp một quyền: gọi được đúng API của quyền đó | Tự động; Kiểm tay với vai trò mới | Đạt |
| TC-07-03 | Thu hồi quyền: lần gọi kế tiếp trả 403 với cùng token | Tự động, Hệ thống | Đạt |
| TC-07-04 | Bỏ `ROLE_MANAGE` khỏi `ADMIN`: 400, quyền không đổi | Tự động, Hệ thống; giao diện chặn nút "Lưu" | Đạt |
| TC-07-05 | Mã quyền lạ 400, vai trò lạ 404, quyền cũ giữ nguyên | Tự động, Hệ thống | Đạt |
| TC-07-06 | Lưu thành công có đúng một dòng `PERMISSION_CHANGE`; lưu lỗi không có | Tự động, Hệ thống | Đạt |
| TC-07-07 | Đổi quyền trên giao diện, tải lại trang vẫn đúng; menu của vai trò bị đổi cập nhật theo | Kiểm tay | Đạt |

### Lỗi tìm thấy

Các lỗi tìm thấy khi review và kiểm thử đã sửa trước khi merge, không còn lỗi mở nên không tạo ticket Bug.

### Chưa kiểm chứng

- Mất mạng giữa phiên: chỉ có test tự động, chưa ngắt mạng thật.
- Điện thoại thật; mới giả lập chiều rộng 375 px.
