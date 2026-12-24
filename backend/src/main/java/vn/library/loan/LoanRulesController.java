package vn.library.loan;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/loan-rules")
class LoanRulesController {

    private final LoanRulesService loanRulesService;

    LoanRulesController(LoanRulesService loanRulesService) {
        this.loanRulesService = loanRulesService;
    }

    /** Quyền: đăng nhập. */
    @GetMapping
    LoanRules get() {
        return loanRulesService.current();
    }

    @PutMapping
    @PreAuthorize("hasAuthority('ROLE_MANAGE')")
    LoanRules update(@Valid @RequestBody LoanRulesRequest request) {
        return loanRulesService.update(request.toRules());
    }
}
