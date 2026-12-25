package vn.library.catalog;

import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class RecommendationController {

    private final BookQueryService queries;

    RecommendationController(BookQueryService queries) {
        this.queries = queries;
    }

    /** Quyền: đăng nhập. Lịch sử mượn là của chính tài khoản trong token. */
    @GetMapping("/api/me/recommendations")
    List<BookCard> recommendations(
            @RequestParam(required = false) Integer limit, @AuthenticationPrincipal Jwt token) {
        return queries.recommendations(UUID.fromString(token.getSubject()), limit);
    }
}
