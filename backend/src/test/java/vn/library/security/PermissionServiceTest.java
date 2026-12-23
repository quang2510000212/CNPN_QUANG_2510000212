package vn.library.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

class PermissionServiceTest {

    private static final Map<String, Set<String>> OLD = Map.of("STAFF", Set.of("LOAN_CREATE"));
    private static final Map<String, Set<String>> NEW = Map.of();
    private static final List<String> STAFF = List.of("STAFF");

    private final RolePermissionRepository repository = mock(RolePermissionRepository.class);
    private final PermissionService service = new PermissionService(repository);

    @AfterEach
    void clearTransaction() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    // FR-07: xóa trước commit thì yêu cầu khác nạp lại dữ liệu cũ và giữ mãi.
    @Test
    void cacheIsKeptUntilTheTransactionCommits() {
        when(repository.findMatrix()).thenReturn(OLD, NEW);
        service.permissionsOf(STAFF);
        TransactionSynchronizationManager.initSynchronization();

        service.evictAfterCommit();
        assertThat(service.permissionsOf(STAFF)).containsExactly("LOAN_CREATE");

        TransactionSynchronizationManager.getSynchronizations()
                .forEach(TransactionSynchronization::afterCommit);
        assertThat(service.permissionsOf(STAFF)).isEmpty();
    }

    // FR-07: lần đọc bắt đầu trước khi xóa không được đưa quyền đã thu hồi trở lại cache.
    @Test
    void slowReadStartedBeforeEvictionDoesNotRepopulateTheCache() throws Exception {
        CountDownLatch reading = new CountDownLatch(1);
        CountDownLatch evicted = new CountDownLatch(1);
        when(repository.findMatrix())
                .thenAnswer(
                        call -> {
                            reading.countDown();
                            evicted.await(5, TimeUnit.SECONDS);
                            return OLD;
                        })
                .thenReturn(NEW);
        CompletableFuture<Set<String>> early =
                CompletableFuture.supplyAsync(() -> service.permissionsOf(STAFF));
        assertThat(reading.await(5, TimeUnit.SECONDS)).isTrue();

        service.evictAfterCommit();
        evicted.countDown();

        assertThat(early.get(5, TimeUnit.SECONDS)).containsExactly("LOAN_CREATE");
        assertThat(service.permissionsOf(STAFF)).isEmpty();
    }
}
