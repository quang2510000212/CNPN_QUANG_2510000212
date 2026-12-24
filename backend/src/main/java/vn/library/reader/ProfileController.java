package vn.library.reader;

import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ProfileController {

    private final ReaderProfileService readerProfiles;

    ProfileController(ReaderProfileService readerProfiles) {
        this.readerProfiles = readerProfiles;
    }

    /** Quyền: đăng nhập. Hồ sơ là của chính tài khoản trong token. */
    @PutMapping("/api/me/profile")
    ReaderResponse update(
            @Valid @RequestBody UpdateProfileRequest request, @AuthenticationPrincipal Jwt token) {
        return readerProfiles.updateContact(UUID.fromString(token.getSubject()), request);
    }
}
