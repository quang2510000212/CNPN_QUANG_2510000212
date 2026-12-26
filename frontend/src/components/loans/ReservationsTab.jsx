import { useState } from 'react';
import { Button, Select, Space, Table, Tag, Typography } from 'antd';
import { DEFAULT_RESERVATIONS_PAGE_SIZE, useReservations } from '../../hooks/useReservations';
import { formatDateVn } from '../../utils/accountFormatters';
import { formatDateTimeVn } from '../../utils/formatters';
import { RESERVATION_STATUS_META, toLabelOptions } from '../../utils/loanLabels';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';

const RESERVATION_STATUS_OPTIONS = toLabelOptions(RESERVATION_STATUS_META);
const ISO_DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const INITIAL_QUERY = {
  status: null,
  page: 0,
  size: DEFAULT_RESERVATIONS_PAGE_SIZE,
};

function formatHoldUntil(holdUntil) {
  if (!holdUntil) {
    return '';
  }
  if (typeof holdUntil === 'string' && ISO_DATE_ONLY_PATTERN.test(holdUntil.trim())) {
    return formatDateVn(holdUntil);
  }
  const parsed = new Date(holdUntil);
  if (Number.isNaN(parsed.getTime())) {
    return String(holdUntil);
  }
  return formatDateTimeVn(holdUntil);
}

const COLUMNS = [
  {
    title: 'Sách',
    key: 'book',
    render: (_value, reservation) => (
      <span className="table-wrap-text">{reservation.book?.title || '—'}</span>
    ),
  },
  {
    title: 'Độc giả',
    dataIndex: 'reader',
    key: 'reader',
    render: (reader) => {
      if (!reader) {
        return '—';
      }
      return (
        <div className="loans-reader-cell">
          <span className="table-wrap-text">{reader.fullName || '—'}</span>
          {reader.cardNumber ? (
            <Typography.Text type="secondary" className="loans-reader-card">
              {reader.cardNumber}
            </Typography.Text>
          ) : null}
        </div>
      );
    },
  },
  {
    title: <span className="table-nowrap">Vị trí hàng đợi</span>,
    dataIndex: 'queuePosition',
    key: 'queuePosition',
    align: 'right',
    render: (queuePosition, reservation) => {
      if (reservation.status !== 'WAITING') {
        return '—';
      }
      return queuePosition ?? '—';
    },
  },
  {
    title: 'Trạng thái',
    dataIndex: 'status',
    key: 'status',
    render: (status, reservation) => {
      const meta = RESERVATION_STATUS_META[status];
      const holdUntilText = status === 'READY' ? formatHoldUntil(reservation.holdUntil) : '';
      return (
        <Space size="small" wrap>
          <Tag color={meta?.color || 'default'}>{meta?.label || status || '—'}</Tag>
          {holdUntilText ? (
            <Typography.Text type="secondary" className="loans-nowrap">
              {`Giữ đến ${holdUntilText}`}
            </Typography.Text>
          ) : null}
        </Space>
      );
    },
  },
  {
    title: 'Ngày đặt',
    dataIndex: 'createdAt',
    key: 'createdAt',
    render: (createdAt) => (
      <span className="loans-nowrap">{createdAt ? formatDateTimeVn(createdAt) : '—'}</span>
    ),
  },
];

export function ReservationsTab() {
  const [query, setQuery] = useState(INITIAL_QUERY);

  const { items, totalItems, hasLoaded, isLoading, error, reload } = useReservations(query);

  function handleStatusChange(value) {
    setQuery((prev) => ({
      ...prev,
      status: value ?? null,
      page: 0,
    }));
  }

  function handleResetFilters() {
    setQuery(INITIAL_QUERY);
  }

  function handleTableChange(pagination) {
    const nextPage = Math.max(0, (pagination.current || 1) - 1);
    setQuery((prev) => ({
      ...prev,
      page: nextPage,
    }));
  }

  if (error?.status === 403) {
    return <ApiErrorState error={error} />;
  }

  let tableContent;
  if (error) {
    tableContent = (
      <ApiErrorState error={error} title="Không tải được danh sách" onRetry={reload} />
    );
  } else if (isLoading && !hasLoaded) {
    tableContent = <LoadingState label="Đang tải danh sách đặt trước" />;
  } else if (!isLoading && items.length === 0) {
    tableContent = <EmptyState description="Không có lượt đặt trước nào" />;
  } else {
    tableContent = (
      <Table
        rowKey="id"
        columns={COLUMNS}
        dataSource={items}
        loading={isLoading}
        onChange={handleTableChange}
        scroll={{ x: true }}
        pagination={{
          current: query.page + 1,
          pageSize: query.size,
          total: totalItems,
          showSizeChanger: false,
          showTotal: (total) => `Tổng ${total} lượt đặt trước`,
        }}
      />
    );
  }

  return (
    <div>
      <div className="loans-filter-form" role="search">
        <Select
          className="loans-filter-select"
          aria-label="Trạng thái đặt trước"
          allowClear
          placeholder="Trạng thái"
          options={RESERVATION_STATUS_OPTIONS}
          value={query.status}
          onChange={handleStatusChange}
        />
        <Button onClick={handleResetFilters} disabled={!query.status}>
          Xóa bộ lọc
        </Button>
      </div>

      {tableContent}
    </div>
  );
}
