import { useState } from 'react';
import { Tabs, Typography } from 'antd';
import { CATALOG_KINDS } from '../api/catalogApi';
import { CatalogTab } from '../components/catalog/CatalogTab';
import { CATALOG_TAB_CONFIGS } from '../components/catalog/catalogConfig';

export function CatalogManagementPage() {
  const [activeTab, setActiveTab] = useState(CATALOG_KINDS.CATEGORIES);

  return (
    <section aria-labelledby="catalog-management-page-title">
      <Typography.Title level={2} id="catalog-management-page-title">
        Danh mục
      </Typography.Title>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={CATALOG_TAB_CONFIGS.map((config) => ({
          key: config.kind,
          label: config.tabLabel,
          children: <CatalogTab kind={config.kind} />,
        }))}
      />
    </section>
  );
}
