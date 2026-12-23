package vn.library.user;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;
import vn.library.reader.ReaderIssue;
import vn.library.reader.ReaderResponse;

/** {@code GET /api/me}, hợp đồng API mục 2. */
record MeResponse(
        String id,
        String username,
        String email,
        String fullName,
        List<String> roles,
        List<String> permissions,
        ReaderResponse reader,
        @JsonInclude(JsonInclude.Include.NON_NULL) ReaderIssue readerIssue) {}
