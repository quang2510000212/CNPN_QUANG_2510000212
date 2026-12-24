package vn.library.catalog;

import java.util.List;
import vn.library.excel.ExcelWriter;

/**
 * File mẫu import. Trang đầu chỉ có tiêu đề (không có dòng ví dụ để không bị nhập nhầm), trang hai
 * là hướng dẫn; bộ đọc chỉ đọc trang đầu.
 */
final class BookImportTemplate {

    private static final List<String> GUIDE =
            List.of(
                    "Điền dữ liệu từ dòng 2 của trang \"Sách\", giữ nguyên dòng tiêu đề.",
                    "Bắt buộc: ISBN, Tên sách, Tác giả, Thể loại, Nhà xuất bản, Năm, Giá."
                            + " Mô tả, Mã vạch, Vị trí kệ được để trống.",
                    "Tác giả, Thể loại, Nhà xuất bản phải có sẵn trong danh mục, gõ đúng tên"
                            + " (không phân biệt hoa thường).",
                    "Nhiều tác giả hoặc nhiều mã vạch cách nhau bằng dấu chấm phẩy (;).",
                    "Năm và Giá là số nguyên; Giá lớn hơn 0 (đồng).",
                    "Giá viết 85000 hoặc 85.000 (dấu chấm chỉ ngăn nghìn); không dùng dấu phẩy,"
                            + " số thập phân hay ký hiệu khoa học.",
                    "ISBN và mã vạch không được trùng với sách đã có hoặc trùng trong file.",
                    "Vị trí kệ áp dụng cho mọi bản sao ghi ở cùng dòng.",
                    "File .xlsx tối đa 5 MB.");

    private BookImportTemplate() {}

    static byte[] create() {
        return ExcelWriter.write(
                new ExcelWriter.SheetData(
                        "Sách", BookImportFormat.HEADERS, List.of(), BookImportFormat.TEXT_COLUMNS),
                new ExcelWriter.SheetData(
                        "Hướng dẫn", List.of("Hướng dẫn"), GUIDE.stream().map(List::of).toList()));
    }
}
