import { useState } from 'react';
import { Tabs, Typography } from 'antd';
import { LoanHistoryTab } from '../components/myBooks/LoanHistoryTab';
import { MyFinesTab } from '../components/myBooks/MyFinesTab';
import { OpenLoansTab } from '../components/myBooks/OpenLoansTab';

const MY_BOOKS_TABS = {
  OPEN: 'open',
  RETURNED: 'returned',
  FINES: 'fines',
};

export function MyBooksPage() {
  const [activeTab, setActiveTab] = useState(MY_BOOKS_TABS.OPEN);

  return (
    <section aria-labelledby="my-books-page-title">
      <Typography.Title level={2} id="my-books-page-title">
        Sách của tôi
      </Typography.Title>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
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
          {
            key: MY_BOOKS_TABS.FINES,
            label: 'Phạt',
            children: <MyFinesTab />,
          },
        ]}
      />
    </section>
  );
}
