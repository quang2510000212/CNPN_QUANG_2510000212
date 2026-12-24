package vn.library.catalog;

import java.util.Arrays;
import java.util.Optional;

/** Nhận dạng JPEG, PNG từ vài byte đầu của file, không tin tên file hay Content-Type gửi lên. */
final class ImageType {

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};
    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};

    private ImageType() {}

    static Optional<String> detect(byte[] data) {
        if (startsWith(data, PNG)) {
            return Optional.of("image/png");
        }
        if (startsWith(data, JPEG)) {
            return Optional.of("image/jpeg");
        }
        return Optional.empty();
    }

    private static boolean startsWith(byte[] data, byte[] prefix) {
        return data.length >= prefix.length
                && Arrays.equals(data, 0, prefix.length, prefix, 0, prefix.length);
    }
}
