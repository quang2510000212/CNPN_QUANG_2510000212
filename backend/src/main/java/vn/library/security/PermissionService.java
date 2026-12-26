package vn.library.security;

import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.util.function.SingletonSupplier;

/**
 * Đổi vai trò thành mã quyền, cache cả ma trận trong bộ nhớ (chỉ đúng khi chạy một bản backend).
 *
 * <p>Xóa cache là thay cả ô chứa bằng một ô trống. Lần đọc bắt đầu trước khi xóa chỉ ghi được vào ô
 * cũ đã bỏ đi, nên dữ liệu cũ không quay lại cache; việc xóa cũng không phải chờ lần đọc đó.
 */
@Service
public class PermissionService {

    private final RolePermissionRepository repository;
    private volatile SingletonSupplier<Map<String, Set<String>>> matrix;

    PermissionService(RolePermissionRepository repository) {
        this.repository = repository;
        this.matrix = emptyCache();
    }

    /** Hợp quyền của mọi vai trò. */
    Set<String> permissionsOf(Collection<String> roles) {
        Map<String, Set<String>> current = matrix.obtain();
        return roles.stream()
                .flatMap(role -> current.getOrDefault(role, Set.of()).stream())
                .collect(Collectors.toUnmodifiableSet());
    }

    /**
     * Gọi sau khi sửa {@code role_permission}. Đang trong giao dịch thì chỉ xóa sau khi commit: xóa
     * sớm hơn, một yêu cầu khác có thể nạp lại dữ liệu cũ.
     */
    public void evictAfterCommit() {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            evict();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        evict();
                    }
                });
    }

    private void evict() {
        matrix = emptyCache();
    }

    private SingletonSupplier<Map<String, Set<String>>> emptyCache() {
        return SingletonSupplier.of(repository::findMatrix);
    }
}
