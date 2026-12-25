package vn.library.reservation;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

/** NFR-10: mượn, trả, đặt, hủy, gia hạn, hết hạn giữ chồng lên nhau. */
class ReservationConcurrencyTest extends ReservationTestSupport {

    @Autowired private ReservationExpiryJob expiryJob;

    private final UUID account = UUID.randomUUID();
    private final String token = readerToken(account);

    // Mượn bản đang giữ trước, hủy sau: sách đã cho mượn, lượt đặt không còn để hủy.
    @Test
    void cancelArrivingDuringTheHandoverLoanIsRefused() throws Exception {
        long copy = insertCopy("X-1", "AVAILABLE");
        long me = insertReader("toi", account);
        long id = insertReady(me, copy, today());

        List<String> results =
                whileBookLocked(bookOf(copy), () -> borrow(me, "X-1"), () -> cancel(token, id));

        assertThat(results).containsExactly("201", "400 RESERVATION_NOT_ACTIVE");
        assertThat(copyStatus(copy)).isEqualTo("BORROWED");
        assertThat(brokenInvariants()).isEmpty();
    }

    // Hủy trước, mượn sau: bản đã thuộc về người kế, không cho người vừa hủy mượn.
    @Test
    void borrowArrivingDuringACancelSeesTheNewHolder() throws Exception {
        long copy = insertCopy("X-10", "AVAILABLE");
        long me = insertReader("toi", account);
        long id = insertReady(me, copy, today());
        long nextId = insertWaiting(reader("sau"), bookOf(copy), 5);

        List<String> results =
                whileBookLocked(bookOf(copy), () -> cancel(token, id), () -> borrow(me, "X-10"));

        assertThat(results).containsExactly("200", "400 COPY_NOT_AVAILABLE");
        assertThat(statusOf(nextId)).isEqualTo("READY");
        assertThat(brokenInvariants()).isEmpty();
    }

    // FR-33: người khác đặt trước chen vào trước thì lần gia hạn phải thấy.
    @Test
    void renewalArrivingDuringAReservationIsRefused() throws Exception {
        long copy = insertCopy("X-20", "AVAILABLE");
        long item = lend(reader("muon"), copy);
        UUID borrower =
                jdbc.queryForObject(
                        "SELECT keycloak_user_id FROM reader WHERE full_name = 'Độc giả muon'",
                        UUID.class);
        insertReader("toi", account);

        List<String> results =
                whileBookLocked(
                        bookOf(copy),
                        () -> reserve(token, bookOf(copy)),
                        () -> renew(readerToken(borrower), item));

        assertThat(results).containsExactly("201", "400 RENEW_NOT_ALLOWED");
    }

    @Test
    void reservationArrivingDuringARenewalWaitsForIt() throws Exception {
        long copy = insertCopy("X-30", "AVAILABLE");
        long item = lend(insertReader("muon", account), copy);
        UUID other = UUID.randomUUID();
        insertReader("khac", other);

        List<String> results =
                whileBookLocked(
                        bookOf(copy),
                        () -> renew(token, item),
                        () -> reserve(readerToken(other), bookOf(copy)));

        assertThat(results).containsExactly("200", "201");
    }

    /**
     * Sáu độc giả giành nhau hai đầu sách ba bản, mỗi người làm ngẫu nhiên mọi thao tác cùng lúc,
     * kèm tác vụ hết hạn giữ. Khóa chéo sẽ thành lỗi 500; sai thứ tự đọc sẽ phá bất biến.
     */
    @Test
    void mixedTrafficNeitherDeadlocksNorBreaksTheInvariants() throws Exception {
        List<Long> books = new ArrayList<>();
        List<String> barcodes = new ArrayList<>();
        for (String name : List.of("M-1", "M-2")) {
            long first = insertCopy(name, "AVAILABLE");
            books.add(bookOf(first));
            barcodes.add(name);
        }
        addCopy(books.get(0), "M-3", "AVAILABLE");
        barcodes.add("M-3");
        jdbc.update("UPDATE loan_rules SET max_renewals = 100");

        List<Callable<List<Integer>>> people = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            UUID id = UUID.randomUUID();
            long readerId = insertReader("m" + i, id);
            people.add(randomActions(readerId, readerToken(id), books, barcodes, new Random(i)));
        }
        people.add(
                () -> {
                    for (int i = 0; i < 20; i++) {
                        ageOneHold();
                        expiryJob.expireOverdueHolds();
                    }
                    return List.of();
                });

        ExecutorService pool = Executors.newFixedThreadPool(people.size());
        try {
            for (Future<List<Integer>> done : pool.invokeAll(people)) {
                assertThat(done.get()).allMatch(code -> code < 500);
            }
        } finally {
            pool.shutdown();
        }
        assertThat(brokenInvariants()).isEmpty();
        // Bảo đảm lượt chạy thực sự đi qua hàng đợi, không chỉ bị từ chối.
        assertThat(jdbc.queryForObject("SELECT count(*) FROM reservation", Integer.class))
                .isPositive();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM loan", Integer.class)).isPositive();
    }

    private Callable<List<Integer>> randomActions(
            long readerId,
            String readerToken,
            List<Long> books,
            List<String> barcodes,
            Random random) {
        String card = cardNumberOf(readerId);
        return () -> {
            List<Integer> codes = new ArrayList<>();
            for (int i = 0; i < 40; i++) {
                ResultActions result =
                        switch (random.nextInt(5)) {
                            case 0 -> borrowByCard(card, pick(random, barcodes));
                            case 1 -> reserve(readerToken, pick(random, books));
                            case 2 -> {
                                Long item = openItemOf(readerId);
                                yield item == null ? null : giveBack(item);
                            }
                            case 3 -> {
                                Long active = activeReservationOf(readerId);
                                yield active == null ? null : cancel(readerToken, active);
                            }
                            default -> {
                                Long item = openItemOf(readerId);
                                yield item == null ? null : renew(readerToken, item);
                            }
                        };
                if (result != null) {
                    codes.add(result.andReturn().getResponse().getStatus());
                }
            }
            return codes;
        };
    }

    // Lùi hạn của một lượt đang giữ, khóa đầu sách như mọi nơi đổi đặt trước.
    private void ageOneHold() {
        jdbc.update(
                "WITH one AS (SELECT id, book_id FROM reservation WHERE status = 'READY' LIMIT 1),"
                        + " locked AS (SELECT b.id FROM book b JOIN one ON one.book_id = b.id"
                        + " FOR UPDATE OF b)"
                        + " UPDATE reservation SET hold_until = current_date - 2 FROM one, locked"
                        + " WHERE reservation.id = one.id AND reservation.status = 'READY'");
    }

    private Long openItemOf(long readerId) {
        return jdbc
                .queryForList(
                        "SELECT li.id FROM loan_item li JOIN loan l ON l.id = li.loan_id"
                                + " WHERE l.reader_id = ? AND li.returned_at IS NULL LIMIT 1",
                        Long.class,
                        readerId)
                .stream()
                .findFirst()
                .orElse(null);
    }

    private Long activeReservationOf(long readerId) {
        return jdbc
                .queryForList(
                        "SELECT id FROM reservation WHERE reader_id = ?"
                                + " AND status IN ('WAITING', 'READY') LIMIT 1",
                        Long.class,
                        readerId)
                .stream()
                .findFirst()
                .orElse(null);
    }

    private static <T> T pick(Random random, List<T> values) {
        return values.get(random.nextInt(values.size()));
    }

    private ResultActions borrow(long readerId, String barcode) throws Exception {
        return borrowByCard(cardNumberOf(readerId), barcode);
    }

    private ResultActions borrowByCard(String card, String barcode) throws Exception {
        return postJson(
                "/api/loans",
                librarian,
                "{\"cardNumber\":\"" + card + "\",\"barcodes\":[\"" + barcode + "\"]}");
    }

    private ResultActions renew(String readerToken, long itemId) throws Exception {
        return postJson("/api/me/loan-items/" + itemId + "/renew", readerToken, null);
    }
}
