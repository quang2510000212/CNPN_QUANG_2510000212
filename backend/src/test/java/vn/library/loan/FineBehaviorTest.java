package vn.library.loan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InOrder;
import vn.library.audit.AuditAction;
import vn.library.audit.AuditLogService;
import vn.library.catalog.CirculationCopy;
import vn.library.catalog.CopyCirculation;
import vn.library.catalog.CopyStatus;
import vn.library.common.BusinessException;
import vn.library.common.TimeConfig;
import vn.library.fine.FineRepository;
import vn.library.fine.FineResponse;
import vn.library.fine.FineType;
import vn.library.reader.ReaderRef;

/**
 * Khóa hành vi tính phạt khi trả sách (FR-29), không cần CSDL để chạy được thử đột biến (PIT).
 * ReturnApiTest kiểm cùng luật qua API và CSDL thật.
 */
class FineBehaviorTest {

    private static final LocalDate DUE = LocalDate.of(2027, 1, 18);
    private static final long ITEM = 7;
    private static final long COPY = 70;

    private final ReturnRepository returns = mock(ReturnRepository.class);
    private final LoanItemQuery loanItems = mock(LoanItemQuery.class);
    private final LoanRulesRepository loanRules = mock(LoanRulesRepository.class);
    private final CopyCirculation circulation = mock(CopyCirculation.class);
    private final FineRepository fines = mock(FineRepository.class);
    private final AuditLogService auditLog = mock(AuditLogService.class);

    /** Các khoản phạt được ghi, dạng "LOẠI số tiền". */
    private final List<String> charged = new ArrayList<>();

    private Instant now;
    private boolean alreadyReturned;
    private ReturnResponse response;

    @BeforeEach
    void stubFineStore() {
        when(fines.insert(anyLong(), any(), anyLong()))
                .thenAnswer(
                        call -> {
                            charged.add(call.<FineType>getArgument(1) + " " + call.getArgument(2));
                            return (long) charged.size();
                        });
        when(fines.findByIds(anyCollection())).thenReturn(List.of());
        returnedAt("2027-01-18T10:00:00+07:00");
        rules(5_000, "0.5", "1.0");
    }

    private void returnedAt(String time) {
        now = OffsetDateTime.parse(time).toInstant();
    }

    private void rules(long finePerDay, String damageRate, String lostRate) {
        when(loanRules.current())
                .thenReturn(
                        new LoanRules(
                                14,
                                5,
                                10,
                                finePerDay,
                                new BigDecimal(damageRate),
                                new BigDecimal(lostRate),
                                3,
                                1));
    }

    private ReturnService service() {
        return new ReturnService(
                returns,
                loanItems,
                loanRules,
                circulation,
                fines,
                auditLog,
                Clock.fixed(now, TimeConfig.VIETNAM_ZONE));
    }

    private CirculationCopy giveBack(ReturnCondition condition, long price) {
        CirculationCopy copy =
                new CirculationCopy(COPY, 1, "Sách", price, "BC-1", CopyStatus.BORROWED);
        when(returns.findTargets(anyCollection()))
                .thenReturn(List.of(new ReturnRepository.ReturnTarget(ITEM, 3, COPY)));
        when(circulation.lock(anyCollection())).thenReturn(List.of(copy));
        when(returns.lockLoanItems(anyCollection()))
                .thenReturn(
                        List.of(new ReturnRepository.LockedLoanItem(ITEM, DUE, alreadyReturned)));
        response =
                service()
                        .returnItems(
                                new ReturnRequest(List.of(new ReturnRequest.Line(ITEM, condition))),
                                "thuthu01");
        return copy;
    }

    // FR-29: đúng hạn, sách tốt thì không có khoản phạt; bản sao về sẵn sàng.
    @Test
    void onTimeGoodBookIsFree() {
        CirculationCopy copy = giveBack(ReturnCondition.GOOD, 100_000);

        assertThat(charged).isEmpty();
        verify(circulation).markReturned(copy, CopyStatus.AVAILABLE);
    }

    // FR-29: ranh giới ngày tính theo giờ Việt Nam, không theo UTC.
    @ParameterizedTest
    @CsvSource({
        "2027-01-17T09:00:00+07:00, ''",
        "2027-01-18T23:59:59+07:00, ''",
        "2027-01-19T00:00:00+07:00, LATE 5000",
        "2027-01-21T09:00:00+07:00, LATE 15000",
    })
    void lateFeeCountsVietnamCalendarDays(String time, String expected) {
        returnedAt(time);

        giveBack(ReturnCondition.GOOD, 100_000);

        assertThat(String.join(", ", charged)).isEqualTo(expected);
    }

    // FR-29: hỏng = giá × damageFineRate, làm tròn nửa lên.
    @ParameterizedTest
    @CsvSource({"100000, DAMAGED 50000", "75001, DAMAGED 37501"})
    void damagedBookIsChargedByPrice(long price, String expected) {
        CirculationCopy copy = giveBack(ReturnCondition.DAMAGED, price);

        assertThat(charged).containsExactly(expected);
        verify(circulation).markReturned(copy, CopyStatus.DAMAGED);
    }

    // FR-29: mất = giá × lostFineRate.
    @Test
    void lostBookIsChargedByPrice() {
        CirculationCopy copy = giveBack(ReturnCondition.LOST, 100_000);

        assertThat(charged).containsExactly("LOST 100000");
        verify(circulation).markReturned(copy, CopyStatus.LOST);
    }

    // FR-29: vừa trễ vừa hỏng là hai khoản riêng.
    @Test
    void lateAndDamagedAreTwoFines() {
        returnedAt("2027-01-21T09:00:00+07:00");

        giveBack(ReturnCondition.DAMAGED, 100_000);

        assertThat(charged).containsExactly("LATE 15000", "DAMAGED 50000");
    }

    // FR-29: mức hoặc tỷ lệ bằng 0 thì không tạo khoản.
    @Test
    void zeroRatesCreateNoFine() {
        rules(0, "0", "0");
        returnedAt("2027-01-21T09:00:00+07:00");

        giveBack(ReturnCondition.DAMAGED, 100_000);
        giveBack(ReturnCondition.LOST, 100_000);

        assertThat(charged).isEmpty();
    }

    // FR-10, FR-29: trả về đúng lượt đã trả, tổng tiền; ghi người nhận, tình trạng và nhật ký
    // với tổng số tiền của cả hai khoản.
    @Test
    void recordsTheReturnAndReportsTheTotal() {
        returnedAt("2027-01-21T09:00:00+07:00");
        LoanItemResponse returned = item(3);
        when(loanItems.findByIds(List.of(ITEM))).thenReturn(List.of(returned));
        FineResponse late = fine(FineType.LATE, 15_000);
        FineResponse damaged = fine(FineType.DAMAGED, 50_000);
        when(fines.findByIds(List.of(1L, 2L))).thenReturn(List.of(late, damaged));

        giveBack(ReturnCondition.DAMAGED, 100_000);

        verify(returns).markReturned(ITEM, ReturnCondition.DAMAGED, now, "thuthu01");
        verify(auditLog)
                .record(AuditAction.RETURN, "LOAN_ITEM", "7", "BC-1: DAMAGED, phạt 65000 đồng");
        assertThat(response)
                .isEqualTo(new ReturnResponse(List.of(returned), List.of(late, damaged), 65_000));
    }

    // NFR-10: khóa độc giả, rồi bản sao, rồi mới đọc lượt mượn.
    @Test
    void locksBeforeReadingTheReturnState() {
        giveBack(ReturnCondition.GOOD, 100_000);

        InOrder order = inOrder(returns, circulation);
        order.verify(returns).lockReaders(List.of(3L));
        order.verify(circulation).lock(List.of(COPY));
        order.verify(returns).lockLoanItems(List.of(ITEM));
    }

    // FR-29: sách đã trả thì không tính phạt lần hai.
    @Test
    void returnedBookIsNotChargedAgain() {
        alreadyReturned = true;
        returnedAt("2027-01-21T09:00:00+07:00");

        assertThatThrownBy(() -> giveBack(ReturnCondition.LOST, 100_000))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Sách đã trả");

        assertThat(charged).isEmpty();
        verifyNoInteractions(auditLog);
    }

    // FR-29: chọn một lượt hai lần trong một lần trả sẽ tính phạt đôi, nên bị từ chối.
    @Test
    void theSameItemTwiceIsRejected() {
        ReturnRequest.Line line = new ReturnRequest.Line(ITEM, ReturnCondition.GOOD);

        assertThatThrownBy(
                        () ->
                                service()
                                        .returnItems(
                                                new ReturnRequest(List.of(line, line)), "thuthu01"))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Dữ liệu không hợp lệ");

        verifyNoInteractions(returns, fines, auditLog);
    }

    // FR-29: có mã lượt mượn không tồn tại thì không trả cuốn nào.
    @Test
    void unknownLoanItemIsRejected() {
        ReturnRequest.Line unknown = new ReturnRequest.Line(999L, ReturnCondition.GOOD);

        assertThatThrownBy(
                        () ->
                                service()
                                        .returnItems(
                                                new ReturnRequest(List.of(unknown)), "thuthu01"))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Không tìm thấy lượt mượn");

        verifyNoInteractions(circulation, fines, auditLog);
    }

    // FR-28: tra theo mã vạch báo trước phạt trễ dự kiến, chưa ghi khoản nào.
    @Test
    void openLoanShowsTheEstimatedLateFee() {
        ReaderRef reader = new ReaderRef(3, "DG000003", "Nguyễn An");
        when(returns.findOpenByBarcode("BC-1"))
                .thenReturn(Optional.of(new ReturnRepository.OpenLoanItem(ITEM, 5, reader)));
        LoanItemResponse open = item(3);
        when(loanItems.findByIds(List.of(ITEM))).thenReturn(List.of(open));

        assertThat(service().findOpen(" BC-1 "))
                .isEqualTo(new OpenLoanItemResponse(open, 5, reader, 3, 15_000));
        verifyNoInteractions(fines);
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = " ")
    void openLoanNeedsABarcode(String barcode) {
        assertThatThrownBy(() -> service().findOpen(barcode)).isInstanceOf(BusinessException.class);

        verifyNoInteractions(returns);
    }

    // ERD mục 4: lượt đã trả giữ số ngày trễ tại ngày trả (giờ Việt Nam), không tăng theo hôm nay.
    @Test
    void overdueDaysStopAtTheReturnDate() {
        LocalDate muchLater = DUE.plusDays(100);

        assertThat(OverdueDays.of(DUE, Instant.parse("2027-01-20T17:30:00Z"), muchLater))
                .isEqualTo(3);
        assertThat(OverdueDays.of(DUE, null, muchLater)).isEqualTo(100);
    }

    private static LoanItemResponse item(int overdueDays) {
        return new LoanItemResponse(
                ITEM, null, "BC-1", DUE.minusDays(14), DUE, 0, null, null, overdueDays);
    }

    private static FineResponse fine(FineType type, long amount) {
        return new FineResponse(1, null, null, "BC-1", type, amount, null, null, null, null);
    }
}
