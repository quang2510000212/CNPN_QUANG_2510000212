package vn.library.catalog;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
class CopyController {

    private final CopyService copyService;

    CopyController(CopyService copyService) {
        this.copyService = copyService;
    }

    @GetMapping("/books/{id}/copies")
    @PreAuthorize("hasAuthority('BOOK_VIEW')")
    List<CopyResponse> list(@PathVariable long id) {
        return copyService.list(id);
    }

    @PostMapping("/books/{id}/copies")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('BOOK_MANAGE')")
    CopyResponse add(@PathVariable long id, @Valid @RequestBody CreateCopyRequest request) {
        return copyService.add(id, request);
    }

    @PutMapping("/copies/{id}")
    @PreAuthorize("hasAuthority('BOOK_MANAGE')")
    CopyResponse update(@PathVariable long id, @Valid @RequestBody UpdateCopyRequest request) {
        return copyService.update(id, request);
    }

    @DeleteMapping("/copies/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('BOOK_MANAGE')")
    void delete(@PathVariable long id) {
        copyService.delete(id);
    }
}
