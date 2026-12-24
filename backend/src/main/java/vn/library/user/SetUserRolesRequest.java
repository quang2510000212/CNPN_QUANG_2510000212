package vn.library.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

record SetUserRolesRequest(
        @NotEmpty(message = "Chọn ít nhất một vai trò")
                List<@NotBlank(message = "Tên vai trò không được trống") String> roles) {}
