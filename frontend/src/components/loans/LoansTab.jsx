import { useEffect, useRef, useState } from 'react';
import { Button, Checkbox, Input, Select, Space, Table, Tag, Typography } from 'antd';
import { DownOutlined, RightOutlined, SearchOutlined } from '@ant-design/icons';
import { exportLoans } from '../../api/loansApi';
import { usePermission } from '../../auth/authContext';
import { useLoanDetails } from '../../hooks/useLoanDetails';
import { DEFAULT_LOANS_PAGE_SIZE, useLoans } from '../../hooks/useLoans';
import { formatDateVn } from '../../utils/accountFormatters';
import { LOAN_STATUS_META, toLabelOptions } from '../../utils/loanLabels';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { ExportExcelButton } from '../ExportExcelButton';
import { LoadingState } from '../LoadingState';
import { LoanItemsTable } from './LoanItemsTable';

const LOAN_STATUS_OPTIONS = toLabelOptions(LOAN_STATUS_META);

const INITIAL_QUERY = {
  readerQuery: '',
  status: null,
  overdue: false,
  page: 0,
  size: DEFAULT_LOANS_PAGE_SIZE,
};

export function LoansTab() {
  const canCreateLoans = usePermission('LOAN_CREATE');
  const [readerQueryDraft, setReaderQueryDraft] = useState('');
  const [query, setQuery] = useState(INITIAL_QUERY);
  const [expandedRowKeys, setExpandedRowKeys] = useState([]);
  const exportControllerRef = useRef(null);

  useEffect(() => {
    return () => {
      exportControllerRef.current?.abort();
    };
  }, []);

  const { items, totalItems, hasLoaded, isLoading, error, reload } = useLoans(query);
  const { detailsById, loadLoanDetail, retryLoanDetail, resetDetails } = useLoanDetails();

  const hasActiveFilters =
    Boolean(query.readerQuery) ||
    Boolean(query.status) ||
    query.overdue ||
    readerQueryDraft.trim() !== '';

  function clearExpandedDetails() {
    setExpandedRowKeys([]);
    resetDetails();
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    clearExpandedDetails();
    setQuery((prev) => ({
      ...prev,
      readerQuery: readerQueryDraft.trim(),
      page: 0,
    }));
  }

  function handleStatusChange(value) {
    clearExpandedDetails();
    setQuery((prev) => ({
      ...prev,
      status: value ?? null,
      page: 0,
    }));
  }

  function handleOverdueChange(event) {
    clearExpandedDetails();
    setQuery((prev) => ({
      ...prev,
      overdue: event.target.checked,
      page: 0,
    }));
  }

  function handleResetFilters() {
    clearExpandedDetails();
    setReaderQueryDraft('');
    setQuery(INITIAL_QUERY);
  }

  function handleTableChange(pagination) {
    clearExpandedDetails();
    const nextPage = Math.max(0, (pagination.current || 1) - 1);
    setQuery((prev) => ({
      ...prev,
      page: nextPage,
    }));
  }

  function handleReload() {
    clearExpandedDetails();
    reload();
  }

  async function handleExportLoans() {
    const controller = new AbortController();
    exportControllerRef.current = controller;
    try {
      await exportLoans(
        { readerQuery: query.readerQuery, status: query.status, overdue: query.overdue },
        { signal: controller.signal },
      );
    } finally {
      if (exportControllerRef.current === controller) {
        exportControllerRef.current = null;
      }
    }
  }

  function handleExpandRow(expanded, record) {
    if (expanded) {
      setExpandedRowKeys((prev) => (prev.includes(record.id) ? prev : [...prev, record.id]));
      loadLoanDetail(record.id);
    } else {
      setExpandedRowKeys((prev) => prev.filter((key) => key !== record.id));
    }
  }

  const columns = [
    {
      title: 'Mã phiếu',
      dataIndex: 'id',
      key: 'id',
      render: (id, loan) => (
        <Space size="small" wrap>
          <span className="loans-nowrap">{id}</span>
          {loan.overdue ? <Tag color="error">Quá hạn</Tag> : null}
        </Space>
      ),
    },
    {
      title: 'Độc giả',
      dataIndex: 'reader',
      key: 'reader',
      render: (reader) => {
        if (!reader) {
          return '—';
        }
        return (
          <div className="loans-reader-cell">
            <span className="table-wrap-text">{reader.fullName || '—'}</span>
            {reader.cardNumber ? (
              <Typography.Text type="secondary" className="loans-reader-card">
                {reader.cardNumber}
              </Typography.Text>
            ) : null}
          </div>
        );
      },
    },
    {
      title: <span className="table-nowrap">Số sách</span>,
      dataIndex: 'itemCount',
      key: 'itemCount',
      align: 'right',
      render: (itemCount) => itemCount ?? 0,
    },
    {
      title: 'Ngày lập',
      dataIndex: 'borrowedDate',
      key: 'borrowedDate',
      render: (borrowedDate) => (
        <span className="loans-nowrap">{borrowedDate ? formatDateVn(borrowedDate) : '—'}</span>
      ),
    },
    {
      title: 'Người lập',
      dataIndex: 'createdBy',
      key: 'createdBy',
      render: (createdBy) => <span className="loans-nowrap">{createdBy || '—'}</span>,
    },
  ];

  if (error?.status === 403) {
    return <ApiErrorState error={error} />;
  }

  let tableContent;
  if (error) {
    tableContent = (
      <ApiErrorState error={error} title="Không tải được danh sách" onRetry={handleReload} />
    );
  } else if (isLoading && !hasLoaded) {
    tableContent = <LoadingState label="Đang tải danh sách phiếu mượn" />;
  } else if (!isLoading && items.length === 0) {
    tableContent = <EmptyState description="Không có phiếu mượn nào" />;
  } else {
    tableContent = (
      <Table
        rowKey="id"
        columns={columns}
        dataSource={items}
        loading={isLoading}
        onChange={handleTableChange}
        scroll={{ x: true }}
        expandable={{
          expandedRowKeys,
          onExpand: handleExpandRow,
          expandIcon: ({ expanded, onExpand, record }) => (
            <Button
              type="text"
              size="small"
              icon={expanded ? <DownOutlined /> : <RightOutlined />}
              aria-expanded={expanded}
              aria-label={
                expanded
                  ? `Thu gọn chi tiết phiếu mượn ${record.id}`
                  : `Xem chi tiết phiếu mượn ${record.id}`
              }
              onClick={(event) => onExpand(record, event)}
            />
          ),
          expandedRowRender: (record) => {
            const detailState = detailsById[record.id];
            return (
              <LoanItemsTable
                loanId={record.id}
                detail={detailState?.data ?? null}
                isLoading={detailState ? detailState.isLoading : true}
                error={detailState?.error ?? null}
                onRetry={() => retryLoanDetail(record.id)}
              />
            );
          },
        }}
        pagination={{
          current: query.page + 1,
          pageSize: query.size,
          total: totalItems,
          showSizeChanger: false,
          showTotal: (total) => `Tổng ${total} phiếu mượn`,
        }}
      />
    );
  }

  return (
    <div>
      <form className="loans-filter-form" role="search" onSubmit={handleSearchSubmit}>
        <Input
          className="loans-filter-keyword"
          allowClear
          placeholder="Tìm độc giả theo tên, mã thẻ hoặc email..."
          aria-label="Tìm độc giả"
          value={readerQueryDraft}
          onChange={(event) => setReaderQueryDraft(event.target.value)}
        />
        <Select
          className="loans-filter-select"
          aria-label="Trạng thái phiếu mượn"
          allowClear
          placeholder="Trạng thái"
          options={LOAN_STATUS_OPTIONS}
          value={query.status}
          onChange={handleStatusChange}
        />
        <Checkbox checked={query.overdue} onChange={handleOverdueChange}>
          Chỉ phiếu quá hạn
        </Checkbox>
        <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>
          Tìm
        </Button>
        <Button onClick={handleResetFilters} disabled={!hasActiveFilters}>
          Xóa bộ lọc
        </Button>
        {canCreateLoans ? <ExportExcelButton onExport={handleExportLoans} /> : null}
      </form>

      {tableContent}
    </div>
  );
}
