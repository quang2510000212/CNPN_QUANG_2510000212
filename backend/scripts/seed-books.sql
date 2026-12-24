-- Sinh 10.000 đầu sách để đo tra cứu (NFR-07). Chạy lại được: xóa dữ liệu sinh lần trước
-- (ISBN bắt đầu bằng PERF-, danh mục có tên bắt đầu bằng "Perf ") rồi sinh lại.
--
-- Cách chạy với Docker Compose của dự án (tên container tùy máy, xem `docker ps`):
--   docker exec -i <container-postgres> psql -U library -d library -v ON_ERROR_STOP=1 < backend/scripts/seed-books.sql
-- Dọn dữ liệu sinh: các lệnh DELETE ở đầu file.

BEGIN;

DELETE FROM book_copy WHERE barcode LIKE 'PERF-%';
DELETE FROM book WHERE isbn LIKE 'PERF-%';
DELETE FROM author WHERE name LIKE 'Perf %';
DELETE FROM category WHERE name LIKE 'Perf %';
DELETE FROM publisher WHERE name LIKE 'Perf %';

INSERT INTO category (name) SELECT 'Perf thể loại ' || g FROM generate_series(1, 20) g;
INSERT INTO publisher (name) SELECT 'Perf nhà xuất bản ' || g FROM generate_series(1, 50) g;

-- 2.000 tác giả với họ tên tiếng Việt có dấu, gồm cả chữ "Đ".
INSERT INTO author (name)
SELECT 'Perf ' || (ARRAY['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Đặng', 'Đoàn', 'Vũ', 'Bùi', 'Đỗ'])[1 + g % 10]
       || ' ' || (ARRAY['Văn', 'Thị', 'Hữu', 'Đức', 'Minh', 'Quốc', 'Ngọc', 'Thanh'])[1 + (g / 10) % 8]
       || ' ' || (ARRAY['An', 'Bình', 'Cường', 'Dũng', 'Giang', 'Hà', 'Khánh', 'Linh', 'Phương', 'Đạt'])[1 + (g / 80) % 10]
       || ' ' || g
FROM generate_series(1, 2000) g;

-- 10.000 đầu sách. Sách số 1 là "Đất rừng phương Nam" để thử tìm "dat rung phuong nam".
INSERT INTO book (isbn, title, category_id, publisher_id, publish_year, price, description)
SELECT 'PERF-' || lpad(g::text, 8, '0'),
       CASE WHEN g = 1 THEN 'Đất rừng phương Nam'
            ELSE (ARRAY['Đất', 'Rừng', 'Phương', 'Nam', 'Dế Mèn', 'Phiêu lưu', 'Tắt đèn', 'Số đỏ', 'Truyện', 'Kiều'])[1 + g % 10]
                 || ' ' || (ARRAY['của', 'về', 'và', 'trong', 'cuối'])[1 + (g / 10) % 5]
                 || ' ' || (ARRAY['mùa thu', 'biển cả', 'người xưa', 'đêm trăng', 'thành phố', 'miền Tây', 'đồng bằng'])[1 + (g / 50) % 7]
                 || ' tập ' || g
       END,
       (SELECT min(id) FROM category WHERE name LIKE 'Perf %') + g % 20,
       (SELECT min(id) FROM publisher WHERE name LIKE 'Perf %') + g % 50,
       1980 + g % 45,
       20000 + (g % 100) * 1000,
       'Sách thử số ' || g
FROM generate_series(1, 10000) g;

-- Mỗi sách một đến hai tác giả.
INSERT INTO book_author (book_id, author_id)
SELECT b.id, (SELECT min(id) FROM author WHERE name LIKE 'Perf %') + (b.g * 7) % 2000
FROM (SELECT id, row_number() OVER (ORDER BY id) AS g FROM book WHERE isbn LIKE 'PERF-%') b;

INSERT INTO book_author (book_id, author_id)
SELECT b.id, (SELECT min(id) FROM author WHERE name LIKE 'Perf %') + (b.g * 13 + 1) % 2000
FROM (SELECT id, row_number() OVER (ORDER BY id) AS g FROM book WHERE isbn LIKE 'PERF-%') b
WHERE b.g % 2 = 0
ON CONFLICT DO NOTHING;

-- Một đến ba bản sao mỗi sách; khoảng một phần ba sách đã hết bản sẵn sàng.
INSERT INTO book_copy (book_id, barcode, shelf_location, status)
SELECT b.id, 'PERF-' || b.id || '-' || n, 'K' || (b.id % 40),
       CASE WHEN b.id % 3 = 0 THEN 'BORROWED' ELSE 'AVAILABLE' END
FROM book b, generate_series(1, 3) n
WHERE b.isbn LIKE 'PERF-%' AND n <= 1 + b.id % 3;

COMMIT;

ANALYZE book;
ANALYZE book_author;
ANALYZE author;
ANALYZE book_copy;
