import { Alert, Button, Card, Space, Table } from 'antd';
import { formatDateVn } from '../../utils/accountFormatters';

/** Kết quả lập phiếu mượn thành công: bảng tên sách, mã bản sao, hạn trả và nút Phiếu mới (FR-26, SCR-10). */
export function LoanCreatedResult({ loan, onNewLoan }) {
  const items = Array.isArray(loan?.items) ? loan.items : [];
  const readerSummary = loan?.reader
    ? `Độc giả: ${loan.reader.fullName} (${loan.reader.cardNumber})`
    : undefined;

  const columns = [
    {
      title: 'Tên sách',
      key: 'title',
      render: (_value, item) => <span className="table-wrap-text">{item.book?.title || '—'}</span>,
    },
    {
      title: 'Mã bản sao',
      dataIndex: 'barcode',
      key: 'barcode',
      render: (barcode) => <span className="loan-nowrap">{barcode || '—'}</span>,
    },
    {
      title: 'Hạn trả',
      dataIndex: 'dueDate',
      key: 'dueDate',
      render: (dueDate) => <span className="loan-nowrap">{formatDateVn(dueDate) || '—'}</span>,
    },
  ];

  return (
    <Card title="Kết quả lập phiếu mượn" className="loan-create-card">
      <Space direction="vertical" size="middle" className="loan-result-content">
        <Alert
          type="success"
          showIcon
          message="Lập phiếu mượn thành công"
          description={readerSummary}
        />

        <Table
          rowKey={(item, index) => item.id ?? `${item.barcode}-${index}`}
          columns={columns}
          dataSource={items}
          pagination={false}
          scroll={{ x: true }}
        />

        <div>
          <Button type="primary" onClick={onNewLoan}>
            Phiếu mới
          </Button>
        </div>
      </Space>
    </Card>
  );
}
