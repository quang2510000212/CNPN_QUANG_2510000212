package vn.library.user;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Vai trò realm trong Admin API. */
@JsonIgnoreProperties(ignoreUnknown = true)
record KeycloakRole(String name, String description) {}
