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

    static BookDetail of(BookCard card, String description, long price) {
        return new BookDetail(
                card.id(),
                card.isbn(),
                card.title(),
                card.authors(),
                card.category(),
                card.publisher(),
                card.publishYear(),
                card.coverUrl(),
                card.totalCopies(),
                card.availableCopies(),
                description,
                price);
    }
}
