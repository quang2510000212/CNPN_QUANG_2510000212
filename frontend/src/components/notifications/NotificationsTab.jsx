import { useEffect, useState } from 'react';
import { Button, Pagination, Spin, Typography } from 'antd';
import { useAuth } from '../../auth/authContext';
import { useNotifications } from '../../context/notificationsContext';
import { NOTIFICATIONS_PAGE_SIZE } from '../../hooks/useNotificationsStore';
import { toDisplayNotificationApiError } from '../../utils/notificationFormatters';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';
import { NotificationItem } from './NotificationItem';
import './Notifications.css';

const LOAD_ERROR_FALLBACK = 'Không tải được danh sách thông báo.';

/** Tab Thông báo trên trang Tài khoản, phân trang 10 dòng phía server (FR-40, SCR-05). */
export function NotificationsTab() {
  const { isAuthenticated } = useAuth();
  const {
    unreadCount,
    tabList,
    markingIds,
    isMarkingAll,
    sessionVersion,
    loadTabNotifications,
    cancelTabLoad,
    setTabMounted,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

  const [pageState, setPageState] = useState(() => ({
    sessionVersion,
    page: 0,
  }));

  const page = pageState.sessionVersion === sessionVersion ? pageState.page : 0;

  useEffect(() => {
    setTabMounted(true);
    return () => {
      setTabMounted(false);
    };
  }, [setTabMounted]);

  useEffect(() => {
    if (!isAuthenticated) {
      return undefined;
    }
    loadTabNotifications(page);
    return () => {
      cancelTabLoad();
    };
  }, [isAuthenticated, page, sessionVersion, loadTabNotifications, cancelTabLoad]);

  if (tabList.error?.status === 403) {
    return <ApiErrorState error={tabList.error} />;
  }

  const hasUnread = unreadCount > 0 || tabList.items.some((item) => !item.read);

  let bodyContent;
  if (tabList.error) {
    bodyContent = (
      <ApiErrorState
        error={toDisplayNotificationApiError(tabList.error, LOAD_ERROR_FALLBACK)}
        title="Không tải được danh sách thông báo"
        onRetry={() => loadTabNotifications(page)}
      />
    );
  } else if (tabList.isLoading && (!tabList.hasLoaded || tabList.items.length === 0)) {
    bodyContent = <LoadingState label="Đang tải danh sách thông báo" />;
  } else if (!tabList.isLoading && tabList.items.length === 0) {
    bodyContent = <EmptyState description="Chưa có thông báo" />;
  } else {
    bodyContent = (
      <Spin spinning={tabList.isLoading}>
        <ul className="notification-list" aria-label="Danh sách thông báo">
          {tabList.items.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              isMarking={markingIds.has(notification.id)}
              isDisabled={isMarkingAll}
              onMarkRead={markAsRead}
            />
          ))}
        </ul>
        <div className="notification-tab-pagination">
          <Pagination
            current={page + 1}
            pageSize={NOTIFICATIONS_PAGE_SIZE}
            total={tabList.totalItems}
            showSizeChanger={false}
            showTotal={(total) => `Tổng ${total} thông báo`}
            onChange={(nextCurrent) =>
              setPageState({
                sessionVersion,
                page: Math.max(0, nextCurrent - 1),
              })
            }
          />
        </div>
      </Spin>
    );
  }

  return (
    <div>
      <div className="notification-tab-header">
        <Typography.Text type="secondary">
          {unreadCount > 0
            ? `Bạn có ${unreadCount} thông báo chưa đọc`
            : tabList.totalItems > 0
              ? 'Tất cả thông báo đã đọc'
              : 'Thông báo của bạn'}
        </Typography.Text>
        <Button
          loading={isMarkingAll}
          disabled={isMarkingAll || !hasUnread}
          onClick={() => {
            void markAllAsRead();
          }}
        >
          Đánh dấu tất cả đã đọc
        </Button>
      </div>
      {bodyContent}
    </div>
  );
}
