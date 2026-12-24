package vn.library.catalog;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/authors")
class AuthorController extends CatalogController {

    AuthorController(CatalogService catalog) {
        super(catalog, CatalogKind.AUTHOR);
    }
}
