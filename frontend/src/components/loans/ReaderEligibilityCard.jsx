import { Alert, Descriptions, Space, Tag } from 'antd';
import { formatDateVn, getReaderTypeLabel } from '../../utils/accountFormatters';

const DESCRIPTIONS_COLUMN = { xs: 1, sm: 2 };
const NOWRAP_STYLE = { whiteSpace: 'nowrap' };

/** Hiển thị thông tin độc giả, trạng thái đủ điều kiện và mọi lý do từ chối từ server (FR-25, SCR-10). */
export function ReaderEligibilityCard({ eligibility }) {
  if (!eligibility?.reader) {
    return null;
  }

  const { reader } = eligibility;
  const openLoanCount = eligibility.openLoanCount ?? 0;
  const maxBooks = eligibility.maxBooks ?? 0;
  const unpaidFineCount = eligibility.unpaidFineCount ?? 0;
  const isEligible = eligibility.eligible === true;
  const reasons = Array.isArray(eligibility.reasons) ? eligibility.reasons : [];

  const items = [
    {
      key: 'fullName',
      label: 'Họ tên',
      children: reader.fullName,
    },
    {
      key: 'cardNumber',
      label: 'Mã thẻ',
      children: <span style={NOWRAP_STYLE}>{reader.cardNumber}</span>,
    },
    {
      key: 'type',
      label: 'Loại độc giả',
      children: getReaderTypeLabel(reader.type),
    },
    {
      key: 'cardExpiryDate',
      label: 'Hạn thẻ',
      children: <span style={NOWRAP_STYLE}>{formatDateVn(reader.cardExpiryDate)}</span>,
    },
    {
      key: 'loanQuota',
      label: 'Đang mượn / tối đa',
      children: `${openLoanCount}/${maxBooks}`,
    },
    {
      key: 'unpaidFineCount',
      label: 'Số khoản phạt chưa đóng',
      children: unpaidFineCount,
    },
    {
      key: 'eligible',
      label: 'Điều kiện mượn',
      span: 2,
      children: isEligible ? (
        <Tag color="success">Đủ điều kiện</Tag>
      ) : (
        <Tag color="error">Không đủ điều kiện</Tag>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="middle" className="loan-eligibility-wrapper">
      <Descriptions bordered size="small" column={DESCRIPTIONS_COLUMN} items={items} />

      {reasons.length > 0 ? (
        <Alert
          type="error"
          showIcon
          message="Lý do không đủ điều kiện mượn"
          description={
            <ul className="loan-eligibility-reasons">
              {reasons.map((reason, index) => (
                <li key={`${reason.code || 'reason'}-${index}`}>{reason.message}</li>
              ))}
            </ul>
          }
        />
      ) : null}
    </Space>
  );
}
