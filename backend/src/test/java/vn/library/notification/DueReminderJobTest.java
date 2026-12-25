package vn.library.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import vn.library.common.TimeConfig;
import vn.library.loan.LoanRulesRepository;
import vn.library.loan.LoanTestSupport;

/** FR-41: nhắc hạn trả bằng thông báo và email. */
class DueReminderJobTest extends LoanTestSupport {

    // Nửa đêm về sáng ở Việt Nam, khi theo UTC vẫn còn là hôm trước.
    private static final OffsetDateTime NOW = OffsetDateTime.parse("2027-03-10T00:30:00+07:00");
    private static final LocalDate TODAY = LocalDate.of(2027, 3, 10);

    @MockitoBean private JavaMailSender mail;
    @Autowired private JdbcClient jdbcClient;
    @Autowired private NotificationSender notifications;
    @Autowired private LoanRulesRepository loanRules;
    @Autowired private TransactionTemplate transactions;

    private final List<SimpleMailMessage> sent = new ArrayList<>();
    private final List<Boolean> sentInsideTransaction = new ArrayList<>();
    private String failingRecipient;

    @BeforeEach
    void captureMail() {
        doAnswer(
                        call -> {
                            SimpleMailMessage message = call.getArgument(0);
                            sentInsideTransaction.add(
                                    TransactionSynchronizationManager.isActualTransactionActive());
                            if (message.getTo()[0].equals(failingRecipient)) {
                                throw new MailSendException("SMTP từ chối " + failingRecipient);
                            }
                            sent.add(message);
                            return null;
                        })
                .when(mail)
                .send(any(SimpleMailMessage.class));
    }

    // FR-41: chỉ nhắc đúng hai mốc, ngày giờ tính theo Việt Nam; sách đã trả thì thôi.
    @Test
    void remindsTwoDaysBeforeAndOnFirstOverdueDayOnly() {
        long readerId = insertReader("an", null);
        long soon = insertOpenLoanItem(readerId, "NHAC-SOON", TODAY.plusDays(2));
        long overdue = insertOpenLoanItem(readerId, "NHAC-OVER", TODAY.minusDays(1));
        insertOpenLoanItem(readerId, "NHAC-3", TODAY.plusDays(3));
        insertOpenLoanItem(readerId, "NHAC-1", TODAY.plusDays(1));
        insertOpenLoanItem(readerId, "NHAC-0", TODAY);
        insertOpenLoanItem(readerId, "NHAC-LATE", TODAY.minusDays(2));
        giveBack(insertOpenLoanItem(readerId, "NHAC-RET", TODAY.plusDays(2)));

        run();

        assertThat(reminders())
                .containsExactly(soon + " DUE_SOON 2027-03-12", overdue + " OVERDUE 2027-03-09");
        assertThat(sent).hasSize(2);
        assertThat(sent.get(0).getTo()).containsExactly("an@loans.test");
        assertThat(sent.get(0).getFrom()).isEqualTo("thuvien@example.com");
        assertThat(sent.get(0).getSubject()).isEqualTo("Sắp đến hạn trả sách");
        assertThat(sent.get(0).getText())
                .isEqualTo(
                        "Sách \"Sách NHAC-SOON\" (mã vạch NHAC-SOON) đến hạn trả ngày 12/03/2027.");
        assertThat(sent.get(1).getText())
                .contains("NHAC-OVER", "09/03/2027", "5.000 đồng mỗi ngày");
        assertThat(sentInsideTransaction).containsOnly(false);
        assertThat(contentOf(soon)).isEqualTo(sent.get(0).getText());
    }

    // FR-41: chạy lại trong ngày không gửi trùng cả thông báo lẫn email.
    @Test
    void runningTwiceSendsNothingNew() {
        insertOpenLoanItem(insertReader("binh", null), "NHAC-10", TODAY.plusDays(2));

        run();
        run();

        assertThat(reminders()).hasSize(1);
        assertThat(sent).hasSize(1);
    }

    // FR-41: gia hạn rồi thì không nhắc hạn cũ, nhưng hạn mới vẫn được nhắc.
    @Test
    void renewedItemIsRemindedForTheNewDueDateOnly() {
        long item = insertOpenLoanItem(insertReader("chi", null), "NHAC-20", TODAY.plusDays(2));
        run();
        jdbc.update("UPDATE loan_item SET due_date = ? WHERE id = ?", TODAY.plusDays(16), item);
        sent.clear();

        run();
        assertThat(sent).isEmpty();

        run(NOW.plusDays(14));
        assertThat(sent).hasSize(1);
        assertThat(reminders())
                .containsExactly(item + " DUE_SOON 2027-03-12", item + " DUE_SOON 2027-03-26");
    }

    // FR-41: email lỗi vẫn lưu thông báo và không chặn người sau.
    @Test
    void failedEmailKeepsTheNotificationAndContinues() {
        insertOpenLoanItem(insertReader("dung", null), "NHAC-30", TODAY.plusDays(2));
        insertOpenLoanItem(insertReader("giang", null), "NHAC-31", TODAY.plusDays(2));
        failingRecipient = "dung@loans.test";

        run();

        assertThat(reminders()).hasSize(2);
        assertThat(sent)
                .extracting(message -> message.getTo()[0])
                .containsExactly("giang@loans.test");
    }

    // FR-41: không có gì đến mốc thì không gửi email nào.
    @Test
    void nothingDueSendsNothing() {
        run();

        assertThat(reminders()).isEmpty();
        verify(mail, never()).send(any(SimpleMailMessage.class));
    }

    private void run() {
        run(NOW);
    }

    private void run(OffsetDateTime now) {
        new DueReminderJob(
                        jdbcClient,
                        notifications,
                        loanRules,
                        mail,
                        transactions,
                        Clock.fixed(now.toInstant(), TimeConfig.VIETNAM_ZONE),
                        "thuvien@example.com",
                        false)
                .sendReminders();
    }

    private void giveBack(long loanItemId) {
        jdbc.update(
                "UPDATE loan_item SET returned_at = ?, return_condition = 'GOOD',"
                        + " returned_by = 'thuthu01' WHERE id = ?",
                NOW,
                loanItemId);
    }

    private List<String> reminders() {
        return jdbc.queryForList(
                "SELECT loan_item_id || ' ' || type || ' ' || due_date FROM notification"
                        + " ORDER BY loan_item_id, due_date",
                String.class);
    }

    private String contentOf(long loanItemId) {
        return jdbc.queryForObject(
                "SELECT content FROM notification WHERE loan_item_id = ?",
                String.class,
                loanItemId);
    }
}
