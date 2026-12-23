package vn.library.reader;

import java.util.UUID;

/** Thông tin tài khoản lấy từ token, không nhận từ client (NFR-05). {@code email} có thể trống. */
public record AccountIdentity(
        UUID userId, String email, boolean emailVerified, String fullName, boolean isReader) {}
