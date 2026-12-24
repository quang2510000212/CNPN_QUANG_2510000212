import { useState } from 'react';
import { Tabs, Typography } from 'antd';
import { LoansTab } from '../components/loans/LoansTab';
import { ReservationsTab } from '../components/loans/ReservationsTab';
import './LoansPage.css';

const TAB_KEYS = {
  LOANS: 'loans',
  RESERVATIONS: 'reservations',
};

export function LoansPage() {
  const [activeTab, setActiveTab] = useState(TAB_KEYS.LOANS);

  return (
    <section aria-labelledby="loans-page-title">
      <Typography.Title level={2} id="loans-page-title">
        Phiếu mượn và đặt trước
      </Typography.Title>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: TAB_KEYS.LOANS,
            label: 'Phiếu mượn',
            children: <LoansTab />,
          },
          {
            key: TAB_KEYS.RESERVATIONS,
            label: 'Đặt trước',
            children: <ReservationsTab />,
          },
        ]}
      />
    </section>
  );
}
