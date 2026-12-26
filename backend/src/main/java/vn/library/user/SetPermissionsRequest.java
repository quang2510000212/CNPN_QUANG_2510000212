package vn.library.user;

import jakarta.validation.constraints.NotNull;
import java.util.List;

record SetPermissionsRequest(
        @NotNull(message = "Danh sách quyền là bắt buộc")
                List<@NotNull(message = "Mã quyền không được trống") String> permissionCodes) {}
