import { useCallback, useState } from 'react';
import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  Grid,
  Pagination,
  Popconfirm,
  Spin,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  DEFAULT_MY_RESERVATIONS_PAGE_SIZE,
  useMyReservations,
} from '../../hooks/useMyReservations';
import { formatDateVn } from '../../utils/accountFormatters';
import { RESERVATION_STATUS_META } from '../../utils/loanLabels';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';
import { formatIsoDateVn } from './myBooksHelpers';
import './MyBooks.css';

const ISO_DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function formatReservationDateVn(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return '';
  }
  const trimmed = value.trim();
  if (ISO_DATE_ONLY_PATTERN.test(trimmed)) {
    return formatDateVn(trimmed);
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed;
  }
  return formatIsoDateVn(trimmed);
}

function formatQueuePosition(reservation) {
  if (reservation.status !== 'WAITING') {
    return '—';
  }
  return reservation.queuePosition ?? '—';
}

function canCancelReservation(status) {
  return status === 'WAITING' || status === 'READY';
}

function buildCancelAriaLabel(reservation) {
  const title = reservation.book?.title;
  return title ? `Hủy đặt trước ${title}` : 'Hủy đặt trước';
}

function renderReservationStatus(reservation) {
  const statusMeta = RESERVATION_STATUS_META[reservation.status];
  const holdUntilDate =
    reservation.status === 'READY' ? formatReservationDateVn(reservation.holdUntil) : '';

  return (
    <div className="my-books-reservation-status">
      <div>
        {statusMeta ? (
          <Tag color={statusMeta.color}>{statusMeta.label}</Tag>
        ) : (
          <span>{reservation.status || '—'}</span>
        )}
      </div>
      {holdUntilDate ? (
        <Typography.Text type="secondary" className="my-books-reservation-hold">
          {`Nhận trước hết ngày ${holdUntilDate}`}
        </Typography.Text>
      ) : null}
    </div>
  );
}

export function MyReservationsTab() {
  const [page, setPage] = useState(0);
  const { message } = AntdApp.useApp();
  const screens = Grid.useBreakpoint();
  const hasBreakpointInfo = Object.keys(screens).length > 0;
  const isDesktop = hasBreakpointInfo ? Boolean(screens.lg) : true;

  const {
    items,
    size,
    totalItems,
    hasLoaded,
    isLoading,
    error,
    reload,
    cancellingId,
    cancelError,
    clearCancelError,
    cancelReservation,
  } = useMyReservations({
    page,
    size: DEFAULT_MY_RESERVATIONS_PAGE_SIZE,
    onPageChange: setPage,
  });

  const handleCancel = useCallback(
    (reservation) =>
      cancelReservation(reservation.id, {
        onSuccess: () => {
          message.success('Đã hủy đặt trước');
        },
      }),
    [cancelReservation, message],
  );

  const isCancelBusy = cancellingId !== null || isLoading;

  const cancelErrorAlert = cancelError ? (
    <Alert
      className="my-books-renew-error"
      type="error"
      showIcon
      closable
      message={cancelError.message}
      description={
        cancelError.details.length > 0 ? (
          <ul className="my-books-renew-error-list">
            {cancelError.details.map((detail, index) => (
              <li key={`${index}-${detail}`}>{detail}</li>
            ))}
          </ul>
        ) : null
      }
      onClose={clearCancelError}
    />
  ) : null;

  function renderCancelAction(reservation, layout) {
    if (!canCancelReservation(reservation.status)) {
      return null;
    }

    const bookTitle = reservation.book?.title;
    const isCardLayout = layout === 'card';
    const buttonSize = isCardLayout ? 'middle' : 'small';
    const actionClassName = isCardLayout
      ? 'my-books-reservation-action my-books-reservation-action--card'
      : 'my-books-reservation-action';

    return (
      <div className={actionClassName}>
        <Popconfirm
          title={bookTitle ? `Hủy đặt trước sách "${bookTitle}"?` : 'Xác nhận hủy đặt trước?'}
          description="Bạn sẽ mất vị trí trong hàng đợi nếu hủy đặt trước này."
          okText="Xác nhận"
          cancelText="Không"
          okButtonProps={{ danger: true }}
          disabled={isCancelBusy}
          onConfirm={() => {
            void handleCancel(reservation);
          }}
        >
          <Button
            danger
            size={buttonSize}
            loading={cancellingId === reservation.id}
            disabled={isCancelBusy}
            aria-label={buildCancelAriaLabel(reservation)}
            block={isCardLayout}
          >
            Hủy
          </Button>
        </Popconfirm>
      </div>
    );
  }

  if (error) {
    return (
      <ApiErrorState error={error} title="Không tải được danh sách đặt trước" onRetry={reload} />
    );
  }

  if (isLoading && (!hasLoaded || items.length === 0)) {
    return <LoadingState label="Đang tải danh sách đặt trước" />;
  }

  if (!isLoading && items.length === 0) {
    return (
      <>
        {cancelErrorAlert}
        <EmptyState description="Bạn chưa đặt trước cuốn sách nào" />
      </>
    );
  }

  const columns = [
    {
      title: 'Sách',
      key: 'book',
      render: (_, reservation) => (
        <Typography.Text strong className="my-books-table-title">
          {reservation.book?.title || '—'}
        </Typography.Text>
      ),
    },
    {
      title: <span className="my-books-table-heading">Vị trí hàng đợi</span>,
      dataIndex: 'queuePosition',
      key: 'queuePosition',
      align: 'right',
      render: (_, reservation) => formatQueuePosition(reservation),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (_, reservation) => renderReservationStatus(reservation),
    },
    {
      title: 'Ngày đặt',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (createdAt) => (
        <span className="my-books-nowrap">{formatReservationDateVn(createdAt) || '—'}</span>
      ),
    },
    {
      title: <span className="my-books-table-heading">Thao tác</span>,
      key: 'actions',
      render: (_, reservation) => renderCancelAction(reservation, 'table'),
    },
  ];

  if (isDesktop) {
    return (
      <>
        {cancelErrorAlert}
        <Table
          rowKey="id"
          columns={columns}
          dataSource={items}
          loading={isLoading}
          scroll={{ x: true }}
          pagination={{
            current: page + 1,
            pageSize: size,
            total: totalItems,
            showSizeChanger: false,
            showTotal: (total) => `Tổng ${total} lượt đặt trước`,
            onChange: (nextCurrent) => setPage(Math.max(0, nextCurrent - 1)),
          }}
        />
      </>
    );
  }

  return (
    <>
      {cancelErrorAlert}
      <Spin spinning={isLoading}>
        <div className="my-books-card-list">
          {items.map((reservation) => (
            <Card key={reservation.id} size="small" className="my-books-card">
              <div className="my-books-card-top">
                <div className="my-books-card-heading">
                  <Typography.Text strong className="my-books-card-title">
                    {reservation.book?.title || '—'}
                  </Typography.Text>
                  {renderReservationStatus(reservation)}
                </div>
              </div>
              <div className="my-books-card-meta">
                <div className="my-books-card-field">
                  <span className="my-books-card-label">Vị trí hàng đợi</span>
                  <span className="my-books-card-value">{formatQueuePosition(reservation)}</span>
                </div>
                <div className="my-books-card-field">
                  <span className="my-books-card-label">Ngày đặt</span>
                  <span className="my-books-card-value">
                    {formatReservationDateVn(reservation.createdAt) || '—'}
                  </span>
                </div>
              </div>
              {renderCancelAction(reservation, 'card')}
            </Card>
          ))}
        </div>
        {totalItems > size ? (
          <div className="my-books-pagination">
            <Pagination
              current={page + 1}
              pageSize={size}
              total={totalItems}
              showSizeChanger={false}
              size="small"
              onChange={(nextCurrent) => setPage(Math.max(0, nextCurrent - 1))}
            />
          </div>
        ) : null}
      </Spin>
    </>
  );
}
