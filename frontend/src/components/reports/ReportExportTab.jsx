import { REPORT_DEFINITIONS } from './reportExportHelpers';
import { ReportExportCard } from './ReportExportCard';
import './Reports.css';

export function ReportExportTab() {
  return (
    <div className="reports-export-grid">
      {REPORT_DEFINITIONS.map((report) => (
        <ReportExportCard key={report.type} report={report} />
      ))}
    </div>
  );
}
