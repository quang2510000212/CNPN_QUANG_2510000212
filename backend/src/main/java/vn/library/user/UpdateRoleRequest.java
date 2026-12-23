package vn.library.user;

import jakarta.validation.constraints.Size;

record UpdateRoleRequest(@Size(max = 255, message = "Mô tả tối đa 255 ký tự") String description) {}
