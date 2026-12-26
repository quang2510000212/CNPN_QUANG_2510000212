import { useState } from 'react';
import { Card, Grid, Pagination, Spin, Table, Typography } from 'antd';
import { DEFAULT_MY_BOOKS_PAGE_SIZE, useMyLoanItems } from '../../hooks/useMyLoanItems';
import { formatDateVn } from '../../utils/accountFormatters';
import { ApiErrorState } from '../ApiErrorState';
import { BookCover } from '../BookCover';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';
import { formatIsoDateVn } from './myBooksHelpers';
import './MyBooks.css';

export function LoanHistoryTab() {
  const [page, setPage] = useState(0);
  const screens = Grid.useBreakpoint();
  const hasBreakpointInfo = Object.keys(screens).length > 0;
  const isDesktop = hasBreakpointInfo ? Boolean(screens.lg) : true;

  const { items, size, totalItems, hasLoaded, isLoading, error, reload } = useMyLoanItems({
    status: 'RETURNED',
    page,
    size: DEFAULT_MY_BOOKS_PAGE_SIZE,
  });

  if (error) {
    return <ApiErrorState error={error} title="Không tải được lịch sử mượn" onRetry={reload} />;
  }

  if (isLoading && (!hasLoaded || items.length === 0)) {
    return <LoadingState label="Đang tải lịch sử mượn" />;
  }

  if (!isLoading && items.length === 0) {
    return <EmptyState description="Chưa có lịch sử mượn" />;
  }

  const columns = [
    {
      title: 'Bìa',
      key: 'cover',
      width: 64,
      render: (_, item) => (
        <BookCover coverUrl={item.book?.coverUrl} title={item.book?.title || ''} width={44} />
      ),
    },
    {
      title: 'Tên sách',
      key: 'title',
      render: (_, item) => (
        <Typography.Text strong className="my-books-table-title">
          {item.book?.title || '—'}
        </Typography.Text>
      ),
    },
    {
      title: 'Mã bản sao',
      dataIndex: 'barcode',
      key: 'barcode',
      render: (barcode) => <span className="my-books-nowrap">{barcode || '—'}</span>,
    },
    {
      title: 'Ngày mượn',
      dataIndex: 'borrowedDate',
      key: 'borrowedDate',
      render: (borrowedDate) => (
        <span className="my-books-nowrap">{borrowedDate ? formatDateVn(borrowedDate) : '—'}</span>
      ),
    },
    {
      title: 'Ngày trả',
      dataIndex: 'returnedAt',
      key: 'returnedAt',
      render: (returnedAt) => (
        <span className="my-books-nowrap">{returnedAt ? formatIsoDateVn(returnedAt) : '—'}</span>
      ),
    },
    {
      title: 'Hạn trả',
      dataIndex: 'dueDate',
      key: 'dueDate',
      render: (dueDate) => (
        <span className="my-books-nowrap">{dueDate ? formatDateVn(dueDate) : '—'}</span>
      ),
    },
  ];

  if (isDesktop) {
    return (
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
          showTotal: (total) => `Tổng ${total} lượt mượn`,
          onChange: (nextCurrent) => setPage(Math.max(0, nextCurrent - 1)),
        }}
      />
    );
  }

  return (
    <Spin spinning={isLoading}>
      <div className="my-books-card-list">
        {items.map((item) => {
          const bookTitle = item.book?.title || '—';
          return (
            <Card key={item.id} size="small" className="my-books-card">
              <div className="my-books-card-top">
                <div className="my-books-card-cover">
                  <BookCover
                    coverUrl={item.book?.coverUrl}
                    title={item.book?.title || ''}
                    width={52}
                  />
                </div>
                <div className="my-books-card-heading">
                  <Typography.Text strong className="my-books-card-title">
                    {bookTitle}
                  </Typography.Text>
                  <Typography.Text type="secondary">
                    {`Mã bản sao: ${item.barcode || '—'}`}
                  </Typography.Text>
                </div>
              </div>
              <div className="my-books-card-meta">
                <div className="my-books-card-field">
                  <span className="my-books-card-label">Ngày mượn</span>
                  <span className="my-books-card-value">
                    {item.borrowedDate ? formatDateVn(item.borrowedDate) : '—'}
                  </span>
                </div>
                <div className="my-books-card-field">
                  <span className="my-books-card-label">Ngày trả</span>
                  <span className="my-books-card-value">
                    {item.returnedAt ? formatIsoDateVn(item.returnedAt) : '—'}
                  </span>
                </div>
                <div className="my-books-card-field">
                  <span className="my-books-card-label">Hạn trả</span>
                  <span className="my-books-card-value">
                    {item.dueDate ? formatDateVn(item.dueDate) : '—'}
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
