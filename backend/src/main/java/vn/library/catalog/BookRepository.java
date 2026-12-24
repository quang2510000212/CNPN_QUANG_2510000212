package vn.library.catalog;

import java.lang.reflect.Array;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Truy vấn bảng sách. Mọi thao tác nhiều dòng gom vào một câu lệnh, không lặp theo từng dòng. */
@Repository
class BookRepository {

    private final JdbcClient jdbc;

    BookRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * Ghi nhiều đầu sách một lệnh; trả mã theo đúng thứ tự đầu vào. ISBN trong lô phải khác nhau.
     */
    List<Long> insertBooks(List<NewBook> books) {
        Map<String, Long> idByIsbn =
                jdbc
                        .sql(
                                "INSERT INTO book (isbn, title, category_id, publisher_id,"
                                        + " publish_year, price, description)"
                                        + " SELECT * FROM unnest(CAST(:isbns AS text[]),"
                                        + " CAST(:titles AS text[]), CAST(:categoryIds AS bigint[]),"
                                        + " CAST(:publisherIds AS bigint[]),"
                                        + " CAST(:years AS int[]), CAST(:prices AS bigint[]),"
                                        + " CAST(:descriptions AS text[]))"
                                        + " RETURNING id, isbn")
                        .param("isbns", column(books, NewBook::isbn, String.class))
                        .param("titles", column(books, NewBook::title, String.class))
                        .param("categoryIds", column(books, NewBook::categoryId, Long.class))
                        .param("publisherIds", column(books, NewBook::publisherId, Long.class))
                        .param("years", column(books, NewBook::publishYear, Integer.class))
                        .param("prices", column(books, NewBook::price, Long.class))
                        .param("descriptions", column(books, NewBook::description, String.class))
                        .query((rs, row) -> Map.entry(rs.getString("isbn"), rs.getLong("id")))
                        .list()
                        .stream()
                        .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
        List<Long> ids = books.stream().map(book -> idByIsbn.get(book.isbn())).toList();
        List<Long> bookColumn = new ArrayList<>();
        List<Long> authorColumn = new ArrayList<>();
        for (int i = 0; i < books.size(); i++) {
            for (Long authorId : books.get(i).authorIds()) {
                bookColumn.add(ids.get(i));
                authorColumn.add(authorId);
            }
        }
        insertAuthors(bookColumn, authorColumn);
        return ids;
    }

    /** Hai cột song song: dòng i nối sách bookColumn[i] với tác giả authorColumn[i]. */
    private void insertAuthors(List<Long> bookColumn, List<Long> authorColumn) {
        jdbc.sql(
                        "INSERT INTO book_author (book_id, author_id)"
                                + " SELECT * FROM unnest(CAST(:bookIds AS bigint[]),"
                                + " CAST(:authorIds AS bigint[]))")
                .param("bookIds", bookColumn.toArray(Long[]::new))
                .param("authorIds", authorColumn.toArray(Long[]::new))
                .update();
    }

    /** Khóa dòng sách; false nếu không có. Thứ tự khóa: đầu sách trước bản sao (NFR-10). */
    boolean lock(long id) {
        return jdbc.sql("SELECT id FROM book WHERE id = :id FOR UPDATE")
                .param("id", id)
                .query(Long.class)
                .optional()
                .isPresent();
    }

    void update(long id, NewBook book) {
        jdbc.sql(
                        "UPDATE book SET isbn = :isbn, title = :title, category_id = :categoryId,"
                                + " publisher_id = :publisherId, publish_year = :year,"
                                + " price = :price, description = :description,"
                                + " updated_at = now() WHERE id = :id")
                .param("isbn", book.isbn())
                .param("title", book.title())
                .param("categoryId", book.categoryId())
                .param("publisherId", book.publisherId())
                .param("year", book.publishYear())
                .param("price", book.price())
                .param("description", book.description())
                .param("id", id)
                .update();
        jdbc.sql("DELETE FROM book_author WHERE book_id = :id").param("id", id).update();
        insertAuthors(Collections.nCopies(book.authorIds().size(), id), book.authorIds());
    }

    void delete(long id) {
        jdbc.sql("DELETE FROM book WHERE id = :id").param("id", id).update();
    }

    /** Mã sách khớp bộ lọc, đã sắp xếp và cắt trang. {@code orderBy} do {@link SqlOrder} dựng. */
    List<Long> findIds(BookFilter filter, String orderBy, int limit, long offset) {
        BookFilter.Clause clause = filter.toClause();
        return jdbc.sql(
                        "SELECT b.id FROM book b"
                                + clause.where()
                                + " ORDER BY "
                                + orderBy
                                + " LIMIT :limit OFFSET :offset")
                .params(clause.params())
                .param("limit", limit)
                .param("offset", offset)
                .query(Long.class)
                .list();
    }

    long count(BookFilter filter) {
        BookFilter.Clause clause = filter.toClause();
        return jdbc.sql("SELECT count(*) FROM book b" + clause.where())
                .params(clause.params())
                .query(Long.class)
                .single();
    }

    /**
     * Sách cùng thể loại hoặc chung ít nhất một tác giả, không gồm chính nó. Sách khớp cả hai điều
     * kiện đứng trước, rồi mới nhất trước.
     */
    List<Long> findSimilarIds(long id, int limit) {
        return jdbc.sql(
                        "WITH shared AS (SELECT DISTINCT x.book_id FROM book_author x"
                                + " JOIN book_author y ON y.author_id = x.author_id"
                                + " WHERE y.book_id = :id AND x.book_id <> :id),"
                                + " same AS (SELECT b.id, b.created_at,"
                                + " (b.category_id = (SELECT category_id FROM book WHERE id = :id))"
                                + " AS same_category,"
                                + " (b.id IN (SELECT book_id FROM shared)) AS same_author"
                                + " FROM book b WHERE b.id <> :id)"
                                + " SELECT id FROM same WHERE same_category OR same_author"
                                + " ORDER BY (same_category::int + same_author::int) DESC,"
                                + " created_at DESC, id DESC LIMIT :limit")
                .param("id", id)
                .param("limit", limit)
                .query(Long.class)
                .list();
    }

    Optional<BookRow> findRow(long id) {
        return findRows(List.of(id)).stream().findFirst();
    }

    List<BookRow> findRows(Collection<Long> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        return jdbc.sql(
                        "SELECT b.id, b.isbn, b.title, b.publish_year, b.description, b.price,"
                                + " b.category_id, c.name AS category_name, b.publisher_id,"
                                + " p.name AS publisher_name, bc.version AS cover_version"
                                + " FROM book b JOIN category c ON c.id = b.category_id"
                                + " JOIN publisher p ON p.id = b.publisher_id"
                                + " LEFT JOIN book_cover bc ON bc.book_id = b.id"
                                + " WHERE b.id IN (:ids)")
                .param("ids", ids)
                .query(
                        (rs, row) ->
                                new BookRow(
                                        rs.getLong("id"),
                                        rs.getString("isbn"),
                                        rs.getString("title"),
                                        rs.getInt("publish_year"),
                                        rs.getString("description"),
                                        rs.getLong("price"),
                                        new Named(
                                                rs.getLong("category_id"),
                                                rs.getString("category_name")),
                                        new Named(
                                                rs.getLong("publisher_id"),
                                                rs.getString("publisher_name")),
                                        rs.getObject("cover_version", Long.class)))
                .list();
    }

    Map<Long, List<Named>> findAuthors(Collection<Long> bookIds) {
        Map<Long, List<Named>> byBook = new HashMap<>();
        if (bookIds.isEmpty()) {
            return byBook;
        }
        jdbc.sql(
                        "SELECT ba.book_id, a.id, a.name FROM book_author ba"
                                + " JOIN author a ON a.id = ba.author_id"
                                + " WHERE ba.book_id IN (:ids) ORDER BY a.name, a.id")
                .param("ids", bookIds)
                .query(
                        rs -> {
                            byBook.computeIfAbsent(rs.getLong("book_id"), key -> new ArrayList<>())
                                    .add(new Named(rs.getLong("id"), rs.getString("name")));
                        });
        return byBook;
    }

    /** Số bản sao theo đầu sách; đầu sách chưa có bản sao thì không có trong kết quả. */
    Map<Long, CopyCount> countCopies(Collection<Long> bookIds) {
        Map<Long, CopyCount> byBook = new LinkedHashMap<>();
        if (bookIds.isEmpty()) {
            return byBook;
        }
        jdbc.sql(
                        "SELECT book_id, count(*) AS total,"
                                + " count(*) FILTER (WHERE status = 'AVAILABLE') AS available"
                                + " FROM book_copy WHERE book_id IN (:ids) GROUP BY book_id")
                .param("ids", bookIds)
                .query(
                        rs -> {
                            byBook.put(
                                    rs.getLong("book_id"),
                                    new CopyCount(rs.getInt("total"), rs.getInt("available")));
                        });
        return byBook;
    }

    /** ISBN đã có trong CSDL, trong số các ISBN đưa vào. */
    Set<String> findExistingIsbns(Collection<String> isbns) {
        if (isbns.isEmpty()) {
            return Set.of();
        }
        return Set.copyOf(
                jdbc.sql("SELECT isbn FROM book WHERE isbn = ANY(CAST(:isbns AS text[]))")
                        .param("isbns", isbns.toArray(String[]::new))
                        .query(String.class)
                        .list());
    }

    /** Toàn bộ tên của một danh mục → mã. Khóa là tên hạ chữ thường theo Java. */
    Map<String, Long> findIdsByLowerName(CatalogKind kind) {
        Map<String, Long> byName = new HashMap<>();
        jdbc.sql("SELECT id, name FROM " + kind.table() + " ORDER BY id")
                .query(
                        rs -> {
                            byName.putIfAbsent(
                                    rs.getString("name").toLowerCase(Locale.ROOT),
                                    rs.getLong("id"));
                        });
        return byName;
    }

    /** Các mã có trong bảng danh mục; dùng để báo mã không tồn tại. */
    Set<Long> existingIds(CatalogKind kind, Collection<Long> ids) {
        if (ids.isEmpty()) {
            return Set.of();
        }
        return Set.copyOf(
                jdbc.sql("SELECT id FROM " + kind.table() + " WHERE id IN (:ids)")
                        .param("ids", ids)
                        .query(Long.class)
                        .list());
    }

    record CopyCount(int total, int available) {}

    private static <T, C> C[] column(List<T> rows, Function<T, C> getter, Class<C> type) {
        @SuppressWarnings("unchecked")
        C[] values = (C[]) Array.newInstance(type, rows.size());
        for (int i = 0; i < rows.size(); i++) {
            values[i] = getter.apply(rows.get(i));
        }
        return values;
    }
}
