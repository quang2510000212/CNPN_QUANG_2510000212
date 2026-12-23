#!/bin/sh
# Tạo database và tài khoản riêng cho ứng dụng và Keycloak.
# Chỉ chạy một lần, khi volume dữ liệu còn trống.
set -eu

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" \
  -v library_password="$LIBRARY_DB_PASSWORD" \
  -v keycloak_password="$KEYCLOAK_DB_PASSWORD" <<'SQL'
CREATE ROLE library LOGIN PASSWORD :'library_password';
CREATE DATABASE library OWNER library;
REVOKE CONNECT ON DATABASE library FROM PUBLIC;

CREATE ROLE keycloak LOGIN PASSWORD :'keycloak_password';
CREATE DATABASE keycloak OWNER keycloak;
REVOKE CONNECT ON DATABASE keycloak FROM PUBLIC;
SQL
