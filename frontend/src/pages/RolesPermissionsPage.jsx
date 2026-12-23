import { Tabs, Typography } from 'antd';
import { RolesTab } from '../components/roles/RolesTab';
import { useRoles } from '../hooks/useRoles';

export function RolesPermissionsPage() {
  const { roles, isLoading, error, reload, addRole, editRole, removeRole } = useRoles();

  return (
    <section aria-labelledby="roles-page-title">
      <Typography.Title level={2} id="roles-page-title">
        Vai trò và quyền
      </Typography.Title>
      <Tabs
        activeKey="roles"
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
                onRemoveRole={removeRole}
              />
            ),
          },
        ]}
      />
    </section>
  );
}
