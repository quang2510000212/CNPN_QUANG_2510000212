package vn.library.audit;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Đưa sự kiện {@code LOGIN}, {@code LOGIN_ERROR} từ Keycloak vào nhật ký (FR-10). Mỗi phút lấy các
 * sự kiện từ lúc lùi lại một khoảng so với sự kiện mới nhất đã lưu; chạy lại không trùng nhờ {@code
 * external_id}, tắt backend một thời gian rồi bật lại không sót vì mốc là dữ liệu đã lưu chứ không
 * phải giờ chạy.
 *
 * <p>Mỗi lần tải trang, giao diện kiểm tra phiên ngầm và Keycloak lại ghi một {@code LOGIN} cùng mã
 * phiên, nên mỗi phiên chỉ giữ sự kiện đầu tiên: đó là lúc người dùng đăng nhập thật.
 */
@Component
@EnableScheduling
class LoginEventImporter {

    private static final Logger log = LoggerFactory.getLogger(LoginEventImporter.class);
    private static final int PAGE_SIZE = 200;
    // Keycloak ghi sự kiện khi giao dịch kết thúc, nên có sự kiện thời điểm hơi cũ hiện sau.
    private static final Duration LOOKBACK = Duration.ofMinutes(10);
    // Độ dài các cột của audit_log (V1__init_authorization.sql).
    private static final int IP_LENGTH = 45;
    private static final int USERNAME_LENGTH = 255;
    private static final int ENTITY_ID_LENGTH = 100;
    private static final int EXTERNAL_ID_LENGTH = 100;
    private static final String ENTITY = "USER";
    private static final java.util.Set<String> LOGIN_TYPES =
            java.util.Set.of("LOGIN", "LOGIN_ERROR");

    private final KeycloakEventClient keycloak;
    private final JdbcClient jdbc;
    private final boolean enabled;

    LoginEventImporter(
            KeycloakEventClient keycloak,
            JdbcClient jdbc,
            @Value("${app.audit.login-events.enabled:true}") boolean enabled) {
        this.keycloak = keycloak;
        this.jdbc = jdbc;
        this.enabled = enabled;
    }

    /** Lịch chạy. Tắt bằng {@code app.audit.login-events.enabled=false}. */
    @Scheduled(
            fixedDelayString = "${app.audit.login-events.interval:PT1M}",
            initialDelayString = "${app.audit.login-events.initial-delay:PT30S}")
    void runOnSchedule() {
        if (!enabled) {
            return;
        }
        try {
            int added = importNewEvents();
            if (added > 0) {
                log.info("Đã thêm {} sự kiện đăng nhập vào nhật ký", added);
            }
        } catch (RuntimeException e) {
            // Lần sau chạy tiếp từ đúng chỗ này: mốc là sự kiện mới nhất đã lưu.
            log.warn("Chưa lấy được sự kiện đăng nhập từ Keycloak, sẽ thử lại: {}", e.getMessage());
        }
    }

    /** Trả số dòng nhật ký mới thêm. Ném lỗi nếu Keycloak không trả lời. */
    int importNewEvents() {
        Long fromMillis =
                newestStored().map(newest -> newest.minus(LOOKBACK).toEpochMilli()).orElse(null);
        // Lấy hết các trang rồi mới ghi: lỗi giữa chừng thì chưa ghi gì, lần sau lấy lại từ đầu.
        // Ghi từ cũ tới mới: nếu dừng giữa chừng thì phần đã ghi liền một mạch với mốc kế tiếp.
        List<KeycloakEvent> events = new ArrayList<>();
        for (int first = 0; ; first += PAGE_SIZE) {
            List<KeycloakEvent> page = keycloak.findLogins(fromMillis, first, PAGE_SIZE);
            events.addAll(page);
            if (page.size() < PAGE_SIZE) {
                break;
            }
        }
        return events.stream()
                .filter(event -> LOGIN_TYPES.contains(event.type()))
                .sorted(Comparator.comparingLong(KeycloakEvent::time))
                .mapToInt(this::storeOrSkip)
                .sum();
    }

    /**
     * Một sự kiện CSDL từ chối vì chính dữ liệu của nó (quá dài, ký tự không lưu được) thì bỏ qua,
     * nếu không mọi sự kiện mới hơn sẽ không bao giờ vào nhật ký. Lỗi kết nối hay lỗi tạm thời của
     * CSDL không thuộc loại này: để nó dừng cả đợt, lần sau chạy lại.
     */
    private int storeOrSkip(KeycloakEvent event) {
        try {
            return store(event);
        } catch (DataIntegrityViolationException rejected) {
            // Không ghi tên đăng nhập hay chi tiết: đó là chuỗi do người ngoài gõ.
            log.warn(
                    "Bỏ qua một sự kiện đăng nhập không ghi được (id {}, loại {}, lúc {}): {}",
                    truncate(event.id(), EXTERNAL_ID_LENGTH),
                    event.type(),
                    event.time(),
                    rejected.getClass().getSimpleName());
            return 0;
        }
    }

    private java.util.Optional<Instant> newestStored() {
        return jdbc.sql("SELECT max(occurred_at) FROM audit_log WHERE external_id IS NOT NULL")
                .query((row, index) -> row.getObject(1, OffsetDateTime.class))
                .optional()
                .map(OffsetDateTime::toInstant);
    }

    private int store(KeycloakEvent event) {
        AuditAction action = AuditAction.valueOf(event.type());
        return jdbc.sql(
                        "INSERT INTO audit_log (username, action, entity_type, entity_id, detail,"
                                + " ip_address, occurred_at, external_id)"
                                + " VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
                                + " ON CONFLICT (external_id) DO NOTHING")
                .params(
                        truncate(event.username(), USERNAME_LENGTH),
                        action.name(),
                        ENTITY,
                        truncate(event.userId(), ENTITY_ID_LENGTH),
                        detailOf(action, event),
                        truncate(event.ipAddress(), IP_LENGTH),
                        OffsetDateTime.ofInstant(
                                Instant.ofEpochMilli(event.time()),
                                vn.library.common.TimeConfig.VIETNAM_ZONE),
                        truncate(externalId(event), EXTERNAL_ID_LENGTH))
                .update();
    }

    // Chỉ lấy mã lỗi và client; chi tiết khác của sự kiện không đưa vào nhật ký.
    private static String detailOf(AuditAction action, KeycloakEvent event) {
        String client = event.clientId() == null ? "" : " (" + event.clientId() + ")";
        return action == AuditAction.LOGIN_ERROR
                ? "Đăng nhập thất bại: " + event.error() + client
                : "Đăng nhập" + client;
    }

    /** Cắt theo ký tự (không cắt đôi cặp thay thế) như {@code varchar(n)}; bỏ ký tự NUL. */
    static String truncate(String value, int maxLength) {
        if (value == null) {
            return null;
        }
        String clean = value.indexOf('\u0000') < 0 ? value : value.replace("\u0000", "");
        return clean.codePointCount(0, clean.length()) <= maxLength
                ? clean
                : clean.substring(0, clean.offsetByCodePoints(0, maxLength));
    }

    /**
     * {@code LOGIN} định danh bằng mã phiên để các lần kiểm tra phiên ngầm không thành dòng mới. Sự
     * kiện khác dùng {@code id}; Keycloak trước bản 26 không có thì dùng dấu vân tay của nội dung.
     */
    static String externalId(KeycloakEvent event) {
        // Không lọc theo redirect_uri: đó là giá trị do trình duyệt gửi, đăng nhập thật qua địa chỉ
        // kiểm tra ngầm sẽ không để lại dấu vết.
        if (AuditAction.LOGIN.name().equals(event.type())
                && event.sessionId() != null
                && !event.sessionId().isBlank()) {
            return "session:" + event.sessionId();
        }
        if (event.id() != null && !event.id().isBlank()) {
            return event.id();
        }
        String content =
                List.of(
                                String.valueOf(event.time()),
                                Objects.toString(event.type(), ""),
                                Objects.toString(event.clientId(), ""),
                                Objects.toString(event.userId(), ""),
                                Objects.toString(event.ipAddress(), ""),
                                Objects.toString(event.sessionId(), ""),
                                Objects.toString(event.error(), ""),
                                Objects.toString(event.username(), ""))
                        .stream()
                        .collect(Collectors.joining("|"));
        try {
            byte[] hash =
                    MessageDigest.getInstance("SHA-256")
                            .digest(content.getBytes(StandardCharsets.UTF_8));
            return "sha256:" + HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
