-- ERD mục 3 (Sprint 2): ảnh bìa tách bảng để danh sách sách không phải đọc ảnh (FR-13).
-- version tăng mỗi lần thay ảnh; đưa vào coverUrl để trình duyệt không giữ ảnh cũ.
CREATE TABLE book_cover (
    book_id      bigint       PRIMARY KEY REFERENCES book (id) ON DELETE CASCADE,
    content_type varchar(20)  NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png')),
    data         bytea        NOT NULL,
    version      bigint       NOT NULL DEFAULT 1,
    updated_at   timestamptz  NOT NULL DEFAULT now()
);
