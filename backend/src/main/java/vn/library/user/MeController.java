package vn.library.user;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class MeController {

    private final MeService meService;

    MeController(MeService meService) {
        this.meService = meService;
    }

    /** Quyền: đăng nhập. */
    @GetMapping("/api/me")
    MeResponse me(@AuthenticationPrincipal Jwt token) {
        return meService.describe(token);
    }
}
