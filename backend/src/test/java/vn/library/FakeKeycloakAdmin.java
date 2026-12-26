package vn.library;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Phần Admin API của Keycloak mà ứng dụng dùng (vai trò, người dùng, sự kiện), chạy bằng HTTP thật
 * để thử cả lỗi mạng. Dạng dữ liệu và mã lỗi đã đối chiếu với Keycloak 26.8.4 thật (xem báo cáo
 * Sprint 2), không phải đoán.
 */
public final class FakeKeycloakAdmin {

    private static final String REALM = "/admin/realms/library";
    private static final String ROLES = REALM + "/roles";
    private static final String USERS = REALM + "/users";
    private static final String EVENTS = REALM + "/events";
    private static final java.util.regex.Pattern USER_PATH =
            java.util.regex.Pattern.compile(USERS + "/([^/]+)(/.*)?");
    private static final ObjectMapper JSON = new ObjectMapper();

    private final Map<String, Map<String, Object>> roles = new ConcurrentHashMap<>();
    private final Map<String, Map<String, Object>> users = new ConcurrentHashMap<>();
    private final Map<String, Set<String>> directRoles = new ConcurrentHashMap<>();
    private final Set<String> serviceAccounts = ConcurrentHashMap.newKeySet();
    private final List<Map<String, Object>> events = new CopyOnWriteArrayList<>();
    private final List<String> writes = new CopyOnWriteArrayList<>();
    private final List<String> loggedOut = new CopyOnWriteArrayList<>();
    private final List<String> eventQueries = new CopyOnWriteArrayList<>();
    private final List<String> passwordEmails = new CopyOnWriteArrayList<>();
    private final List<Map<String, Object>> createdUsers = new CopyOnWriteArrayList<>();
    private final AtomicInteger tokensIssued = new AtomicInteger();
    private final HttpServer server;
    private volatile String validToken;
    private volatile String brokenMethod;
    private volatile String failingMethod;
    private volatile String failingPath;
    private volatile int failingStatus;
    private volatile boolean readsFailAfterWrite;
    private volatile String failAfterMethod;
    private volatile String failAfterPath;
    private static final ThreadLocal<Boolean> REPLY_FAILS = new ThreadLocal<>();
    private volatile long delayMillis;
    private volatile String slowPath;
    private volatile long slowMillis;
    private volatile boolean tokenMissing;
    private volatile boolean eventsHaveIds = true;
    private volatile int failingEventCall;

    FakeKeycloakAdmin() {
        try {
            server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        server.createContext("/", this::handle);
        server.setExecutor(Executors.newCachedThreadPool());
        server.start();
        reset();
    }

    String url() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    public void reset() {
        roles.clear();
        users.clear();
        directRoles.clear();
        serviceAccounts.clear();
        events.clear();
        writes.clear();
        loggedOut.clear();
        eventQueries.clear();
        passwordEmails.clear();
        createdUsers.clear();
        brokenMethod = null;
        failingMethod = null;
        failingPath = null;
        readsFailAfterWrite = false;
        failAfterMethod = null;
        failAfterPath = null;
        delayMillis = 0;
        slowPath = null;
        tokenMissing = false;
        eventsHaveIds = true;
        failingEventCall = 0;
        for (String name :
                new String[] {
                    "ADMIN", "LIBRARIAN", "READER", "offline_access", "default-roles-library"
                }) {
            add(name, null);
        }
        // Như realm thật: tài khoản dịch vụ có trong Keycloak nhưng không hiện trong danh sách.
        String backend = addUser("service-account-library-backend", null, null, null, true);
        serviceAccounts.add(backend);
    }

    // ---- Vai trò ----

    public void add(String name, String description) {
        Map<String, Object> role = new LinkedHashMap<>();
        role.put("id", UUID.randomUUID().toString());
        role.put("name", name);
        role.put("description", description);
        roles.put(name, role);
    }

    public boolean has(String name) {
        return roles.containsKey(name);
    }

    public Object descriptionOf(String name) {
        return roles.get(name).get("description");
    }

    // ---- Người dùng ----

    /**
     * Thêm người dùng như người tự đăng ký: chỉ có vai trò gộp mặc định, nên có READER qua đó. Trả
     * id.
     */
    public String addUser(
            String username, String email, String firstName, String lastName, boolean enabled) {
        return addUser(username, email, firstName, lastName, enabled, "default-roles-library");
    }

    /** Thêm người dùng gán trực tiếp đúng các vai trò này. */
    public String addUser(
            String username,
            String email,
            String firstName,
            String lastName,
            boolean enabled,
            String... assignedRoles) {
        String id = UUID.randomUUID().toString();
        Map<String, Object> user = new LinkedHashMap<>();
        user.put("id", id);
        user.put("username", username);
        user.put("firstName", firstName);
        user.put("lastName", lastName);
        user.put("email", email);
        user.put("emailVerified", true);
        user.put("enabled", enabled);
        user.put("createdTimestamp", System.currentTimeMillis());
        user.put("requiredActions", List.of());
        user.put("notBefore", 0);
        users.put(id, user);
        directRoles.put(id, new LinkedHashSet<>(List.of(assignedRoles)));
        return id;
    }

    /** Thuộc tính mà ứng dụng không biết; phải còn nguyên sau khi sửa người dùng. */
    public void setAttribute(String userId, String name, String value) {
        Map<String, Object> user = users.get(userId);
        @SuppressWarnings("unchecked")
        Map<String, List<String>> attributes =
                (Map<String, List<String>>)
                        user.computeIfAbsent("attributes", key -> new LinkedHashMap<>());
        attributes.put(name, List.of(value));
    }

    public Map<String, Object> user(String id) {
        return users.get(id);
    }

    public Map<String, Object> userNamed(String username) {
        return users.values().stream()
                .filter(user -> username.equals(user.get("username")))
                .findFirst()
                .orElse(null);
    }

    public boolean hasUser(String id) {
        return users.containsKey(id);
    }

    public Set<String> directRolesOf(String id) {
        return directRoles.getOrDefault(id, Set.of());
    }

    public List<String> loggedOutUsers() {
        return List.copyOf(loggedOut);
    }

    /** Nội dung các yêu cầu tạo người dùng đã nhận, kể cả mật khẩu như ứng dụng gửi. */
    public List<Map<String, Object>> createUserRequests() {
        return List.copyOf(createdUsers);
    }

    public List<String> passwordEmailsSentTo() {
        return List.copyOf(passwordEmails);
    }

    /** Các lệnh ghi (khác GET) đã nhận, dạng {@code METHOD đường-dẫn}. */
    public List<String> writes() {
        return List.copyOf(writes);
    }

    public void clearWrites() {
        writes.clear();
    }

    // ---- Sự kiện ----

    /**
     * Thêm sự kiện đăng nhập. {@code details} có {@code username} như Keycloak thật; {@code id} chỉ
     * có từ Keycloak 26.
     */
    public void addEvent(
            String type,
            Instant time,
            String userId,
            String ipAddress,
            String error,
            String username,
            String clientId) {
        addEvent(type, time, userId, ipAddress, error, username, clientId, null);
    }

    /** Như trên, thêm mã phiên: mọi {@code LOGIN} của cùng một phiên có cùng mã. */
    public void addEvent(
            String type,
            Instant time,
            String userId,
            String ipAddress,
            String error,
            String username,
            String clientId,
            String sessionId) {
        Map<String, Object> event = new LinkedHashMap<>();
        event.put("id", UUID.randomUUID().toString());
        event.put("time", time.toEpochMilli());
        event.put("type", type);
        event.put("realmId", "library-realm-id");
        event.put("clientId", clientId);
        if (userId != null) {
            event.put("userId", userId);
        }
        event.put("ipAddress", ipAddress);
        if (sessionId != null) {
            event.put("sessionId", sessionId);
        }
        if (error != null) {
            event.put("error", error);
        }
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("auth_method", "openid-connect");
        if (username != null) {
            details.put("username", username);
        }
        event.put("details", details);
        events.add(event);
    }

    /** Keycloak trước bản 26 không có {@code id} trong sự kiện. */
    public void omitEventIds() {
        eventsHaveIds = false;
    }

    /** Lần gọi {@code GET /events} thứ n (tính từ 1, kể từ lúc này) trả 503. */
    public void failEventCall(int n) {
        failingEventCall = eventQueries.size() + n;
    }

    /** Các truy vấn {@code GET /events} đã nhận, dạng chuỗi query. */
    public List<String> eventQueries() {
        return List.copyOf(eventQueries);
    }

    // ---- Lỗi giả lập ----

    /** Mọi yêu cầu Admin API dùng phương thức này trả 503. */
    public void breakMethod(String method) {
        brokenMethod = method;
    }

    /** Yêu cầu dùng phương thức này tới đường dẫn có chứa {@code pathPart} trả 503. */
    public void failOn(String method, String pathPart) {
        failOn(method, pathPart, 503);
    }

    /** Như trên, với mã lỗi tùy chọn. */
    public void failOn(String method, String pathPart, int status) {
        failingMethod = method;
        failingPath = pathPart;
        failingStatus = status;
    }

    /**
     * Từ lệnh ghi đầu tiên kể từ lúc này, mọi lần đọc GET trả 503: mô phỏng đọc lại sau khi ghi.
     */
    public void failReadsAfterFirstWrite() {
        writes.clear();
        readsFailAfterWrite = true;
    }

    /**
     * Yêu cầu dùng phương thức này tới đường dẫn có chứa {@code pathPart} được làm xong thật rồi
     * mới trả 503: như khi hết giờ chờ mà Keycloak đã xử lý.
     */
    public void failAfterApplying(String method, String pathPart) {
        failAfterMethod = method;
        failAfterPath = pathPart;
    }

    public void delay(long millis) {
        delayMillis = millis;
    }

    /** Chỉ yêu cầu tới đường dẫn có chứa {@code pathPart} bị chậm. */
    public void delayOn(String pathPart, long millis) {
        slowPath = pathPart;
        slowMillis = millis;
    }

    /** API lấy token trả 404, như khi cấu hình sai realm. */
    public void removeTokenEndpoint() {
        validToken = null;
        tokenMissing = true;
    }

    public void revokeTokens() {
        validToken = null;
    }

    // ---- Xử lý yêu cầu ----

    private void handle(HttpExchange exchange) throws IOException {
        try (exchange) {
            byte[] request = exchange.getRequestBody().readAllBytes();
            String path = exchange.getRequestURI().getPath();
            String method = exchange.getRequestMethod();
            if (path.equals("/realms/library/protocol/openid-connect/token")) {
                if (tokenMissing) {
                    reply(exchange, 404, null);
                    return;
                }
                validToken = "token-" + tokensIssued.incrementAndGet();
                reply(exchange, 200, Map.of("access_token", validToken, "expires_in", 300));
                return;
            }
            String authorization = exchange.getRequestHeaders().getFirst("Authorization");
            if (validToken == null || !("Bearer " + validToken).equals(authorization)) {
                reply(exchange, 401, null);
                return;
            }
            if (delayMillis > 0) {
                Thread.sleep(delayMillis);
            }
            if (slowPath != null && path.contains(slowPath)) {
                Thread.sleep(slowMillis);
            }
            if (method.equals(failingMethod) && path.contains(failingPath)) {
                reply(exchange, failingStatus, null);
                return;
            }
            if (method.equals(brokenMethod)
                    || (readsFailAfterWrite && method.equals("GET") && !writes.isEmpty())) {
                reply(exchange, 503, null);
                return;
            }
            if (!method.equals("GET")) {
                writes.add(method + " " + path);
            }
            if (method.equals(failAfterMethod) && path.contains(failAfterPath)) {
                REPLY_FAILS.set(true);
            }
            Object body = request.length == 0 ? null : JSON.readValue(request, Object.class);
            Map<String, List<String>> query = query(exchange.getRequestURI().getRawQuery());
            if (path.equals(ROLES) || path.startsWith(ROLES + "/")) {
                handleRoles(exchange, path, method, body, query);
            } else if (path.equals(USERS) || path.startsWith(USERS + "/")) {
                handleUsers(exchange, path, method, body, query);
            } else if (path.equals(EVENTS)) {
                eventQueries.add(String.valueOf(exchange.getRequestURI().getRawQuery()));
                if (eventQueries.size() == failingEventCall) {
                    reply(exchange, 503, null);
                    return;
                }
                handleEvents(exchange, query);
            } else {
                reply(exchange, 404, null);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } finally {
            REPLY_FAILS.remove();
        }
    }

    @SuppressWarnings("unchecked")
    private void handleRoles(
            HttpExchange exchange,
            String path,
            String method,
            Object body,
            Map<String, List<String>> query)
            throws IOException {
        if (path.equals(ROLES)) {
            if (method.equals("GET")) {
                reply(exchange, 200, roles.values());
                return;
            }
            Map<String, Object> role = new LinkedHashMap<>((Map<String, Object>) body);
            role.put("id", UUID.randomUUID().toString());
            if (roles.putIfAbsent((String) role.get("name"), role) == null) {
                reply(exchange, 201, null);
            } else {
                reply(exchange, 409, null);
            }
            return;
        }
        String rest = path.substring(ROLES.length() + 1);
        if (rest.endsWith("/users")) {
            String name = rest.substring(0, rest.length() - "/users".length());
            if (!roles.containsKey(name)) {
                reply(exchange, 404, Map.of("error", "Could not find role"));
                return;
            }
            List<Map<String, Object>> members =
                    users.values().stream()
                            .filter(user -> directRolesOf((String) user.get("id")).contains(name))
                            .sorted(Comparator.comparing(user -> (String) user.get("username")))
                            .toList();
            reply(exchange, 200, page(members, query));
            return;
        }
        String name = rest;
        if (!roles.containsKey(name)) {
            reply(exchange, 404, null);
        } else if (method.equals("GET")) {
            reply(exchange, 200, roles.get(name));
        } else {
            if (method.equals("PUT")) {
                // Như Keycloak: id không đổi dù nội dung gửi lên không có id.
                Map<String, Object> updated = new LinkedHashMap<>((Map<String, Object>) body);
                updated.put("id", roles.get(name).get("id"));
                roles.put(name, updated);
            } else {
                roles.remove(name);
            }
            reply(exchange, 204, null);
        }
    }

    @SuppressWarnings("unchecked")
    private void handleUsers(
            HttpExchange exchange,
            String path,
            String method,
            Object body,
            Map<String, List<String>> query)
            throws IOException {
        if (path.equals(USERS)) {
            if (method.equals("GET")) {
                reply(exchange, 200, page(visibleUsers(query), query));
            } else {
                createUser(exchange, (Map<String, Object>) body);
            }
            return;
        }
        if (path.equals(USERS + "/count")) {
            reply(exchange, 200, visibleUsers(query).size());
            return;
        }
        var matcher = USER_PATH.matcher(path);
        matcher.matches();
        String id = matcher.group(1);
        String sub = matcher.group(2) == null ? "" : matcher.group(2);
        Map<String, Object> user = users.get(id);
        if (user == null) {
            reply(exchange, 404, Map.of("error", "User not found"));
            return;
        }
        switch (sub) {
            case "" -> {
                if (method.equals("GET")) {
                    reply(exchange, 200, user);
                } else if (method.equals("PUT")) {
                    updateUser(exchange, user, (Map<String, Object>) body);
                } else {
                    users.remove(id);
                    directRoles.remove(id);
                    reply(exchange, 204, null);
                }
            }
            case "/role-mappings/realm" -> roleMappings(exchange, id, method, body);
            case "/logout" -> {
                loggedOut.add(id);
                reply(exchange, 204, null);
            }
            case "/execute-actions-email" -> {
                if (!Boolean.TRUE.equals(user.get("enabled"))) {
                    reply(exchange, 400, Map.of("errorMessage", "User is disabled"));
                } else if (user.get("email") == null) {
                    reply(exchange, 400, Map.of("errorMessage", "User email missing"));
                } else {
                    passwordEmails.add(id);
                    reply(exchange, 204, null);
                }
            }
            default -> reply(exchange, 404, null);
        }
    }

    private void createUser(HttpExchange exchange, Map<String, Object> body) throws IOException {
        createdUsers.add(body);
        String username = ((String) body.get("username")).toLowerCase();
        String email =
                body.get("email") == null ? null : ((String) body.get("email")).toLowerCase();
        for (Map<String, Object> other : users.values()) {
            if (username.equals(other.get("username"))) {
                reply(exchange, 409, Map.of("errorMessage", "User exists with same username"));
                return;
            }
            if (email != null && email.equals(other.get("email"))) {
                reply(exchange, 409, Map.of("errorMessage", "User exists with same email"));
                return;
            }
        }
        if (body.get("credentials") instanceof List<?> credentials && !credentials.isEmpty()) {
            String password = (String) ((Map<?, ?>) credentials.get(0)).get("value");
            // Chính sách của realm: length(8) and notUsername. Thất bại thì không tạo gì.
            if (password.length() < 8) {
                reply(
                        exchange,
                        400,
                        Map.of(
                                "error",
                                "invalidPasswordMinLengthMessage",
                                "error_description",
                                "Mật khẩu không hợp lệ: độ dài tối thiểu 8."));
                return;
            }
            if (password.equals(username)) {
                reply(
                        exchange,
                        400,
                        Map.of(
                                "error",
                                "invalidPasswordNotUsernameMessage",
                                "error_description",
                                "Mật khẩu không hợp lệ: không được trùng với tên người dùng."));
                return;
            }
        }
        String id =
                addUser(
                        username,
                        email,
                        (String) body.get("firstName"),
                        (String) body.get("lastName"),
                        Boolean.TRUE.equals(body.get("enabled")),
                        "default-roles-library");
        Map<String, Object> user = users.get(id);
        user.put("emailVerified", Boolean.TRUE.equals(body.get("emailVerified")));
        user.put("requiredActions", body.getOrDefault("requiredActions", List.of()));
        exchange.getResponseHeaders().set("Location", url() + USERS + "/" + id);
        reply(exchange, 201, null);
    }

    // Thận trọng hơn Keycloak thật: thuộc tính không gửi lên là bị mất. Test "không làm mất thuộc
    // tính khác" vì vậy chỉ qua khi ứng dụng gửi lại đầy đủ.
    private void updateUser(
            HttpExchange exchange, Map<String, Object> user, Map<String, Object> body)
            throws IOException {
        String email =
                body.get("email") == null ? null : ((String) body.get("email")).toLowerCase();
        for (Map<String, Object> other : users.values()) {
            if (other != user && email != null && email.equals(other.get("email"))) {
                reply(exchange, 409, Map.of("errorMessage", "User exists with same email"));
                return;
            }
        }
        Map<String, Object> updated = new LinkedHashMap<>();
        updated.put("id", user.get("id"));
        updated.put("username", user.get("username"));
        updated.put("createdTimestamp", user.get("createdTimestamp"));
        updated.put("firstName", body.get("firstName"));
        updated.put("lastName", body.get("lastName"));
        updated.put("email", email);
        updated.put("emailVerified", Boolean.TRUE.equals(body.get("emailVerified")));
        updated.put("enabled", Boolean.TRUE.equals(body.get("enabled")));
        updated.put("requiredActions", body.getOrDefault("requiredActions", List.of()));
        updated.put("notBefore", 0);
        if (body.get("attributes") != null) {
            updated.put("attributes", body.get("attributes"));
        }
        users.put((String) user.get("id"), updated);
        reply(exchange, 204, null);
    }

    private void roleMappings(HttpExchange exchange, String id, String method, Object body)
            throws IOException {
        Set<String> assigned = directRoles.computeIfAbsent(id, key -> new LinkedHashSet<>());
        if (method.equals("GET")) {
            reply(exchange, 200, assigned.stream().map(roles::get).toList());
            return;
        }
        for (Object role : (List<?>) body) {
            String name = (String) ((Map<?, ?>) role).get("name");
            if (method.equals("POST")) {
                assigned.add(name);
            } else {
                assigned.remove(name);
            }
        }
        reply(exchange, 204, null);
    }

    private List<Map<String, Object>> visibleUsers(Map<String, List<String>> query) {
        String search = first(query, "search");
        String enabled = first(query, "enabled");
        return users.values().stream()
                .filter(user -> !serviceAccounts.contains((String) user.get("id")))
                .filter(
                        user ->
                                enabled == null
                                        || user.get("enabled").equals(Boolean.valueOf(enabled)))
                .filter(user -> search == null || matches(user, search))
                .filter(
                        user ->
                                first(query, "username") == null
                                        || user.get("username")
                                                .toString()
                                                .equalsIgnoreCase(first(query, "username")))
                .sorted(Comparator.comparing(user -> (String) user.get("username")))
                .toList();
    }

    // Như Keycloak: tách từ theo dấu cách, mọi từ phải khớp ít nhất một trường. Từ không có * là
    // khớp tiền tố; *x* là khớp chứa.
    private static boolean matches(Map<String, Object> user, String search) {
        for (String word : search.toLowerCase().trim().split("\\s+")) {
            boolean infix = word.startsWith("*");
            String text = word.replace("*", "");
            boolean found = false;
            for (String field : new String[] {"username", "email", "firstName", "lastName"}) {
                Object value = user.get(field);
                if (value == null) {
                    continue;
                }
                String candidate = value.toString().toLowerCase();
                if (infix ? candidate.contains(text) : candidate.startsWith(text)) {
                    found = true;
                    break;
                }
            }
            if (!found) {
                return false;
            }
        }
        return true;
    }

    private void handleEvents(HttpExchange exchange, Map<String, List<String>> query)
            throws IOException {
        List<String> types = query.getOrDefault("type", List.of());
        long from = Long.MIN_VALUE;
        long to = Long.MAX_VALUE;
        try {
            if (first(query, "dateFrom") != null) {
                from = startOf(first(query, "dateFrom"));
            }
            if (first(query, "dateTo") != null) {
                to = endOf(first(query, "dateTo"));
            }
        } catch (RuntimeException invalid) {
            reply(exchange, 400, Map.of("error", "invalid date"));
            return;
        }
        long lower = from;
        long upper = to;
        List<Map<String, Object>> matching = new ArrayList<>(events);
        matching.removeIf(
                event ->
                        (!types.isEmpty() && !types.contains(event.get("type")))
                                || (long) event.get("time") < lower
                                || (long) event.get("time") > upper);
        // Mới nhất trước; sự kiện thêm sau xếp trước khi cùng thời điểm.
        Collections.reverse(matching);
        matching.sort(
                Comparator.comparingLong((Map<String, Object> e) -> (long) e.get("time"))
                        .reversed());
        List<Map<String, Object>> visible = page(matching, query);
        if (!eventsHaveIds) {
            visible =
                    visible.stream()
                            .map(
                                    event -> {
                                        Map<String, Object> copy = new LinkedHashMap<>(event);
                                        copy.remove("id");
                                        return copy;
                                    })
                            .toList();
        }
        reply(exchange, 200, visible);
    }

    // Keycloak nhận dateFrom là yyyy-MM-dd hoặc số mili giây từ 1970.
    private static long startOf(String value) {
        if (value.chars().allMatch(Character::isDigit)) {
            return Long.parseLong(value);
        }
        return LocalDate.parse(value).atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli();
    }

    private static long endOf(String value) {
        if (value.chars().allMatch(Character::isDigit)) {
            return Long.parseLong(value);
        }
        return LocalDate.parse(value)
                        .plusDays(1)
                        .atStartOfDay()
                        .toInstant(ZoneOffset.UTC)
                        .toEpochMilli()
                - 1;
    }

    private static <T> List<T> page(List<T> all, Map<String, List<String>> query) {
        int first = first(query, "first") == null ? 0 : Integer.parseInt(first(query, "first"));
        int max = first(query, "max") == null ? 100 : Integer.parseInt(first(query, "max"));
        return all.stream().skip(first).limit(max).toList();
    }

    private static String first(Map<String, List<String>> query, String name) {
        List<String> values = query.get(name);
        return values == null || values.isEmpty() ? null : values.get(0);
    }

    private static Map<String, List<String>> query(String raw) {
        Map<String, List<String>> result = new LinkedHashMap<>();
        if (raw == null || raw.isEmpty()) {
            return result;
        }
        for (String pair : raw.split("&")) {
            int equals = pair.indexOf('=');
            String name =
                    URLDecoder.decode(
                            equals < 0 ? pair : pair.substring(0, equals), StandardCharsets.UTF_8);
            String value =
                    equals < 0
                            ? ""
                            : URLDecoder.decode(pair.substring(equals + 1), StandardCharsets.UTF_8);
            result.computeIfAbsent(name, key -> new ArrayList<>()).add(value);
        }
        return result;
    }

    private static void reply(HttpExchange exchange, int requestedStatus, Object requestedBody)
            throws IOException {
        boolean failing = REPLY_FAILS.get() != null && requestedStatus < 300;
        int status = failing ? 503 : requestedStatus;
        Object body = failing ? null : requestedBody;
        if (body == null) {
            exchange.sendResponseHeaders(status, -1);
            return;
        }
        byte[] bytes = JSON.writeValueAsBytes(body);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream output = exchange.getResponseBody()) {
            output.write(bytes);
        }
    }
}
