import { Button, Popconfirm, Select, Spin, Table, Tag, Typography } from 'antd';
import { EmptyState } from '../EmptyState';
import { formatDateVn } from '../../utils/accountFormatters';
import { formatCurrencyVn } from '../../utils/formatters';
import { RETURN_CONDITION_META, toLabelOptions } from '../../utils/loanLabels';

const CONDITION_OPTIONS = toLabelOptions(RETURN_CONDITION_META);

export function ReturnItemsTable({
  items,
  pendingCount,
  totalEstimatedLateFee,
  rowErrorsByKey,
  isSubmitting,
  onConditionChange,
  onRemove,
  onConfirmReturn,
}) {
  const isConfirmDisabled = pendingCount > 0 || isSubmitting;

  const columns = [
    {
      title: 'Sách',
      key: 'book',
      render: (_value, record) => {
        const rowError = rowErrorsByKey[record.key];
        return (
          <div>
            <Typography.Text strong className="table-wrap-text">
              {record.item?.book?.title || '—'}
            </Typography.Text>
            {rowError ? (
              <div className="return-row-error" role="alert">
                <Typography.Text type="danger">{rowError}</Typography.Text>
              </div>
            ) : null}
          </div>
        );
      },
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
          <div className="table-wrap-text table-wrap-text--narrow">
            {record.reader?.fullName || '—'}
          </div>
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
      title: <span className="table-nowrap">Số ngày trễ</span>,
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
      title: 'Tình trạng',
      key: 'condition',
      render: (_value, record) => {
        const barcode = record.item?.barcode || '';
        return (
          <Select
            size="small"
            className="return-condition-select"
            aria-label={`Tình trạng sách ${barcode}`}
            options={CONDITION_OPTIONS}
            value={record.condition}
            disabled={isSubmitting}
            onChange={(value) => onConditionChange(record.key, value)}
          />
        );
      },
    },
    {
      title: <span className="table-nowrap">Thao tác</span>,
      key: 'actions',
      render: (_value, record) => {
        const barcode = record.item?.barcode || '';
        const bookTitle = record.item?.book?.title || '';
        return (
          <Button
            size="small"
            danger
            disabled={isSubmitting}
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
            scroll={{ x: true }}
          />
          <div className="return-summary-bar">
            <Typography.Text type="secondary">
              Phạt hư hỏng hoặc mất được tính khi xác nhận trả sách.
            </Typography.Text>
            <Typography.Text strong className="return-total-fee">
              Tổng phạt dự kiến: {formatCurrencyVn(totalEstimatedLateFee)}
            </Typography.Text>
          </div>
          <div className="return-confirm-bar">
            {pendingCount > 0 ? (
              <Typography.Text type="secondary">
                Đang tra cứu mã vạch, chưa thể xác nhận trả.
              </Typography.Text>
            ) : null}
            <Popconfirm
              title={`Xác nhận trả ${items.length} cuốn sách?`}
              description="Hệ thống sẽ cập nhật lượt mượn và tính các khoản phạt phát sinh."
              okText="Xác nhận"
              cancelText="Hủy"
              disabled={isConfirmDisabled}
              okButtonProps={{ disabled: isConfirmDisabled, loading: isSubmitting }}
              onConfirm={onConfirmReturn}
            >
              <Button type="primary" loading={isSubmitting} disabled={isConfirmDisabled}>
                Xác nhận trả
              </Button>
            </Popconfirm>
          </div>
        </>
      ) : null}
    </div>
  );
}
