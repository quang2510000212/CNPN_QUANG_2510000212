package vn.library.user;

import java.util.Collection;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import vn.library.reader.AccountIdentity;
import vn.library.reader.ReaderLookup;
import vn.library.reader.ReaderProfileService;
import vn.library.security.RealmRoles;

@Service
class MeService {

    // FR-03: hồ sơ độc giả được cấp theo vai trò này, không theo mã quyền (Admin không có thẻ).
    private static final String READER_ROLE = "READER";

    private final ReaderProfileService readerProfiles;

    MeService(ReaderProfileService readerProfiles) {
        this.readerProfiles = readerProfiles;
    }

    // Vai trò Keycloak tự thêm, không phải vai trò của ứng dụng.
    private static final Set<String> KEYCLOAK_ROLES =
            Set.of("default-roles-library", "offline_access", "uma_authorization");

    MeResponse describe(Jwt token, Collection<? extends GrantedAuthority> permissions) {
        Set<String> roles = RealmRoles.of(token);
        String username =
                Objects.requireNonNullElse(
                        token.getClaimAsString("preferred_username"), token.getSubject());
        String email = blankToNull(token.getClaimAsString("email"));
        String fullName = fullName(token, username);
        ReaderLookup profile =
                readerProfiles.resolveProfile(
                        new AccountIdentity(
                                UUID.fromString(token.getSubject()),
                                email,
                                Boolean.TRUE.equals(token.getClaimAsBoolean("email_verified")),
                                fullName,
                                roles.contains(READER_ROLE)));
        return new MeResponse(
                token.getSubject(),
                username,
                email,
                fullName,
                roles.stream().filter(role -> !KEYCLOAK_ROLES.contains(role)).sorted().toList(),
                permissions.stream()
                        .map(GrantedAuthority::getAuthority)
                        .distinct()
                        .sorted()
                        .toList(),
                profile.reader(),
                profile.issue());
    }

    // Token thiếu họ tên thì ghép từ tên và họ, không có nữa thì dùng tên đăng nhập.
    private static String fullName(Jwt token, String username) {
        String name = blankToNull(token.getClaimAsString("name"));
        if (name != null) {
            return name;
        }
        String joined =
                Stream.of("given_name", "family_name")
                        .map(claim -> blankToNull(token.getClaimAsString(claim)))
                        .filter(Objects::nonNull)
                        .collect(Collectors.joining(" "));
        return joined.isEmpty() ? username : joined;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }
}
