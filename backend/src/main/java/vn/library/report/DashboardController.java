package vn.library.report;

import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Chỉ đọc và không có luật riêng ngoài câu truy vấn, nên gọi thẳng {@link DashboardQuery}. */
@RestController
@RequestMapping("/api/dashboard")
class DashboardController {

    private final DashboardQuery dashboard;

    DashboardController(DashboardQuery dashboard) {
        this.dashboard = dashboard;
    }

    @GetMapping("/summary")
    @PreAuthorize("hasAuthority('REPORT_VIEW')")
    DashboardSummary summary() {
        return dashboard.summary();
    }

    @GetMapping("/loans-by-month")
    @PreAuthorize("hasAuthority('REPORT_VIEW')")
    List<MonthlyLoans> loansByMonth() {
        return dashboard.loansByMonth();
    }

    @GetMapping("/top-books")
    @PreAuthorize("hasAuthority('REPORT_VIEW')")
    List<TopBook> topBooks() {
        return dashboard.topBooks();
    }

    @GetMapping("/category-share")
    @PreAuthorize("hasAuthority('REPORT_VIEW')")
    List<CategoryShare> categoryShare() {
        return dashboard.categoryShare();
    }
}
