import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Popover, Spin, Typography } from 'antd';
import { BellOutlined } from '@ant-design/icons';
import { useAuth } from '../../auth/authContext';
import { useNotifications } from '../../context/notificationsContext';
import {
  getNotificationBellAriaLabel,
  toDisplayNotificationApiError,
} from '../../utils/notificationFormatters';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';
import { NotificationItem } from './NotificationItem';
import './Notifications.css';

const LOAD_ERROR_FALLBACK = 'Không tải được thông báo.';
// Bật shiftX để Popover bottomRight trượt vào trong viewport trên màn hình hẹp.
const POPOVER_AUTO_ADJUST_OVERFLOW = { shiftX: true, adjustY: true };

/** Chuông thông báo ở header kèm khung 10 thông báo mới nhất (FR-40, SCR-05). */
export function NotificationBell() {
  const { isAuthenticated } = useAuth();
  const {
    unreadCount,
    popoverList,
    markingIds,
    isMarkingAll,
    sessionVersion,
    loadUnreadCount,
    loadPopoverNotifications,
    setPopoverOpen,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

  const [isOpen, setIsOpen] = useState(false);

  const handleOpenChange = useCallback(
    (nextOpen) => {
      setIsOpen(nextOpen);
      setPopoverOpen(nextOpen);
      if (nextOpen) {
        loadUnreadCount({ allowDuringMutation: true });
        loadPopoverNotifications();
      }
    },
    [loadPopoverNotifications, loadUnreadCount, setPopoverOpen],
  );

  useEffect(() => {
    setIsOpen(false);
    setPopoverOpen(false);
  }, [sessionVersion, setPopoverOpen]);

  useEffect(() => {
    return () => {
      setPopoverOpen(false);
    };
  }, [setPopoverOpen]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        handleOpenChange(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleOpenChange]);

  if (!isAuthenticated) {
    return null;
  }

  const bellAriaLabel = getNotificationBellAriaLabel(unreadCount);
  const hasUnread = unreadCount > 0 || popoverList.items.some((item) => !item.read);

  let listContent;
  if (popoverList.error) {
    listContent = (
      <ApiErrorState
        error={toDisplayNotificationApiError(popoverList.error, LOAD_ERROR_FALLBACK)}
        title="Không tải được thông báo"
        onRetry={() => loadPopoverNotifications()}
      />
    );
  } else if (popoverList.isLoading && (!popoverList.hasLoaded || popoverList.items.length === 0)) {
    listContent = <LoadingState rows={3} label="Đang tải thông báo" />;
  } else if (!popoverList.isLoading && popoverList.items.length === 0) {
    listContent = <EmptyState description="Chưa có thông báo" />;
  } else {
    listContent = (
      <Spin spinning={popoverList.isLoading}>
        <ul className="notification-list" aria-label="Danh sách thông báo mới nhất">
          {popoverList.items.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              compact
              isMarking={markingIds.has(notification.id)}
              isDisabled={isMarkingAll}
              onMarkRead={markAsRead}
              onNavigate={() => handleOpenChange(false)}
            />
          ))}
        </ul>
      </Spin>
    );
  }

  const popoverContent = (
    <div className="notification-popover-content" role="dialog" aria-label="Khung thông báo">
      <div className="notification-popover-header">
        <Typography.Text strong>Thông báo</Typography.Text>
        <Button
          type="link"
          size="small"
          className="notification-mark-all-btn"
          loading={isMarkingAll}
          disabled={isMarkingAll || !hasUnread}
          onClick={() => {
            void markAllAsRead();
          }}
        >
          Đánh dấu tất cả đã đọc
        </Button>
      </div>

      <div className="notification-popover-body">{listContent}</div>

      <div className="notification-popover-footer">
        <Link
          to="/tai-khoan?tab=thong-bao"
          className="notification-view-all-link"
          onClick={() => handleOpenChange(false)}
        >
          Xem tất cả
        </Link>
      </div>
    </div>
  );

  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      autoAdjustOverflow={POPOVER_AUTO_ADJUST_OVERFLOW}
      open={isOpen}
      onOpenChange={handleOpenChange}
      overlayClassName="notification-popover"
      destroyTooltipOnHide
      content={popoverContent}
    >
      <Button
        type="text"
        className="notification-bell-button"
        aria-label={bellAriaLabel}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        icon={
          <Badge count={unreadCount} overflowCount={99} size="small" offset={[4, -2]}>
            <BellOutlined />
          </Badge>
        }
      />
    </Popover>
  );
}
