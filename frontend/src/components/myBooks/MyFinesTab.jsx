import { useState } from 'react';
import { Card, Grid, Pagination, Spin, Table, Tag, Typography } from 'antd';
import { DEFAULT_MY_FINES_PAGE_SIZE, useMyFines } from '../../hooks/useMyFines';
import { formatCurrencyVn } from '../../utils/formatters';
import { FINE_STATUS_META, FINE_TYPE_LABELS } from '../../utils/loanLabels';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';
import { formatIsoDateVn } from './myBooksHelpers';
import './MyBooks.css';

export function MyFinesTab() {
  const [page, setPage] = useState(0);
  const screens = Grid.useBreakpoint();
  const hasBreakpointInfo = Object.keys(screens).length > 0;
  const isDesktop = hasBreakpointInfo ? Boolean(screens.lg) : true;

  const { items, size, totalItems, totalUnpaid, hasLoaded, isLoading, error, reload } = useMyFines({
    page,
    size: DEFAULT_MY_FINES_PAGE_SIZE,
  });

  if (error) {
    return (
      <ApiErrorState error={error} title="Không tải được danh sách khoản phạt" onRetry={reload} />
    );
  }

  if (isLoading && !hasLoaded) {
    return <LoadingState label="Đang tải danh sách khoản phạt" />;
  }

  const columns = [
    {
      title: 'Lý do',
      dataIndex: 'type',
      key: 'type',
      render: (type) => FINE_TYPE_LABELS[type] || type || '—',
    },
    {
      title: 'Sách',
      key: 'book',
      render: (_, fine) => (
        <Typography.Text strong className="my-books-table-title">
          {fine.book?.title || '—'}
        </Typography.Text>
      ),
    },
    {
      title: 'Số tiền',
      dataIndex: 'amount',
      key: 'amount',
      align: 'right',
      render: (amount) => <span className="my-books-nowrap">{formatCurrencyVn(amount ?? 0)}</span>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const statusMeta = FINE_STATUS_META[status];
        if (!statusMeta) {
          return status || '—';
        }
        return <Tag color={statusMeta.color}>{statusMeta.label}</Tag>;
      },
    },
    {
      title: 'Ngày phát sinh',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (createdAt) => (
        <span className="my-books-nowrap">{createdAt ? formatIsoDateVn(createdAt) : '—'}</span>
      ),
    },
  ];

  let listContent;
  if (isLoading && items.length === 0) {
    listContent = <LoadingState label="Đang tải danh sách khoản phạt" />;
  } else if (!isLoading && items.length === 0) {
    listContent = <EmptyState description="Bạn không có khoản phạt nào" />;
  } else if (isDesktop) {
    listContent = (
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
          showTotal: (total) => `Tổng ${total} khoản phạt`,
          onChange: (nextCurrent) => setPage(Math.max(0, nextCurrent - 1)),
        }}
      />
    );
  } else {
    listContent = (
      <Spin spinning={isLoading}>
        <div className="my-books-card-list">
          {items.map((fine) => {
            const statusMeta = FINE_STATUS_META[fine.status];
            return (
              <Card key={fine.id} size="small" className="my-books-card">
                <div className="my-books-card-top">
                  <div className="my-books-card-heading">
                    <Typography.Text strong className="my-books-card-title">
                      {fine.book?.title || '—'}
                    </Typography.Text>
                    <div>
                      {statusMeta ? (
                        <Tag color={statusMeta.color}>{statusMeta.label}</Tag>
                      ) : (
                        <span>{fine.status || '—'}</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="my-books-card-meta">
                  <div className="my-books-card-field">
                    <span className="my-books-card-label">Lý do</span>
                    <span className="my-books-card-value">
                      {FINE_TYPE_LABELS[fine.type] || fine.type || '—'}
                    </span>
                  </div>
                  <div className="my-books-card-field">
                    <span className="my-books-card-label">Số tiền</span>
                    <span className="my-books-card-value my-books-nowrap">
                      {formatCurrencyVn(fine.amount ?? 0)}
                    </span>
                  </div>
                  <div className="my-books-card-field">
                    <span className="my-books-card-label">Ngày phát sinh</span>
                    <span className="my-books-card-value">
                      {fine.createdAt ? formatIsoDateVn(fine.createdAt) : '—'}
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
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
    );
  }

  return (
    <>
      <Card size="small" className="my-books-fines-summary">
        <div className="my-books-fines-summary-row">
          <Typography.Text>Tổng tiền phạt chưa đóng</Typography.Text>
          <Typography.Text
            strong
            type={totalUnpaid > 0 ? 'danger' : undefined}
            className="my-books-fines-summary-amount my-books-nowrap"
          >
            {formatCurrencyVn(totalUnpaid)}
          </Typography.Text>
        </div>
      </Card>
      {listContent}
    </>
  );
}
