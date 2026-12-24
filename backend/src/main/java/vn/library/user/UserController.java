package vn.library.user;

import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.library.common.PageQuery;
import vn.library.common.PageResponse;

@RestController
@RequestMapping("/api/users")
@PreAuthorize("hasAuthority('USER_MANAGE')")
class UserController {

    private final UserService userService;
    private final UserAccessService accessService;

    UserController(UserService userService, UserAccessService accessService) {
        this.userService = userService;
        this.accessService = accessService;
    }

    @GetMapping
    PageResponse<UserResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) Boolean enabled,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        Pageable pageable = PageQuery.unsorted(page, size);
        return userService.search(q, role, enabled, pageable);
    }

    @GetMapping("/{id}")
    UserResponse get(@PathVariable String id) {
        return userService.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    UserResponse create(
            JwtAuthenticationToken authentication, @Valid @RequestBody CreateUserRequest request) {
        return userService.create(Caller.of(authentication), request);
    }

    @PutMapping("/{id}")
    UserResponse update(
            JwtAuthenticationToken authentication,
            @PathVariable String id,
            @Valid @RequestBody UpdateUserRequest request) {
        return userService.update(Caller.of(authentication), id, request);
    }

    @PutMapping("/{id}/enabled")
    UserResponse setEnabled(
            JwtAuthenticationToken authentication,
            @PathVariable String id,
            @Valid @RequestBody SetEnabledRequest request) {
        return accessService.setEnabled(Caller.of(authentication), id, request.enabled());
    }

    @PutMapping("/{id}/roles")
    UserResponse setRoles(
            JwtAuthenticationToken authentication,
            @PathVariable String id,
            @Valid @RequestBody SetUserRolesRequest request) {
        return accessService.setRoles(Caller.of(authentication), id, request.roles());
    }

    @PostMapping("/{id}/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void resetPassword(JwtAuthenticationToken authentication, @PathVariable String id) {
        accessService.resetPassword(Caller.of(authentication), id);
    }
}
