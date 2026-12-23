# Backend thư viện

Cần JDK 21 (đặt `JAVA_HOME`) và Docker đang chạy (test dùng Testcontainers).

```bash
./mvnw -B verify          # test, kiểm tra định dạng, báo cáo JaCoCo (target/site/jacoco)
./mvnw spotless:apply     # tự sửa định dạng
./mvnw spring-boot:run    # http://localhost:8081, Swagger ở /swagger-ui.html
docker build -t library-backend .
```

Chạy ứng dụng cần PostgreSQL 16 có database `library`. Keycloak chỉ cần khi gọi API kèm token.

| Biến môi trường | Mặc định (chỉ để phát triển) |
|---|---|
| `SERVER_PORT` | `8081` |
| `DB_URL` | `jdbc:postgresql://localhost:5432/library` |
| `DB_USERNAME` | `library` |
| `DB_PASSWORD` | `library` |
| `OIDC_ISSUER_URI` | `http://localhost:8080/realms/library` |
| `OIDC_JWK_SET_URI` | `http://localhost:8080/realms/library/protocol/openid-connect/certs` |
| `KEYCLOAK_ADMIN_URL` | `http://localhost:8080` |
| `KEYCLOAK_REALM` | `library` |
| `KEYCLOAK_BACKEND_CLIENT_ID` | `library-backend` |
| `KEYCLOAK_BACKEND_CLIENT_SECRET` | không có, bắt buộc đặt khi dùng API vai trò |

API công khai khai báo ở `security/PublicEndpoints`. Mọi đường dẫn khác bắt buộc đăng nhập.
