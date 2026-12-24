import { Typography } from 'antd';
import { ApiErrorState } from '../components/ApiErrorState';
import { LoadingState } from '../components/LoadingState';
import { LoanRulesForm } from '../components/loans/LoanRulesForm';
import { useLoanRules } from '../hooks/useLoanRules';

export function LoanRulesPage() {
  const { rules, isLoading, error, reload, saveRules } = useLoanRules();

  let body;
  if (isLoading) {
    body = <LoadingState rows={8} label="Đang tải quy định mượn" />;
  } else if (error || !rules) {
    body = <ApiErrorState error={error} title="Không tải được quy định mượn" onRetry={reload} />;
  } else {
    body = <LoanRulesForm rules={rules} onSubmit={saveRules} />;
  }

  return (
    <section aria-labelledby="loan-rules-page-title">
      <Typography.Title level={2} id="loan-rules-page-title">
        Quy định mượn
      </Typography.Title>
      {body}
    </section>
  );
}
