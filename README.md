# Website hỗ trợ hệ thống phân quyền vai trò trong thư viện (LV23-038)

Đồ án Công nghệ phần mềm, 1 sinh viên thực hiện, 8 tuần.

| Thành phần | Công nghệ |
|---|---|
| Frontend | ReactJS (Vite, Ant Design) |
| Backend | Spring Boot 3, Java 21, Maven |
| Cơ sở dữ liệu | PostgreSQL 16, Flyway |
| Đăng nhập | Keycloak 26 (OIDC Authorization Code + PKCE) |

Trạng thái: đủ 41 chức năng, đang chờ người dùng nghiệm thu để phát hành v1.0.0.

## Chạy cả hệ thống

Cần Docker. Ở thư mục gốc:

```bash
docker compose up -d --build
```

| Dịch vụ | Địa chỉ |
|---|---|
| Giao diện | http://localhost:5173 |
| API, Swagger | http://localhost:8081/swagger-ui.html |
| Keycloak | http://localhost:8080 |
| Hộp thư thử (email xác minh, đặt lại mật khẩu) | http://localhost:8025 |

- Tài khoản demo và mọi giá trị cấu hình: `.env.example`. Muốn đổi thì chép thành `.env` trước lần chạy đầu.
- Mật khẩu database và realm Keycloak chỉ được tạo ở lần chạy đầu. Đổi sau đó thì phải chạy `docker compose down -v` (xóa hết dữ liệu) rồi chạy lại.
- Tạo dữ liệu demo, chạy một lần khi hệ thống đang bật (cần Node.js 20 trở lên): `node scripts/du-lieu-demo.mjs`.
- Chạy riêng từng phần khi phát triển: `backend/README.md`, `frontend/README.md`.

Tài liệu và thiết kế giao diện: [docs/](docs/README.md). Bản gốc: [Confluence](https://hutech-team-zrrxvogn.atlassian.net/wiki/spaces/SD/pages/2982174) (cần đăng nhập).

Jira: [CQ2](https://hutech-team-zrrxvogn.atlassian.net/jira/software/projects/CQ2/summary)
