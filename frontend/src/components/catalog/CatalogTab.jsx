import { useRef, useState } from 'react';
import { App as AntdApp, Button, Popconfirm, Space, Table, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { usePermission } from '../../auth/authContext';
import { useCatalogList } from '../../hooks/useCatalogList';
import { ApiErrorState } from '../ApiErrorState';
import { EmptyState } from '../EmptyState';
import { LoadingState } from '../LoadingState';
import { CatalogFormModal } from './CatalogFormModal';
import { DELETE_IN_USE_FALLBACK_MESSAGE, getCatalogKindConfig } from './catalogConfig';

const PAGE_SIZE_OPTIONS = ['10', '20', '50', '100'];

export function CatalogTab({ kind }) {
  const config = getCatalogKindConfig(kind);
  const canManage = usePermission('BOOK_MANAGE');
  const { message } = AntdApp.useApp();
  const {
    items,
    page,
    size,
    totalItems,
    hasLoaded,
    isLoading,
    error,
    reload,
    changePage,
    addItem,
    editItem,
    removeItem,
  } = useCatalogList(kind);

  const [modalState, setModalState] = useState({ open: false, item: null });
  const [deletingId, setDeletingId] = useState(null);
  const isDeletingRef = useRef(false);

  function openCreateModal() {
    setModalState({ open: true, item: null });
  }

  function openEditModal(item) {
    setModalState({ open: true, item });
  }

  function closeModal() {
    setModalState({ open: false, item: null });
  }

  async function handleModalSubmit(payload) {
    if (modalState.item) {
      await editItem(modalState.item.id, payload);
    } else {
      await addItem(payload);
    }
  }

  async function handleDelete(item) {
    if (isDeletingRef.current) {
      return;
    }
    isDeletingRef.current = true;
    setDeletingId(item.id);

    try {
      await removeItem(item.id);
      message.success(`Đã xóa ${config.singularLower} ${item.name}.`);
    } catch (err) {
      if (err?.status === 409) {
        message.error(err?.message || DELETE_IN_USE_FALLBACK_MESSAGE);
      } else if (err?.status !== 403) {
        message.error(err?.message || `Không xóa được ${config.singularLower}.`);
      }
      if (err?.status === 404) {
        reload();
      }
    } finally {
      isDeletingRef.current = false;
      setDeletingId(null);
    }
  }

  if (isLoading && !hasLoaded) {
    return <LoadingState label={config.loadingLabel} />;
  }

  if (error) {
    return <ApiErrorState error={error} title={config.loadErrorTitle} onRetry={reload} />;
  }

  const columns = [
    {
      title: config.nameLabel,
      dataIndex: 'name',
      key: 'name',
      render: (name) => (
        <Typography.Text strong className="table-wrap-text">
          {name}
        </Typography.Text>
      ),
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      render: (description) => <span className="table-wrap-text">{description || '—'}</span>,
    },
  ];

  if (canManage) {
    columns.push({
      title: <span className="table-nowrap">Thao tác</span>,
      key: 'actions',
      render: (_, item) => (
        <Space size="small" wrap>
          <Button
            size="small"
            aria-label={`Sửa ${config.singularLower} ${item.name}`}
            onClick={() => openEditModal(item)}
          >
            Sửa
          </Button>
          <Popconfirm
            title={`Xóa ${config.singularLower} ${item.name}?`}
            description="Thao tác này không thể hoàn tác."
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(item)}
          >
            <Button
              size="small"
              danger
              loading={deletingId === item.id}
              disabled={deletingId === item.id}
              aria-label={`Xóa ${config.singularLower} ${item.name}`}
            >
              Xóa
            </Button>
          </Popconfirm>
        </Space>
      ),
    });
  }

  let content;
  if (items.length === 0 && isLoading) {
    content = <LoadingState label={config.loadingLabel} />;
  } else if (items.length === 0) {
    content = <EmptyState description={config.emptyDescription} />;
  } else {
    content = (
      <Table
        rowKey="id"
        columns={columns}
        dataSource={items}
        loading={isLoading}
        scroll={{ x: true }}
        pagination={{
          current: page + 1,
          pageSize: size,
          total: totalItems,
          showSizeChanger: true,
          pageSizeOptions: PAGE_SIZE_OPTIONS,
          showTotal: (total) => `Tổng ${total} ${config.singularLower}`,
          onChange: (nextCurrent, nextSize) => {
            changePage(nextCurrent - 1, nextSize);
          },
        }}
      />
    );
  }

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {canManage ? (
        <div>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
            {config.addButtonLabel}
          </Button>
        </div>
      ) : null}

      {content}

      {modalState.open ? (
        <CatalogFormModal
          config={config}
          editingItem={modalState.item}
          onSubmit={handleModalSubmit}
          onCancel={closeModal}
        />
      ) : null}
    </Space>
  );
}
