package vn.library.loan;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/loans")
class LoanController {

    private final EligibilityService eligibilityService;

    LoanController(EligibilityService eligibilityService) {
        this.eligibilityService = eligibilityService;
    }

    // required = false: thiếu tham số vẫn phải qua kiểm quyền trước rồi mới báo 400.
    @GetMapping("/eligibility")
    @PreAuthorize("hasAuthority('LOAN_CREATE')")
    EligibilityResponse eligibility(@RequestParam(required = false) String cardNumber) {
        return eligibilityService.check(cardNumber);
    }
}
