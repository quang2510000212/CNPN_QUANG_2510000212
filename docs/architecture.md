# Kiến trúc hệ thống

Mã FR, NFR lấy từ [FSD](analysis/02-fsd.md). Tài liệu liên quan: [ERD](erd.md), [hợp đồng API](api-contract.md), [ma trận quyền](permission-matrix.md).

> Đây là thiết kế, **chưa có gì được chạy thử**. Các điểm phải kiểm chứng nằm ở mục 8.

## 1. Tổng quan

```mermaid
flowchart LR
    B["Trình duyệt"]
    subgraph DC["docker compose"]
        FE["frontend<br/>nginx + React"]
        BE["backend<br/>Spring Boot 3"]
        KC["keycloak<br/>Keycloak 26"]
        DB[("postgres<br/>PostgreSQL 16")]
        ML["mailpit<br/>mail thử"]
    end
    B -->|"giao diện và /api"| FE
    B -->|"đăng nhập OIDC"| KC
    FE -->|"chuyển tiếp /api"| BE
    BE -->|"dữ liệu nghiệp vụ, quyền"| DB
    BE -->|"khóa công khai, Admin API"| KC
    KC -->|"tài khoản, vai trò"| DB
    BE -->|"email nhắc hạn"| ML
    KC -->|"email mật khẩu"| ML
```

| Dịch vụ | Cổng trên máy | Ghi chú |
|---|---|---|
| `frontend` | 5173 | nginx phục vụ file tĩnh, chuyển tiếp `/api` sang backend nên không cần CORS. Khi phát triển, Vite dùng cùng cổng và proxy tương tự |
| `backend` | 8081 | Swagger ở `/swagger-ui.html` (NFR-15) |
| `keycloak` | 8080 | Realm `library`, tự import khi khởi động |
| `postgres` | 5432 | Hai database: `library` và `keycloak` |
| `mailpit` | 8025 | Xem email thử. Vận hành thật thay bằng SMTP của thư viện |

`docker-compose.yml` đặt ở gốc repo để chạy đúng một lệnh `docker compose up -d --build` (NFR-13). Cấu hình Keycloak và script tạo database nằm trong `infra/`.

## 2. Dữ liệu nằm ở đâu

| Dữ liệu | Nơi lưu | Lý do |
|---|---|---|
| Tài khoản, mật khẩu, vai trò, vai trò của từng người | Keycloak | Ứng dụng không giữ mật khẩu (NFR-01) |
| Danh mục quyền, ma trận vai trò × quyền | PostgreSQL `library` | Đổi quyền có hiệu lực ngay, không phải chờ token mới (FR-07) |
| Hồ sơ độc giả, sách, mượn trả, phạt, nhật ký | PostgreSQL `library` | Dữ liệu nghiệp vụ |
| Ảnh bìa | PostgreSQL, bảng riêng | Tối đa 2 MB mỗi ảnh; sao lưu một nơi |

## 3. Đăng nhập

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant FE as Giao diện React
    participant KC as Keycloak
    participant BE as Backend
    participant DB as PostgreSQL
    U->>FE: Chọn Đăng nhập
    FE->>KC: Chuyển trang kèm code_challenge (S256)
    U->>KC: Nhập tài khoản, mật khẩu
    KC-->>FE: Chuyển về kèm mã
    FE->>KC: Đổi mã và code_verifier lấy token
    KC-->>FE: Access token 5 phút, refresh token
    FE->>BE: GET /api/me kèm access token
    BE->>BE: Kiểm tra chữ ký, hạn, issuer
    BE->>DB: Lấy quyền theo vai trò, tạo hồ sơ nếu chưa có
    BE-->>FE: Thông tin, vai trò, mã quyền, mã độc giả
    FE-->>U: Menu theo quyền
```

- Giao diện dùng `keycloak-js`, giữ token trong bộ nhớ, không ghi vào `localStorage`. Tải lại trang thì lấy phiên qua SSO của Keycloak.
- Làm mới token trước khi hết hạn; không làm mới được thì đăng nhập lại.
- Đăng xuất gọi endpoint logout của Keycloak để kết thúc cả phiên.

## 4. Kiểm tra quyền

```mermaid
flowchart TD
    R["Yêu cầu tới API"] --> P{"API công khai?"}
    P -->|"Có"| OK["Chạy nghiệp vụ"]
    P -->|"Không"| T{"Token hợp lệ?"}
    T -->|"Không"| E401["401"]
    T -->|"Có"| M["Vai trò trong token<br/>đổi thành mã quyền"]
    M --> Q{"Có mã quyền cần?"}
    Q -->|"Không"| E403["403"]
    Q -->|"Có"| O{"Dữ liệu của mình?<br/>chỉ với API /api/me"}
    O -->|"Không"| E404["404"]
    O -->|"Có"| OK
```

- Vai trò đọc từ `realm_access.roles`. Backend đổi vai trò thành mã quyền từ bảng `role_permission`, đưa vào `authorities`.
- Controller dùng `@PreAuthorize("hasAuthority('LOAN_CREATE')")`, không bao giờ `hasRole`.
- Mặc định từ chối: đường dẫn không khai báo là công khai thì phải đăng nhập.
- Quyền được cache trong bộ nhớ và xóa ngay sau khi lưu ma trận. Cách này đúng vì chỉ chạy một bản backend; chạy nhiều bản thì phải đổi.
- API `/api/me/**` lấy độc giả từ token, không nhận mã độc giả từ client (NFR-05).

| Thay đổi | Có hiệu lực |
|---|---|
| Ma trận quyền | Lần gọi API kế tiếp |
| Gán, thu hồi vai trò | Khi token được làm mới, tối đa 5 phút |
| Khóa tài khoản | Không đăng nhập, không làm mới token được ngay; access token đã cấp còn dùng được tối đa 5 phút |

## 5. Cấu hình Keycloak

| Mục | Giá trị |
|---|---|
| Client `library-web` | Public, Authorization Code, bắt buộc PKCE S256, tắt Direct Access Grants |
| Client `library-backend` | Confidential, service account, chỉ có `manage-users`, `view-users`, `manage-realm`, `view-realm`, `view-events` |
| Scope `kc-admin-api` | Gán cho `library-backend`. Từ Keycloak 26.8, Admin API trả 401 cho token thiếu scope này |
| Full scope | Tắt ở `library-backend`. Bật ở `library-web` để vai trò tạo thêm (FR-06) có trong token |
| Access token | 5 phút (NFR-02) |
| Brute force | Bật, 5 lần sai, khóa tạm tăng dần (NFR-03) |
| Đăng ký, quên mật khẩu | Bật. Xác minh email: bật (CH-07). Khi bật xác minh, Keycloak 26.8 không hỏi mật khẩu ở form đăng ký mà cho đặt mật khẩu sau khi mở link trong email |
| Giao diện | Theme `library` ở `infra/keycloak/themes/library`, kế thừa `keycloak.v2`; chỉ đổi màu, chữ và một số câu tiếng Việt |
| Báo tài khoản bị khóa tạm | Dùng chung một câu với sai mật khẩu, để không lộ tài khoản có tồn tại |
| Vai trò mặc định | `READER`, thêm vào `default-roles-library` |
| Sự kiện | Lưu `LOGIN`, `LOGIN_ERROR` để đưa vào nhật ký |

**Issuer.** Trình duyệt gọi `http://localhost:8080`, backend trong container gọi `http://keycloak:8080`. Cố định `KC_HOSTNAME=http://localhost:8080` để token luôn có một issuer; backend kiểm tra issuer đó nhưng tải khóa công khai qua `jwk-set-uri` nội bộ.

**Vai trò mặc định là vai trò gộp.** Người tự đăng ký có `READER` thông qua `default-roles-library`, không phải gán trực tiếp:
- Đọc và lọc theo vai trò: coi người có `default-roles-library` là có `READER`.
- Tạo người dùng hoặc đổi vai trò từ ứng dụng: gỡ `default-roles-library`, gán trực tiếp đúng các vai trò được chọn. Không làm vậy thì thủ thư mới tạo cũng có `READER`.
- Danh sách vai trò của ứng dụng ẩn `default-roles-library`, `offline_access`, `uma_authorization`.

## 6. Backend

- Gói theo nghiệp vụ: `security`, `user`, `catalog`, `reader`, `loan`, `reservation`, `fine`, `report`, `notification`, `audit`. Trong mỗi gói: Controller → Service → Repository.
- Lỗi xử lý ở một `@RestControllerAdvice`, trả định dạng chung trong hợp đồng API.
- Thư viện: Apache POI (Excel), OpenPDF kèm font nhúng có tiếng Việt (PDF), Flyway (NFR-11).
- Ngày giờ lấy từ một `Clock` múi giờ `Asia/Ho_Chi_Minh` để test đặt được ngày.

**Giao dịch và khóa (NFR-10).** Lập phiếu, trả, gia hạn, đặt trước, hủy đặt và tác vụ 00:05 chạy trong một giao dịch, khóa dòng theo đúng thứ tự để không khóa chéo: độc giả → đầu sách → bản sao → lượt mượn. Cùng loại thì theo id tăng dần.
- Khóa độc giả: hai quầy không cùng lúc cho một người vượt số sách tối đa.
- Khóa đầu sách: hàng đợi đặt trước xử lý tuần tự.
- Thu phạt: cập nhật có điều kiện `status = 'UNPAID'`; không cập nhật được dòng nào thì trả 409.
- Chỉ mục duy nhất trong [ERD](erd.md) là lớp chặn cuối.

**Nhật ký (FR-10).** Ghi trong cùng giao dịch với nghiệp vụ. `LOGIN`, `LOGIN_ERROR` xảy ra ở Keycloak nên một tác vụ chạy mỗi phút lấy sự kiện qua Admin API, chống trùng bằng `external_id`. Mỗi phiên chỉ có một dòng `LOGIN`, vì mỗi lần tải lại trang Keycloak lại ghi một sự kiện `LOGIN` cùng phiên. Không ghi mật khẩu, token.

**Thao tác cả Keycloak và PostgreSQL** (xóa vai trò, đổi vai trò kèm nhật ký): ghi PostgreSQL trước, gọi Keycloak sau, lỗi Keycloak thì hủy giao dịch và trả 502.

| Tác vụ | Lịch (giờ Việt Nam) | FR |
|---|---|---|
| Hết hạn giữ sách | 00:05 mỗi ngày | FR-31 |
| Nhắc hạn trả | 07:00 mỗi ngày | FR-41 |
| Lấy sự kiện đăng nhập | Mỗi phút | FR-10 |

Email gửi sau khi giao dịch lưu xong; lỗi email chỉ ghi log.

## 7. Bảo mật và cấu hình

- Mật khẩu và secret đọc từ biến môi trường. Compose có giá trị mặc định chỉ dùng để phát triển; `.env` ghi đè và không commit; repo chỉ có `.env.example` (NFR-06).
- Tài khoản demo cho 3 vai trò chỉ có trong realm phát triển (NFR-14).
- File tải lên: kiểm tra dung lượng và nội dung thật của file (FR-13, FR-18).
- Export Excel: ô chữ bắt đầu bằng `=`, `+`, `-`, `@` luôn ghi dạng chuỗi, không ghi thành công thức.

## 8. Phải kiểm chứng ở Sprint 1 và 2

| Điểm | Sprint | Kết quả |
|---|---|---|
| Backend build và test bằng JDK 21 | 1 | Đạt |
| Token lấy từ trình duyệt được backend trong container chấp nhận (issuer) | 1 | Đạt |
| Realm import nhận biến môi trường, không để secret trong file | 1 | Đạt |
| Tải lại trang giữ được phiên trên Chrome và Edge, dù token chỉ nằm trong bộ nhớ | 1 | Đạt trên Chrome và Edge |
| Quyền tối thiểu của `library-backend` đủ cho FR-06, FR-08, FR-09, FR-10 | 1, 2 | Đạt |
| Lọc người dùng theo vai trò không sót người tự đăng ký | 2 | Đạt |
| Lấy sự kiện đăng nhập không trùng, không sót | 2 | Đạt; tải lại trang không thêm dòng |
| Tra cứu không dấu, gồm chữ "đ", dưới 1 giây với 10.000 đầu sách (NFR-07) | 2 | Đạt |
