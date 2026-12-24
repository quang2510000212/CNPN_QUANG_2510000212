import { useState } from 'react';
import { Card, Grid, Pagination, Spin, Table, Tag, Typography } from 'antd';
import { DEFAULT_MY_BOOKS_PAGE_SIZE, useMyLoanItems } from '../../hooks/useMyLoanItems';
import { formatDateVn } from '../../utils/accountFormatters';
import { ApiErrorState } from '../ApiErrorState';
import { BookCover } from '../BookCover';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';
import { getLoanItemStatusMeta } from './myBooksHelpers';
import './MyBooks.css';

export function OpenLoansTab() {
  const [page, setPage] = useState(0);
  const screens = Grid.useBreakpoint();
  const hasBreakpointInfo = Object.keys(screens).length > 0;
  const isDesktop = hasBreakpointInfo ? Boolean(screens.lg) : true;

  const { items, size, totalItems, hasLoaded, isLoading, error, reload } = useMyLoanItems({
    status: 'OPEN',
    page,
    size: DEFAULT_MY_BOOKS_PAGE_SIZE,
  });

  if (error) {
    return (
      <ApiErrorState
        error={error}
        title="Không tải được danh sách sách đang mượn"
        onRetry={reload}
      />
    );
  }

  if (isLoading && (!hasLoaded || items.length === 0)) {
    return <LoadingState label="Đang tải danh sách sách đang mượn" />;
  }

  if (!isLoading && items.length === 0) {
    return <EmptyState description="Bạn chưa mượn cuốn sách nào" />;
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
      render: (_, item) => <Typography.Text strong>{item.book?.title || '—'}</Typography.Text>,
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
      title: 'Hạn trả',
      dataIndex: 'dueDate',
      key: 'dueDate',
      render: (dueDate) => (
        <span className="my-books-nowrap">{dueDate ? formatDateVn(dueDate) : '—'}</span>
      ),
    },
    {
      title: 'Tình trạng',
      dataIndex: 'daysRemaining',
      key: 'daysRemaining',
      render: (daysRemaining) => {
        const statusMeta = getLoanItemStatusMeta(daysRemaining);
        return <Tag color={statusMeta.color}>{statusMeta.label}</Tag>;
      },
    },
    {
      title: 'Số lần gia hạn',
      dataIndex: 'renewalCount',
      key: 'renewalCount',
      align: 'right',
      render: (renewalCount) => renewalCount ?? 0,
    },
  ];

  if (isDesktop) {
    return (
      <Table
        rowKey="id"
        columns={columns}
        dataSource={items}
        loading={isLoading}
        scroll={{ x: 'max-content' }}
        pagination={{
          current: page + 1,
          pageSize: size,
          total: totalItems,
          showSizeChanger: false,
          showTotal: (total) => `Tổng ${total} cuốn đang mượn`,
          onChange: (nextCurrent) => setPage(Math.max(0, nextCurrent - 1)),
        }}
      />
    );
  }

  return (
    <Spin spinning={isLoading}>
      <div className="my-books-card-list">
        {items.map((item) => {
          const statusMeta = getLoanItemStatusMeta(item.daysRemaining);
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
                  <div>
                    <Tag color={statusMeta.color}>{statusMeta.label}</Tag>
                  </div>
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
                  <span className="my-books-card-label">Hạn trả</span>
                  <span className="my-books-card-value">
                    {item.dueDate ? formatDateVn(item.dueDate) : '—'}
                  </span>
                </div>
                <div className="my-books-card-field">
                  <span className="my-books-card-label">Số lần gia hạn</span>
                  <span className="my-books-card-value">{item.renewalCount ?? 0}</span>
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
