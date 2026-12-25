package vn.library.notification;

import java.text.NumberFormat;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import vn.library.loan.LoanRulesRepository;

/**
 * Nhắc hạn trả (FR-41): còn 2 ngày đến hạn và ngày đầu tiên quá hạn, bằng thông báo và email. Mỗi
 * lượt mượn một giao dịch; email chỉ gửi sau khi thông báo đã lưu, và chỉ khi thông báo là mới, nên
 * chạy lại trong ngày không gửi trùng.
 */
@Component
class DueReminderJob {

    private static final Logger log = LoggerFactory.getLogger(DueReminderJob.class);
    private static final int DAYS_BEFORE_DUE = 2;
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private record DueItem(
            long loanItemId,
            long readerId,
            String email,
            String title,
            String barcode,
            LocalDate dueDate) {}

    private final JdbcClient jdbc;
    private final NotificationSender notifications;
    private final LoanRulesRepository loanRules;
    private final JavaMailSender mail;
    private final TransactionTemplate transactions;
    private final Clock clock;
    private final String from;
    private final boolean enabled;

    DueReminderJob(
            JdbcClient jdbc,
            NotificationSender notifications,
            LoanRulesRepository loanRules,
            JavaMailSender mail,
            TransactionTemplate transactions,
            Clock clock,
            @Value("${app.mail.from}") String from,
            @Value("${app.notification.due-reminder.enabled:true}") boolean enabled) {
        this.jdbc = jdbc;
        this.notifications = notifications;
        this.loanRules = loanRules;
        this.mail = mail;
        this.transactions = transactions;
        this.clock = clock;
        this.from = from;
        this.enabled = enabled;
    }

    /** Lịch chạy. Tắt bằng {@code app.notification.due-reminder.enabled=false}. */
    @Scheduled(
            cron = "${app.notification.due-reminder.cron:0 0 7 * * *}",
            zone = "Asia/Ho_Chi_Minh")
    void runOnSchedule() {
        if (enabled) {
            sendReminders();
        }
    }

    /** Nhắc mọi lượt mượn đến mốc trong hôm nay. */
    void sendReminders() {
        LocalDate today = LocalDate.now(clock);
        LocalDate dueSoon = today.plusDays(DAYS_BEFORE_DUE);
        long finePerDay = loanRules.current().finePerDay();
        for (DueItem item : findDue(dueSoon, today.minusDays(1))) {
            try {
                remind(item, item.dueDate().equals(dueSoon), finePerDay);
            } catch (RuntimeException e) {
                // Chỉ ghi loại lỗi: thông báo lỗi mail thường chứa địa chỉ người nhận.
                log.warn(
                        "Chưa nhắc được hạn trả của lượt mượn {}: {}",
                        item.loanItemId(),
                        NestedExceptionUtils.getMostSpecificCause(e).getClass().getSimpleName());
            }
        }
    }

    private void remind(DueItem item, boolean isDueSoon, long finePerDay) {
        NotificationType type = isDueSoon ? NotificationType.DUE_SOON : NotificationType.OVERDUE;
        String subject = isDueSoon ? "Sắp đến hạn trả sách" : "Sách đã quá hạn trả";
        String book = "Sách \"" + item.title() + "\" (mã vạch " + item.barcode() + ")";
        String content =
                isDueSoon
                        ? book + " đến hạn trả ngày " + DATE.format(item.dueDate()) + "."
                        : book
                                + " đã quá hạn trả, hạn là ngày "
                                + DATE.format(item.dueDate())
                                + ". Phạt trả muộn "
                                + NumberFormat.getIntegerInstance(Locale.of("vi", "VN"))
                                        .format(finePerDay)
                                + " đồng mỗi ngày.";
        boolean isNew =
                transactions.execute(
                        status ->
                                notifications.sendDueReminder(
                                        item.readerId(),
                                        item.loanItemId(),
                                        type,
                                        item.dueDate(),
                                        subject,
                                        content));
        if (isNew) {
            send(item.email(), subject, content);
        }
    }

    private void send(String to, String subject, String content) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(to);
        message.setSubject(subject);
        message.setText(content);
        mail.send(message);
    }

    private List<DueItem> findDue(LocalDate dueSoon, LocalDate firstOverdue) {
        return jdbc.sql(
                        "SELECT li.id, l.reader_id, r.email, b.title, c.barcode, li.due_date"
                                + " FROM loan_item li JOIN loan l ON l.id = li.loan_id"
                                + " JOIN reader r ON r.id = l.reader_id"
                                + " JOIN book_copy c ON c.id = li.copy_id"
                                + " JOIN book b ON b.id = c.book_id"
                                + " WHERE li.returned_at IS NULL AND li.due_date IN (?, ?)"
                                + " ORDER BY li.id")
                .params(dueSoon, firstOverdue)
                .query(
                        (rs, row) ->
                                new DueItem(
                                        rs.getLong("id"),
                                        rs.getLong("reader_id"),
                                        rs.getString("email"),
                                        rs.getString("title"),
                                        rs.getString("barcode"),
                                        rs.getObject("due_date", LocalDate.class)))
                .list();
    }
}
