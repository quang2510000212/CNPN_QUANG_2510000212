package vn.library.user;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Vai trò realm với {@code id}, cần khi gán hoặc gỡ vai trò của người dùng. */
@JsonIgnoreProperties(ignoreUnknown = true)
record KeycloakRoleRef(String id, String name) {}
