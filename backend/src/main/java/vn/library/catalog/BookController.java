package vn.library.catalog;

import jakarta.validation.Valid;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.library.common.PageQuery;
import vn.library.common.PageResponse;

@RestController
@RequestMapping("/api/books")
class BookController {

    private static final Set<String> SORTABLE_FIELDS = Set.of("title", "publishYear", "createdAt");

    private final BookService bookService;
    private final BookQueryService queries;

    BookController(BookService bookService, BookQueryService queries) {
        this.bookService = bookService;
        this.queries = queries;
    }

    /** "Sách mới" ở trang chủ dùng API này với {@code size=8}. */
    @GetMapping
    PageResponse<BookCard> list(
            BookFilter filter,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {
        return queries.search(
                filter, PageQuery.of(page, size, sort, SORTABLE_FIELDS, "createdAt,desc"));
    }

    @GetMapping("/{id}")
    BookDetail detail(@PathVariable long id) {
        return queries.detail(id).orElseThrow(CatalogErrors::notFound);
    }

    @GetMapping("/{id}/similar")
    List<BookCard> similar(@PathVariable long id, @RequestParam(required = false) Integer limit) {
        return queries.similar(id, limit);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('BOOK_MANAGE')")
    BookDetail create(@Valid @RequestBody BookRequest request) {
        return bookService.create(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('BOOK_MANAGE')")
    BookDetail update(@PathVariable long id, @Valid @RequestBody BookRequest request) {
        return bookService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('BOOK_MANAGE')")
    void delete(@PathVariable long id) {
        bookService.delete(id);
    }
}
