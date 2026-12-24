package vn.library.catalog;

import jakarta.validation.Valid;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import vn.library.common.PageQuery;
import vn.library.common.PageResponse;

/** API chung của ba danh mục (FR-11); mỗi danh mục chỉ khai báo đường dẫn và loại của mình. */
abstract class CatalogController {

    private final CatalogService catalog;
    private final CatalogKind kind;

    CatalogController(CatalogService catalog, CatalogKind kind) {
        this.catalog = catalog;
        this.kind = kind;
    }

    @GetMapping
    PageResponse<CatalogEntryResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {
        return catalog.list(kind, q, PageQuery.of(page, size, sort, Set.of("name"), "name,asc"));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('BOOK_MANAGE')")
    CatalogEntryResponse create(@Valid @RequestBody CatalogEntryRequest request) {
        return catalog.create(kind, request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('BOOK_MANAGE')")
    CatalogEntryResponse update(
            @PathVariable long id, @Valid @RequestBody CatalogEntryRequest request) {
        return catalog.update(kind, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('BOOK_MANAGE')")
    void delete(@PathVariable long id) {
        catalog.delete(kind, id);
    }
}
