# ERD và mô tả bảng

Database `library`, PostgreSQL 16, do Flyway quản lý (NFR-11). Trạng thái và quy tắc lấy từ [FSD](analysis/02-fsd.md) mục 4 và 5. Tài khoản và vai trò nằm ở Keycloak, xem [kiến trúc](architecture.md).

## 1. Sơ đồ

```mermaid
erDiagram
    permission ||--o{ role_permission : "được gán"
    category ||--o{ book : "phân loại"
    publisher ||--o{ book : "xuất bản"
    book ||--|{ book_author : "có"
    author ||--o{ book_author : "viết"
    book ||--o| book_cover : "có ảnh"
    book ||--o{ book_copy : "có bản sao"
    reader ||--o{ loan : "mượn"
    loan ||--|{ loan_item : "gồm"
    book_copy ||--o{ loan_item : "được mượn"
    loan_item ||--o{ fine : "phát sinh"
    reader ||--o{ reservation : "đặt"
    book ||--o{ reservation : "được đặt"
    book_copy |o--o{ reservation : "được giữ"
    reader ||--o{ notification : "nhận"
    loan_item |o--o{ notification : "nhắc hạn"

    permission {
        varchar code PK
        varchar name
        varchar module
    }
    role_permission {
        varchar role_name PK
        varchar permission_code PK, FK
    }
    reader {
        bigint id PK
        uuid keycloak_user_id UK
        varchar card_number UK
        varchar full_name
        varchar email UK
        varchar phone
        varchar type
        date card_expiry_date
        varchar status
    }
    book {
        bigint id PK
        varchar isbn UK
        varchar title
        bigint category_id FK
        bigint publisher_id FK
        int publish_year
        bigint price
        text description
    }
    book_copy {
        bigint id PK
        bigint book_id FK
        varchar barcode UK
        varchar shelf_location
        varchar status
    }
    loan {
        bigint id PK
        bigint reader_id FK
        date borrowed_date
        varchar created_by
    }
    loan_item {
        bigint id PK
        bigint loan_id FK
        bigint copy_id FK
        date due_date
        int renewal_count
        timestamptz returned_at
        varchar return_condition
        varchar returned_by
    }
    reservation {
        bigint id PK
        bigint reader_id FK
        bigint book_id FK
        bigint copy_id FK
        varchar status
        date hold_until
        timestamptz created_at
    }
    fine {
        bigint id PK
        bigint loan_item_id FK
        varchar type
        bigint amount
        varchar status
        timestamptz paid_at
        varchar paid_by
    }
    notification {
        bigint id PK
        bigint reader_id FK
        bigint loan_item_id FK
        varchar type
        date due_date
        varchar title
        text content
        timestamptz read_at
    }
    audit_log {
        bigint id PK
        varchar username
        varchar action
        varchar entity_type
        varchar entity_id
        text detail
        varchar ip_address
        timestamptz occurred_at
        varchar external_id UK
    }
    loan_rules {
        smallint id PK
        int loan_days
        int max_books_student
        int max_books_lecturer
        bigint fine_per_day
        numeric damage_fine_rate
        numeric lost_fine_rate
        int hold_days
        int max_renewals
    }
```

## 2. Quy ước

- Tên bảng, cột: tiếng Anh, `snake_case`, số ít. Khóa chính `bigint` tự tăng trừ khi ghi khác.
- Tiền: `bigint`, đơn vị VND, trong Java là `long`. Chỉ dùng `BigDecimal` khi nhân tỷ lệ phạt, rồi làm tròn nửa lên. Ngày nghiệp vụ: `date` theo giờ Việt Nam. Thời điểm: `timestamptz`.
- Trạng thái: `varchar` kèm `CHECK`, giá trị đúng như FSD mục 4.
- `created_by`, `returned_by`, `paid_by`, `username` lưu tên đăng nhập. Realm không cho đổi tên đăng nhập nên giá trị này ổn định.
- Bảng nghiệp vụ có `created_at`, `updated_at`; sơ đồ chỉ vẽ khi nghiệp vụ dùng tới.

## 3. Bảng và ràng buộc

| Bảng | Nội dung | Ràng buộc đáng chú ý | FR |
|---|---|---|---|
| `permission` | 15 mã quyền, chỉ đổi bằng migration | | FR-07 |
| `role_permission` | Ma trận vai trò × quyền | `role_name` là tên vai trò Keycloak, không có khóa ngoại. Không cho xóa dòng `ADMIN` + `ROLE_MANAGE` (kiểm tra ở service) | FR-04, FR-06, FR-07 |
| `category`, `author`, `publisher` | `name` (255), `description` (1000) | Duy nhất theo `lower(name)`. Xóa bị chặn bởi khóa ngoại | FR-11 |
| `book` | Đầu sách | `price > 0` (CH-04); `isbn` duy nhất; `category_id`, `publisher_id`, `publish_year` bắt buộc | FR-12 |
| `book_author` | Khóa chính (`book_id`, `author_id`) | Ít nhất một tác giả (kiểm tra ở service) | FR-12 |
| `book_cover` | `book_id` (khóa chính), `content_type`, `data` (`bytea`) | Tách bảng để danh sách sách không phải đọc ảnh | FR-13 |
| `book_copy` | Bản sao | `barcode` duy nhất | FR-14 |
| `reader` | Hồ sơ và thẻ | `keycloak_user_id` trống khi thủ thư lập thẻ cho người chưa có tài khoản. `card_number` = `DG` + 6 số từ sequence | FR-03, FR-20, FR-21, FR-23 |
| `loan_rules` | Đúng một dòng | `CHECK (id = 1)`; giới hạn giá trị như FSD mục 5 | FR-24 |
| `loan` | Phiếu mượn | Không lưu trạng thái: còn lượt chưa trả là đang mượn | FR-26, FR-27 |
| `loan_item` | Lượt mượn | **Duy nhất `copy_id` khi `returned_at IS NULL`**: một bản sao chỉ có một lượt mở | FR-26, FR-28, FR-29, FR-33 |
| `reservation` | Đặt trước | Duy nhất (`reader_id`, `book_id`) khi `WAITING` hoặc `READY`. Duy nhất `copy_id` khi `READY`. `READY` thì `copy_id`, `hold_until` bắt buộc | FR-30, FR-31 |
| `fine` | Khoản phạt, `type`: `LATE`, `DAMAGED`, `LOST` | `amount > 0`; duy nhất (`loan_item_id`, `type`); `PAID` thì `paid_at`, `paid_by` bắt buộc | FR-29, FR-34, FR-35 |
| `notification` | Thông báo của độc giả | Duy nhất (`loan_item_id`, `type`, `due_date`): chạy lại không nhắc trùng, gia hạn xong vẫn nhắc hạn mới | FR-40, FR-41 |
| `audit_log` | Nhật ký, chỉ thêm | `external_id` chỉ dùng cho sự kiện từ Keycloak: `LOGIN` lưu mã phiên, `LOGIN_ERROR` lưu mã sự kiện. Ứng dụng không có lệnh sửa, xóa | FR-10 |

## 4. Giá trị tính ra, không lưu

| Giá trị | Cách tính |
|---|---|
| Quá hạn | `returned_at IS NULL` và `due_date` trước hôm nay |
| Số ngày trễ | Ngày trả − `due_date`, tối thiểu 0 |
| Vị trí hàng đợi | Thứ tự theo (`created_at`, `id`) trong các đặt trước `WAITING` cùng đầu sách |
| Số bản sẵn sàng | Đếm `book_copy` có trạng thái `AVAILABLE` |
| Hạn giữ sách | `hold_until` = ngày sang `READY` + `holdDays`, vẫn mượn được trong ngày đó. Hết hạn khi `hold_until` trước hôm nay |
| Thẻ hết hạn | `card_expiry_date` trước hôm nay |

Bất biến: khi một đầu sách còn đặt trước `WAITING` thì không có bản sao nào `AVAILABLE`. Mọi chỗ đưa bản sao về sẵn sàng phải đi qua cùng một hàm xử lý hàng đợi (FR-31).

## 5. Chỉ mục

- Tìm không dấu (FR-15, NFR-07): extension `unaccent`, `pg_trgm`; chỉ mục GIN trên tên sách và tên tác giả đã bỏ dấu, viết thường. `unaccent` không phải hàm `IMMUTABLE` nên cần một hàm bọc.
- Khóa ngoại: `book_copy.book_id`, `loan.reader_id`, `loan_item.loan_id`, `book.category_id`, `book.publisher_id`, `book_author.author_id`.
- Danh sách và tác vụ: `loan_item(due_date)` khi chưa trả; `reservation(book_id, created_at)` khi `WAITING`; `fine(status)`; `notification(reader_id, created_at)`; `audit_log(occurred_at)`.

## 6. Migration theo sprint

| Sprint | Bảng |
|---|---|
| 1 | `permission`, `role_permission` kèm dữ liệu khởi tạo, `reader`, `audit_log` |
| 2 | `category`, `author`, `publisher`, `book`, `book_author`, `book_cover`, `book_copy` |
| 3 | `loan_rules` kèm giá trị mặc định, `loan`, `loan_item`, `fine` |
| 4 | `reservation`, `notification` |

`audit_log` có từ Sprint 1 để ghi được việc đổi quyền; màn hình xem nhật ký làm ở Sprint 2.

## 7. Điểm cần biết

- Thông báo gắn với độc giả vì mọi thông báo FSD mô tả đều gửi cho độc giả. Người không có hồ sơ độc giả thấy danh sách rỗng.
- Loại `SYSTEM` có trong FR-40 nhưng chưa FR nào tạo ra nó. Giữ giá trị trong `CHECK`, không viết chức năng gửi.
- `reader.email` là email liên hệ. Sửa email tài khoản ở Keycloak không tự đổi email này và ngược lại.
