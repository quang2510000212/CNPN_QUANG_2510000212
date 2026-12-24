package vn.library.catalog;

/** Ảnh bìa đã lưu: nội dung và loại nhận dạng từ chính nội dung đó. */
record CoverImage(String contentType, byte[] data) {}
