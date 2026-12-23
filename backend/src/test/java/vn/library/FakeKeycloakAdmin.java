package vn.library;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/** Phần Admin API về vai trò của Keycloak, chạy bằng HTTP thật để thử cả lỗi mạng. */
public final class FakeKeycloakAdmin {

    private static final String ROLES = "/admin/realms/library/roles";
    private static final ObjectMapper JSON = new ObjectMapper();

    private final Map<String, Map<String, Object>> roles = new ConcurrentHashMap<>();
    private final AtomicInteger tokensIssued = new AtomicInteger();
    private final HttpServer server;
    private volatile String validToken;
    private volatile String brokenMethod;
    private volatile long delayMillis;
    private volatile boolean tokenMissing;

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
        brokenMethod = null;
        delayMillis = 0;
        tokenMissing = false;
        for (String name :
                new String[] {
                    "ADMIN", "LIBRARIAN", "READER", "offline_access", "default-roles-library"
                }) {
            add(name, null);
        }
    }

    public void add(String name, String description) {
        Map<String, Object> role = new LinkedHashMap<>();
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

    /** Mọi yêu cầu Admin API dùng phương thức này trả 503. */
    public void breakMethod(String method) {
        brokenMethod = method;
    }

    public void delay(long millis) {
        delayMillis = millis;
    }

    /** API lấy token trả 404, như khi cấu hình sai realm. */
    public void removeTokenEndpoint() {
        validToken = null;
        tokenMissing = true;
    }

    public void revokeTokens() {
        validToken = null;
    }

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
            if (method.equals(brokenMethod)) {
                reply(exchange, 503, null);
                return;
            }
            Map<String, Object> body =
                    request.length == 0 ? null : JSON.readValue(request, new TypeReference<>() {});
            if (path.equals(ROLES)) {
                if (method.equals("GET")) {
                    reply(exchange, 200, roles.values());
                } else if (roles.putIfAbsent((String) body.get("name"), body) == null) {
                    reply(exchange, 201, null);
                } else {
                    reply(exchange, 409, null);
                }
                return;
            }
            String name = path.substring(ROLES.length() + 1);
            if (!roles.containsKey(name)) {
                reply(exchange, 404, null);
            } else if (method.equals("GET")) {
                reply(exchange, 200, roles.get(name));
            } else {
                if (method.equals("PUT")) {
                    roles.put(name, body);
                } else {
                    roles.remove(name);
                }
                reply(exchange, 204, null);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private static void reply(HttpExchange exchange, int status, Object body) throws IOException {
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
