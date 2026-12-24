package vn.library.catalog;

import java.util.List;

/**
 * Một dòng dữ liệu của file import, đã đọc thành chữ.
 *
 * @param number số dòng trong Excel, dòng tiêu đề là 1
 * @param cells đúng 10 ô theo {@link BookImportFormat}; ô trống là {@code null}, chữ đã bỏ khoảng
 *     trắng hai đầu
 * @param problems ô không đọc được thành chữ (công thức, lỗi, đúng/sai)
 */
record ImportRow(int number, List<String> cells, List<CellProblem> problems) {

    record CellProblem(int column, String message) {}

    String cell(int column) {
        return cells.get(column);
    }

    boolean isBlank() {
        return problems.isEmpty() && cells.stream().allMatch(cell -> cell == null);
    }
}
