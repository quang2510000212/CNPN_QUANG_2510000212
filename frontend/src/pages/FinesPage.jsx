import { useCallback, useEffect, useRef, useState } from 'react';
import { App as AntdApp, Button, Input, Popconfirm, Select, Table, Tag, Typography } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { ApiErrorState } from '../components/ApiErrorState';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import { DEFAULT_FINES_PAGE_SIZE, useFines } from '../hooks/useFines';
import { formatCurrencyVn, formatDateTimeVn } from '../utils/formatters';
import { FINE_STATUS_META, FINE_TYPE_LABELS, toLabelOptions } from '../utils/loanLabels';
import './FinesPage.css';

const FINE_STATUS_OPTIONS = toLabelOptions(FINE_STATUS_META);

const INITIAL_QUERY = {
  status: null,
  readerQuery: '',
  page: 0,
  size: DEFAULT_FINES_PAGE_SIZE,
};

function buildApiErrorContent(error, fallbackMessage) {
  const trimmedMessage = typeof error?.message === 'string' ? error.message.trim() : '';
  const mainMessage = trimmedMessage ? error.message : fallbackMessage;
  const detailMessages = Array.isArray(error?.errors)
    ? error.errors
        .map((item) => (typeof item?.message === 'string' ? item.message.trim() : ''))
        .filter(Boolean)
    : [];

  if (detailMessages.length === 0) {
    return mainMessage;
  }
  if (!mainMessage) {
    return detailMessages.join('; ');
  }

  return `${mainMessage}: ${detailMessages.join('; ')}`;
}

function buildReceiptErrorContent(error) {
  const detail = buildApiErrorContent(error, '');
  if (!detail || detail === 'Không tải được biên nhận') {
    return 'Không tải được biên nhận';
  }
  return `Không tải được biên nhận: ${detail}`;
}

export function FinesPage() {
  const { message } = AntdApp.useApp();
  const [readerQueryDraft, setReaderQueryDraft] = useState('');
  const [query, setQuery] = useState(INITIAL_QUERY);
  const [payingFineId, setPayingFineId] = useState(null);
  const [downloadingReceiptIds, setDownloadingReceiptIds] = useState(() => new Set());
  const isPayingRef = useRef(false);
  const downloadingReceiptControllersRef = useRef(new Map());

  useEffect(() => {
    const controllers = downloadingReceiptControllersRef.current;
    return () => {
      for (const controller of controllers.values()) {
        controller.abort();
      }
      controllers.clear();
    };
  }, []);

  const handleStepBackPage = useCallback(() => {
    setQuery((prev) => ({
      ...prev,
      page: Math.max(0, prev.page - 1),
    }));
  }, []);

  const { items, totalItems, hasLoaded, isLoading, error, reload, collectFine, downloadReceipt } =
    useFines(query, { onStepBackPage: handleStepBackPage });

  const hasActiveFilters =
    Boolean(query.status) || Boolean(query.readerQuery) || readerQueryDraft.trim() !== '';

  function handleSearchSubmit(event) {
    event.preventDefault();
    setQuery((prev) => ({
      ...prev,
      readerQuery: readerQueryDraft.trim(),
      page: 0,
    }));
  }

  function handleStatusChange(value) {
    setQuery((prev) => ({
      ...prev,
      readerQuery: readerQueryDraft.trim(),
      status: value ?? null,
      page: 0,
    }));
  }

  function handleResetFilters() {
    setReaderQueryDraft('');
    setQuery(INITIAL_QUERY);
  }

  function handleTableChange(pagination) {
    const nextPage = Math.max(0, (pagination.current || 1) - 1);
    setQuery((prev) => ({
      ...prev,
      page: nextPage,
    }));
  }

  async function handlePayFine(fine) {
    if (isPayingRef.current) {
      return;
    }
    isPayingRef.current = true;
    setPayingFineId(fine.id);

    try {
      const paidFine = await collectFine(fine.id);
      message.success(`Đã thu ${formatCurrencyVn(paidFine.amount)}`);
    } catch (err) {
      if (err?.status === 409 && err?.code === 'FINE_ALREADY_PAID') {
        message.error(buildApiErrorContent(err, 'Khoản phạt này đã được thu.'));
        reload();
      } else if (err?.status !== 403) {
        message.error(buildApiErrorContent(err, 'Không thu được tiền phạt.'));
        if (err?.status === 404) {
          reload();
        }
      }
    } finally {
      isPayingRef.current = false;
      setPayingFineId(null);
    }
  }

  async function handleDownloadReceipt(fine) {
    const controllers = downloadingReceiptControllersRef.current;
    if (controllers.has(fine.id)) {
      return;
    }

    const controller = new AbortController();
    controllers.set(fine.id, controller);
    setDownloadingReceiptIds((prev) => {
      const next = new Set(prev);
      next.add(fine.id);
      return next;
    });

    try {
      await downloadReceipt(fine.id, { signal: controller.signal });
    } catch (err) {
      if (controller.signal.aborted || err?.name === 'AbortError') {
        return;
      }
      message.error(buildReceiptErrorContent(err));
    } finally {
      controllers.delete(fine.id);
      if (!controller.signal.aborted) {
        setDownloadingReceiptIds((prev) => {
          if (!prev.has(fine.id)) {
            return prev;
          }
          const next = new Set(prev);
          next.delete(fine.id);
          return next;
        });
      }
    }
  }

  const columns = [
    {
      title: 'Mã',
      dataIndex: 'id',
      key: 'id',
      render: (id) => <span className="fines-nowrap">{id ?? '—'}</span>,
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
          <div className="fines-cell-stack">
            <span className="table-wrap-text table-wrap-text--narrow">
              {reader.fullName || '—'}
            </span>
            {reader.cardNumber ? (
              <Typography.Text type="secondary" className="fines-cell-meta">
                {reader.cardNumber}
              </Typography.Text>
            ) : null}
          </div>
        );
      },
    },
    {
      title: 'Sách',
      dataIndex: 'book',
      key: 'book',
      render: (book, fine) => {
        if (!book?.title && !fine?.barcode) {
          return '—';
        }
        return (
          <div className="fines-cell-stack">
            <span className="table-wrap-text">{book?.title || '—'}</span>
            {fine?.barcode ? (
              <Typography.Text type="secondary" className="fines-cell-meta">
                {fine.barcode}
              </Typography.Text>
            ) : null}
          </div>
        );
      },
    },
    {
      title: 'Lý do',
      dataIndex: 'type',
      key: 'type',
      render: (type) => (
        <span className="fines-nowrap">{FINE_TYPE_LABELS[type] || type || '—'}</span>
      ),
    },
    {
      title: 'Số tiền',
      dataIndex: 'amount',
      key: 'amount',
      align: 'right',
      render: (amount) => (
        <span className="fines-nowrap">
          {amount !== null && amount !== undefined ? formatCurrencyVn(amount) : '—'}
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const meta = FINE_STATUS_META[status];
        if (!meta) {
          return <Tag>{status || '—'}</Tag>;
        }
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Ngày phát sinh',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (createdAt) => (
        <span className="fines-nowrap">{createdAt ? formatDateTimeVn(createdAt) : '—'}</span>
      ),
    },
    {
      title: 'Ngày thu',
      dataIndex: 'paidAt',
      key: 'paidAt',
      render: (paidAt) => (
        <span className="fines-nowrap">{paidAt ? formatDateTimeVn(paidAt) : '—'}</span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_value, fine) => {
        const readerName = fine?.reader?.fullName || 'độc giả';

        if (fine?.status === 'UNPAID') {
          const hasAmount = fine.amount !== null && fine.amount !== undefined;
          const amountLabel = hasAmount ? formatCurrencyVn(fine.amount) : '—';
          const isPaying = payingFineId === fine.id;

          return (
            <Popconfirm
              title={`Thu ${amountLabel} tiền phạt của ${readerName}?`}
              description="Thao tác này không thể hoàn tác."
              okText="Xác nhận thu"
              cancelText="Hủy"
              disabled={payingFineId !== null}
              okButtonProps={{ loading: isPaying, disabled: isPaying }}
              onConfirm={() => handlePayFine(fine)}
            >
              <Button
                size="small"
                type="primary"
                loading={isPaying}
                disabled={payingFineId !== null}
                aria-label={`Thu tiền khoản phạt ${fine.id} của ${readerName}`}
              >
                Thu tiền
              </Button>
            </Popconfirm>
          );
        }

        if (fine?.status === 'PAID') {
          const isDownloading = downloadingReceiptIds.has(fine.id);
          return (
            <Button
              size="small"
              loading={isDownloading}
              disabled={isDownloading}
              aria-label={`Tải biên nhận khoản phạt ${fine.id} của ${readerName}`}
              onClick={() => handleDownloadReceipt(fine)}
            >
              Biên nhận
            </Button>
          );
        }

        return '—';
      },
    },
  ];

  if (error?.status === 403) {
    return <ApiErrorState error={error} />;
  }

  let tableContent;
  if (error) {
    tableContent = (
      <ApiErrorState error={error} title="Không tải được danh sách" onRetry={reload} />
    );
  } else if (isLoading && !hasLoaded) {
    tableContent = <LoadingState label="Đang tải danh sách khoản phạt" />;
  } else if (!isLoading && items.length === 0) {
    tableContent = <EmptyState description="Không có khoản phạt nào" />;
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
          showTotal: (total) => `Tổng ${total} khoản phạt`,
        }}
      />
    );
  }

  return (
    <section aria-labelledby="fines-page-title">
      <div className="fines-page-header">
        <Typography.Title level={2} id="fines-page-title" className="fines-page-title">
          Thu tiền phạt
        </Typography.Title>
      </div>

      <form className="fines-filter-form" role="search" onSubmit={handleSearchSubmit}>
        <Input
          className="fines-filter-reader"
          allowClear
          placeholder="Tìm độc giả theo tên, mã thẻ, email..."
          aria-label="Tìm độc giả theo tên, mã thẻ hoặc email"
          value={readerQueryDraft}
          onChange={(event) => setReaderQueryDraft(event.target.value)}
        />
        <Select
          className="fines-filter-select"
          aria-label="Trạng thái khoản phạt"
          allowClear
          placeholder="Trạng thái"
          options={FINE_STATUS_OPTIONS}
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
    </section>
  );
}
