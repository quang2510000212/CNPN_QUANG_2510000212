import { useCallback, useState } from 'react';
import { Tabs, Typography } from 'antd';
import { useAuth } from '../auth/authContext';
import { PermissionMatrixTab } from '../components/roles/PermissionMatrixTab';
import { RolesTab } from '../components/roles/RolesTab';
import { usePermissionMatrix } from '../hooks/usePermissionMatrix';
import { useRoles } from '../hooks/useRoles';

export function RolesPermissionsPage() {
  const [activeTab, setActiveTab] = useState('roles');
  const { refreshPermissions } = useAuth();
  const { roles, isLoading, error, reload, addRole, editRole, removeRole } = useRoles();

  const matrix = usePermissionMatrix({
    roles,
    isRolesLoading: isLoading,
    rolesError: error,
    isActive: activeTab === 'matrix',
    onAfterSave: refreshPermissions,
  });

  const { clearRoleState } = matrix;

  const handleRemoveRole = useCallback(
    async (roleName) => {
      await removeRole(roleName);
      clearRoleState(roleName);
    },
    [removeRole, clearRoleState],
  );

  return (
    <section aria-labelledby="roles-page-title">
      <Typography.Title level={2} id="roles-page-title">
        Vai trò và quyền
      </Typography.Title>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'roles',
            label: 'Vai trò',
            children: (
              <RolesTab
                roles={roles}
                isLoading={isLoading}
                error={error}
                onReload={reload}
                onAddRole={addRole}
                onEditRole={editRole}
                onRemoveRole={handleRemoveRole}
              />
            ),
          },
          {
            key: 'matrix',
            label: 'Ma trận quyền',
            children: (
              <PermissionMatrixTab
                roles={roles}
                isRolesLoading={isLoading}
                rolesError={error}
                onReloadRoles={reload}
                permissions={matrix.permissions}
                isMatrixLoading={matrix.isLoading}
                matrixError={matrix.error}
                hasLoaded={matrix.hasLoaded}
                savingRoles={matrix.savingRoles}
                onReloadMatrix={matrix.reload}
                getSelectedPermissions={matrix.getSelectedPermissions}
                isRoleDirty={matrix.isRoleDirty}
                onTogglePermission={matrix.togglePermission}
                onSaveRole={matrix.saveRole}
              />
            ),
          },
        ]}
      />
    </section>
  );
}
