import { useState } from 'react';
import { Tabs, Typography } from 'antd';
import { DashboardOverviewTab } from '../components/reports/DashboardOverviewTab';

const REPORT_TABS = {
  OVERVIEW: 'overview',
};

export function ReportsPage() {
  const [activeTab, setActiveTab] = useState(REPORT_TABS.OVERVIEW);

  return (
    <section aria-labelledby="reports-page-title">
      <Typography.Title level={2} id="reports-page-title">
        Dashboard và báo cáo
      </Typography.Title>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: REPORT_TABS.OVERVIEW,
            label: 'Tổng quan',
            children: <DashboardOverviewTab />,
          },
        ]}
      />
    </section>
  );
}
