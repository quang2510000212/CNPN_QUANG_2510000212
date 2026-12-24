import { useState } from 'react';
import { Button, Input, Select, Space, Table, Tag, Typography } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { ApiErrorState } from '../components/ApiErrorState';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import { ReaderDetailDrawer } from '../components/readers/ReaderDetailDrawer';
import { DEFAULT_READERS_PAGE_SIZE, useReaders } from '../hooks/useReaders';
import { formatDateVn, getReaderCardStatus, getReaderTypeLabel } from '../utils/accountFormatters';
import './ReadersPage.css';

const READER_TYPE_OPTIONS = [
  { value: 'STUDENT', label: 'Sinh viên' },
  { value: 'LECTURER', label: 'Giảng viên' },
];

const READER_STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Đang hoạt động' },
  { value: 'LOCKED', label: 'Đã khóa' },
];

const INITIAL_QUERY = {
  q: '',
  type: null,
  status: null,
  page: 0,
  size: DEFAULT_READERS_PAGE_SIZE,
  sort: null,
};

function getSortOrder(activeSort, field) {
  if (activeSort === `${field},asc`) {
    return 'ascend';
  }
  if (activeSort === `${field},desc`) {
    return 'descend';
  }
  return null;
}

export function ReadersPage() {
  const [keywordDraft, setKeywordDraft] = useState('');
  const [query, setQuery] = useState(INITIAL_QUERY);
  const [selectedReaderId, setSelectedReaderId] = useState(null);

  const { items, totalItems, hasLoaded, isLoading, error, reload } = useReaders(query);

  const hasActiveFilters =
    Boolean(query.q) ||
    Boolean(query.type) ||
    Boolean(query.status) ||
    Boolean(query.sort) ||
    keywordDraft.trim() !== '';

  function handleSearchSubmit(event) {
    event.preventDefault();
    setQuery((prev) => ({
      ...prev,
      q: keywordDraft.trim(),
      page: 0,
    }));
  }

  function handleTypeChange(value) {
    setQuery((prev) => ({
      ...prev,
      q: keywordDraft.trim(),
      type: value ?? null,
      page: 0,
    }));
  }

  function handleStatusChange(value) {
    setQuery((prev) => ({
      ...prev,
      q: keywordDraft.trim(),
      status: value ?? null,
      page: 0,
    }));
  }

  function handleResetFilters() {
    setKeywordDraft('');
    setQuery(INITIAL_QUERY);
  }

  function handleTableChange(pagination, _tableFilters, sorter, extra) {
    if (extra?.action === 'sort') {
      const activeSorter = Array.isArray(sorter) ? sorter[0] : sorter;
      let nextSort = null;
      if (activeSorter?.field && activeSorter?.order) {
        const direction = activeSorter.order === 'ascend' ? 'asc' : 'desc';
        nextSort = `${activeSorter.field},${direction}`;
      }
      setQuery((prev) => ({
        ...prev,
        sort: nextSort,
        page: 0,
      }));
      return;
    }

    const nextPage = Math.max(0, (pagination.current || 1) - 1);
    setQuery((prev) => ({
      ...prev,
      page: nextPage,
    }));
  }

  const columns = [
    {
      title: 'Mã thẻ',
      dataIndex: 'cardNumber',
      key: 'cardNumber',
      sorter: true,
      sortOrder: getSortOrder(query.sort, 'cardNumber'),
      render: (cardNumber) => <span className="readers-nowrap">{cardNumber}</span>,
    },
    {
      title: 'Họ tên',
      dataIndex: 'fullName',
      key: 'fullName',
      sorter: true,
      sortOrder: getSortOrder(query.sort, 'fullName'),
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: 'SĐT',
      dataIndex: 'phone',
      key: 'phone',
      render: (phone) => <span className="readers-nowrap">{phone || '—'}</span>,
    },
    {
      title: 'Loại',
      dataIndex: 'type',
      key: 'type',
      render: (type) => getReaderTypeLabel(type),
    },
    {
      title: 'Hạn thẻ',
      dataIndex: 'cardExpiryDate',
      key: 'cardExpiryDate',
      sorter: true,
      sortOrder: getSortOrder(query.sort, 'cardExpiryDate'),
      render: (cardExpiryDate, reader) => {
        const cardStatus = getReaderCardStatus(reader);
        return (
          <Space size="small" wrap>
            <span className="readers-nowrap">{formatDateVn(cardExpiryDate)}</span>
            {reader.status === 'LOCKED' && cardStatus.isExpired ? (
              <Tag color="warning">Hết hạn</Tag>
            ) : null}
          </Space>
        );
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (_status, reader) => {
        const cardStatus = getReaderCardStatus(reader);
        return <Tag color={cardStatus.color}>{cardStatus.label}</Tag>;
      },
    },
    {
      title: 'Đang mượn',
      dataIndex: 'openLoanCount',
      key: 'openLoanCount',
      align: 'right',
      render: (count) => count ?? 0,
    },
    {
      title: 'Phạt chưa đóng',
      dataIndex: 'unpaidFineCount',
      key: 'unpaidFineCount',
      align: 'right',
      render: (count) => count ?? 0,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_value, reader) => (
        <Button
          size="small"
          aria-label={`Xem chi tiết độc giả ${reader.fullName}`}
          onClick={() => setSelectedReaderId(reader.id)}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  if (error?.status === 403) {
    return <ApiErrorState error={error} />;
  }

  let tableContent;
  if (error) {
    tableContent = (
      <ApiErrorState error={error} title="Không tải được danh sách độc giả" onRetry={reload} />
    );
  } else if (isLoading && !hasLoaded) {
    tableContent = <LoadingState label="Đang tải danh sách độc giả" />;
  } else if (!isLoading && items.length === 0) {
    tableContent = <EmptyState description="Không có độc giả phù hợp" />;
  } else {
    tableContent = (
      <Table
        rowKey="id"
        columns={columns}
        dataSource={items}
        loading={isLoading}
        onChange={handleTableChange}
        scroll={{ x: 'max-content' }}
        pagination={{
          current: query.page + 1,
          pageSize: query.size,
          total: totalItems,
          showSizeChanger: false,
          showTotal: (total) => `Tổng ${total} độc giả`,
        }}
      />
    );
  }

  return (
    <section aria-labelledby="readers-page-title">
      <Typography.Title level={2} id="readers-page-title">
        Quản lý độc giả
      </Typography.Title>

      <form className="readers-filter-form" role="search" onSubmit={handleSearchSubmit}>
        <Input
          className="readers-filter-keyword"
          allowClear
          placeholder="Tìm theo mã thẻ, họ tên hoặc email..."
          aria-label="Từ khóa tìm kiếm độc giả"
          value={keywordDraft}
          onChange={(event) => setKeywordDraft(event.target.value)}
        />
        <Select
          className="readers-filter-select"
          aria-label="Loại độc giả"
          allowClear
          placeholder="Loại độc giả"
          options={READER_TYPE_OPTIONS}
          value={query.type}
          onChange={handleTypeChange}
        />
        <Select
          className="readers-filter-select"
          aria-label="Trạng thái thẻ"
          allowClear
          placeholder="Trạng thái"
          options={READER_STATUS_OPTIONS}
          value={query.status}
          onChange={handleStatusChange}
        />
        <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>
          Tìm kiếm
        </Button>
        <Button onClick={handleResetFilters} disabled={!hasActiveFilters}>
          Xóa bộ lọc
        </Button>
      </form>

      {tableContent}

      <ReaderDetailDrawer
        readerId={selectedReaderId}
        open={selectedReaderId !== null}
        onClose={() => setSelectedReaderId(null)}
      />
    </section>
  );
}
