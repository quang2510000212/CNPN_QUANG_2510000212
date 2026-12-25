import { Link } from 'react-router-dom';
import { Button, Tag, Typography } from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { usePermission } from '../../auth/authContext';
import {
  formatNotificationTime,
  getNotificationTypeMeta,
} from '../../utils/notificationFormatters';
import './Notifications.css';

const NOTIFICATION_TYPE_ICONS = {
  dueSoon: <ClockCircleOutlined aria-hidden="true" />,
  overdue: <ExclamationCircleOutlined aria-hidden="true" />,
  reservationReady: <CheckCircleOutlined aria-hidden="true" />,
  system: <InfoCircleOutlined aria-hidden="true" />,
};

/** Hiển thị một thông báo dùng chung cho khung chuông và tab Thông báo (FR-40, FR-41, SCR-05). */
export function NotificationItem({
  notification,
  isMarking = false,
  isDisabled = false,
  onMarkRead,
  onNavigate,
  compact = false,
}) {
  const canViewOwnLoans = usePermission('LOAN_VIEW_OWN');
  const isRead = Boolean(notification?.read);
  const title = notification?.title || '—';
  const content = notification?.content || '—';
  const formattedTime = formatNotificationTime(notification?.createdAt);

  const typeMeta = getNotificationTypeMeta(notification?.type);
  const typeIcon = NOTIFICATION_TYPE_ICONS[typeMeta.iconKey] || NOTIFICATION_TYPE_ICONS.system;
  const isLoanNotification = Boolean(typeMeta.targetPath);
  const hasTargetLink = isLoanNotification && canViewOwnLoans;
  const canClickToRead = isLoanNotification && !hasTargetLink && !isRead;

  const itemClassName = [
    'notification-item',
    isRead ? 'notification-item--read' : 'notification-item--unread',
    compact ? 'notification-item--compact' : '',
  ]
    .filter(Boolean)
    .join(' ');

  function handleMarkReadClick() {
    if (!isRead && !isDisabled && !isMarking) {
      void onMarkRead?.(notification.id);
    }
  }

  function handleLinkClick() {
    handleMarkReadClick();
    onNavigate?.();
  }

  const bodyContent = (
    <>
      <Typography.Text strong={!isRead} className="notification-item-title">
        {title}
      </Typography.Text>
      <span className="notification-item-content">{content}</span>
    </>
  );

  return (
    <li className={itemClassName}>
      <div className="notification-item-header">
        <Tag color={typeMeta.color} icon={typeIcon} className="notification-item-type">
          {typeMeta.label}
        </Tag>
        <Tag color={isRead ? 'default' : 'blue'} className="notification-item-status">
          {isRead ? 'Đã đọc' : 'Chưa đọc'}
        </Tag>
      </div>

      {hasTargetLink ? (
        <Link to={typeMeta.targetPath} className="notification-item-link" onClick={handleLinkClick}>
          {bodyContent}
        </Link>
      ) : canClickToRead ? (
        <button
          type="button"
          className="notification-item-trigger"
          disabled={isDisabled || isMarking}
          onClick={handleMarkReadClick}
        >
          {bodyContent}
        </button>
      ) : (
        <div className="notification-item-body">{bodyContent}</div>
      )}

      <div className="notification-item-footer">
        <Typography.Text type="secondary" className="notification-item-time">
          {formattedTime}
        </Typography.Text>

        {!isRead ? (
          <Button
            type="link"
            size="small"
            className="notification-item-read-btn"
            loading={isMarking}
            disabled={isDisabled || isMarking}
            aria-label={`Đánh dấu đã đọc: ${title}`}
            onClick={handleMarkReadClick}
          >
            Đánh dấu đã đọc
          </Button>
        ) : null}
      </div>
    </li>
  );
}
