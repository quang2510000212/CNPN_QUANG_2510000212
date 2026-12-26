import { Link } from 'react-router-dom';
import { Alert, Button, Table, Tag, Typography } from 'antd';
import { formatCurrencyVn, formatDateTimeVn } from '../../utils/formatters';
import { FINE_TYPE_LABELS, RETURN_CONDITION_META } from '../../utils/loanLabels';

/** Server trả thời điểm trả; bảng chỉ cần ngày theo giờ Việt Nam. */
function formatReturnedDateVn(returnedAt) {
  return returnedAt ? formatDateTimeVn(returnedAt).split(' ')[0] : '—';
}

export function ReturnResultView({ result, canManageFines, onStartNewReturn }) {
  const returnedItems = Array.isArray(result?.items) ? result.items : [];
  const fines = Array.isArray(result?.fines) ? result.fines : [];

  const itemColumns = [
    {
      title: 'Tên sách',
      key: 'book',
      render: (_value, record) => (
        <Typography.Text strong className="table-wrap-text">
          {record.book?.title || '—'}
        </Typography.Text>
      ),
    },
    {
      title: 'Mã bản sao',
      key: 'barcode',
      render: (_value, record) => <span className="return-nowrap">{record.barcode || '—'}</span>,
    },
    {
      title: 'Ngày trả',
      key: 'returnedAt',
      render: (_value, record) => (
        <span className="return-nowrap">{formatReturnedDateVn(record.returnedAt)}</span>
      ),
    },
    {
      title: 'Tình trạng',
      key: 'returnCondition',
      render: (_value, record) => {
        const meta = RETURN_CONDITION_META[record.returnCondition];
        if (!meta) {
          return record.returnCondition || '—';
        }
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
  ];

  const fineColumns = [
    {
      title: 'Lý do',
      key: 'type',
      render: (_value, record) => FINE_TYPE_LABELS[record.type] || record.type || '—',
    },
    {
      title: 'Sách',
      key: 'book',
      render: (_value, record) => record.book?.title || '—',
    },
    {
      title: 'Số tiền',
      key: 'amount',
      align: 'right',
      render: (_value, record) => (
        <span className="return-nowrap">{formatCurrencyVn(record.amount ?? 0)}</span>
      ),
    },
  ];

  return (
    <div className="return-result-section">
      <Alert type="success" showIcon message="Đã xác nhận trả sách thành công" />

      <div>
        <Typography.Title level={4} className="return-result-heading">
          Sách đã trả
        </Typography.Title>
        <Table
          rowKey="id"
          columns={itemColumns}
          dataSource={returnedItems}
          pagination={false}
          scroll={{ x: true }}
        />
      </div>

      <div>
        <Typography.Title level={4} className="return-result-heading">
          Khoản phạt
        </Typography.Title>
        {fines.length === 0 ? (
          <Typography.Text type="secondary">Không phát sinh khoản phạt nào</Typography.Text>
        ) : (
          <div className="return-items-section">
            <Table
              rowKey="id"
              columns={fineColumns}
              dataSource={fines}
              pagination={false}
              scroll={{ x: 'max-content' }}
            />
            <div className="return-summary-bar">
              <Typography.Text strong className="return-total-fee">
                Tổng tiền phạt: {formatCurrencyVn(result?.totalFine ?? 0)}
              </Typography.Text>
            </div>
          </div>
        )}
      </div>

      <div className="return-result-actions">
        <Button type="primary" onClick={onStartNewReturn}>
          Phiếu trả mới
        </Button>
        {canManageFines && fines.length > 0 ? (
          <Link to="/muon-tra/phat">Đi tới thu tiền phạt</Link>
        ) : null}
      </div>
    </div>
  );
}
