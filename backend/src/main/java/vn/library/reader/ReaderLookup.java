package vn.library.reader;

/** Hồ sơ của một tài khoản. {@code issue} khác null khi không thể cấp hồ sơ. */
public record ReaderLookup(ReaderResponse reader, ReaderIssue issue) {

    static ReaderLookup of(Reader reader) {
        return new ReaderLookup(ReaderResponse.from(reader), null);
    }

    static ReaderLookup none() {
        return new ReaderLookup(null, null);
    }

    static ReaderLookup emailInUse() {
        return new ReaderLookup(null, ReaderIssue.EMAIL_IN_USE);
    }
}
