import { useRef, useState } from 'react';
import { App as AntdApp, Button, Drawer, Popconfirm, Space, Table, Tag, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { usePermission } from '../../auth/authContext';
import { useBookCopies } from '../../hooks/useBookCopies';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';
import { BookCopyFormModal } from './BookCopyFormModal';
import { getCopyStatusMeta } from './copyConfig';

const NOWRAP_STYLE = { whiteSpace: 'nowrap' };

export function BookCopiesDrawer({ book, onCopiesChanged, onClose }) {
  const canManage = usePermission('BOOK_MANAGE');
  const { message } = AntdApp.useApp();

  const { items, hasLoaded, isLoading, error, reload, addCopy, editCopy, removeCopy } =
    useBookCopies(book.id);

  const [modalState, setModalState] = useState({ open: false, copy: null });
  const [deletingCopyId, setDeletingCopyId] = useState(null);
  const isDeletingRef = useRef(false);

  function openCreateModal() {
    setModalState({ open: true, copy: null });
  }

  function openEditModal(copy) {
    setModalState({ open: true, copy });
  }

  function closeModal() {
    setModalState({ open: false, copy: null });
  }

  async function handleModalSubmit(payload) {
    const result = modalState.copy
      ? await editCopy(modalState.copy.id, payload)
      : await addCopy(payload);
    onCopiesChanged?.();
    return result;
  }

  async function handleDelete(copy) {
    if (isDeletingRef.current) {
      return;
    }
    isDeletingRef.current = true;
    setDeletingCopyId(copy.id);

    try {
      await removeCopy(copy.id);
      message.success(`Đã xóa bản sao ${copy.barcode}.`);
      onCopiesChanged?.();
    } catch (err) {
      if (err?.status !== 403) {
        message.error(err?.message || 'Không xóa được bản sao.');
      }
      if (err?.status === 404) {
        reload();
        onCopiesChanged?.();
      }
    } finally {
      isDeletingRef.current = false;
      setDeletingCopyId(null);
    }
  }

  const columns = [
    {
      title: 'Mã vạch',
      dataIndex: 'barcode',
      key: 'barcode',
      render: (barcode) => (
        <Typography.Text strong style={NOWRAP_STYLE}>
          {barcode}
        </Typography.Text>
      ),
    },
    {
      title: 'Vị trí kệ',
      dataIndex: 'shelfLocation',
      key: 'shelfLocation',
      render: (shelfLocation) => (
        <span className="table-wrap-text table-wrap-text--narrow">{shelfLocation || '—'}</span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const meta = getCopyStatusMeta(status);
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
  ];

  if (canManage) {
    columns.push({
      title: 'Thao tác',
      key: 'actions',
      render: (_, copy) => (
        <Space size="small" wrap>
          <Button
            size="small"
            aria-label={`Sửa bản sao ${copy.barcode}`}
            onClick={() => openEditModal(copy)}
          >
            Sửa
          </Button>
          <Popconfirm
            title={`Xóa bản sao ${copy.barcode}?`}
            description="Thao tác này không thể hoàn tác."
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(copy)}
          >
            <Button
              size="small"
              danger
              loading={deletingCopyId === copy.id}
              disabled={deletingCopyId === copy.id}
              aria-label={`Xóa bản sao ${copy.barcode}`}
            >
              Xóa
            </Button>
          </Popconfirm>
        </Space>
      ),
    });
  }

  let body;
  if (isLoading && !hasLoaded) {
    body = <LoadingState label="Đang tải danh sách bản sao" />;
  } else if (error) {
    body = <ApiErrorState error={error} title="Không thể tải danh sách bản sao" onRetry={reload} />;
  } else if (items.length === 0 && isLoading) {
    body = <LoadingState label="Đang tải danh sách bản sao" />;
  } else if (items.length === 0) {
    body = <EmptyState description="Chưa có bản sao nào." />;
  } else {
    body = (
      <Table
        rowKey="id"
        columns={columns}
        dataSource={items}
        loading={isLoading}
        pagination={false}
        scroll={{ x: true }}
      />
    );
  }

  return (
    <Drawer
      open
      width={680}
      title={`Bản sao — ${book.title}`}
      onClose={onClose}
      extra={
        canManage && !error ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
            Thêm bản sao
          </Button>
        ) : null
      }
    >
      {body}

      {modalState.open ? (
        <BookCopyFormModal
          editingCopy={modalState.copy}
          onSubmit={handleModalSubmit}
          onCancel={closeModal}
        />
      ) : null}
    </Drawer>
  );
}
