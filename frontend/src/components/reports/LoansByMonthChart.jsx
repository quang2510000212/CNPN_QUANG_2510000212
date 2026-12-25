import { Card } from 'antd';
import { useLoansByMonth } from '../../hooks/useDashboardData';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';
import { formatCountVn, formatMonthVn, isLoansByMonthEmpty } from './dashboardHelpers';

export function LoansByMonthChart() {
  const { data, isLoading, error, reload } = useLoansByMonth();

  let content;
  if (error) {
    content = (
      <ApiErrorState error={error} title="Không tải được lượt mượn 12 tháng" onRetry={reload} />
    );
  } else if (isLoading) {
    content = <LoadingState rows={4} label="Đang tải biểu đồ lượt mượn 12 tháng" />;
  } else if (isLoansByMonthEmpty(data)) {
    content = <EmptyState description="Chưa có dữ liệu" />;
  } else {
    const maxCount = Math.max(...data.map((item) => item.count));
    const totalLoans = data.reduce((sum, item) => sum + item.count, 0);
    const firstMonth = formatMonthVn(data[0]?.month);
    const lastMonth = formatMonthVn(data[data.length - 1]?.month);

    content = (
      <div>
        <p className="reports-sr-only">
          {`Biểu đồ cột lượt mượn 12 tháng từ ${firstMonth} đến ${lastMonth}, tổng ${formatCountVn(totalLoans)} lượt mượn.`}
        </p>
        <div className="reports-bar-chart-scroll">
          <ol className="reports-bar-chart" aria-label="Biểu đồ cột lượt mượn 12 tháng">
            {data.map((item, index) => {
              const monthLabel = formatMonthVn(item.month);
              const countLabel = formatCountVn(item.count);
              const heightPercent =
                item.count > 0 ? Math.max(4, Math.round((item.count / maxCount) * 100)) : 0;
              const itemTitle = `Tháng ${monthLabel}: ${countLabel} lượt mượn`;

              return (
                <li key={item.month || index} className="reports-bar-item" aria-label={itemTitle}>
                  <span className="reports-bar-value" aria-hidden="true">
                    {countLabel}
                  </span>
                  <div className="reports-bar-track" aria-hidden="true">
                    <div className="reports-bar-fill" style={{ height: `${heightPercent}%` }} />
                  </div>
                  <span className="reports-bar-label" title={itemTitle} aria-hidden="true">
                    {monthLabel}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    );
  }

  return (
    <section aria-label="Lượt mượn 12 tháng">
      <Card title="Lượt mượn 12 tháng" className="reports-card">
        {content}
      </Card>
    </section>
  );
}
