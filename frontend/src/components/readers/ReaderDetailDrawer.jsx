import { Descriptions, Drawer, Space, Tag } from 'antd';
import { ApiErrorState } from '../ApiErrorState';
import { LoadingState } from '../LoadingState';
import { useReaderDetail } from '../../hooks/useReaderDetail';
import {
  formatDateVn,
  getReaderCardStatus,
  getReaderTypeLabel,
} from '../../utils/accountFormatters';

const NOWRAP_STYLE = { whiteSpace: 'nowrap' };

/** Drawer chi tiết độc giả gồm số sách đang mượn và số khoản phạt chưa đóng (FR-20, SCR-09). */
export function ReaderDetailDrawer({ readerId, open, onClose }) {
  const { reader, isLoading, error, reload } = useReaderDetail(open ? readerId : null);

  let body;
  if (error) {
    const errorTitle = 'Không tải được chi tiết độc giả';
    body = <ApiErrorState error={error} title={errorTitle} onRetry={reload} />;
  } else if (isLoading || !reader) {
    body = <LoadingState label="Đang tải chi tiết độc giả" />;
  } else {
    const cardStatus = getReaderCardStatus(reader);
    const items = [
      {
        key: 'cardNumber',
        label: 'Mã thẻ',
        children: <span style={NOWRAP_STYLE}>{reader.cardNumber}</span>,
      },
      {
        key: 'fullName',
        label: 'Họ tên',
        children: reader.fullName,
      },
      {
        key: 'email',
        label: 'Email',
        children: reader.email,
      },
      {
        key: 'phone',
        label: 'Số điện thoại',
        children: reader.phone || 'Chưa cập nhật',
      },
      {
        key: 'type',
        label: 'Loại độc giả',
        children: getReaderTypeLabel(reader.type),
      },
      {
        key: 'cardExpiryDate',
        label: 'Hạn thẻ',
        children: (
          <Space size="small" wrap>
            <span style={NOWRAP_STYLE}>{formatDateVn(reader.cardExpiryDate)}</span>
            {reader.status === 'LOCKED' && cardStatus.isExpired ? (
              <Tag color="warning">Hết hạn</Tag>
            ) : null}
          </Space>
        ),
      },
      {
        key: 'status',
        label: 'Trạng thái thẻ',
        children: <Tag color={cardStatus.color}>{cardStatus.label}</Tag>,
      },
      {
        key: 'openLoanCount',
        label: 'Số sách đang mượn',
        children: reader.openLoanCount ?? 0,
      },
      {
        key: 'unpaidFineCount',
        label: 'Số khoản phạt chưa đóng',
        children: reader.unpaidFineCount ?? 0,
      },
    ];

    body = <Descriptions bordered column={1} items={items} />;
  }

  return (
    <Drawer title="Chi tiết độc giả" open={open} onClose={onClose} width={520} destroyOnClose>
      {body}
    </Drawer>
  );
}
