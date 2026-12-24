import { useCallback, useEffect, useRef, useState } from 'react';
import { App as AntdApp, Input, Typography } from 'antd';
import { BarcodeOutlined } from '@ant-design/icons';
import { ApiErrorState } from '../components/ApiErrorState';
import { ReturnItemsTable } from '../components/returns/ReturnItemsTable';
import { useReturnList } from '../hooks/useReturnList';
import './ReturnBooksPage.css';

export function ReturnBooksPage() {
  const { message } = AntdApp.useApp();
  const [barcodeInput, setBarcodeInput] = useState('');
  const scanInputRef = useRef(null);

  const handleWarning = useCallback(
    (warningText) => {
      message.warning(warningText);
    },
    [message],
  );

  const { items, pendingCount, totalEstimatedLateFee, forbiddenError, scanBarcode, removeItem } =
    useReturnList({ onWarning: handleWarning });

  const focusScanInput = useCallback(() => {
    scanInputRef.current?.focus();
  }, []);

  useEffect(() => {
    focusScanInput();
  }, [focusScanInput]);

  function handleScanSubmit(event) {
    event.preventDefault();
    const trimmed = barcodeInput.trim();
    setBarcodeInput('');
    focusScanInput();
    if (!trimmed) {
      return;
    }
    scanBarcode(trimmed);
  }

  const handleRemoveItem = useCallback(
    (key) => {
      removeItem(key);
      focusScanInput();
    },
    [removeItem, focusScanInput],
  );

  if (forbiddenError) {
    return <ApiErrorState error={forbiddenError} />;
  }

  return (
    <section aria-labelledby="return-books-page-title">
      <div className="return-page-header">
        <Typography.Title level={2} id="return-books-page-title" className="return-page-title">
          Trả sách
        </Typography.Title>
      </div>

      <form className="return-scan-form" onSubmit={handleScanSubmit}>
        <Input
          ref={scanInputRef}
          id="return-barcode-input"
          className="return-scan-input"
          prefix={<BarcodeOutlined aria-hidden="true" />}
          placeholder="Quét hoặc nhập mã vạch bản sao rồi nhấn Enter"
          aria-label="Mã vạch bản sao"
          value={barcodeInput}
          onChange={(event) => setBarcodeInput(event.target.value)}
        />
      </form>

      <ReturnItemsTable
        items={items}
        pendingCount={pendingCount}
        totalEstimatedLateFee={totalEstimatedLateFee}
        onRemove={handleRemoveItem}
      />
    </section>
  );
}
