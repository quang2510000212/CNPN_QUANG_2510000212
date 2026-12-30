# Website hỗ trợ hệ thống phân quyền vai trò trong thư viện (LV23-038)

Đồ án Công nghệ phần mềm, 1 sinh viên thực hiện, 8 tuần.

| Thành phần | Công nghệ |
|---|---|
| Frontend | ReactJS (Vite, Ant Design) |
| Backend | Spring Boot 3, Java 21, Maven |
| Cơ sở dữ liệu | PostgreSQL 16, Flyway |
| Đăng nhập | Keycloak 26 (OIDC Authorization Code + PKCE) |

Trạng thái: hoàn thành đủ 41 chức năng, bản phát hành mới nhất là v1.0.1.

## Chạy ứng dụng bằng Docker Compose

Cần cài Docker Desktop (Windows, macOS) hoặc Docker Engine kèm Compose (Linux), và để trống các cổng 5173, 8080, 8081, 8025, 5432.

1. Mở Docker, tải mã nguồn về:

   ```bash
   git clone https://github.com/quang2510000212/CNPN_QUANG_2510000212.git
   cd CNPN_QUANG_2510000212
   ```

2. Khởi động cả hệ thống. Lần đầu mất vài phút để tải và build image:

   ```bash
   docker compose up -d --build
   ```

3. Kiểm tra: cả 5 dịch vụ phải ở trạng thái `Up`; `postgres`, `keycloak`, `backend` có thêm chữ `healthy`.

   ```bash
   docker compose ps
   ```

4. Mở http://localhost:5173 và đăng nhập bằng một tài khoản bên dưới.

5. Không bắt buộc: tạo sẵn sách, độc giả, phiếu mượn để xem thử. Cần Node.js 20 trở lên, chỉ chạy một lần.

   ```bash
   node scripts/du-lieu-demo.mjs
   ```

## Tài khoản mặc định

Đăng nhập vào ứng dụng, http://localhost:5173:

| Vai trò | Tên đăng nhập | Mật khẩu |
|---|---|---|
| Quản trị viên (ADMIN) | `admin01` | `Admin@123` |
| Thủ thư (LIBRARIAN) | `thuthu01` | `Thuthu@123` |
| Độc giả (READER) | `docgia01` | `Docgia@123` |

Tài khoản kỹ thuật, không dùng để đăng nhập ứng dụng:

| Nơi dùng | Tên đăng nhập | Mật khẩu |
|---|---|---|
| Trang quản trị Keycloak, http://localhost:8080 | `admin` | `dev-admin` |
| PostgreSQL, `localhost:5432`, database `library` | `library` | `library` |

Các mật khẩu này chỉ để chạy thử trên máy; các cổng chỉ mở cho chính máy đó. Triển khai thật phải đổi hết.

## Địa chỉ các dịch vụ

| Dịch vụ | Địa chỉ |
|---|---|
| Giao diện | http://localhost:5173 |
| API, Swagger | http://localhost:8081/swagger-ui.html |
| Keycloak | http://localhost:8080 |
| Hộp thư thử (email xác minh, đặt lại mật khẩu) | http://localhost:8025 |

## Lệnh thường dùng

| Việc | Lệnh |
|---|---|
| Dừng, giữ dữ liệu | `docker compose stop` |
| Chạy lại | `docker compose start` |
| Xem log một dịch vụ | `docker compose logs -f backend` |
| Xóa hết dữ liệu, làm lại từ đầu | `docker compose down -v`, rồi `docker compose up -d --build` |

Muốn đổi mật khẩu hoặc cấu hình: chép `.env.example` thành `.env` và sửa trước lần chạy đầu. Mật khẩu chỉ được tạo ở lần chạy đầu, đổi sau đó thì phải xóa hết dữ liệu như lệnh cuối bảng.

Chạy riêng từng phần khi phát triển: [backend/README.md](backend/README.md), [frontend/README.md](frontend/README.md).

## Tài liệu

Tài liệu và thiết kế giao diện: [docs/](docs/README.md). Bản gốc: [Confluence](https://hutech-team-zrrxvogn.atlassian.net/wiki/spaces/SD/pages/2982174) (cần đăng nhập).

Jira: [CQ2](https://hutech-team-zrrxvogn.atlassian.net/jira/software/projects/CQ2/summary)
