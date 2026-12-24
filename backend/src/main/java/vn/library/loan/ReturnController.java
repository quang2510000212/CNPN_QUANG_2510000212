package vn.library.loan;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/returns")
class ReturnController {

    private final ReturnService returnService;

    ReturnController(ReturnService returnService) {
        this.returnService = returnService;
    }

    // Trả 200, không phải 201 (hợp đồng API mục 6).
    @PostMapping
    @PreAuthorize("hasAuthority('LOAN_RETURN')")
    ReturnResponse create(
            @Valid @RequestBody ReturnRequest request, @AuthenticationPrincipal Jwt token) {
        String username = token.getClaimAsString("preferred_username");
        return returnService.returnItems(request, username != null ? username : token.getSubject());
    }
}
