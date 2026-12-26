import { useRef, useState } from 'react';
import { App as AntdApp, Button, Popconfirm, Space, Table, Tag, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';
import { RoleFormModal } from './RoleFormModal';

export function RolesTab({
  roles,
  isLoading,
  error,
  onReload,
  onAddRole,
  onEditRole,
  onRemoveRole,
}) {
  const { message } = AntdApp.useApp();
  const [modalState, setModalState] = useState({ open: false, role: null });
  const [deletingRoleName, setDeletingRoleName] = useState(null);
  const isDeletingRef = useRef(false);

  function openCreateModal() {
    setModalState({ open: true, role: null });
  }

  function openEditModal(role) {
    setModalState({ open: true, role });
  }

  function closeModal() {
    setModalState({ open: false, role: null });
  }

  async function handleModalSubmit(payload) {
    if (modalState.role) {
      await onEditRole(modalState.role.name, payload);
    } else {
      await onAddRole(payload);
    }
  }

  async function handleDelete(role) {
    if (isDeletingRef.current) {
      return;
    }
    isDeletingRef.current = true;
    setDeletingRoleName(role.name);

    try {
      await onRemoveRole(role.name);
      message.success(`Đã xóa vai trò ${role.name}.`);
    } catch (err) {
      if (err?.status !== 403) {
        message.error(err?.message || 'Không xóa được vai trò.');
      }
      if (err?.status === 404) {
        void onReload?.();
      }
    } finally {
      isDeletingRef.current = false;
      setDeletingRoleName(null);
    }
  }

  if (isLoading && roles.length === 0) {
    return <LoadingState label="Đang tải danh sách vai trò" />;
  }

  if (error && roles.length === 0) {
    return (
      <ApiErrorState error={error} title="Không thể tải danh sách vai trò" onRetry={onReload} />
    );
  }

  const columns = [
    {
      title: 'Tên vai trò',
      dataIndex: 'name',
      key: 'name',
      render: (name, role) => (
        <Space size="small" wrap>
          <Typography.Text strong className="table-nowrap">
            {name}
          </Typography.Text>
          {role.system ? <Tag>Hệ thống</Tag> : null}
        </Space>
      ),
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      render: (description) => <span className="table-wrap-text">{description || '—'}</span>,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_, role) => (
        <Space size="small" wrap>
          <Button
            size="small"
            aria-label={`Sửa mô tả vai trò ${role.name}`}
            onClick={() => openEditModal(role)}
          >
            Sửa mô tả
          </Button>
          {role.system ? (
            <Space size="small" wrap>
              <Button size="small" danger disabled aria-label={`Xóa vai trò ${role.name}`}>
                Xóa
              </Button>
              <Typography.Text type="secondary">Không thể xóa vai trò hệ thống</Typography.Text>
            </Space>
          ) : (
            <Popconfirm
              title={`Xóa vai trò ${role.name}?`}
              description="Thao tác này không thể hoàn tác."
              okText="Xóa"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
              onConfirm={() => handleDelete(role)}
            >
              <Button
                size="small"
                danger
                loading={deletingRoleName === role.name}
                disabled={deletingRoleName === role.name}
                aria-label={`Xóa vai trò ${role.name}`}
              >
                Xóa
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
          Thêm vai trò
        </Button>
      </div>

      {roles.length === 0 ? (
        <EmptyState description="Chưa có vai trò nào." />
      ) : (
        <Table
          rowKey="name"
          columns={columns}
          dataSource={roles}
          pagination={false}
          scroll={{ x: true }}
        />
      )}

      {modalState.open ? (
        <RoleFormModal
          editingRole={modalState.role}
          onSubmit={handleModalSubmit}
          onCancel={closeModal}
        />
      ) : null}
    </Space>
  );
}
