import { Space, Table, Tag } from 'antd';
import { formatDateVn } from '../../utils/accountFormatters';
import { LOAN_STATUS_META, RETURN_CONDITION_META } from '../../utils/loanLabels';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';

const COLUMNS = [
  {
    title: 'Tên sách',
    key: 'bookTitle',
    render: (_value, item) => <span className="table-wrap-text">{item.book?.title || '—'}</span>,
  },
  {
    title: 'Mã bản sao',
    dataIndex: 'barcode',
    key: 'barcode',
    render: (barcode) => <span className="loans-nowrap">{barcode || '—'}</span>,
  },
  {
    title: 'Hạn trả',
    dataIndex: 'dueDate',
    key: 'dueDate',
    render: (dueDate) => (
      <span className="loans-nowrap">{dueDate ? formatDateVn(dueDate) : '—'}</span>
    ),
  },
  {
    title: 'Trạng thái',
    key: 'status',
    render: (_value, item) => {
      const statusMeta =
        item.returnedAt == null ? LOAN_STATUS_META.OPEN : LOAN_STATUS_META.RETURNED;
      const hasOverdueDays = typeof item.overdueDays === 'number' && item.overdueDays > 0;
      return (
        <Space size="small" wrap>
          <Tag color={statusMeta.color}>{statusMeta.label}</Tag>
          {hasOverdueDays ? <Tag color="error">{`Quá hạn ${item.overdueDays} ngày`}</Tag> : null}
        </Space>
      );
    },
  },
  {
    title: 'Tình trạng sách',
    dataIndex: 'returnCondition',
    key: 'returnCondition',
    render: (returnCondition) => {
      if (!returnCondition) {
        return '—';
      }
      const meta = RETURN_CONDITION_META[returnCondition];
      return <Tag color={meta?.color || 'default'}>{meta?.label || returnCondition}</Tag>;
    },
  },
];

export function LoanItemsTable({ loanId, detail, isLoading, error, onRetry }) {
  if (isLoading) {
    return <LoadingState rows={2} label={`Đang tải chi tiết phiếu mượn ${loanId}`} />;
  }

  if (error) {
    return (
      <ApiErrorState error={error} title="Không tải được chi tiết phiếu mượn" onRetry={onRetry} />
    );
  }

  const items = Array.isArray(detail?.items) ? detail.items : [];
  if (items.length === 0) {
    return <EmptyState description="Phiếu mượn không có sách nào" />;
  }

  return (
    <Table
      rowKey="id"
      size="small"
      columns={COLUMNS}
      dataSource={items}
      pagination={false}
      scroll={{ x: true }}
    />
  );
}
