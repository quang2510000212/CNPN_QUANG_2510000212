import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Input, Space, Table, Typography } from 'antd';
import { BarcodeOutlined } from '@ant-design/icons';
import { EmptyState } from '../EmptyState';

const SUBMIT_ERROR_TITLE = 'Không lập được phiếu mượn';

/** Bước 2 lập phiếu mượn: quét mã vạch bản sao, quản lý danh sách tạm và lập phiếu (FR-25, FR-26, SCR-10). */
export function LoanBarcodeStep({
  items,
  isSubmitting,
  submitError,
  onScanBarcode,
  onRemoveBarcode,
  onSubmitLoan,
  onResetAll,
}) {
  const [barcodeInput, setBarcodeInput] = useState('');
  const barcodeInputRef = useRef(null);

  // Cũng chạy sau khi gửi phiếu lỗi: ô quét bị vô hiệu lúc đang gửi nên phải lấy lại focus.
  useEffect(() => {
    if (!isSubmitting) {
      barcodeInputRef.current?.focus();
    }
  }, [isSubmitting]);

  function focusBarcodeInput() {
    barcodeInputRef.current?.focus();
  }

  function handleScanSubmit(event) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }
    const trimmed = barcodeInput.trim();
    setBarcodeInput('');
    if (trimmed) {
      onScanBarcode(trimmed);
    }
    focusBarcodeInput();
  }

  function handleRemove(rowId) {
    if (isSubmitting) {
      return;
    }
    onRemoveBarcode(rowId);
    focusBarcodeInput();
  }

  const columns = [
    {
      title: 'STT',
      key: 'index',
      width: 72,
      align: 'center',
      render: (_value, _record, index) => index + 1,
    },
    {
      title: 'Mã vạch',
      dataIndex: 'barcode',
      key: 'barcode',
      render: (barcode, record) => (
        <div className="loan-barcode-cell">
          <span className="loan-nowrap">{barcode}</span>
          {record.errors?.length > 0 ? (
            <div className="loan-row-errors" role="alert">
              {record.errors.map((errorMessage, index) => (
                <Typography.Text
                  key={`${record.id}-err-${index}`}
                  type="danger"
                  className="loan-row-error-text"
                >
                  {errorMessage}
                </Typography.Text>
              ))}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 110,
      render: (_value, record) => (
        <Button
          size="small"
          danger
          disabled={isSubmitting}
          aria-label={`Xóa mã vạch ${record.barcode}`}
          onClick={() => handleRemove(record.id)}
        >
          Xóa
        </Button>
      ),
    },
  ];

  const hasSubmitMessage =
    Boolean(submitError?.message) && submitError.message !== SUBMIT_ERROR_TITLE;
  const submitDetails = submitError?.details ?? [];

  return (
    <Card title="Bước 2: Chọn sách mượn" className="loan-create-card">
      <Space direction="vertical" size="middle" className="loan-barcode-step-content">
        <form className="loan-barcode-form" onSubmit={handleScanSubmit}>
          <div className="loan-create-field">
            <label htmlFor="loan-barcode-input" className="loan-create-label">
              Mã vạch bản sao
            </label>
            <Input
              id="loan-barcode-input"
              ref={barcodeInputRef}
              className="loan-create-input"
              prefix={<BarcodeOutlined aria-hidden="true" />}
              placeholder="Quét hoặc nhập mã vạch bản sao rồi nhấn Enter"
              value={barcodeInput}
              onChange={(event) => setBarcodeInput(event.target.value)}
              disabled={isSubmitting}
            />
          </div>
        </form>

        {submitError ? (
          <Alert
            type="error"
            showIcon
            message={SUBMIT_ERROR_TITLE}
            description={
              hasSubmitMessage || submitDetails.length > 0 ? (
                <div className="loan-submit-error-content">
                  {hasSubmitMessage ? <div>{submitError.message}</div> : null}
                  {submitDetails.length > 0 ? (
                    <ul className="loan-eligibility-reasons">
                      {submitDetails.map((detail, index) => (
                        <li key={`submit-err-${index}`}>{detail}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null
            }
          />
        ) : null}

        {items.length === 0 ? (
          <EmptyState description="Chưa quét bản sao nào. Hãy quét mã vạch bản sao." />
        ) : (
          <Table
            rowKey="id"
            columns={columns}
            dataSource={items}
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
        )}

        <div className="loan-barcode-actions">
          <Button
            type="primary"
            onClick={onSubmitLoan}
            loading={isSubmitting}
            disabled={items.length === 0 || isSubmitting}
          >
            Lập phiếu
          </Button>
          <Button onClick={onResetAll} disabled={isSubmitting}>
            Làm lại
          </Button>
        </div>
      </Space>
    </Card>
  );
}
