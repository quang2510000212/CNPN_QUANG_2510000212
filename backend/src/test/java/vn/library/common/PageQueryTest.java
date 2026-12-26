package vn.library.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

/** Hợp đồng API mục 1: mọi danh sách phân trang cùng một cách. */
class PageQueryTest {

    private static final Set<String> FIELDS = Set.of("title", "createdAt");

    @Test
    void missingParametersUseTheContractDefaults() {
        Pageable page = PageQuery.of(null, null, null, FIELDS, "createdAt,desc");

        assertThat(page.getPageNumber()).isZero();
        assertThat(page.getPageSize()).isEqualTo(20);
        assertThat(page.getSort()).isEqualTo(Sort.by("createdAt", "id").descending());
    }

    // FSD mục 2: xin nhiều hơn 100 dòng thì cắt về 100, không báo lỗi.
    @Test
    void oversizedPageIsCutTo100() {
        assertThat(PageQuery.unsorted(0, 5000).getPageSize()).isEqualTo(100);
    }

    @ParameterizedTest
    @CsvSource({"-1,20", "0,0", "0,-5", "2147483647,100"})
    void outOfRangePageIsRejected(int page, int size) {
        assertThatThrownBy(() -> PageQuery.unsorted(page, size))
                .isInstanceOfSatisfying(
                        BusinessException.class,
                        e -> assertThat(e.toResponse().code()).isEqualTo("VALIDATION_ERROR"));
    }

    // FR-15: sắp theo trường không hỗ trợ trả 400, không lặng lẽ bỏ qua.
    @ParameterizedTest
    @ValueSource(strings = {"price,asc", "title", "title,up", "title,asc,id", ""})
    void unsupportedSortIsRejected(String sort) {
        assertThatThrownBy(() -> PageQuery.of(0, 20, sort, FIELDS, "title,asc"))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void totalPagesRoundsUp() {
        assertThat(PageResponse.of(List.of("a"), 2, 20, 41).totalPages()).isEqualTo(3);
        assertThat(PageResponse.of(List.of(), 0, 20, 0).totalPages()).isZero();
    }

    @Test
    void wildcardsInTheKeywordAreLiteral() {
        assertThat(LikePattern.contains(" 50%_\\ ")).isEqualTo("%50\\%\\_\\\\%");
        assertThat(LikePattern.contains(" ")).isEqualTo("%");
    }
}
