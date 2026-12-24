import { useCallback, useMemo, useState } from 'react';
import { Button, Input, Select, Space, Table, Tag, Typography } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { ApiErrorState } from '../components/ApiErrorState';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import { UserFormModal } from '../components/users/UserFormModal';
import { useRoles } from '../hooks/useRoles';
import { DEFAULT_USERS_PAGE_SIZE, useUsers } from '../hooks/useUsers';
import { getRoleLabel } from '../utils/accountFormatters';
import { formatDateTimeVn } from '../utils/formatters';
import './UsersPage.css';

const ENABLED_OPTIONS = [
  { value: 'true', label: 'Đang hoạt động' },
  { value: 'false', label: 'Đã khóa' },
];

const INITIAL_QUERY = {
  q: '',
  role: null,
  enabled: null,
  page: 0,
  size: DEFAULT_USERS_PAGE_SIZE,
};

function formatFullName(user) {
  const parts = [user?.lastName, user?.firstName]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : '—';
}

function formatRoleOptionLabel(roleName) {
  const localized = getRoleLabel(roleName);
  return localized && localized !== roleName ? `${roleName} (${localized})` : roleName;
}

export function UsersPage() {
  const [keywordDraft, setKeywordDraft] = useState('');
  const [query, setQuery] = useState(INITIAL_QUERY);
  const [modalState, setModalState] = useState({ open: false, user: null });

  const handleStepBackPage = useCallback(() => {
    setQuery((prev) => ({
      ...prev,
      page: Math.max(0, prev.page - 1),
    }));
  }, []);

  const { roles, isLoading: isRolesLoading } = useRoles();
  const { items, totalItems, hasLoaded, isLoading, error, reload, addUser, editUser } = useUsers(
    query,
    { onStepBackPage: handleStepBackPage },
  );

  const roleOptions = useMemo(
    () =>
      roles.map((role) => ({
        value: role.name,
        label: formatRoleOptionLabel(role.name),
      })),
    [roles],
  );

  const hasActiveFilters =
    Boolean(query.q) || Boolean(query.role) || query.enabled !== null || keywordDraft.trim() !== '';

  function handleSearchSubmit(event) {
    event.preventDefault();
    setQuery((prev) => ({
      ...prev,
      q: keywordDraft.trim(),
      page: 0,
    }));
  }

  function handleRoleChange(value) {
    setQuery((prev) => ({
      ...prev,
      q: keywordDraft.trim(),
      role: value ?? null,
      page: 0,
    }));
  }

  function handleEnabledChange(value) {
    setQuery((prev) => ({
      ...prev,
      q: keywordDraft.trim(),
      enabled: value ?? null,
      page: 0,
    }));
  }

  function handleResetFilters() {
    setKeywordDraft('');
    setQuery(INITIAL_QUERY);
  }

  function handleTableChange(pagination) {
    const nextPage = Math.max(0, (pagination.current || 1) - 1);
    setQuery((prev) => ({
      ...prev,
      page: nextPage,
    }));
  }

  async function handleModalSubmit(payload) {
    if (modalState.user) {
      await editUser(modalState.user.id, payload);
    } else {
      await addUser(payload);
    }
  }

  const columns = [
    {
      title: 'Tên đăng nhập',
      dataIndex: 'username',
      key: 'username',
      render: (username) => <span className="users-nowrap">{username}</span>,
    },
    {
      title: 'Họ tên',
      key: 'fullName',
      render: (_value, user) => formatFullName(user),
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: 'Vai trò',
      dataIndex: 'roles',
      key: 'roles',
      render: (userRoles) =>
        Array.isArray(userRoles) && userRoles.length > 0 ? (
          <Space size="small" wrap>
            {userRoles.map((roleName) => (
              <Tag key={roleName}>{getRoleLabel(roleName)}</Tag>
            ))}
          </Space>
        ) : (
          '—'
        ),
    },
    {
      title: 'Hoạt động',
      dataIndex: 'enabled',
      key: 'enabled',
      render: (isEnabled) =>
        isEnabled ? <Tag color="success">Đang hoạt động</Tag> : <Tag color="error">Đã khóa</Tag>,
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (createdAt) => (
        <span className="users-nowrap">{createdAt ? formatDateTimeVn(createdAt) : '—'}</span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_value, user) => (
        <Button
          size="small"
          aria-label={`Sửa người dùng ${user.username}`}
          onClick={() => setModalState({ open: true, user })}
        >
          Sửa
        </Button>
      ),
    },
  ];

  if (error?.status === 403) {
    return <ApiErrorState error={error} />;
  }

  let tableContent;
  if (error) {
    tableContent = (
      <ApiErrorState error={error} title="Không tải được danh sách người dùng" onRetry={reload} />
    );
  } else if (isLoading && !hasLoaded) {
    tableContent = <LoadingState label="Đang tải danh sách người dùng" />;
  } else if (!isLoading && items.length === 0) {
    tableContent = <EmptyState description="Không có người dùng phù hợp" />;
  } else {
    tableContent = (
      <Table
        rowKey="id"
        columns={columns}
        dataSource={items}
        loading={isLoading}
        onChange={handleTableChange}
        scroll={{ x: 'max-content' }}
        pagination={{
          current: query.page + 1,
          pageSize: query.size,
          total: totalItems,
          showSizeChanger: false,
          showTotal: (total) => `Tổng ${total} người dùng`,
        }}
      />
    );
  }

  return (
    <section aria-labelledby="users-page-title">
      <div className="users-page-header">
        <Typography.Title level={2} id="users-page-title" className="users-page-title">
          Quản lý người dùng
        </Typography.Title>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setModalState({ open: true, user: null })}
        >
          Tạo người dùng
        </Button>
      </div>

      <form className="users-filter-form" role="search" onSubmit={handleSearchSubmit}>
        <Input
          className="users-filter-keyword"
          allowClear
          placeholder="Tìm theo tên đăng nhập, email hoặc họ tên..."
          aria-label="Từ khóa tìm kiếm người dùng"
          value={keywordDraft}
          onChange={(event) => setKeywordDraft(event.target.value)}
        />
        <Select
          className="users-filter-select"
          aria-label="Lọc theo vai trò"
          allowClear
          placeholder="Vai trò"
          loading={isRolesLoading}
          options={roleOptions}
          value={query.role}
          onChange={handleRoleChange}
        />
        <Select
          className="users-filter-select"
          aria-label="Lọc theo trạng thái"
          allowClear
          placeholder="Trạng thái"
          options={ENABLED_OPTIONS}
          value={query.enabled}
          onChange={handleEnabledChange}
        />
        <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>
          Tìm kiếm
        </Button>
        <Button onClick={handleResetFilters} disabled={!hasActiveFilters}>
          Xóa bộ lọc
        </Button>
      </form>

      {tableContent}

      {modalState.open ? (
        <UserFormModal
          editingUser={modalState.user}
          roleOptions={roleOptions}
          isRolesLoading={isRolesLoading}
          onSubmit={handleModalSubmit}
          onCancel={() => setModalState({ open: false, user: null })}
        />
      ) : null}
    </section>
  );
}
