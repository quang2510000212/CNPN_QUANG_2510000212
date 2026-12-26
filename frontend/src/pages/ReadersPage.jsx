import { useCallback, useEffect, useRef, useState } from 'react';
import {
  App as AntdApp,
  Button,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { exportReaders } from '../api/readersApi';
import { usePermission } from '../auth/authContext';
import { ApiErrorState } from '../components/ApiErrorState';
import { EmptyState } from '../components/EmptyState';
import { ExportExcelButton } from '../components/ExportExcelButton';
import { LoadingState } from '../components/LoadingState';
import { ExtendCardModal } from '../components/readers/ExtendCardModal';
import { ReaderDetailDrawer } from '../components/readers/ReaderDetailDrawer';
import { ReaderFormModal } from '../components/readers/ReaderFormModal';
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
  const { message } = AntdApp.useApp();
  const canViewReaders = usePermission('READER_VIEW');
  const canManageReaders = usePermission('READER_MANAGE');
  const [keywordDraft, setKeywordDraft] = useState('');
  const [query, setQuery] = useState(INITIAL_QUERY);
  const [selectedReaderId, setSelectedReaderId] = useState(null);
  const [formModalState, setFormModalState] = useState({ open: false, reader: null });
  const [extendingReader, setExtendingReader] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const isUpdatingStatusRef = useRef(false);
  const exportControllerRef = useRef(null);

  useEffect(() => {
    return () => {
      exportControllerRef.current?.abort();
    };
  }, []);

  const handleStepBackPage = useCallback(() => {
    setQuery((prev) => ({
      ...prev,
      page: Math.max(0, prev.page - 1),
    }));
  }, []);

  const {
    items,
    totalItems,
    hasLoaded,
    isLoading,
    error,
    reload,
    addReader,
    editReader,
    extendCard,
    changeReaderStatus,
  } = useReaders(query, { onStepBackPage: handleStepBackPage });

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

  async function handleExportReaders() {
    const controller = new AbortController();
    exportControllerRef.current = controller;
    try {
      await exportReaders(
        { q: query.q, type: query.type, status: query.status },
        { signal: controller.signal },
      );
    } finally {
      if (exportControllerRef.current === controller) {
        exportControllerRef.current = null;
      }
    }
  }

  async function handleFormSubmit(payload) {
    if (formModalState.reader) {
      await editReader(formModalState.reader.id, payload);
    } else {
      await addReader(payload);
    }
  }

  async function handleToggleStatus(reader, nextStatus) {
    if (isUpdatingStatusRef.current) {
      return;
    }
    isUpdatingStatusRef.current = true;
    setUpdatingStatusId(reader.id);

    try {
      await changeReaderStatus(reader.id, nextStatus);
      const successText =
        nextStatus === 'LOCKED'
          ? `Đã khóa thẻ độc giả ${reader.fullName}.`
          : `Đã mở khóa thẻ độc giả ${reader.fullName}.`;
      message.success(successText);
    } catch (err) {
      if (err?.status !== 403) {
        message.error(err?.message || 'Không cập nhật được trạng thái thẻ.');
      }
      if (err?.status === 404) {
        reload();
      }
    } finally {
      isUpdatingStatusRef.current = false;
      setUpdatingStatusId(null);
    }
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
      render: (fullName) => (
        <span className="table-wrap-text table-wrap-text--narrow">{fullName}</span>
      ),
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      render: (email) => <span className="table-wrap-text table-wrap-text--narrow">{email}</span>,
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
      render: (type) => <span className="readers-nowrap">{getReaderTypeLabel(type)}</span>,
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
      title: <span className="table-nowrap">Đang mượn</span>,
      dataIndex: 'openLoanCount',
      key: 'openLoanCount',
      align: 'right',
      render: (count) => count ?? 0,
    },
    {
      title: <span className="table-nowrap">Phạt chưa đóng</span>,
      dataIndex: 'unpaidFineCount',
      key: 'unpaidFineCount',
      align: 'right',
      render: (count) => count ?? 0,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_value, reader) => {
        const isLocked = reader.status === 'LOCKED';
        const isUpdating = updatingStatusId === reader.id;
        return (
          <Space size="small" wrap>
            <Button
              size="small"
              aria-label={`Xem chi tiết độc giả ${reader.fullName}`}
              onClick={() => setSelectedReaderId(reader.id)}
            >
              Chi tiết
            </Button>
            {canManageReaders ? (
              <>
                <Button
                  size="small"
                  aria-label={`Sửa độc giả ${reader.fullName}`}
                  onClick={() => setFormModalState({ open: true, reader })}
                >
                  Sửa
                </Button>
                <Button
                  size="small"
                  aria-label={`Gia hạn thẻ độc giả ${reader.fullName}`}
                  onClick={() => setExtendingReader(reader)}
                >
                  Gia hạn
                </Button>
                {isLocked ? (
                  <Popconfirm
                    title={`Mở khóa thẻ độc giả ${reader.fullName}?`}
                    description="Thẻ độc giả sẽ hoạt động trở lại."
                    okText="Mở khóa"
                    cancelText="Hủy"
                    onConfirm={() => handleToggleStatus(reader, 'ACTIVE')}
                  >
                    <Button
                      size="small"
                      loading={isUpdating}
                      disabled={isUpdating}
                      aria-label={`Mở khóa thẻ độc giả ${reader.fullName}`}
                    >
                      Mở khóa
                    </Button>
                  </Popconfirm>
                ) : (
                  <Popconfirm
                    title={`Khóa thẻ độc giả ${reader.fullName}?`}
                    description="Độc giả sẽ không thể mượn sách, đặt trước hoặc gia hạn khi thẻ bị khóa."
                    okText="Khóa"
                    cancelText="Hủy"
                    okButtonProps={{ danger: true }}
                    onConfirm={() => handleToggleStatus(reader, 'LOCKED')}
                  >
                    <Button
                      size="small"
                      danger
                      loading={isUpdating}
                      disabled={isUpdating}
                      aria-label={`Khóa thẻ độc giả ${reader.fullName}`}
                    >
                      Khóa
                    </Button>
                  </Popconfirm>
                )}
              </>
            ) : null}
          </Space>
        );
      },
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
          showTotal: (total) => `Tổng ${total} độc giả`,
        }}
      />
    );
  }

  return (
    <section aria-labelledby="readers-page-title">
      <div className="readers-page-header">
        <Typography.Title level={2} id="readers-page-title" className="readers-page-title">
          Quản lý độc giả
        </Typography.Title>
        {canViewReaders || canManageReaders ? (
          <Space size="small" wrap>
            {canViewReaders ? <ExportExcelButton onExport={handleExportReaders} /> : null}
            {canManageReaders ? (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => setFormModalState({ open: true, reader: null })}
              >
                Thêm độc giả
              </Button>
            ) : null}
          </Space>
        ) : null}
      </div>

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

      {formModalState.open ? (
        <ReaderFormModal
          editingReader={formModalState.reader}
          onSubmit={handleFormSubmit}
          onCancel={() => setFormModalState({ open: false, reader: null })}
        />
      ) : null}

      {extendingReader ? (
        <ExtendCardModal
          reader={extendingReader}
          onSubmit={extendCard}
          onCancel={() => setExtendingReader(null)}
        />
      ) : null}
    </section>
  );
}
