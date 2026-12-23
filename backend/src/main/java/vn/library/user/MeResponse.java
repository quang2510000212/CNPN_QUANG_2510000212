package vn.library.user;

import com.fasterxml.jackson.annotation.JsonInclude;
import vn.library.reader.ReaderIssue;
import vn.library.reader.ReaderResponse;

/** {@code GET /api/me}, hợp đồng API mục 2. */
record MeResponse(
        String id,
        String username,
        String email,
        String fullName,
        ReaderResponse reader,
        @JsonInclude(JsonInclude.Include.NON_NULL) ReaderIssue readerIssue) {}
