package vn.library.catalog;

import java.util.List;

/** Chi tiết sách: thẻ sách thêm mô tả và giá. */
public record BookDetail(
        long id,
        String isbn,
        String title,
        List<Named> authors,
        Named category,
        Named publisher,
        int publishYear,
        String coverUrl,
        int totalCopies,
        int availableCopies,
        String description,
        long price) {

    BookCard toCard() {
        return new BookCard(
                id,
                isbn,
                title,
                authors,
                category,
                publisher,
                publishYear,
                coverUrl,
                totalCopies,
                availableCopies);
    }
}
