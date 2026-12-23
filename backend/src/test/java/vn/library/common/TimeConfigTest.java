package vn.library.common;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import vn.library.IntegrationTest;

class TimeConfigTest extends IntegrationTest {

    @Autowired private Clock clock;
    @Autowired private ObjectMapper objectMapper;

    // FR-31, FR-41: "hôm nay" tính theo giờ Việt Nam, sai múi giờ là phạt và nhắc hạn lệch ngày.
    @Test
    void businessClockUsesVietnamZone() {
        assertThat(clock.getZone()).isEqualTo(ZoneId.of("Asia/Ho_Chi_Minh"));
    }

    // Hợp đồng API mục 1 (FR-10): thời điểm trả về kèm +07:00, không phải UTC.
    @Test
    void timestampsAreSerializedWithVietnamOffset() throws Exception {
        Instant instant = Instant.parse("2027-01-15T02:30:00Z");
        String expected = "\"2027-01-15T09:30:00+07:00\"";

        assertThat(objectMapper.writeValueAsString(instant)).isEqualTo(expected);
        assertThat(objectMapper.writeValueAsString(OffsetDateTime.parse("2027-01-15T02:30:00Z")))
                .isEqualTo(expected);
    }
}
