package vn.library.loan;

import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.library.common.PageQuery;
import vn.library.common.PageResponse;
import vn.library.fine.FineStatus;

/** Mượn trả và phạt của chính người gọi (hợp đồng API mục 7). */
@RestController
@RequestMapping("/api/me")
class MyLoanController {

    private final MyLoanService myLoans;
    private final RenewService renewService;

    MyLoanController(MyLoanService myLoans, RenewService renewService) {
        this.myLoans = myLoans;
        this.renewService = renewService;
    }

    @GetMapping("/loan-items")
    @PreAuthorize("hasAuthority('LOAN_VIEW_OWN')")
    PageResponse<MyLoanItemResponse> loanItems(
            @RequestParam(required = false) LoanStatus status,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @AuthenticationPrincipal Jwt token) {
        return myLoans.loanItems(account(token), status, PageQuery.unsorted(page, size));
    }

    @GetMapping("/fines")
    @PreAuthorize("hasAuthority('LOAN_VIEW_OWN')")
    MyFinesResponse fines(
            @RequestParam(required = false) FineStatus status,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @AuthenticationPrincipal Jwt token) {
        return myLoans.fines(account(token), status, PageQuery.unsorted(page, size));
    }

    @PostMapping("/loan-items/{id}/renew")
    @PreAuthorize("hasAuthority('LOAN_RENEW_OWN')")
    LoanItemResponse renew(@PathVariable long id, @AuthenticationPrincipal Jwt token) {
        return renewService.renew(id, account(token));
    }

    private static UUID account(Jwt token) {
        return UUID.fromString(token.getSubject());
    }
}
