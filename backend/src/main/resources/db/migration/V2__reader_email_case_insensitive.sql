-- Email độc giả duy nhất không phân biệt hoa thường (FR-03, CH-07).
ALTER TABLE reader DROP CONSTRAINT reader_email_key;

CREATE UNIQUE INDEX reader_email_lower_key ON reader (lower(email));
