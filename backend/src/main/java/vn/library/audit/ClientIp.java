package vn.library.audit;

import jakarta.servlet.http.HttpServletRequest;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.regex.Pattern;

/** Địa chỉ người gọi khi đứng sau đúng một proxy nội bộ (nginx của frontend). */
final class ClientIp {

    private static final Pattern IP_LITERAL = Pattern.compile("[0-9a-fA-F:.]{2,45}");

    private ClientIp() {}

    static String of(HttpServletRequest request) {
        String peer = request.getRemoteAddr();
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded == null || !isInternal(peer)) {
            return peer;
        }
        // Chỉ phần tử cuối là do proxy ghi; các phần tử trước do người gọi tự gửi, giả được.
        String last = forwarded.substring(forwarded.lastIndexOf(',') + 1).strip();
        return IP_LITERAL.matcher(last).matches() ? last : peer;
    }

    private static boolean isInternal(String address) {
        try {
            InetAddress ip = InetAddress.getByName(address);
            return ip.isLoopbackAddress() || ip.isSiteLocalAddress();
        } catch (UnknownHostException e) {
            return false;
        }
    }
}
