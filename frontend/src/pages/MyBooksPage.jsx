import { useState } from 'react';
import { Tabs, Typography } from 'antd';
import { usePermission } from '../auth/authContext';
import { LoanHistoryTab } from '../components/myBooks/LoanHistoryTab';
import { MyFinesTab } from '../components/myBooks/MyFinesTab';
import { MyReservationsTab } from '../components/myBooks/MyReservationsTab';
import { OpenLoansTab } from '../components/myBooks/OpenLoansTab';

const MY_BOOKS_TABS = {
  OPEN: 'open',
  RETURNED: 'returned',
  RESERVATIONS: 'reservations',
  FINES: 'fines',
};

export function MyBooksPage() {
  const [activeTab, setActiveTab] = useState(MY_BOOKS_TABS.OPEN);
  const canReserveOwn = usePermission('RESERVATION_OWN');
  const resolvedActiveTab =
    activeTab === MY_BOOKS_TABS.RESERVATIONS && !canReserveOwn ? MY_BOOKS_TABS.OPEN : activeTab;

  const tabItems = [
    {
      key: MY_BOOKS_TABS.OPEN,
      label: 'Đang mượn',
      children: <OpenLoansTab />,
    },
    {
      key: MY_BOOKS_TABS.RETURNED,
      label: 'Lịch sử',
      children: <LoanHistoryTab />,
    },
    ...(canReserveOwn
      ? [
          {
            key: MY_BOOKS_TABS.RESERVATIONS,
            label: 'Đặt trước',
            children: <MyReservationsTab />,
          },
        ]
      : []),
    {
      key: MY_BOOKS_TABS.FINES,
      label: 'Phạt',
      children: <MyFinesTab />,
    },
  ];

  return (
    <section aria-labelledby="my-books-page-title">
      <Typography.Title level={2} id="my-books-page-title">
        Sách của tôi
      </Typography.Title>
      <Tabs activeKey={resolvedActiveTab} onChange={setActiveTab} items={tabItems} />
    </section>
  );
}
