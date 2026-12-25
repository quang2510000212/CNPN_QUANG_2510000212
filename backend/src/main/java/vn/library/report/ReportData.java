package vn.library.report;

import java.util.List;
import java.util.Set;

/**
 * Nội dung một báo cáo, ghi được ra cả Excel và PDF.
 *
 * @param period dòng mô tả kỳ, chỉ in trong PDF
 * @param widths tỉ lệ độ rộng cột trong PDF
 * @param moneyColumns cột (từ 0) là số tiền: PDF in kèm "đ", Excel giữ nguyên số
 * @param rows kiểu ô theo {@link vn.library.excel.ExcelWriter.SheetData}
 */
record ReportData(
        String title,
        String sheetName,
        String period,
        List<String> headers,
        float[] widths,
        Set<Integer> moneyColumns,
        List<List<Object>> rows) {}
