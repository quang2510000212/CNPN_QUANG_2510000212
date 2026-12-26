package vn.library.loan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DuplicateKeyException;

/** Phần nền của mượn trả: giá trị mặc định, ràng buộc chặn cuối và cách tính ngày trễ. */
class LoanSchemaTest extends LoanTestSupport {

    @Autowired private LoanRulesRepository rules;
    @Autowired private LoanItemQuery loanItems;

    // FR-24, FSD mục 5: hệ thống mới cài phải dùng đúng quy định mặc định đã duyệt.
    @Test
    void newDatabaseHasDefaultRules() {
        LoanRules current = rules.current();

        assertThat(current)
                .usingRecursiveComparison()
                .withComparatorForType(BigDecimal::compareTo, BigDecimal.class)
                .isEqualTo(
                        new LoanRules(
                                14, 5, 10, 5000, new BigDecimal("0.5"), BigDecimal.ONE, 3, 1));
    }

    // FR-26, NFR-10: một bản sao không thể nằm trong hai lượt mượn đang mở, kể cả khi service sai.
    @Test
    void databaseRejectsSecondOpenLoanOfSameCopy() {
        long itemId = insertOpenLoanItem(insertReader("an", null), "SCHEMA-1", today());

        assertThatThrownBy(
                        () ->
                                jdbc.update(
                                        "INSERT INTO loan_item (loan_id, copy_id, due_date)"
                                                + " SELECT loan_id, copy_id, due_date"
                                                + " FROM loan_item WHERE id = ?",
                                        itemId))
                .isInstanceOf(DuplicateKeyException.class);
    }

    // FR-28, FR-29: trả đúng hạn không trễ ngày nào; qua hạn bao nhiêu ngày thì trễ bấy nhiêu.
    @Test
    void overdueDaysCountFromTheDayAfterDueDate() {
        long readerId = insertReader("binh", null);
        long dueToday = insertOpenLoanItem(readerId, "SCHEMA-2", today());
        long lateThreeDays = insertOpenLoanItem(readerId, "SCHEMA-3", today().minusDays(3));

        assertThat(loanItems.findByIds(List.of(dueToday, lateThreeDays)))
                .extracting(LoanItemResponse::overdueDays)
                .containsExactly(0, 3);
    }
}
