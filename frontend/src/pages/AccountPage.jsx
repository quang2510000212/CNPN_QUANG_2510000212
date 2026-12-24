import { Tabs, Typography } from 'antd';
import { ApiErrorState } from '../components/ApiErrorState';
import { LoadingState } from '../components/LoadingState';
import { ProfileTabContent } from '../components/account/ProfileTabContent';
import { useMyProfile } from '../hooks/useMyProfile';

export function AccountPage() {
  const { account, isLoading, error, reload, isSaving, saveProfile } = useMyProfile();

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
            children: (
              <ProfileTabContent account={account} isSaving={isSaving} onSave={saveProfile} />
            ),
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
