package vn.library.loan;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/loan-items")
class LoanItemController {

    private final ReturnService returnService;

    LoanItemController(ReturnService returnService) {
        this.returnService = returnService;
    }

    // Không bắt buộc ở tầng binding: thiếu quyền phải ra 403 trước khi báo thiếu mã vạch.
    @GetMapping("/open")
    @PreAuthorize("hasAuthority('LOAN_RETURN')")
    OpenLoanItemResponse open(@RequestParam(required = false) String barcode) {
        return returnService.findOpen(barcode);
    }
}
