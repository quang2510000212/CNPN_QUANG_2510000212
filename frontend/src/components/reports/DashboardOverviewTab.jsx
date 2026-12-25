import { CategoryShareChart } from './CategoryShareChart';
import { DashboardSummaryCards } from './DashboardSummaryCards';
import { LoansByMonthChart } from './LoansByMonthChart';
import { TopBooksTable } from './TopBooksTable';
import './Reports.css';

export function DashboardOverviewTab() {
  return (
    <div className="reports-overview">
      <DashboardSummaryCards />
      <LoansByMonthChart />
      <div className="reports-charts-grid">
        <CategoryShareChart />
        <TopBooksTable />
      </div>
    </div>
  );
}
