import { useSearchParams } from 'react-router-dom';
import { Tabs, Typography } from 'antd';
import { ApiErrorState } from '../components/ApiErrorState';
import { LoadingState } from '../components/LoadingState';
import { ProfileTabContent } from '../components/account/ProfileTabContent';
import { NotificationsTab } from '../components/notifications/NotificationsTab';
import { useMyProfile } from '../hooks/useMyProfile';

const PROFILE_TAB_KEY = 'ho-so';
const NOTIFICATIONS_TAB_KEY = 'thong-bao';

export function AccountPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { account, isLoading, error, reload, isSaving, saveProfile } = useMyProfile();

  const activeTab =
    searchParams.get('tab') === NOTIFICATIONS_TAB_KEY ? NOTIFICATIONS_TAB_KEY : PROFILE_TAB_KEY;

  function handleTabChange(nextKey) {
    const nextParams = new URLSearchParams(searchParams);
    if (nextKey === NOTIFICATIONS_TAB_KEY) {
      nextParams.set('tab', NOTIFICATIONS_TAB_KEY);
    } else {
      nextParams.delete('tab');
    }
    setSearchParams(nextParams);
  }

  let profileTabContent;
  if (isLoading && !account) {
    profileTabContent = <LoadingState label="Đang tải thông tin tài khoản" />;
  } else if (error && !account) {
    profileTabContent = (
      <ApiErrorState error={error} title="Không thể tải thông tin tài khoản" onRetry={reload} />
    );
  } else if (!account) {
    profileTabContent = <LoadingState label="Đang tải thông tin tài khoản" />;
  } else {
    profileTabContent = (
      <ProfileTabContent account={account} isSaving={isSaving} onSave={saveProfile} />
    );
  }

  return (
    <section aria-labelledby="account-page-title">
      <Typography.Title level={2} id="account-page-title">
        Tài khoản và thông báo
      </Typography.Title>
      <Tabs
        activeKey={activeTab}
        onChange={handleTabChange}
        items={[
          {
            key: PROFILE_TAB_KEY,
            label: 'Hồ sơ',
            children: profileTabContent,
          },
          {
            key: NOTIFICATIONS_TAB_KEY,
            label: 'Thông báo',
            children: <NotificationsTab />,
          },
        ]}
      />
    </section>
  );
}
