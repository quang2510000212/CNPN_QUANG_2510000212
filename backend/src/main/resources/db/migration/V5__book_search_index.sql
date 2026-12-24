-- Tìm sách không phân biệt hoa thường và dấu (FR-15, NFR-07). Chỉ mục GIN trên đúng biểu thức
-- fold_text(...) mà câu truy vấn dùng; viết khác biểu thức thì chỉ mục không được dùng.
-- Chỉ mục tên tác giả đã có ở V3 (author_name_fold_idx).
CREATE INDEX book_title_fold_idx ON book USING gin (fold_text(title) gin_trgm_ops);
CREATE INDEX book_isbn_fold_idx ON book USING gin (fold_text(isbn) gin_trgm_ops);
