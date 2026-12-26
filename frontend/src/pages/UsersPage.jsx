import { useCallback, useMemo, useRef, useState } from 'react';
import {
  App as AntdApp,
  Button,
  Input,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useAuth } from '../auth/authContext';
import { ApiErrorState } from '../components/ApiErrorState';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import { UserFormModal } from '../components/users/UserFormModal';
import { UserRolesModal } from '../components/users/UserRolesModal';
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
  const { message } = AntdApp.useApp();
  const { account, refreshPermissions } = useAuth();
  const [keywordDraft, setKeywordDraft] = useState('');
  const [query, setQuery] = useState(INITIAL_QUERY);
  const [modalState, setModalState] = useState({ open: false, user: null });
  const [rolesModalUser, setRolesModalUser] = useState(null);
  const [updatingEnabledId, setUpdatingEnabledId] = useState(null);
  const [resettingPasswordId, setResettingPasswordId] = useState(null);
  const isUpdatingEnabledRef = useRef(false);
  const isResettingPasswordRef = useRef(false);

  const handleStepBackPage = useCallback(() => {
    setQuery((prev) => ({
      ...prev,
      page: Math.max(0, prev.page - 1),
    }));
  }, []);

  const { roles, isLoading: isRolesLoading } = useRoles();
  const {
    items,
    totalItems,
    hasLoaded,
    isLoading,
    error,
    reload,
    addUser,
    editUser,
    changeUserEnabled,
    changeUserRoles,
    sendResetPasswordEmail,
  } = useUsers(query, { onStepBackPage: handleStepBackPage });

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

  async function handleRolesSubmit(targetUser, nextRoles) {
    await changeUserRoles(targetUser.id, nextRoles);
    if (account?.id && targetUser.id === account.id) {
      await refreshPermissions?.();
    }
  }

  async function handleToggleEnabled(targetUser, nextEnabled) {
    if (isUpdatingEnabledRef.current) {
      return;
    }
    isUpdatingEnabledRef.current = true;
    setUpdatingEnabledId(targetUser.id);

    try {
      await changeUserEnabled(targetUser.id, nextEnabled);
      const successText = nextEnabled
        ? `Đã mở khóa tài khoản ${targetUser.username}.`
        : `Đã khóa tài khoản ${targetUser.username}.`;
      message.success(successText);
    } catch (err) {
      if (err?.status !== 403) {
        message.error(err?.message || 'Không cập nhật được trạng thái tài khoản.');
      }
      if (err?.status === 404) {
        reload();
      }
    } finally {
      isUpdatingEnabledRef.current = false;
      setUpdatingEnabledId(null);
    }
  }

  async function handleResetPassword(targetUser) {
    if (isResettingPasswordRef.current) {
      return;
    }
    isResettingPasswordRef.current = true;
    setResettingPasswordId(targetUser.id);

    try {
      await sendResetPasswordEmail(targetUser.id);
      message.success(`Đã gửi email đặt lại mật khẩu cho ${targetUser.username}.`);
    } catch (err) {
      if (err?.status !== 403) {
        message.error(err?.message || 'Không gửi được email đặt lại mật khẩu.');
      }
    } finally {
      isResettingPasswordRef.current = false;
      setResettingPasswordId(null);
    }
  }

  const columns = [
    {
      title: 'Tên đăng nhập',
      dataIndex: 'username',
      key: 'username',
      render: (username) => (
        <span className="table-wrap-text table-wrap-text--narrow">{username}</span>
      ),
    },
    {
      title: 'Họ tên',
      key: 'fullName',
      render: (_value, user) => (
        <span className="table-wrap-text table-wrap-text--narrow">{formatFullName(user)}</span>
      ),
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      render: (email) => <span className="table-wrap-text table-wrap-text--narrow">{email}</span>,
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
      render: (isEnabled, user) => {
        const isCurrentUser = Boolean(account?.id) && user.id === account.id;
        const isUpdating = updatingEnabledId === user.id;
        const statusLabel = isEnabled ? 'Đang hoạt động' : 'Đã khóa';

        if (isCurrentUser) {
          return (
            <Space direction="vertical" size={2}>
              <Space size="small">
                <Switch
                  checked={Boolean(isEnabled)}
                  disabled
                  aria-label={`Trạng thái hoạt động của ${user.username}`}
                />
                <span className="users-nowrap">{statusLabel}</span>
              </Space>
              <Typography.Text type="secondary">
                Không thể tự khóa tài khoản của chính mình
              </Typography.Text>
            </Space>
          );
        }

        const popconfirmTitle = isEnabled
          ? `Khóa tài khoản ${user.username}?`
          : `Mở khóa tài khoản ${user.username}?`;
        const popconfirmDescription = isEnabled
          ? 'Người dùng sẽ bị đăng xuất khỏi các phiên hiện tại và không thể đăng nhập.'
          : 'Tài khoản sẽ có thể đăng nhập trở lại.';
        const switchLabel = isEnabled
          ? `Khóa tài khoản ${user.username}`
          : `Mở khóa tài khoản ${user.username}`;

        return (
          <Space size="small">
            <Popconfirm
              title={popconfirmTitle}
              description={popconfirmDescription}
              okText={isEnabled ? 'Khóa' : 'Mở khóa'}
              cancelText="Hủy"
              okButtonProps={isEnabled ? { danger: true } : undefined}
              onConfirm={() => handleToggleEnabled(user, !isEnabled)}
            >
              <Switch
                checked={Boolean(isEnabled)}
                loading={isUpdating}
                disabled={isUpdating}
                aria-label={switchLabel}
              />
            </Popconfirm>
            <span className="users-nowrap">{statusLabel}</span>
          </Space>
        );
      },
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
      render: (_value, user) => {
        const isResetting = resettingPasswordId === user.id;
        return (
          <Space size="small" wrap>
            <Button
              size="small"
              aria-label={`Sửa người dùng ${user.username}`}
              onClick={() => setModalState({ open: true, user })}
            >
              Sửa
            </Button>
            <Button
              size="small"
              aria-label={`Đổi vai trò người dùng ${user.username}`}
              onClick={() => setRolesModalUser(user)}
            >
              Đổi vai trò
            </Button>
            <Popconfirm
              title={`Gửi email đặt lại mật khẩu cho ${user.username}?`}
              description={`Hệ thống sẽ gửi liên kết đặt lại mật khẩu tới ${user.email}.`}
              okText="Gửi email"
              cancelText="Hủy"
              onConfirm={() => handleResetPassword(user)}
            >
              <Button
                size="small"
                loading={isResetting}
                disabled={isResetting}
                aria-label={`Đặt lại mật khẩu cho ${user.username}`}
              >
                Đặt lại mật khẩu
              </Button>
            </Popconfirm>
          </Space>
        );
      },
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
        size="middle"
        columns={columns}
        dataSource={items}
        loading={isLoading}
        onChange={handleTableChange}
        scroll={{ x: true }}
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

      {rolesModalUser ? (
        <UserRolesModal
          user={rolesModalUser}
          roleOptions={roleOptions}
          isRolesLoading={isRolesLoading}
          onSubmit={handleRolesSubmit}
          onCancel={() => setRolesModalUser(null)}
        />
      ) : null}
    </section>
  );
}
