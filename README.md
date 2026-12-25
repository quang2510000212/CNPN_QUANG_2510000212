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
- Chạy riêng từng phần khi phát triển: `backend/README.md`, `frontend/README.md`.

## Tài liệu

| Cần | Xem |
|---|---|
| Cài đặt, cập nhật, sao lưu, phục hồi | [docs/huong-dan-cai-dat.md](docs/huong-dan-cai-dat.md) |
| Sử dụng theo từng vai trò | [docs/huong-dan-su-dung.md](docs/huong-dan-su-dung.md) |
| Yêu cầu, use case, màn hình | [docs/analysis](docs/analysis/00-ma-tran-truy-vet.md) |
| Kiến trúc, API, quyền | [docs/architecture.md](docs/architecture.md), [docs/api-contract.md](docs/api-contract.md), [docs/permission-matrix.md](docs/permission-matrix.md) |
| Kế hoạch, kết quả kiểm thử, nghiệm thu | [docs/testing](docs/testing/test-cases.md), [uat.md](docs/testing/uat.md) |
| Đóng góp code | [CONTRIBUTING.md](CONTRIBUTING.md) |

Jira: [CQ2](https://hutech-team-zrrxvogn.atlassian.net/jira/software/projects/CQ2/summary)
