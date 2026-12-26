package vn.library.catalog;

/** Một dòng bảng sách kèm tên thể loại, nhà xuất bản và phiên bản ảnh bìa (null nếu chưa có). */
record BookRow(
        long id,
        String isbn,
        String title,
        int publishYear,
        String description,
        long price,
        Named category,
        Named publisher,
        Long coverVersion) {}
