package vn.library.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.OffsetDateTime;
import java.util.UUID;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import vn.library.loan.LoanTestSupport;

/** FR-40: độc giả xem và đánh dấu thông báo của mình. */
class NotificationApiTest extends LoanTestSupport {

    private static final String URL = "/api/me/notifications";

    private final UUID account = UUID.randomUUID();
    private final String reader = readerToken(account);
    private final UUID otherAccount = UUID.randomUUID();
    private final String otherReader = readerToken(otherAccount);

    // FR-40: mới nhất đứng trước, cùng thời điểm vẫn theo một thứ tự cố định để không nhảy trang.
    @Test
    void listIsNewestFirstAndStableAcrossPages() throws Exception {
        long readerId = insertReader("an", account);
        long old = insertNotification(readerId, "Cũ", "2027-01-01T08:00:00+07:00");
        long first = insertNotification(readerId, "Cùng lúc 1", "2027-01-02T08:00:00+07:00");
        long second = insertNotification(readerId, "Cùng lúc 2", "2027-01-02T08:00:00+07:00");

        getJson(URL + "?size=2", reader)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalItems").value(3))
                .andExpect(jsonPath("$.items[*].id", Matchers.contains((int) second, (int) first)))
                .andExpect(jsonPath("$.items[0].type").value("SYSTEM"))
                .andExpect(jsonPath("$.items[0].title").value("Cùng lúc 2"))
                .andExpect(jsonPath("$.items[0].content").value("Nội dung"))
                .andExpect(jsonPath("$.items[0].createdAt").value("2027-01-02T08:00:00+07:00"))
                .andExpect(jsonPath("$.items[0].read").value(false));
        getJson(URL + "?size=2&page=1", reader)
                .andExpect(jsonPath("$.items[*].id", Matchers.contains((int) old)));
    }

    // FR-40, NFR-05: mỗi người chỉ thấy, đếm và đánh dấu được thông báo của mình.
    @Test
    void readersOnlySeeAndMarkTheirOwnNotifications() throws Exception {
        long mine = insertNotification(insertReader("binh", account), "Của Bình");
        long theirs = insertNotification(insertReader("chi", otherAccount), "Của Chi");

        getJson(URL, reader).andExpect(jsonPath("$.items[*].id", Matchers.contains((int) mine)));
        postJson(URL + "/" + theirs + "/read", reader, null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
        postJson(URL + "/read-all", reader, null).andExpect(status().isNoContent());

        getJson(URL + "/unread-count", otherReader).andExpect(jsonPath("$.count").value(1));
        assertThat(readAt(theirs)).isNull();
    }

    // FR-40: đánh dấu lại vẫn thành công nhưng giữ thời điểm đọc đầu tiên.
    @Test
    void markingTwiceKeepsTheFirstReadTime() throws Exception {
        long readerId = insertReader("dung", account);
        long first = insertNotification(readerId, "Một");
        insertNotification(readerId, "Hai");

        getJson(URL + "/unread-count", reader).andExpect(jsonPath("$.count").value(2));
        postJson(URL + "/" + first + "/read", reader, null).andExpect(status().isNoContent());
        OffsetDateTime firstReadAt = readAt(first);
        assertThat(firstReadAt).isNotNull();
        getJson(URL + "/unread-count", reader).andExpect(jsonPath("$.count").value(1));

        postJson(URL + "/" + first + "/read", reader, null).andExpect(status().isNoContent());
        postJson(URL + "/read-all", reader, null).andExpect(status().isNoContent());

        assertThat(readAt(first)).isEqualTo(firstReadAt);
        getJson(URL + "/unread-count", reader).andExpect(jsonPath("$.count").value(0));
        getJson(URL, reader).andExpect(jsonPath("$.items[*].read", Matchers.contains(true, true)));
    }

    // FR-40: tài khoản không có hồ sơ độc giả thì không có thông báo, không phải lỗi hệ thống.
    @Test
    void accountWithoutReaderProfileHasNothing() throws Exception {
        long theirs = insertNotification(insertReader("giang", otherAccount), "Của Giang");

        getJson(URL, reader)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isEmpty())
                .andExpect(jsonPath("$.totalItems").value(0));
        getJson(URL + "/unread-count", reader).andExpect(jsonPath("$.count").value(0));
        postJson(URL + "/read-all", reader, null).andExpect(status().isNoContent());
        postJson(URL + "/" + theirs + "/read", reader, null).andExpect(status().isNotFound());

        assertThat(readAt(theirs)).isNull();
    }

    private long insertNotification(long readerId, String title) {
        return insertNotification(readerId, title, "2027-01-02T08:00:00+07:00");
    }

    private long insertNotification(long readerId, String title, String createdAt) {
        return jdbc.queryForObject(
                "INSERT INTO notification (reader_id, type, title, content, created_at)"
                        + " VALUES (?, 'SYSTEM', ?, 'Nội dung', ?::timestamptz) RETURNING id",
                Long.class,
                readerId,
                title,
                createdAt);
    }

    private OffsetDateTime readAt(long id) {
        return jdbc.queryForObject(
                "SELECT read_at FROM notification WHERE id = ?", OffsetDateTime.class, id);
    }
}
