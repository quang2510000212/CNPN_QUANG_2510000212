# Hướng dẫn cài đặt, sao lưu và phục hồi

Lệnh viết cho PowerShell trên Windows; trên Linux, macOS chạy giống hệt, trừ chỗ có ghi riêng. Mọi lệnh chạy ở thư mục gốc của repo.

## 1. Cài đặt

Cần Git và Docker có Compose v2, khoảng 4 GB RAM trống, và các cổng 5173, 8080, 8081, 8025, 5432 chưa ai dùng.

1. Lấy mã nguồn.

   ```powershell
   git clone https://github.com/quang2510000212/CNPN_QUANG_2510000212.git
   cd CNPN_QUANG_2510000212
   ```

2. Đổi mật khẩu mặc định (bỏ qua nếu chỉ chạy thử): chép `.env.example` thành `.env` rồi sửa. Phải làm **trước lần chạy đầu**, vì mật khẩu database và tài khoản demo chỉ được tạo một lần.

3. Chạy cả hệ thống.

   ```powershell
   docker compose up -d --build
   ```

4. Đợi tới khi `docker compose ps` báo `postgres` và `keycloak` là `healthy`, rồi mở http://localhost:5173.

| Dịch vụ | Địa chỉ |
|---|---|
| Giao diện | http://localhost:5173 |
| API, Swagger | http://localhost:8081/swagger-ui.html |
| Keycloak (quản trị tài khoản) | http://localhost:8080 |
| Hộp thư thử | http://localhost:8025 |

Tài khoản demo `admin01`, `thuthu01`, `docgia01`: mật khẩu ở các biến `DEMO_*` trong `.env.example`.

Các cổng chỉ mở cho máy đang chạy. Bộ Compose này dành cho phát triển và demo: Keycloak chạy ở chế độ `start-dev`, không có HTTPS, email chỉ vào hộp thư thử. Đưa lên mạng thật thì phải cấu hình lại các phần đó.

## 2. Dừng, chạy lại, cập nhật

| Việc | Lệnh |
|---|---|
| Dừng, giữ dữ liệu | `docker compose down` |
| Chạy lại | `docker compose up -d` |
| Cập nhật bản mới (sao lưu trước, mục 3) | `git pull` rồi `docker compose up -d --build` |
| Xem log | `docker compose logs -f backend` |

Khi cập nhật, backend tự nâng cấp cấu trúc database (Flyway).

> `docker compose down -v` **xóa hết dữ liệu**. Chỉ dùng khi muốn cài lại từ đầu.

## 3. Sao lưu

Có hai database, phải sao lưu cùng lúc: `library` (sách, độc giả, mượn trả) và `keycloak` (tài khoản, mật khẩu, vai trò). Thiếu một bên thì hồ sơ độc giả không khớp tài khoản đăng nhập.

Dừng hai dịch vụ ghi dữ liệu để hai bản khớp nhau, rồi xuất:

```powershell
docker compose stop backend keycloak
docker compose exec -T postgres pg_dump -U postgres -Fc -f /tmp/library.dump library
docker compose exec -T postgres pg_dump -U postgres -Fc -f /tmp/keycloak.dump keycloak
docker compose cp postgres:/tmp/library.dump library.dump
docker compose cp postgres:/tmp/keycloak.dump keycloak.dump
docker compose up -d
```

- Chép hai file ra nơi khác máy đang chạy, đặt trong thư mục có ngày sao lưu. File chứa dữ liệu cá nhân và mật khẩu đã băm: không commit, không gửi công khai.
- Giữ kèm file `.env`.
- Trên Git Bash, thêm `MSYS_NO_PATHCONV=1` trước lệnh có đường dẫn `/tmp`.

## 4. Phục hồi

> Phục hồi **ghi đè** dữ liệu đang có. Sao lưu bản hiện tại trước.

Trên máy mới, làm mục 1 trước với đúng file `.env` cũ. Đặt hai file sao lưu ở thư mục gốc rồi chạy:

```powershell
docker compose stop backend keycloak
docker compose cp library.dump postgres:/tmp/library.dump
docker compose cp keycloak.dump postgres:/tmp/keycloak.dump
docker compose exec -T postgres pg_restore -U postgres --clean --if-exists --exit-on-error --single-transaction -d library /tmp/library.dump
docker compose exec -T postgres pg_restore -U postgres --clean --if-exists --exit-on-error --single-transaction -d keycloak /tmp/keycloak.dump
docker compose up -d
```

Mỗi lệnh `pg_restore` chạy trong một giao dịch: có lỗi thì database đó giữ nguyên như trước. Kiểm lại bằng cách đăng nhập và mở vài phiếu mượn.

## 5. Lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| `port is already allocated` | Tắt chương trình đang giữ cổng đó, thường là PostgreSQL cài sẵn (5432) hoặc ứng dụng ở 8080 |
| Backend khởi động lại liên tục, log báo sai mật khẩu database | `.env` bị đổi sau lần chạy đầu. Trả lại giá trị cũ |
| Đăng nhập xong vẫn bị đẩy ra | Đồng hồ máy lệch. Đồng bộ lại giờ hệ thống |
| Email không tới hộp thư thật | Đúng thiết kế: mọi email nằm ở http://localhost:8025 |
