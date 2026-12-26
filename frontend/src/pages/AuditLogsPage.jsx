import { useState } from 'react';
import { Alert, Button, DatePicker, Input, Select, Table, Tag, Typography } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { ApiErrorState } from '../components/ApiErrorState';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import { DEFAULT_AUDIT_PAGE_SIZE, useAuditLogs } from '../hooks/useAuditLogs';
import {
  AUDIT_ACTION_OPTIONS,
  getAuditActionColor,
  getAuditActionLabel,
} from '../utils/auditActions';
import { formatDateTimeVn } from '../utils/formatters';
import './AuditLogsPage.css';

const INITIAL_QUERY = {
  username: '',
  action: null,
  from: null,
  to: null,
  page: 0,
  size: DEFAULT_AUDIT_PAGE_SIZE,
};

export function AuditLogsPage() {
  const [usernameDraft, setUsernameDraft] = useState('');
  const [fromDate, setFromDate] = useState(null);
  const [toDate, setToDate] = useState(null);
  const [query, setQuery] = useState(INITIAL_QUERY);

  const isDateRangeInvalid = Boolean(fromDate && toDate && fromDate.isAfter(toDate, 'day'));

  const { items, totalItems, hasLoaded, isLoading, error, reload } = useAuditLogs(query, {
    enabled: !isDateRangeInvalid,
  });

  const hasActiveFilters =
    Boolean(query.username) ||
    Boolean(query.action) ||
    Boolean(query.from) ||
    Boolean(query.to) ||
    Boolean(fromDate) ||
    Boolean(toDate) ||
    usernameDraft.trim() !== '';

  function handleSearchSubmit(event) {
    event.preventDefault();
    if (isDateRangeInvalid) {
      return;
    }
    setQuery((prev) => ({
      ...prev,
      username: usernameDraft.trim(),
      page: 0,
    }));
  }

  function handleActionChange(value) {
    if (isDateRangeInvalid) {
      return;
    }
    setQuery((prev) => ({
      ...prev,
      username: usernameDraft.trim(),
      action: value ?? null,
      page: 0,
    }));
  }

  function handleFromDateChange(value) {
    setFromDate(value);
    const nextFrom = value ? value.format('YYYY-MM-DD') : null;
    const isNextInvalid = Boolean(value && toDate && value.isAfter(toDate, 'day'));
    if (isNextInvalid) {
      return;
    }
    setQuery((prev) => ({
      ...prev,
      username: usernameDraft.trim(),
      from: nextFrom,
      to: toDate ? toDate.format('YYYY-MM-DD') : null,
      page: 0,
    }));
  }

  function handleToDateChange(value) {
    setToDate(value);
    const nextTo = value ? value.format('YYYY-MM-DD') : null;
    const isNextInvalid = Boolean(fromDate && value && fromDate.isAfter(value, 'day'));
    if (isNextInvalid) {
      return;
    }
    setQuery((prev) => ({
      ...prev,
      username: usernameDraft.trim(),
      from: fromDate ? fromDate.format('YYYY-MM-DD') : null,
      to: nextTo,
      page: 0,
    }));
  }

  function handleResetFilters() {
    setUsernameDraft('');
    setFromDate(null);
    setToDate(null);
    setQuery(INITIAL_QUERY);
  }

  function handleTableChange(pagination) {
    const nextPage = Math.max(0, (pagination.current || 1) - 1);
    setQuery((prev) => ({
      ...prev,
      page: nextPage,
    }));
  }

  function isDisabledFromDate(current) {
    return Boolean(current && toDate) && current.isAfter(toDate, 'day');
  }

  function isDisabledToDate(current) {
    return Boolean(current && fromDate) && current.isBefore(fromDate, 'day');
  }

  const columns = [
    {
      title: 'Thời gian',
      dataIndex: 'occurredAt',
      key: 'occurredAt',
      render: (occurredAt) => (
        <span className="audit-nowrap">{occurredAt ? formatDateTimeVn(occurredAt) : '—'}</span>
      ),
    },
    {
      title: 'Người dùng',
      dataIndex: 'username',
      key: 'username',
      render: (username) => (
        <span className="table-wrap-text table-wrap-text--narrow">{username || '—'}</span>
      ),
    },
    {
      title: 'Hành động',
      dataIndex: 'action',
      key: 'action',
      render: (action) => (
        <Tag color={getAuditActionColor(action)}>{getAuditActionLabel(action)}</Tag>
      ),
    },
    {
      title: 'Đối tượng',
      dataIndex: 'entityType',
      key: 'entityType',
      render: (entityType) => <span className="audit-nowrap">{entityType || '—'}</span>,
    },
    {
      title: 'Mã đối tượng',
      dataIndex: 'entityId',
      key: 'entityId',
      render: (entityId) => (
        <span className="table-wrap-text table-wrap-text--narrow">{entityId || '—'}</span>
      ),
    },
    {
      title: 'Chi tiết',
      dataIndex: 'detail',
      key: 'detail',
      render: (detail) => <span className="table-wrap-text">{detail || '—'}</span>,
    },
    {
      title: 'Địa chỉ IP',
      dataIndex: 'ipAddress',
      key: 'ipAddress',
      render: (ipAddress) => <span className="audit-nowrap">{ipAddress || '—'}</span>,
    },
  ];

  if (error?.status === 403) {
    return <ApiErrorState error={error} />;
  }

  let tableContent;
  if (isDateRangeInvalid) {
    tableContent = null;
  } else if (error) {
    tableContent = (
      <ApiErrorState error={error} title="Không tải được nhật ký hoạt động" onRetry={reload} />
    );
  } else if (isLoading && !hasLoaded) {
    tableContent = <LoadingState label="Đang tải nhật ký hoạt động" />;
  } else if (!isLoading && items.length === 0) {
    tableContent = <EmptyState description="Không có bản ghi nhật ký" />;
  } else {
    tableContent = (
      <Table
        rowKey="id"
        size="middle"
        columns={columns}
        dataSource={items}
        loading={isLoading}
        onChange={handleTableChange}
        scroll={{ x: true }}
        pagination={{
          current: query.page + 1,
          pageSize: query.size,
          total: totalItems,
          showSizeChanger: false,
          showTotal: (total) => `Tổng ${total} bản ghi`,
        }}
      />
    );
  }

  return (
    <section aria-labelledby="audit-logs-page-title">
      <Typography.Title level={2} id="audit-logs-page-title">
        Nhật ký hoạt động
      </Typography.Title>

      <form className="audit-filter-form" role="search" onSubmit={handleSearchSubmit}>
        <div className="audit-filter-row">
          <Input
            className="audit-filter-username"
            allowClear
            placeholder="Tên đăng nhập..."
            aria-label="Tên đăng nhập"
            value={usernameDraft}
            onChange={(event) => setUsernameDraft(event.target.value)}
          />
          <Select
            className="audit-filter-action"
            aria-label="Hành động"
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Hành động"
            options={AUDIT_ACTION_OPTIONS}
            value={query.action}
            onChange={handleActionChange}
          />
          <DatePicker
            className="audit-filter-date"
            format="DD/MM/YYYY"
            placeholder="Từ ngày"
            aria-label="Từ ngày"
            allowClear
            value={fromDate}
            status={isDateRangeInvalid ? 'error' : undefined}
            disabledDate={isDisabledFromDate}
            onChange={handleFromDateChange}
          />
          <DatePicker
            className="audit-filter-date"
            format="DD/MM/YYYY"
            placeholder="Đến ngày"
            aria-label="Đến ngày"
            allowClear
            value={toDate}
            status={isDateRangeInvalid ? 'error' : undefined}
            disabledDate={isDisabledToDate}
            onChange={handleToDateChange}
          />
          <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>
            Tìm kiếm
          </Button>
          <Button onClick={handleResetFilters} disabled={!hasActiveFilters}>
            Xóa bộ lọc
          </Button>
        </div>

        {isDateRangeInvalid ? (
          <Alert type="error" showIcon message="Từ ngày không được sau đến ngày" />
        ) : null}
      </form>

      {tableContent}
    </section>
  );
}
