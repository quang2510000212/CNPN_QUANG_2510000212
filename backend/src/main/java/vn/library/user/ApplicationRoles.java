package vn.library.user;

import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import vn.library.common.BusinessException;

/**
 * Vai trò của ứng dụng là vai trò realm có tên đúng mẫu (FR-06). Vai trò nội bộ của Keycloak viết
 * thường nên không khớp và được coi như không tồn tại.
 */
final class ApplicationRoles {

    static final String NAME_PATTERN = "^[A-Z][A-Z0-9_]{2,30}$";
    static final String ADMIN = "ADMIN";

    private static final Pattern NAME = Pattern.compile(NAME_PATTERN);
    private static final Set<String> SYSTEM = Set.of(ADMIN, "LIBRARIAN", "READER");

    private ApplicationRoles() {}

    static boolean isApplicationRole(String name) {
        return NAME.matcher(name).matches();
    }

    static boolean isSystem(String name) {
        return SYSTEM.contains(name);
    }

    static KeycloakRole require(KeycloakRoleClient keycloak, String name) {
        if (!isApplicationRole(name)) {
            throw notFound();
        }
        return keycloak.find(name).orElseThrow(ApplicationRoles::notFound);
    }

    private static BusinessException notFound() {
        return new BusinessException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy vai trò");
    }
}
