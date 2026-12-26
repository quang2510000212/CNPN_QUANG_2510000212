import { Card, Statistic } from 'antd';
import { useDashboardSummary } from '../../hooks/useDashboardData';
import { DESIGN_TOKENS } from '../../theme/themeConfig';
import { formatCurrencyVn } from '../../utils/formatters';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';
import { formatCountVn, isSummaryEmpty } from './dashboardHelpers';

export function DashboardSummaryCards() {
  const { data, isLoading, error, reload } = useDashboardSummary();

  if (error) {
    return (
      <section aria-label="Chỉ số tổng quan">
        <Card size="small">
          <ApiErrorState error={error} title="Không tải được chỉ số tổng quan" onRetry={reload} />
        </Card>
      </section>
    );
  }

  if (isLoading) {
    return (
      <section aria-label="Chỉ số tổng quan">
        <Card size="small">
          <LoadingState rows={2} label="Đang tải chỉ số tổng quan" />
        </Card>
      </section>
    );
  }

  if (isSummaryEmpty(data)) {
    return (
      <section aria-label="Chỉ số tổng quan">
        <Card size="small">
          <EmptyState description="Chưa có dữ liệu" />
        </Card>
      </section>
    );
  }

  const metrics = [
    {
      key: 'totalBooks',
      label: 'Tổng đầu sách',
      value: data.totalBooks,
      formatter: formatCountVn,
    },
    {
      key: 'totalCopies',
      label: 'Tổng bản sao',
      value: data.totalCopies,
      formatter: formatCountVn,
    },
    {
      key: 'borrowedCopies',
      label: 'Đang mượn',
      value: data.borrowedCopies,
      formatter: formatCountVn,
    },
    {
      key: 'overdueItems',
      label: 'Quá hạn',
      value: data.overdueItems,
      formatter: formatCountVn,
      valueStyle: data.overdueItems > 0 ? { color: DESIGN_TOKENS.colors.error } : undefined,
    },
    {
      key: 'activeReaders',
      label: 'Độc giả hoạt động',
      value: data.activeReaders,
      formatter: formatCountVn,
    },
    {
      key: 'unpaidFineAmount',
      label: 'Tiền phạt chưa thu',
      value: data.unpaidFineAmount,
      formatter: formatCurrencyVn,
      valueStyle: data.unpaidFineAmount > 0 ? { color: DESIGN_TOKENS.colors.error } : undefined,
    },
  ];

  return (
    <section aria-label="Chỉ số tổng quan">
      <div className="reports-summary-grid">
        {metrics.map((metric) => (
          <Card key={metric.key} size="small" className="reports-summary-card">
            <Statistic
              title={metric.label}
              value={metric.value}
              formatter={metric.formatter}
              valueStyle={metric.valueStyle}
            />
          </Card>
        ))}
      </div>
    </section>
  );
}
