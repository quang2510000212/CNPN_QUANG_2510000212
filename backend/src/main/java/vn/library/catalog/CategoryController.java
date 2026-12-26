package vn.library.catalog;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/categories")
class CategoryController extends CatalogController {

    CategoryController(CatalogService catalog) {
        super(catalog, CatalogKind.CATEGORY);
    }
}
