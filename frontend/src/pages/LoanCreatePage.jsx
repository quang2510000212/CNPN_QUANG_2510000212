import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, App as AntdApp, Button, Card, Input, Space, Typography } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { ApiErrorState } from '../components/ApiErrorState';
import { LoadingState } from '../components/LoadingState';
import { LoanBarcodeStep } from '../components/loans/LoanBarcodeStep';
import { LoanCreatedResult } from '../components/loans/LoanCreatedResult';
import { ReaderEligibilityCard } from '../components/loans/ReaderEligibilityCard';
import { useLoanDraft } from '../hooks/useLoanDraft';
import { useLoanEligibility } from '../hooks/useLoanEligibility';
import './LoanCreatePage.css';

export function LoanCreatePage() {
  const { message } = AntdApp.useApp();
  const [cardNumber, setCardNumber] = useState('');
  const [cardFocusTrigger, setCardFocusTrigger] = useState(0);
  const cardInputRef = useRef(null);
  const { eligibility, isLoading, error, checkEligibility, reset, retry } = useLoanEligibility();

  const handleWarning = useCallback(
    (warningText) => {
      message.warning(warningText);
    },
    [message],
  );

  const remainingQuota = eligibility
    ? Math.max(0, Number(eligibility.maxBooks ?? 0) - Number(eligibility.openLoanCount ?? 0))
    : 0;

  const {
    items,
    isSubmitting,
    submitError,
    createdLoan,
    addBarcode,
    removeBarcode,
    submitLoan,
    resetDraft,
  } = useLoanDraft({
    cardNumber: eligibility?.reader?.cardNumber || '',
    remainingQuota,
    onWarning: handleWarning,
  });

  useEffect(() => {
    if (!createdLoan) {
      cardInputRef.current?.focus();
    }
  }, [createdLoan, cardFocusTrigger]);

  function handleCardNumberChange(event) {
    if (isSubmitting) {
      return;
    }
    setCardNumber(event.target.value);
    reset();
    resetDraft();
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting || isLoading) {
      return;
    }
    if (!cardNumber.trim()) {
      return;
    }
    resetDraft();
    checkEligibility(cardNumber);
  }

  function handleRetryEligibility() {
    if (isSubmitting) {
      return;
    }
    resetDraft();
    retry();
  }

  function handleResetAll() {
    if (isSubmitting) {
      return;
    }
    setCardNumber('');
    reset();
    resetDraft();
    setCardFocusTrigger((count) => count + 1);
  }

  if (error?.status === 403) {
    return <ApiErrorState error={error} />;
  }

  const isEligible = eligibility?.eligible === true;

  let eligibilityFeedback = null;
  if (isLoading) {
    eligibilityFeedback = <LoadingState rows={3} label="Đang kiểm tra điều kiện mượn" />;
  } else if (error?.status === 404) {
    eligibilityFeedback = (
      <Alert type="error" showIcon message="Không tìm thấy thẻ" description={error.message} />
    );
  } else if (error) {
    eligibilityFeedback = (
      <ApiErrorState
        error={error}
        title="Không kiểm tra được điều kiện mượn"
        onRetry={handleRetryEligibility}
      />
    );
  } else if (eligibility) {
    eligibilityFeedback = <ReaderEligibilityCard eligibility={eligibility} />;
  }

  return (
    <section aria-labelledby="loan-create-page-title" className="loan-create-page">
      <Typography.Title level={2} id="loan-create-page-title" className="loan-create-title">
        Lập phiếu mượn
      </Typography.Title>

      {createdLoan ? (
        <LoanCreatedResult loan={createdLoan} onNewLoan={handleResetAll} />
      ) : (
        <Space direction="vertical" size="middle" className="loan-create-steps">
          <Card title="Bước 1: Kiểm tra độc giả" className="loan-create-card">
            <form className="loan-create-form" onSubmit={handleSubmit}>
              <div className="loan-create-field">
                <label htmlFor="loan-card-number-input" className="loan-create-label">
                  Mã thẻ
                </label>
                <div className="loan-create-input-row">
                  <Input
                    id="loan-card-number-input"
                    ref={cardInputRef}
                    className="loan-create-input"
                    placeholder="Nhập hoặc quét mã thẻ độc giả..."
                    value={cardNumber}
                    onChange={handleCardNumberChange}
                    disabled={isSubmitting}
                    allowClear
                  />
                  <Button
                    type="primary"
                    htmlType="submit"
                    icon={<SearchOutlined />}
                    loading={isLoading}
                    disabled={isLoading || isSubmitting}
                  >
                    Kiểm tra
                  </Button>
                </div>
              </div>
            </form>

            {eligibilityFeedback ? (
              <div className="loan-create-feedback">{eligibilityFeedback}</div>
            ) : null}
          </Card>

          {isEligible ? (
            <LoanBarcodeStep
              items={items}
              isSubmitting={isSubmitting}
              submitError={submitError}
              onScanBarcode={addBarcode}
              onRemoveBarcode={removeBarcode}
              onSubmitLoan={submitLoan}
              onResetAll={handleResetAll}
            />
          ) : null}
        </Space>
      )}
    </section>
  );
}
