import { useMemo } from 'react';
import { Alert, App as AntdApp, Button, Checkbox, Space, Table, Tag, Typography } from 'antd';
import { DESIGN_TOKENS } from '../../theme/themeConfig';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';
import './PermissionMatrixTab.css';

const ADMIN_ROLE_NAME = 'ADMIN';
const ROLE_MANAGE_CODE = 'ROLE_MANAGE';

function buildGroupedRows(permissions) {
  const groups = new Map();
  for (const permission of permissions) {
    const moduleName = permission.module || 'Khác';
    if (!groups.has(moduleName)) {
      groups.set(moduleName, []);
    }
    groups.get(moduleName).push(permission);
  }

  const rows = [];
  for (const [moduleName, modulePermissions] of groups.entries()) {
    rows.push({
      key: `module:${moduleName}`,
      isGroupHeader: true,
      module: moduleName,
    });
    for (const permission of modulePermissions) {
      rows.push({
        key: permission.code,
        isGroupHeader: false,
        code: permission.code,
        name: permission.name,
        module: moduleName,
      });
    }
  }
  return rows;
}

export function PermissionMatrixTab({
  roles,
  isRolesLoading,
  rolesError,
  onReloadRoles,
  permissions,
  isMatrixLoading,
  matrixError,
  hasLoaded,
  savingRoles,
  onReloadMatrix,
  getSelectedPermissions,
  isRoleDirty,
  onTogglePermission,
  onSaveRole,
}) {
  const { message } = AntdApp.useApp();

  const tableRows = useMemo(() => buildGroupedRows(permissions), [permissions]);

  async function handleSaveRole(roleName) {
    try {
      await onSaveRole(roleName);
      message.success('Đã lưu quyền của vai trò');
    } catch (err) {
      if (err?.status !== 403) {
        message.error('Không lưu được phân quyền');
      }
    }
  }

  const combinedError = rolesError || matrixError;
  const isRolesInitialLoading = isRolesLoading && roles.length === 0;
  const isInitialLoading = isRolesInitialLoading || isMatrixLoading || !hasLoaded;

  if (isInitialLoading && !combinedError) {
    return <LoadingState label="Đang tải ma trận quyền" />;
  }

  if (combinedError && !hasLoaded) {
    const handleRetry = () => {
      if (rolesError) {
        void onReloadRoles();
      }
      if (matrixError) {
        void onReloadMatrix();
      }
    };

    return (
      <ApiErrorState
        error={combinedError}
        title="Không thể tải ma trận quyền"
        onRetry={handleRetry}
      />
    );
  }

  if (rolesError && roles.length === 0) {
    return (
      <ApiErrorState
        error={rolesError}
        title="Không thể tải danh sách vai trò"
        onRetry={onReloadRoles}
      />
    );
  }

  if (roles.length === 0) {
    return <EmptyState description="Chưa có vai trò nào để phân quyền." />;
  }

  if (permissions.length === 0) {
    return <EmptyState description="Chưa có danh mục quyền nào." />;
  }

  const hasRoleManagePermission = permissions.some((item) => item.code === ROLE_MANAGE_CODE);
  const hasAdminRole = roles.some((role) => role.name === ADMIN_ROLE_NAME);
  const adminSelectedCodes = hasAdminRole ? getSelectedPermissions(ADMIN_ROLE_NAME) : [];
  const isAdminMissingRoleManage =
    hasRoleManagePermission && hasAdminRole && !adminSelectedCodes.includes(ROLE_MANAGE_CODE);

  const groupCellStyle = { backgroundColor: DESIGN_TOKENS.colors.background };

  const columns = [
    {
      title: 'Quyền',
      dataIndex: 'name',
      key: 'permission',
      className: 'permission-matrix-col-name',
      onCell: (row) => (row.isGroupHeader ? { style: groupCellStyle } : {}),
      render: (_, row) =>
        row.isGroupHeader ? (
          <Typography.Text strong>{row.module}</Typography.Text>
        ) : (
          <span>{row.name}</span>
        ),
    },
    ...roles.map((role) => {
      const selectedCodes = getSelectedPermissions(role.name);
      const isDirty = isRoleDirty(role.name);
      const isSaving = Boolean(savingRoles[role.name]);
      const isBlockedAdminSave = role.name === ADMIN_ROLE_NAME && isAdminMissingRoleManage;

      return {
        key: `role:${role.name}`,
        className: 'permission-matrix-col-role',
        align: 'center',
        onCell: (row) => (row.isGroupHeader ? { style: groupCellStyle } : {}),
        title: (
          <Space direction="vertical" size={4} align="center">
            <Space size={4} wrap>
              <Typography.Text strong>{role.name}</Typography.Text>
              {isDirty ? <Tag color="warning">Chưa lưu</Tag> : null}
            </Space>
            <Button
              type="primary"
              size="small"
              loading={isSaving}
              disabled={!isDirty || isSaving || isBlockedAdminSave}
              aria-label={`Lưu quyền vai trò ${role.name}`}
              onClick={() => handleSaveRole(role.name)}
            >
              Lưu
            </Button>
          </Space>
        ),
        render: (_, row) => {
          if (row.isGroupHeader) {
            return null;
          }
          return (
            <Checkbox
              checked={selectedCodes.includes(row.code)}
              disabled={isSaving}
              aria-label={`${row.name} - ${role.name}`}
              onChange={(event) => onTogglePermission(role.name, row.code, event.target.checked)}
            />
          );
        },
      };
    }),
  ];

  return (
    <div className="permission-matrix-container">
      {isAdminMissingRoleManage ? (
        <Alert
          type="warning"
          showIcon
          message="Không được bỏ quyền ROLE_MANAGE khỏi vai trò ADMIN."
        />
      ) : null}

      <div
        role="region"
        aria-label="Bảng ma trận quyền"
        tabIndex={0}
        className="permission-matrix-scroll"
      >
        <Table
          className="permission-matrix-table"
          rowKey="key"
          bordered
          size="middle"
          columns={columns}
          dataSource={tableRows}
          pagination={false}
        />
      </div>
    </div>
  );
}
