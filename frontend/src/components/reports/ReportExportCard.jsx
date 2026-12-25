import { useState } from 'react';
import { Alert, Button, Card, DatePicker, Typography } from 'antd';
import { FileExcelOutlined, FilePdfOutlined } from '@ant-design/icons';
import { useReportExport } from '../../hooks/useReportExport';
import { validateReportPeriod } from './reportExportHelpers';

const { RangePicker } = DatePicker;

export function ReportExportCard({ report }) {
  const [period, setPeriod] = useState(null);
  const [validationError, setValidationError] = useState(null);
  const { exportingFormats, exportError, exportReport, clearExportError } = useReportExport(
    report.type,
  );

  function handlePeriodChange(nextRange) {
    setPeriod(nextRange);
    setValidationError(null);
    clearExportError();
  }

  function handleExport(format) {
    if (report.requiresPeriod) {
      const validation = validateReportPeriod(period);
      if (!validation.valid) {
        setValidationError(validation.error);
        clearExportError();
        return;
      }
      setValidationError(null);
      exportReport({ format, from: validation.from, to: validation.to });
      return;
    }

    exportReport({ format });
  }

  const isExportingPdf = Boolean(exportingFormats.pdf);
  const isExportingXlsx = Boolean(exportingFormats.xlsx);
  const periodLabelId = `report-period-label-${report.type}`;

  return (
    <section aria-label={report.title} className="reports-export-section">
      <Card title={report.title} className="reports-export-card">
        <div className="reports-export-body">
          <Typography.Paragraph type="secondary" className="reports-export-description">
            {report.description}
          </Typography.Paragraph>

          {report.requiresPeriod ? (
            <div className="reports-export-field">
              <span id={periodLabelId} className="reports-export-label">
                Kỳ báo cáo
              </span>
              <RangePicker
                className="reports-export-range"
                format="DD/MM/YYYY"
                placeholder={['Từ ngày', 'Đến ngày']}
                aria-labelledby={periodLabelId}
                value={period}
                status={validationError ? 'error' : undefined}
                onChange={handlePeriodChange}
              />
            </div>
          ) : null}

          {validationError ? (
            <Alert
              type="error"
              showIcon
              message={validationError}
              className="reports-export-alert"
            />
          ) : null}

          {exportError ? (
            <Alert
              type="error"
              showIcon
              message={exportError.message}
              description={
                exportError.details.length > 0 ? (
                  <ul className="reports-export-error-list">
                    {exportError.details.map((detail, index) => (
                      <li key={index}>{detail}</li>
                    ))}
                  </ul>
                ) : undefined
              }
              className="reports-export-alert"
            />
          ) : null}

          <div className="reports-export-actions">
            <Button
              icon={<FilePdfOutlined />}
              loading={isExportingPdf}
              disabled={isExportingPdf}
              aria-label={`Xuất PDF ${report.title}`}
              onClick={() => handleExport('pdf')}
            >
              {isExportingPdf ? 'Đang xuất...' : 'PDF'}
            </Button>
            <Button
              icon={<FileExcelOutlined />}
              loading={isExportingXlsx}
              disabled={isExportingXlsx}
              aria-label={`Xuất Excel ${report.title}`}
              onClick={() => handleExport('xlsx')}
            >
              {isExportingXlsx ? 'Đang xuất...' : 'Excel'}
            </Button>
          </div>
        </div>
      </Card>
    </section>
  );
}
