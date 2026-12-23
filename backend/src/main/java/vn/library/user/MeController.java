package vn.library.user;

import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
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
    MeResponse me(JwtAuthenticationToken authentication) {
        return meService.describe(authentication.getToken(), authentication.getAuthorities());
    }
}
