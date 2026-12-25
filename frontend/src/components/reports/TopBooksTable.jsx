import { Card, Table } from 'antd';
import { useTopBooks } from '../../hooks/useDashboardData';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';
import { formatCountVn, isTopBooksEmpty } from './dashboardHelpers';

const TOP_BOOKS_COLUMNS = [
  {
    title: 'Hạng',
    key: 'rank',
    width: 64,
    align: 'center',
    render: (_, __, index) => index + 1,
  },
  {
    title: 'Tên sách',
    dataIndex: 'title',
    key: 'title',
    render: (title) => (
      <span className="reports-ellipsis" title={title || '—'}>
        {title || '—'}
      </span>
    ),
  },
  {
    title: 'Lượt mượn',
    dataIndex: 'loanCount',
    key: 'loanCount',
    width: 120,
    align: 'right',
    render: (loanCount) => <span className="reports-nowrap">{formatCountVn(loanCount)}</span>,
  },
];

export function TopBooksTable() {
  const { data, isLoading, error, reload } = useTopBooks();

  let content;
  if (error) {
    content = (
      <ApiErrorState error={error} title="Không tải được danh sách top 10 sách" onRetry={reload} />
    );
  } else if (isLoading) {
    content = <LoadingState rows={5} label="Đang tải danh sách top 10 sách" />;
  } else if (isTopBooksEmpty(data)) {
    content = <EmptyState description="Chưa có dữ liệu" />;
  } else {
    content = (
      <Table
        size="small"
        tableLayout="fixed"
        rowKey={(item, index) => item.bookId ?? index}
        columns={TOP_BOOKS_COLUMNS}
        dataSource={data}
        pagination={false}
      />
    );
  }

  return (
    <section aria-label="Top 10 sách mượn nhiều">
      <Card title="Top 10 sách mượn nhiều" className="reports-card">
        {content}
      </Card>
    </section>
  );
}
