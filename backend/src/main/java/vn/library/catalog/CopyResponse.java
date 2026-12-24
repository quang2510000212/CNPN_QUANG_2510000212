package vn.library.catalog;

public record CopyResponse(long id, String barcode, String shelfLocation, CopyStatus status) {

    static CopyResponse of(CopyRow row) {
        return new CopyResponse(row.id(), row.barcode(), row.shelfLocation(), row.status());
    }
}
