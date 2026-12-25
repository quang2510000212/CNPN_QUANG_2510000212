package vn.library.fine;

/** Loại khoản phạt, đúng giá trị CHECK của bảng (FR-29). */
public enum FineType {
    LATE("Trả trễ"),
    DAMAGED("Hư hỏng"),
    LOST("Làm mất");

    private final String label;

    FineType(String label) {
        this.label = label;
    }

    /** Tên hiển thị trong biên nhận và báo cáo. */
    public String label() {
        return label;
    }
}
