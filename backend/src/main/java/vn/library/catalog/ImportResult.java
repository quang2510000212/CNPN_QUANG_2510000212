package vn.library.catalog;

import java.util.List;

/**
 * Kết quả import (hợp đồng API mục 4).
 *
 * @param importedRows số đầu sách đã ghi
 * @param skippedRows số dòng có lỗi, không ghi
 */
public record ImportResult(int importedRows, int skippedRows, List<RowError> errors) {

    /**
     * @param row số dòng trong Excel, dòng tiêu đề là 1
     */
    public record RowError(int row, String message) {}
}
