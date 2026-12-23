package vn.library.common;

import com.fasterxml.jackson.core.JsonGenerator;
import com.fasterxml.jackson.databind.JsonSerializer;
import com.fasterxml.jackson.databind.SerializerProvider;
import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.function.Function;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class TimeConfig {

    public static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Bean
    Clock clock() {
        return Clock.system(VIETNAM_ZONE);
    }

    // Jackson mặc định ghi Instant theo UTC; hợp đồng API yêu cầu +07:00.
    @Bean
    Jackson2ObjectMapperBuilderCustomizer vietnamTimestamps() {
        return builder ->
                builder.serializerByType(Instant.class, vietnamTime(Function.identity()))
                        .serializerByType(
                                OffsetDateTime.class, vietnamTime(OffsetDateTime::toInstant));
    }

    private static <T> JsonSerializer<T> vietnamTime(Function<T, Instant> toInstant) {
        return new JsonSerializer<>() {
            @Override
            public void serialize(T value, JsonGenerator generator, SerializerProvider provider)
                    throws IOException {
                generator.writeString(
                        DateTimeFormatter.ISO_OFFSET_DATE_TIME.format(
                                toInstant.apply(value).atZone(VIETNAM_ZONE)));
            }
        };
    }
}
