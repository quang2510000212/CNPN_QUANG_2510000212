import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';

const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const DEFAULT_BASE_URL = 'http://localhost:5173';
const DEFAULT_KEYCLOAK_URL = 'http://localhost:8080';
const DEFAULT_KEYCLOAK_REALM = 'library';
const DEFAULT_KEYCLOAK_CLIENT_ID = 'library-web';

const DEMO_ACCOUNTS = {
  admin: { username: 'admin01', passwordEnv: 'DEMO_ADMIN_PASSWORD' },
  librarian: { username: 'thuthu01', passwordEnv: 'DEMO_LIBRARIAN_PASSWORD' },
  reader: { username: 'docgia01', passwordEnv: 'DEMO_READER_PASSWORD' },
};

function stripTrailingSlash(url) {
  return String(url || '').replace(/\/+$/, '');
}

function readEnvFile(filePath) {
  if (!existsSync(filePath)) {
    return {};
  }
  const entries = readFileSync(filePath, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.match(/^\s*([A-Z0-9_]+)=(.*)$/))
    .filter(Boolean)
    .map(([, key, value]) => [key, value.trim().replace(/^(['"])(.*)\1$/, '$2')]);
  return Object.fromEntries(entries);
}

const exampleEnv = readEnvFile(path.join(REPO_ROOT, '.env.example'));

function resolveEnv(key, fallback = '') {
  return process.env[key] || exampleEnv[key] || fallback;
}

export function resolveBaseUrl(baseURL) {
  return stripTrailingSlash(
    baseURL || process.env.PLAYWRIGHT_BASE_URL || process.env.E2E_BASE_URL || DEFAULT_BASE_URL,
  );
}

function getOidcBaseUrl() {
  const keycloakUrl = stripTrailingSlash(
    resolveEnv('KEYCLOAK_URL', resolveEnv('VITE_KEYCLOAK_URL', DEFAULT_KEYCLOAK_URL)),
  );
  const realm = resolveEnv(
    'KEYCLOAK_REALM',
    resolveEnv('VITE_KEYCLOAK_REALM', DEFAULT_KEYCLOAK_REALM),
  );
  return `${keycloakUrl}/realms/${encodeURIComponent(realm)}/protocol/openid-connect`;
}

function getKeycloakClientId() {
  return resolveEnv(
    'KEYCLOAK_CLIENT_ID',
    resolveEnv('VITE_KEYCLOAK_CLIENT_ID', DEFAULT_KEYCLOAK_CLIENT_ID),
  );
}

export function getDemoCredentials(role) {
  const account = DEMO_ACCOUNTS[role];
  if (!account) {
    throw new Error(`Không có cấu hình tài khoản demo cho vai trò "${role}"`);
  }
  const password = resolveEnv(account.passwordEnv);
  if (!password) {
    throw new Error(
      `Thiếu biến môi trường ${account.passwordEnv} và không đọc được từ .env.example`,
    );
  }
  return { username: account.username, password };
}

/** Lấy access token qua luồng OIDC Authorization Code + PKCE (S256) giống trình duyệt. */
export async function getAccessToken({ username, password, baseURL } = {}) {
  const oidcBase = getOidcBaseUrl();
  const clientId = getKeycloakClientId();
  const redirectUri = `${resolveBaseUrl(baseURL)}/`;
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');

  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid',
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });

  const authPage = await fetch(`${oidcBase}/auth?${query}`);
  const actionMatch = (await authPage.text()).match(/<form[^>]*action="([^"]+)"/);
  if (!actionMatch?.[1]) {
    throw new Error(`Không thấy form đăng nhập Keycloak (HTTP ${authPage.status})`);
  }

  const cookies = authPage.headers.getSetCookie();
  const cookie = cookies.map((entry) => entry.split(';')[0]).join('; ');

  const submitted = await fetch(actionMatch[1].replaceAll('&amp;', '&'), {
    method: 'POST',
    headers: { cookie },
    body: new URLSearchParams({ username, password }),
    redirect: 'manual',
  });

  const location = submitted.headers.get('location');
  const code = location ? new URL(location).searchParams.get('code') : null;
  if (!code) {
    throw new Error(
      `Đăng nhập Keycloak không thành công cho ${username} (HTTP ${submitted.status})`,
    );
  }

  const tokenResponse = await fetch(`${oidcBase}/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      redirect_uri: redirectUri,
      code,
      code_verifier: verifier,
    }),
  });
  if (!tokenResponse.ok) {
    throw new Error(`Không đổi được mã lấy token cho ${username} (HTTP ${tokenResponse.status})`);
  }

  const tokenData = await tokenResponse.json();
  if (!tokenData?.access_token) {
    throw new Error(`Phản hồi token không hợp lệ cho ${username}`);
  }
  return tokenData.access_token;
}

/** Đăng nhập qua giao diện Keycloak (SCR-01) và chờ GET /api/me hoàn tất. */
export async function loginThroughKeycloakUi(page, { username, password }) {
  await page.goto('/');

  const headerLoginButton = page.getByRole('button', { name: 'Đăng nhập', exact: true });
  await expect(headerLoginButton).toBeEnabled();
  await headerLoginButton.click();

  await expect(page).toHaveURL(/\/protocol\/openid-connect\/auth/);
  await page.getByLabel('Tên đăng nhập hoặc email').fill(username);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);

  const [meResponse] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/me' &&
        response.request().method() === 'GET' &&
        response.status() === 200,
    ),
    page.getByRole('button', { name: 'Đăng nhập', exact: true }).click(),
  ]);

  expect(meResponse.ok()).toBe(true);
  await expect(page.getByRole('button', { name: 'Đăng xuất', exact: true })).toBeEnabled();
}

/** Mở mục menu trái (tự mở nhóm cha nếu đang thu gọn) để điều hướng trong SPA không tải lại trang. */
export async function openMenuLink(page, linkName, groupName = null) {
  const link = page.getByRole('link', { name: linkName, exact: true });
  if (groupName && !(await link.isVisible())) {
    await page.getByRole('menuitem', { name: groupName }).click();
  }
  await expect(link).toBeVisible();
  await link.click();
}

/** Chọn mục trong Ant Design Select xác định qua combobox có aria-label. */
export async function chooseSelectOption(page, combobox, optionTitle, { searchText = '' } = {}) {
  // Ô nhập bị phần hiển thị giá trị che, nên bấm vào khung Select bao quanh.
  await combobox
    .locator('xpath=ancestor::*[contains(concat(" ", @class, " "), " ant-select ")][1]')
    .click();
  if (searchText) {
    await combobox.fill(searchText);
  }
  const option = page
    .locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden)')
    .getByTitle(optionTitle, { exact: true });
  await expect(option).toBeVisible();
  await option.click();
}
