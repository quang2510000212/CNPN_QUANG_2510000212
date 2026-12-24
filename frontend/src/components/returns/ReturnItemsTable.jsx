import { Button, Spin, Table, Tag, Typography } from 'antd';
import { EmptyState } from '../EmptyState';
import { formatDateVn } from '../../utils/accountFormatters';
import { formatCurrencyVn } from '../../utils/formatters';

export function ReturnItemsTable({ items, pendingCount, totalEstimatedLateFee, onRemove }) {
  const columns = [
    {
      title: 'Sách',
      key: 'book',
      render: (_value, record) => (
        <Typography.Text strong>{record.item?.book?.title || '—'}</Typography.Text>
      ),
    },
    {
      title: 'Mã bản sao',
      key: 'barcode',
      render: (_value, record) => (
        <span className="return-nowrap">{record.item?.barcode || '—'}</span>
      ),
    },
    {
      title: 'Độc giả',
      key: 'reader',
      render: (_value, record) => (
        <div>
          <div>{record.reader?.fullName || '—'}</div>
          {record.reader?.cardNumber ? (
            <Typography.Text type="secondary" className="return-nowrap">
              {record.reader.cardNumber}
            </Typography.Text>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Hạn trả',
      key: 'dueDate',
      render: (_value, record) => (
        <span className="return-nowrap">{formatDateVn(record.item?.dueDate) || '—'}</span>
      ),
    },
    {
      title: 'Số ngày trễ',
      key: 'overdueDays',
      align: 'right',
      render: (_value, record) => {
        const days = Number(record.overdueDays ?? 0);
        if (days > 0) {
          return <Tag color="error">{days} ngày</Tag>;
        }
        return <span className="return-nowrap">0</span>;
      },
    },
    {
      title: 'Phạt dự kiến',
      key: 'estimatedLateFee',
      align: 'right',
      render: (_value, record) => (
        <span className="return-nowrap">{formatCurrencyVn(record.estimatedLateFee ?? 0)}</span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_value, record) => {
        const barcode = record.item?.barcode || '';
        const bookTitle = record.item?.book?.title || '';
        return (
          <Button
            size="small"
            danger
            aria-label={`Xóa ${barcode} - ${bookTitle}`}
            onClick={() => onRemove(record.key)}
          >
            Xóa
          </Button>
        );
      },
    },
  ];

  return (
    <div className="return-items-section">
      {pendingCount > 0 ? (
        <div className="return-pending-indicator" role="status" aria-live="polite">
          <Spin size="small" />
          <Typography.Text type="secondary">Đang tra cứu {pendingCount} mã vạch...</Typography.Text>
        </div>
      ) : null}

      {items.length === 0 && pendingCount === 0 ? (
        <EmptyState description="Chưa quét cuốn sách nào. Hãy quét mã vạch bản sao." />
      ) : null}

      {items.length > 0 ? (
        <>
          <Table
            rowKey="key"
            columns={columns}
            dataSource={items}
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
          <div className="return-summary-bar">
            <Typography.Text strong className="return-total-fee">
              Tổng phạt dự kiến: {formatCurrencyVn(totalEstimatedLateFee)}
            </Typography.Text>
          </div>
        </>
      ) : null}
    </div>
  );
}
