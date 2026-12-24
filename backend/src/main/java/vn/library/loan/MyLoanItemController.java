package vn.library.loan;

import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Lượt mượn của chính người gọi (hợp đồng API mục 7). */
@RestController
@RequestMapping("/api/me/loan-items")
class MyLoanItemController {

    private final RenewService renewService;

    MyLoanItemController(RenewService renewService) {
        this.renewService = renewService;
    }

    @PostMapping("/{id}/renew")
    @PreAuthorize("hasAuthority('LOAN_RENEW_OWN')")
    LoanItemResponse renew(@PathVariable long id, @AuthenticationPrincipal Jwt token) {
        return renewService.renew(id, UUID.fromString(token.getSubject()));
    }
}
