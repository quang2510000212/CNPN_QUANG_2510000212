package vn.library.reader;

/** Chỉ hai trường độc giả tự sửa được (FR-23); trường khác gửi lên bị bỏ qua. */
record UpdateProfileRequest(@ValidFullName String fullName, @ValidPhone String phone) {}
