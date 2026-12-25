import { expect, test } from '@playwright/test';
import {
  chooseSelectOption,
  getAccessToken,
  getDemoCredentials,
  loginThroughKeycloakUi,
  openMenuLink,
} from './helpers/auth.js';
import { createApiClient, createRoleName, createUniqueTag } from './helpers/testData.js';

const TEST_PERMISSION_CODE = 'AUDIT_VIEW';
const TARGET_USERNAME = 'docgia01';

// FR-01, FR-04, FR-05, FR-06, FR-07, FR-09 (SCR-15, SCR-16, SCR-18):
// Quản trị viên tạo vai trò tùy chỉnh (không sửa quyền vai trò hệ thống), cấp đúng một quyền
// AUDIT_VIEW, gán thêm cho tài khoản demo mà vẫn giữ vai trò gốc, kiểm quyền có hiệu lực và
// quyền khác vẫn bị chặn, thu hồi quyền (có hiệu lực ngay ở lần gọi kế tiếp), gỡ gán và xóa vai trò.
test('quản trị tạo vai trò, cấp, thu hồi quyền và xóa', async ({ page, browser, baseURL }) => {
  const tag = createUniqueTag();
  const roleName = createRoleName(tag);
  const adminCredentials = getDemoCredentials('admin');
  const readerCredentials = getDemoCredentials('reader');

  let adminApi = null;
  let targetUserId = null;
  let originalRoles = null;
  let readerContext = null;

  try {
    const adminToken = await getAccessToken({ ...adminCredentials, baseURL });
    adminApi = createApiClient({ baseURL, token: adminToken });

    // Đọc tên hiển thị chính xác của quyền AUDIT_VIEW và lưu danh sách vai trò gốc của docgia01.
    const [permissions, usersPage] = await Promise.all([
      adminApi.get('/permissions'),
      adminApi.get(`/users?q=${encodeURIComponent(TARGET_USERNAME)}`),
    ]);
    const auditPermission = permissions.find((item) => item.code === TEST_PERMISSION_CODE);
    expect(auditPermission?.name).toBeTruthy();

    const targetUser = usersPage?.items?.find((user) => user.username === TARGET_USERNAME);
    expect(targetUser?.id).toBeTruthy();
    targetUserId = targetUser.id;
    originalRoles = Array.isArray(targetUser.roles) ? [...targetUser.roles] : [];
    expect(originalRoles.length).toBeGreaterThan(0);

    await loginThroughKeycloakUi(page, adminCredentials);

    // SCR-16 (tab Vai trò): tạo vai trò mới theo đúng quy tắc tên ^[A-Z][A-Z0-9_]{2,30}$.
    await openMenuLink(page, 'Vai trò và quyền', 'Quản trị');
    await expect(page.getByRole('heading', { name: 'Vai trò và quyền' })).toBeVisible();

    await page.getByRole('button', { name: 'Thêm vai trò' }).click();
    const createRoleDialog = page.getByRole('dialog');
    await createRoleDialog.getByLabel('Tên vai trò').fill(roleName);
    await createRoleDialog.getByLabel('Mô tả').fill('Vai trò kiểm thử E2E');
    await createRoleDialog.getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Đã thêm vai trò mới.')).toBeVisible();
    await expect(page.getByRole('row', { name: new RegExp(roleName) })).toBeVisible();

    // SCR-16 (tab Ma trận quyền): cấp đúng một quyền AUDIT_VIEW cho vai trò vừa tạo.
    await page.getByRole('tab', { name: 'Ma trận quyền' }).click();
    const permissionCheckbox = page.getByRole('checkbox', {
      name: `${auditPermission.name} - ${roleName}`,
    });
    await expect(permissionCheckbox).toBeVisible();
    await expect(permissionCheckbox).not.toBeChecked();
    await permissionCheckbox.check();

    const saveRolePermissionsButton = page.getByRole('button', {
      name: `Lưu quyền vai trò ${roleName}`,
    });
    await expect(saveRolePermissionsButton).toBeEnabled();
    await saveRolePermissionsButton.click();
    await expect(page.getByText('Đã lưu quyền của vai trò')).toBeVisible();
    await expect(saveRolePermissionsButton).toBeDisabled();

    // SCR-15: gán thêm vai trò thử cho docgia01 mà không bỏ vai trò READER sẵn có.
    await openMenuLink(page, 'Người dùng', 'Quản trị');
    await expect(page.getByRole('heading', { name: 'Quản lý người dùng' })).toBeVisible();

    await page.getByLabel('Từ khóa tìm kiếm người dùng').fill(TARGET_USERNAME);
    await page.getByRole('button', { name: 'Tìm kiếm' }).click();

    const userRow = page.getByRole('row', { name: new RegExp(TARGET_USERNAME) });
    await expect(userRow).toBeVisible();

    await page
      .getByRole('button', { name: `Đổi vai trò người dùng ${TARGET_USERNAME}`, exact: true })
      .click();
    const assignDialog = page.getByRole('dialog');
    const assignCombobox = assignDialog.getByRole('combobox', { name: 'Vai trò' });
    await chooseSelectOption(page, assignCombobox, roleName, {
      container: assignDialog,
      searchText: roleName,
    });
    await expect(
      assignDialog.locator('.ant-select-selection-item', { hasText: roleName }),
    ).toBeVisible();
    await assignDialog.getByText('Đổi vai trò người dùng').click();
    await assignDialog.getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText(`Đã cập nhật vai trò cho ${TARGET_USERNAME}.`)).toBeVisible();
    await expect(assignDialog).toBeHidden();
    await expect(userRow).toContainText(roleName);

    // Phiên riêng của docgia01: có quyền AUDIT_VIEW (vào được SCR-18), vẫn bị chặn quyền chưa cấp.
    readerContext = await browser.newContext();
    const readerPage = await readerContext.newPage();
    await loginThroughKeycloakUi(readerPage, readerCredentials);

    await expect(readerPage.getByRole('link', { name: 'Độc giả', exact: true })).toHaveCount(0);
    await readerPage.goto('/quan-ly/doc-gia');
    await expect(readerPage.getByText('Bạn không có quyền truy cập trang này.')).toBeVisible();

    await openMenuLink(readerPage, 'Nhật ký', 'Quản trị');
    await expect(readerPage.getByRole('heading', { name: 'Nhật ký hoạt động' })).toBeVisible();
    await expect(readerPage.getByLabel('Tên đăng nhập')).toBeVisible();

    // SCR-16: thu hồi quyền AUDIT_VIEW của vai trò thử.
    await openMenuLink(page, 'Vai trò và quyền', 'Quản trị');
    await page.getByRole('tab', { name: 'Ma trận quyền' }).click();
    const revokeCheckbox = page.getByRole('checkbox', {
      name: `${auditPermission.name} - ${roleName}`,
    });
    await expect(revokeCheckbox).toBeChecked();
    await revokeCheckbox.uncheck();

    const saveRevokeButton = page.getByRole('button', { name: `Lưu quyền vai trò ${roleName}` });
    await expect(saveRevokeButton).toBeEnabled();
    await saveRevokeButton.click();
    await expect(page.getByText('Đã lưu quyền của vai trò')).toBeVisible();

    // FR-07: thu hồi có hiệu lực ở lần gọi API kế tiếp với cùng token, không cần đăng nhập lại.
    await readerPage.getByLabel('Tên đăng nhập').fill(adminCredentials.username);
    await readerPage.getByRole('button', { name: 'Tìm kiếm' }).click();
    await expect(readerPage.getByText('Bạn không có quyền truy cập trang này.')).toBeVisible();

    await readerContext.close();
    readerContext = null;

    // SCR-15: gỡ vai trò thử khỏi docgia01, giữ nguyên vai trò gốc.
    await openMenuLink(page, 'Người dùng', 'Quản trị');
    await page.getByLabel('Từ khóa tìm kiếm người dùng').fill(TARGET_USERNAME);
    await page.getByRole('button', { name: 'Tìm kiếm' }).click();

    await page
      .getByRole('button', { name: `Đổi vai trò người dùng ${TARGET_USERNAME}`, exact: true })
      .click();
    const unassignDialog = page.getByRole('dialog');
    const unassignCombobox = unassignDialog.getByRole('combobox', { name: 'Vai trò' });
    await chooseSelectOption(page, unassignCombobox, roleName, {
      container: unassignDialog,
      searchText: roleName,
    });
    await expect(
      unassignDialog.locator('.ant-select-selection-item', { hasText: roleName }),
    ).toHaveCount(0);
    await unassignDialog.getByText('Đổi vai trò người dùng').click();
    await unassignDialog.getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText(`Đã cập nhật vai trò cho ${TARGET_USERNAME}.`)).toBeVisible();
    await expect(unassignDialog).toBeHidden();
    await expect(page.getByRole('row', { name: new RegExp(TARGET_USERNAME) })).not.toContainText(
      roleName,
    );

    // SCR-16: xóa vai trò thử sau khi đã gỡ gán.
    await openMenuLink(page, 'Vai trò và quyền', 'Quản trị');
    await page.getByRole('button', { name: `Xóa vai trò ${roleName}` }).click();
    await page.getByRole('button', { name: 'Xóa', exact: true }).click();

    await expect(page.getByText(`Đã xóa vai trò ${roleName}.`)).toBeVisible();
    await expect(page.getByRole('row', { name: new RegExp(roleName) })).toHaveCount(0);
  } finally {
    if (readerContext) {
      await readerContext.close().catch(() => {});
    }
    if (adminApi && targetUserId && originalRoles && originalRoles.length > 0) {
      await adminApi
        .put(
          `/users/${encodeURIComponent(targetUserId)}/roles`,
          { roles: originalRoles },
          { ignoreStatuses: [404, 409] },
        )
        .catch(() => {});
    }
    if (adminApi) {
      await adminApi
        .del(`/roles/${encodeURIComponent(roleName)}`, { ignoreStatuses: [404, 409] })
        .catch(() => {});
    }
  }
});
