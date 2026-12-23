package vn.library.user;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

record CreateRoleRequest(
        @NotNull(message = "Tên vai trò là bắt buộc")
                @Pattern(
                        regexp = ApplicationRoles.NAME_PATTERN,
                        message =
                                "Tên gồm 3 đến 31 ký tự A-Z, số, gạch dưới và bắt đầu bằng chữ cái")
                String name,
        @Size(max = 255, message = "Mô tả tối đa 255 ký tự") String description) {}
