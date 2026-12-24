package vn.library.user;

import static java.util.stream.Collectors.joining;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.HttpClientErrorException;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.common.BusinessException;
import vn.library.common.ErrorResponse;
import vn.library.common.ErrorResponses;
import vn.library.common.PageResponse;

/**
 * Người dùng nằm ở Keycloak (FR-08). Thao tác ghi: ghi nhật ký ở PostgreSQL trước, gọi Keycloak
 * sau, trong một giao dịch, giống {@code RoleService}. Không ghi mật khẩu vào nhật ký hay log.
 */
@Service
class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);
    private static final ObjectMapper JSON = new ObjectMapper();
    static final String ENTITY = "USER";
    // Người tự đăng ký chỉ có vai trò này qua vai trò gộp của realm (kiến trúc mục 5).
    private static final String SELF_REGISTERED_ROLE = "READER";
    private static final String RESERVED_USERNAME_PREFIX = "service-account-";

    private final KeycloakUserClient keycloak;
    private final RoleChangeGuard roleGuard;
    private final AuditLogService auditLog;
    private final UserLocks locks;

    UserService(
            KeycloakUserClient keycloak,
            RoleChangeGuard roleGuard,
            AuditLogService auditLog,
            UserLocks locks) {
        this.keycloak = keycloak;
        this.roleGuard = roleGuard;
        this.auditLog = auditLog;
        this.locks = locks;
    }

    PageResponse<UserResponse> search(String keyword, String role, Boolean enabled, Pageable page) {
        String text = keyword == null || keyword.isBlank() ? null : keyword.strip();
        if (role == null || role.isBlank()) {
            return searchWithoutRole(text, enabled, page);
        }
        return searchByRole(text, role.strip(), enabled, page);
    }

    // Keycloak tự lọc và phân trang; tìm chứa từ khóa thì viết *từ khóa*.
    private PageResponse<UserResponse> searchWithoutRole(
            String text, Boolean enabled, Pageable page) {
        String search = text == null ? null : infixSearch(text);
        List<UserResponse> items =
                keycloak
                        .search(search, enabled, (int) page.getOffset(), page.getPageSize())
                        .stream()
                        .filter(user -> !user.isServiceAccount())
                        .map(this::describe)
                        .toList();
        return PageResponse.of(
                items, page.getPageNumber(), page.getPageSize(), keycloak.count(search, enabled));
    }

    // Keycloak không lọc theo vai trò khi tìm người dùng: lấy thành viên của vai trò rồi lọc ở đây.
    private PageResponse<UserResponse> searchByRole(
            String text, String role, Boolean enabled, Pageable page) {
        Map<String, KeycloakUser> members = new LinkedHashMap<>();
        if (ApplicationRoles.isApplicationRole(role)) {
            keycloak.findByRole(role).forEach(user -> members.put(user.id(), user));
            if (role.equals(SELF_REGISTERED_ROLE)) {
                keycloak.findByRole(defaultRole()).forEach(user -> members.put(user.id(), user));
            }
        }
        List<KeycloakUser> matching =
                members.values().stream()
                        .filter(user -> !user.isServiceAccount())
                        .filter(user -> enabled == null || user.enabled() == enabled)
                        .filter(user -> text == null || containsText(user, text))
                        .sorted(Comparator.comparing(KeycloakUser::username))
                        .toList();
        List<UserResponse> items =
                matching.stream()
                        .skip(page.getOffset())
                        .limit(page.getPageSize())
                        .map(this::describe)
                        .toList();
        return PageResponse.of(items, page.getPageNumber(), page.getPageSize(), matching.size());
    }

    // Keycloak tách từ khóa theo dấu cách và đòi mọi từ khớp; từ không có * chỉ khớp tiền tố.
    // Bọc * quanh từng từ để "Minh Anh" tìm được cả "Anh Minh" lẫn tên và họ ở hai trường.
    private static String infixSearch(String text) {
        return Stream.of(text.split("\\s+")).map(word -> "*" + word + "*").collect(joining(" "));
    }

    // Mọi từ phải có trong ít nhất một trường, như Keycloak.
    private static boolean containsText(KeycloakUser user, String text) {
        List<String> fields =
                Stream.of(user.username(), user.email(), user.firstName(), user.lastName())
                        .filter(field -> field != null)
                        .map(field -> field.toLowerCase(Locale.ROOT))
                        .toList();
        return Stream.of(text.toLowerCase(Locale.ROOT).split("\\s+"))
                .allMatch(word -> fields.stream().anyMatch(field -> field.contains(word)));
    }

    UserResponse get(String id) {
        return describe(require(id));
    }

    @Transactional
    public UserResponse create(Caller caller, CreateUserRequest request) {
        String username = request.username().strip().toLowerCase(Locale.ROOT);
        if (username.startsWith(RESERVED_USERNAME_PREFIX)) {
            throw invalid("username", "Tên đăng nhập không hợp lệ");
        }
        Set<String> roles = new TreeSet<>(request.roles());
        List<KeycloakRoleRef> wanted = roleGuard.check(caller, null, Set.of(), roles);
        // Khóa theo tên đăng nhập và kiểm chưa có: nhờ vậy, nếu Keycloak làm xong mà trả lỗi (hết
        // giờ), tài khoản mang tên này chắc chắn là do lệnh này tạo và được phép xóa.
        locks.lockUsername(username);
        if (keycloak.findByUsername(username).isPresent()) {
            throw conflict("username", "Tên đăng nhập đã được sử dụng");
        }
        auditLog.record(
                AuditAction.CREATE,
                ENTITY,
                username,
                "Tạo tài khoản, vai trò: " + String.join(", ", roles));

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("username", username);
        body.put("email", request.email().strip());
        body.put("firstName", request.firstName().strip());
        body.put("lastName", request.lastName().strip());
        body.put("enabled", true);
        // Email do quản trị nhập chưa chắc là của chủ tài khoản (CH-07).
        body.put("emailVerified", false);
        body.put("requiredActions", List.of("UPDATE_PASSWORD"));
        body.put(
                "credentials",
                List.of(
                        Map.of(
                                "type",
                                "password",
                                "value",
                                request.temporaryPassword(),
                                "temporary",
                                true)));
        String id = createInKeycloak(body, username);
        // Mọi lần gọi Keycloak còn lại, kể cả đọc lại kết quả, nằm trong khối này: lỗi ở đâu cũng
        // xóa tài khoản vừa tạo và hoàn tác nhật ký, nên hai bên luôn khớp nhau.
        try {
            // Keycloak tự gắn vai trò gộp mặc định (có READER); gỡ để chỉ còn đúng vai trò được
            // chọn.
            keycloak.addRoles(id, wanted);
            keycloak.removeRoles(id, directDefaultRole(id));
            return describe(keycloak.find(id).orElseThrow());
        } catch (RuntimeException failure) {
            discard(id);
            throw failure;
        }
    }

    @Transactional
    public UserResponse update(Caller caller, String id, UpdateUserRequest request) {
        KeycloakUser current = requireLocked(id);
        // Đọc vai trò trước khi ghi: sau lệnh ghi không còn lần gọi Keycloak nào có thể làm hỏng
        // giao dịch trong khi thay đổi đã nằm ở Keycloak.
        List<String> roles = applicationRoles(current.id()).stream().toList();
        roleGuard.checkCanActOn(caller, current.id(), new TreeSet<>(roles));
        // Keycloak lưu email chữ thường; chuẩn hóa ở đây để kết quả trả về khớp với đã lưu.
        String email = request.email().strip().toLowerCase(Locale.ROOT);
        // Email đổi thì chưa ai xác nhận email mới: không thể coi là đã xác minh (CH-07).
        boolean verified = current.emailVerified() && email.equalsIgnoreCase(current.email());
        KeycloakUser changed =
                current.withProfile(
                        email, request.firstName().strip(), request.lastName().strip(), verified);
        auditLog.record(AuditAction.UPDATE, ENTITY, current.username(), "Sửa thông tin tài khoản");
        writeRestoringOnTimeout(changed, current);
        return UserResponse.from(changed, roles);
    }

    /**
     * Ghi lại người dùng. Keycloak không trả lời (502) thì chưa chắc lệnh chưa được làm: ghi lại
     * bản cũ để trạng thái khớp với việc nhật ký bị hủy.
     */
    void writeRestoringOnTimeout(KeycloakUser changed, KeycloakUser original) {
        try {
            write(changed);
        } catch (BusinessException unavailable) {
            if ("KEYCLOAK_UNAVAILABLE".equals(unavailable.toResponse().code())) {
                restore(original);
            }
            throw unavailable;
        }
    }

    void restore(KeycloakUser original) {
        try {
            write(original);
        } catch (RuntimeException undoFailure) {
            log.error("Không hoàn tác được thay đổi người dùng {}", original.id(), undoFailure);
        }
    }

    /** Ghi lại người dùng; email trùng là 409 ở trường {@code email}. */
    void write(KeycloakUser changed) {
        try {
            keycloak.update(changed);
        } catch (HttpClientErrorException.Conflict e) {
            throw conflict("email", "Email đã được sử dụng");
        } catch (HttpClientErrorException.NotFound e) {
            throw notFound();
        } catch (HttpClientErrorException.BadRequest e) {
            throw rejected(e, null);
        }
    }

    /** Như {@link #require}, nhưng khóa người dùng trước khi đọc Keycloak (trong giao dịch). */
    KeycloakUser requireLocked(String id) {
        String normalized = normalize(id);
        locks.lockUser(normalized);
        return require(normalized);
    }

    /** Người dùng của ứng dụng, 404 nếu id sai dạng, không có, hoặc là tài khoản dịch vụ. */
    KeycloakUser require(String id) {
        String normalized = normalize(id);
        return keycloak.find(normalized)
                .filter(user -> !user.isServiceAccount())
                .orElseThrow(UserService::notFound);
    }

    UserResponse describe(KeycloakUser user) {
        return UserResponse.from(user, applicationRoles(user.id()).stream().toList());
    }

    /** Vai trò của ứng dụng đang có hiệu lực, sắp xếp. Người có vai trò gộp mặc định có READER. */
    Set<String> applicationRoles(String id) {
        String defaultRole = defaultRole();
        Set<String> roles = new TreeSet<>();
        for (KeycloakRoleRef role : keycloak.directRoles(id)) {
            if (ApplicationRoles.isApplicationRole(role.name())) {
                roles.add(role.name());
            } else if (role.name().equals(defaultRole)) {
                roles.add(SELF_REGISTERED_ROLE);
            }
        }
        return roles;
    }

    String defaultRole() {
        return "default-roles-" + keycloak.realm();
    }

    List<KeycloakRoleRef> directDefaultRole(String id) {
        return keycloak.directRoles(id).stream()
                .filter(role -> role.name().equals(defaultRole()))
                .toList();
    }

    private String createInKeycloak(Map<String, Object> body, String username) {
        try {
            return keycloak.create(body);
        } catch (BusinessException unavailable) {
            // Hết giờ không có nghĩa là Keycloak chưa tạo: hợp đồng nói 502 là không có gì thay
            // đổi.
            removeIfCreated(username);
            throw unavailable;
        } catch (HttpClientErrorException.Conflict e) {
            String reason = errorText(e, "errorMessage").toLowerCase(Locale.ROOT);
            if (reason.contains("username")) {
                throw conflict("username", "Tên đăng nhập đã được sử dụng");
            }
            if (reason.contains("email")) {
                throw conflict("email", "Email đã được sử dụng");
            }
            throw conflict(null, "Tên đăng nhập hoặc email đã được sử dụng");
        } catch (HttpClientErrorException.BadRequest e) {
            throw rejected(e, "temporaryPassword");
        }
    }

    private void removeIfCreated(String username) {
        try {
            keycloak.findByUsername(username).ifPresent(user -> keycloak.delete(user.id()));
        } catch (RuntimeException cleanupFailure) {
            log.error("Không dọn được tài khoản có thể đã tạo dở {}", username, cleanupFailure);
        }
    }

    // Tài khoản dở dang không được ở lại: lỗi khi gán vai trò thì xóa tài khoản vừa tạo.
    private void discard(String id) {
        try {
            keycloak.delete(id);
        } catch (RuntimeException cleanupFailure) {
            log.error("Không xóa được tài khoản dở dang {}", id, cleanupFailure);
        }
    }

    /** Keycloak từ chối dữ liệu. Lỗi mật khẩu có mã {@code invalidPassword...}. */
    private static BusinessException rejected(
            HttpClientErrorException.BadRequest e, String passwordField) {
        String code = errorText(e, "error");
        if (passwordField != null && code.startsWith("invalidPassword")) {
            String reason = errorText(e, "error_description");
            return invalid(
                    passwordField, reason.isBlank() ? "Mật khẩu không đạt chính sách" : reason);
        }
        return new BusinessException(
                HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu không hợp lệ");
    }

    private static String errorText(HttpClientErrorException e, String field) {
        try {
            JsonNode node = JSON.readTree(e.getResponseBodyAsString()).path(field);
            return node.isTextual() ? node.asText() : "";
        } catch (Exception unreadable) {
            return "";
        }
    }

    static String normalize(String id) {
        try {
            return UUID.fromString(id).toString();
        } catch (IllegalArgumentException malformed) {
            throw notFound();
        }
    }

    static BusinessException notFound() {
        return new BusinessException(
                HttpStatus.NOT_FOUND,
                ErrorResponses.forStatus(HttpStatus.NOT_FOUND).code(),
                "Không tìm thấy người dùng");
    }

    private static BusinessException conflict(String field, String message) {
        List<ErrorResponse.FieldDetail> errors =
                field == null
                        ? List.of()
                        : List.of(new ErrorResponse.FieldDetail(field, "DUPLICATE", message));
        return new BusinessException(HttpStatus.CONFLICT, "CONFLICT", message, errors);
    }

    private static BusinessException invalid(String field, String message) {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "VALIDATION_ERROR",
                "Dữ liệu không hợp lệ",
                List.of(new ErrorResponse.FieldDetail(field, "Invalid", message)));
    }
}
