package vn.library.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** FR-11: thể loại, tác giả, nhà xuất bản cùng một bộ quy tắc. */
class CatalogApiTest extends CatalogTestSupport {

    // FR-11: tên là khóa tìm trong ô chọn, nên trùng tên (kể cả khác hoa thường) phải bị từ chối.
    @ParameterizedTest
    @ValueSource(strings = {"categories", "authors", "publishers"})
    void duplicateNameIsRejectedIgnoringCase(String kind) throws Exception {
        postJson("/api/" + kind, admin, "{\"name\":\"Văn học\"}").andExpect(status().isCreated());

        postJson("/api/" + kind, admin, "{\"name\":\" VĂN HỌC \"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"))
                .andExpect(jsonPath("$.message").value("Tên đã tồn tại"))
                .andExpect(jsonPath("$.errors[0].field").value("name"));
    }

    // FR-11: đổi tên sang tên của mục khác cũng là trùng; giữ nguyên tên của chính nó thì không.
    @Test
    void renamingToAnotherEntrysNameIsRejected() throws Exception {
        long first = insertCatalogEntry("category", "Khoa học");
        long second = insertCatalogEntry("category", "Lịch sử");

        putJson("/api/categories/" + second, admin, "{\"name\":\"khoa học\"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errors[0].field").value("name"));
        putJson(
                        "/api/categories/" + first,
                        admin,
                        "{\"name\":\"Khoa học\",\"description\":\"Mới\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.description").value("Mới"));
    }

    // NFR-10: hai yêu cầu cùng tên đến cùng lúc chỉ một thắng, người thua nhận 409 chứ không 500.
    @Test
    void concurrentCreatesOfTheSameNameGiveOneCreatedAndOneConflict() throws Exception {
        int callers = 4;
        CyclicBarrier start = new CyclicBarrier(callers);
        List<CompletableFuture<Integer>> results = new ArrayList<>();
        try (ExecutorService pool = Executors.newFixedThreadPool(callers)) {
            for (int i = 0; i < callers; i++) {
                results.add(
                        CompletableFuture.supplyAsync(
                                () -> {
                                    try {
                                        start.await();
                                        return postJson(
                                                        "/api/authors",
                                                        admin,
                                                        "{\"name\":\"Nam Cao\"}")
                                                .andReturn()
                                                .getResponse()
                                                .getStatus();
                                    } catch (Exception e) {
                                        throw new IllegalStateException(e);
                                    }
                                },
                                pool));
            }
        }

        List<Integer> statuses = results.stream().map(CompletableFuture::join).toList();

        assertThat(statuses)
                .containsOnlyOnce(201)
                .filteredOn(code -> code != 201)
                .containsOnly(409);
    }

    // Độ dài cột (SCR-08: tên 255, mô tả 1000): vượt là 400 chỉ rõ trường, không thành 500.
    @Test
    void overlongNameAndDescriptionAreRejectedWithTheField() throws Exception {
        String body =
                "{\"name\":\""
                        + "a".repeat(256)
                        + "\",\"description\":\""
                        + "b".repeat(1001)
                        + "\"}";

        postJson("/api/categories", admin, body)
                .andExpect(status().isBadRequest())
                .andExpect(
                        jsonPath("$.errors[*].field")
                                .value(containsInAnyOrder("description", "name")));
        postJson("/api/categories", admin, "{\"name\":\"  \"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("name"));
    }

    // FR-11: khách tra cứu được; tìm không phân biệt dấu, gồm chữ "đ".
    @Test
    void guestCanSearchByNameIgnoringAccents() throws Exception {
        insertCatalogEntry("author", "Đoàn Giỏi");
        insertCatalogEntry("author", "Tô Hoài");

        getJson("/api/authors?q=doan gioi", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].name").value(contains("Đoàn Giỏi")))
                .andExpect(jsonPath("$.totalItems").value(1));
        getJson("/api/authors?q=TO", null).andExpect(jsonPath("$.items", hasSize(1)));
    }

    // FR-11: ô lọc dùng cùng quy tắc bỏ dấu của CSDL (gạch dài, nháy cong, ø) và coi %, _, \ là
    // chữ.
    @Test
    void searchUsesTheDatabaseFoldingAndKeepsWildcardsLiteral() throws Exception {
        insertCatalogEntry("category", "Tâm lý – Kỹ năng");
        insertCatalogEntry("category", "“Søren” 100% _ \\");
        insertCatalogEntry("category", "Tâm lý khác");

        for (String keyword : List.of("Tâm lý – Kỹ năng", "tam ly - ky nang", "tam ly — ky nang")) {
            send(get("/api/categories").param("q", keyword), null, null)
                    .andExpect(jsonPath("$.items[*].name").value(contains("Tâm lý – Kỹ năng")));
        }
        for (String keyword : List.of("\"soren\" 100% _ \\", "ørEN\" 100%", "100% _")) {
            send(get("/api/categories").param("q", keyword), null, null)
                    .andExpect(jsonPath("$.items[*].name").value(contains("“Søren” 100% _ \\")));
        }
    }

    // Hợp đồng mục 1: phân trang, mặc định theo tên.
    @Test
    void listIsPagedAndSortedByNameByDefault() throws Exception {
        for (String name : List.of("C", "A", "B")) {
            insertCatalogEntry("publisher", name);
        }

        getJson("/api/publishers?size=2", null)
                .andExpect(jsonPath("$.items[*].name").value(contains("A", "B")))
                .andExpect(jsonPath("$.totalItems").value(3))
                .andExpect(jsonPath("$.totalPages").value(2));
        getJson("/api/publishers?sort=name,desc&size=1", null)
                .andExpect(jsonPath("$.items[0].name").value("C"));
        getJson("/api/publishers?sort=createdAt,asc", null).andExpect(status().isBadRequest());
    }

    @Test
    void missingEntryIsNotFound() throws Exception {
        putJson("/api/categories/999999", admin, "{\"name\":\"X\"}")
                .andExpect(status().isNotFound());
        deleteJson("/api/categories/999999", admin).andExpect(status().isNotFound());
    }

    // FR-10: thêm, sửa, xóa danh mục đều để lại dấu vết kèm người làm.
    @Test
    void writesAreAudited() throws Exception {
        String created =
                postJson("/api/categories", admin, "{\"name\":\"Thiếu nhi\"}")
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        String id = created.replaceAll(".*\"id\":(\\d+).*", "$1");
        putJson("/api/categories/" + id, librarian, "{\"name\":\"Thiếu nhi 2\"}");
        deleteJson("/api/categories/" + id, admin).andExpect(status().isNoContent());

        assertThat(auditEntries())
                .extracting("action", "entity_type", "entity_id", "detail")
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("CREATE", "CATEGORY", id, "Thiếu nhi"),
                        org.assertj.core.groups.Tuple.tuple(
                                "UPDATE", "CATEGORY", id, "Thiếu nhi 2"),
                        org.assertj.core.groups.Tuple.tuple(
                                "DELETE", "CATEGORY", id, "Thiếu nhi 2"));
    }

    // FR-11: độc giả không được ghi danh mục.
    @Test
    void readerCannotWrite() throws Exception {
        postJson("/api/categories", reader, "{\"name\":\"X\"}").andExpect(status().isForbidden());
    }
}
