import { Card } from 'antd';
import { useCategoryShare } from '../../hooks/useDashboardData';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';
import { buildCategoryShareItems, formatCountVn } from './dashboardHelpers';

export function CategoryShareChart() {
  const { data, isLoading, error, reload } = useCategoryShare();
  const { items, totalLoans } = buildCategoryShareItems(data);

  let content;
  if (error) {
    content = (
      <ApiErrorState error={error} title="Không tải được tỷ lệ theo thể loại" onRetry={reload} />
    );
  } else if (isLoading) {
    content = <LoadingState rows={4} label="Đang tải tỷ lệ theo thể loại" />;
  } else if (items.length === 0) {
    content = <EmptyState description="Chưa có dữ liệu" />;
  } else {
    content = (
      <div>
        <p className="reports-sr-only">
          {`Biểu đồ thanh ngang tỷ lệ lượt mượn theo thể loại, tổng ${formatCountVn(totalLoans)} lượt mượn.`}
        </p>
        <ol className="reports-category-list" aria-label="Tỷ lệ lượt mượn theo thể loại">
          {items.map((item) => {
            const widthPercent = Math.max(2, Math.min(100, item.percent));
            const valueText = `${formatCountVn(item.loanCount)} lượt (${item.percentLabel})`;
            const nameTitle = item.isOther ? `Khác (${item.mergedCount} thể loại)` : item.name;

            return (
              <li key={item.key} className="reports-category-item">
                <div className="reports-category-row">
                  <span className="reports-category-name" title={nameTitle}>
                    {item.name}
                  </span>
                  <span className="reports-category-value">{valueText}</span>
                </div>
                <div className="reports-hbar-track" aria-hidden="true">
                  <div className="reports-hbar-fill" style={{ width: `${widthPercent}%` }} />
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  return (
    <section aria-label="Tỷ lệ theo thể loại">
      <Card title="Tỷ lệ theo thể loại" className="reports-card">
        {content}
      </Card>
    </section>
  );
}
