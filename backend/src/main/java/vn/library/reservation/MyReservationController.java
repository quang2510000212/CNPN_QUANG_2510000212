package vn.library.reservation;

import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.library.common.PageQuery;
import vn.library.common.PageResponse;

/** Đặt trước của chính người gọi (hợp đồng API mục 7). */
@RestController
@RequestMapping("/api")
class MyReservationController {

    private final ReservationService reservations;

    MyReservationController(ReservationService reservations) {
        this.reservations = reservations;
    }

    @GetMapping("/me/reservations")
    @PreAuthorize("hasAuthority('RESERVATION_OWN')")
    PageResponse<ReservationResponse> list(
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @AuthenticationPrincipal Jwt token) {
        return reservations.mine(account(token), PageQuery.unsorted(page, size));
    }

    @PostMapping("/me/reservations")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('RESERVATION_OWN')")
    ReservationResponse reserve(
            @Valid @RequestBody CreateReservationRequest request,
            @AuthenticationPrincipal Jwt token) {
        return reservations.reserve(account(token), request.bookId());
    }

    @PostMapping("/me/reservations/{id}/cancel")
    @PreAuthorize("hasAuthority('RESERVATION_OWN')")
    ReservationResponse cancel(@PathVariable long id, @AuthenticationPrincipal Jwt token) {
        return reservations.cancel(account(token), id);
    }

    @GetMapping("/books/{id}/reservation-eligibility")
    @PreAuthorize("hasAuthority('RESERVATION_OWN')")
    ReservationEligibility eligibility(@PathVariable long id, @AuthenticationPrincipal Jwt token) {
        return reservations.eligibility(account(token), id);
    }

    private static UUID account(Jwt token) {
        return UUID.fromString(token.getSubject());
    }
}
