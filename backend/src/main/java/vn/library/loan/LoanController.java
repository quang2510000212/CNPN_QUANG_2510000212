package vn.library.loan;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/loans")
class LoanController {

    private final EligibilityService eligibilityService;

    private final BorrowService borrowService;

    LoanController(EligibilityService eligibilityService, BorrowService borrowService) {
        this.eligibilityService = eligibilityService;
        this.borrowService = borrowService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('LOAN_CREATE')")
    LoanResponse create(
            @Valid @RequestBody CreateLoanRequest request, JwtAuthenticationToken authentication) {
        String username = authentication.getToken().getClaimAsString("preferred_username");
        return borrowService.borrow(
                request, username != null ? username : authentication.getName());
    }

    // required = false: thiếu tham số vẫn phải qua kiểm quyền trước rồi mới báo 400.
    @GetMapping("/eligibility")
    @PreAuthorize("hasAuthority('LOAN_CREATE')")
    EligibilityResponse eligibility(@RequestParam(required = false) String cardNumber) {
        return eligibilityService.check(cardNumber);
    }
}
