import { Button, Tag, Typography } from 'antd';
import { formatNotificationTime } from '../../utils/notificationFormatters';
import './Notifications.css';

/** Hiển thị một thông báo dùng chung cho khung chuông và tab Thông báo (FR-40, SCR-05). */
export function NotificationItem({
  notification,
  isMarking = false,
  isDisabled = false,
  onMarkRead,
  compact = false,
}) {
  const isRead = Boolean(notification?.read);
  const title = notification?.title || '—';
  const content = notification?.content || '—';
  const formattedTime = formatNotificationTime(notification?.createdAt);

  const itemClassName = [
    'notification-item',
    isRead ? 'notification-item--read' : 'notification-item--unread',
    compact ? 'notification-item--compact' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <li className={itemClassName}>
      <div className="notification-item-header">
        <Typography.Text strong={!isRead} className="notification-item-title">
          {title}
        </Typography.Text>
        <Tag color={isRead ? 'default' : 'blue'} className="notification-item-status">
          {isRead ? 'Đã đọc' : 'Chưa đọc'}
        </Tag>
      </div>

      <div className="notification-item-content">{content}</div>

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
            onClick={() => onMarkRead?.(notification.id)}
          >
            Đánh dấu đã đọc
          </Button>
        ) : null}
      </div>
    </li>
  );
}
