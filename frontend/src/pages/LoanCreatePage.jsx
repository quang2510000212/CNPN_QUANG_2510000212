import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Input, Space, Typography } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { ApiErrorState } from '../components/ApiErrorState';
import { LoadingState } from '../components/LoadingState';
import { LoanBarcodeStep } from '../components/loans/LoanBarcodeStep';
import { ReaderEligibilityCard } from '../components/loans/ReaderEligibilityCard';
import { useLoanEligibility } from '../hooks/useLoanEligibility';
import './LoanCreatePage.css';

export function LoanCreatePage() {
  const [cardNumber, setCardNumber] = useState('');
  const cardInputRef = useRef(null);
  const { eligibility, isLoading, error, checkEligibility, reset, retry } = useLoanEligibility();

  useEffect(() => {
    cardInputRef.current?.focus();
  }, []);

  function handleCardNumberChange(event) {
    setCardNumber(event.target.value);
    reset();
  }

  function handleSubmit(event) {
    event.preventDefault();
    checkEligibility(cardNumber);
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
      <ApiErrorState error={error} title="Không kiểm tra được điều kiện mượn" onRetry={retry} />
    );
  } else if (eligibility) {
    eligibilityFeedback = <ReaderEligibilityCard eligibility={eligibility} />;
  }

  return (
    <section aria-labelledby="loan-create-page-title" className="loan-create-page">
      <Typography.Title level={2} id="loan-create-page-title" className="loan-create-title">
        Lập phiếu mượn
      </Typography.Title>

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
                  allowClear
                />
                <Button
                  type="primary"
                  htmlType="submit"
                  icon={<SearchOutlined />}
                  loading={isLoading}
                  disabled={isLoading}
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

        {isEligible ? <LoanBarcodeStep /> : null}
      </Space>
    </section>
  );
}
