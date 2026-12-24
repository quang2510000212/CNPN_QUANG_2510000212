package vn.library.catalog;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/publishers")
class PublisherController extends CatalogController {

    PublisherController(CatalogService catalog) {
        super(catalog, CatalogKind.PUBLISHER);
    }
}
