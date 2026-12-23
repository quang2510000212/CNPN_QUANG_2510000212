package vn.library.security;

/** Nơi duy nhất khai báo API không cần đăng nhập. Ngoài danh sách này đều bị từ chối. */
final class PublicEndpoints {

    static final String[] ANY_METHOD = {
        "/actuator/health", "/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs/**"
    };

    // Hợp đồng API mục 4. {id} chỉ nhận số để không mở nhầm /api/books/export, import-template.
    static final String[] GET_ONLY = {
        "/api/categories",
        "/api/authors",
        "/api/publishers",
        "/api/books",
        "/api/books/{id:[0-9]+}",
        "/api/books/{id:[0-9]+}/similar",
        "/api/books/{id:[0-9]+}/cover"
    };

    private PublicEndpoints() {}
}
