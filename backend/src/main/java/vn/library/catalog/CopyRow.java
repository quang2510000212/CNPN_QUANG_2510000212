package vn.library.catalog;

/** Một dòng bảng bản sao. */
record CopyRow(long id, long bookId, String barcode, String shelfLocation, CopyStatus status) {}
