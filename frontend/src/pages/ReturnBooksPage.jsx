import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, App as AntdApp, Input, Typography } from 'antd';
import { BarcodeOutlined } from '@ant-design/icons';
import { usePermission } from '../auth/authContext';
import { ApiErrorState } from '../components/ApiErrorState';
import { ReturnItemsTable } from '../components/returns/ReturnItemsTable';
import { ReturnResultView } from '../components/returns/ReturnResultView';
import { useReturnList } from '../hooks/useReturnList';
import './ReturnBooksPage.css';

export function ReturnBooksPage() {
  const { message } = AntdApp.useApp();
  const canManageFines = usePermission('FINE_MANAGE');
  const [barcodeInput, setBarcodeInput] = useState('');
  const scanInputRef = useRef(null);

  const handleWarning = useCallback(
    (warningText) => {
      message.warning(warningText);
    },
    [message],
  );

  const {
    items,
    pendingCount,
    totalEstimatedLateFee,
    forbiddenError,
    isSubmitting,
    submitError,
    rowErrorsByKey,
    returnResult,
    scanBarcode,
    removeItem,
    changeCondition,
    submitReturn,
    reset,
  } = useReturnList({ onWarning: handleWarning });

  const focusScanInput = useCallback(() => {
    scanInputRef.current?.focus();
  }, []);

  // Ô quét bị khóa lúc đang gửi nên mất focus; trả focus lại để máy quét dùng tiếp được.
  useEffect(() => {
    if (!returnResult && !forbiddenError && !isSubmitting) {
      focusScanInput();
    }
  }, [returnResult, forbiddenError, isSubmitting, focusScanInput]);

  function handleScanSubmit(event) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }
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

  const handleStartNewReturn = useCallback(() => {
    setBarcodeInput('');
    reset();
  }, [reset]);

  if (forbiddenError) {
    return <ApiErrorState error={forbiddenError} />;
  }

  const submitErrorDetails = (submitError?.errors ?? [])
    .map((entry) => entry?.message)
    .filter(Boolean);

  return (
    <section aria-labelledby="return-books-page-title">
      <div className="return-page-header">
        <Typography.Title level={2} id="return-books-page-title" className="return-page-title">
          Trả sách
        </Typography.Title>
      </div>

      {returnResult ? (
        <ReturnResultView
          result={returnResult}
          canManageFines={canManageFines}
          onStartNewReturn={handleStartNewReturn}
        />
      ) : (
        <>
          <form className="return-scan-form" onSubmit={handleScanSubmit}>
            <Input
              ref={scanInputRef}
              id="return-barcode-input"
              className="return-scan-input"
              prefix={<BarcodeOutlined aria-hidden="true" />}
              placeholder="Quét hoặc nhập mã vạch bản sao rồi nhấn Enter"
              aria-label="Mã vạch bản sao"
              disabled={isSubmitting}
              value={barcodeInput}
              onChange={(event) => setBarcodeInput(event.target.value)}
            />
          </form>

          {submitError ? (
            <Alert
              type="error"
              showIcon
              className="return-submit-error"
              message="Không xác nhận trả sách được"
              description={
                <div>
                  <div>{submitError.message}</div>
                  {submitErrorDetails.length > 0 ? (
                    <ul className="return-error-list">
                      {submitErrorDetails.map((detail, index) => (
                        <li key={`${detail}-${index}`}>{detail}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              }
            />
          ) : null}

          <ReturnItemsTable
            items={items}
            pendingCount={pendingCount}
            totalEstimatedLateFee={totalEstimatedLateFee}
            rowErrorsByKey={rowErrorsByKey}
            isSubmitting={isSubmitting}
            onConditionChange={changeCondition}
            onRemove={handleRemoveItem}
            onConfirmReturn={submitReturn}
          />
        </>
      )}
    </section>
  );
}
