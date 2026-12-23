import { Alert, Descriptions, Space, Tabs, Tag, Typography } from 'antd';
import { useCurrentAccount } from '../auth/authContext';
import { ApiErrorState } from '../components/ApiErrorState';
import { LoadingState } from '../components/LoadingState';
import {
  formatDateVn,
  getReaderCardStatus,
  getReaderTypeLabel,
  getRoleLabel,
} from '../utils/accountFormatters';

const DESCRIPTIONS_COLUMN = { xs: 1, sm: 2, md: 2, lg: 2, xl: 2, xxl: 2 };
const NOWRAP_STYLE = { whiteSpace: 'nowrap' };

function ProfileTabContent({ account }) {
  const roles = Array.isArray(account.roles) ? account.roles : [];
  const reader = account.reader || null;
  const cardStatus = reader ? getReaderCardStatus(reader) : null;

  const accountItems = [
    {
      key: 'fullName',
      label: 'Họ tên',
      children: reader?.fullName || account.fullName || 'Chưa cập nhật',
    },
    {
      key: 'email',
      label: 'Email',
      children: account.email || reader?.email || 'Chưa cập nhật',
    },
    {
      key: 'roles',
      label: 'Vai trò',
      span: 2,
      children:
        roles.length > 0 ? (
          <Space size="small" wrap>
            {roles.map((role) => (
              <Tag key={role}>{getRoleLabel(role)}</Tag>
            ))}
          </Space>
        ) : (
          'Chưa có vai trò'
        ),
    },
  ];

  const readerItems = reader
    ? [
        {
          key: 'cardNumber',
          label: 'Mã thẻ',
          children: <span style={NOWRAP_STYLE}>{reader.cardNumber}</span>,
        },
        {
          key: 'type',
          label: 'Loại độc giả',
          children: getReaderTypeLabel(reader.type),
        },
        {
          key: 'phone',
          label: 'Số điện thoại',
          children: reader.phone || 'Chưa cập nhật',
        },
        {
          key: 'cardExpiryDate',
          label: 'Hạn thẻ',
          children: (
            <Space size="small" wrap>
              <span style={NOWRAP_STYLE}>{formatDateVn(reader.cardExpiryDate)}</span>
              {reader.status === 'LOCKED' && cardStatus.isExpired ? (
                <Tag color="warning">Hết hạn</Tag>
              ) : null}
            </Space>
          ),
        },
        {
          key: 'status',
          label: 'Trạng thái thẻ',
          children: <Tag color={cardStatus.color}>{cardStatus.label}</Tag>,
        },
      ]
    : [];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Descriptions
        bordered
        column={DESCRIPTIONS_COLUMN}
        title="Thông tin tài khoản"
        items={accountItems}
      />

      {reader ? (
        <Descriptions
          bordered
          column={DESCRIPTIONS_COLUMN}
          title="Hồ sơ độc giả"
          items={readerItems}
        />
      ) : account.readerIssue === 'EMAIL_IN_USE' ? (
        <Alert
          type="warning"
          showIcon
          message="Email này đã gắn với hồ sơ khác, vui lòng liên hệ thủ thư"
        />
      ) : (
        <Alert type="info" showIcon message="Tài khoản của bạn không có hồ sơ độc giả" />
      )}
    </Space>
  );
}

export function AccountPage() {
  const { account, isLoading, error, reload } = useCurrentAccount();

  let body;
  if (isLoading && !account) {
    body = <LoadingState label="Đang tải thông tin tài khoản" />;
  } else if (error && !account) {
    body = (
      <ApiErrorState error={error} title="Không thể tải thông tin tài khoản" onRetry={reload} />
    );
  } else if (!account) {
    body = <LoadingState label="Đang tải thông tin tài khoản" />;
  } else {
    body = (
      <Tabs
        activeKey="profile"
        items={[
          {
            key: 'profile',
            label: 'Hồ sơ',
            children: <ProfileTabContent account={account} />,
          },
        ]}
      />
    );
  }

  return (
    <section aria-labelledby="account-page-title">
      <Typography.Title level={2} id="account-page-title">
        Tài khoản và thông báo
      </Typography.Title>
      {body}
    </section>
  );
}
