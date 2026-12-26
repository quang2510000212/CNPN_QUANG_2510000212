import { useRef, useState } from 'react';
import { App as AntdApp, Button, Popconfirm, Space, Table, Typography } from 'antd';
import { FileExcelOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { downloadBooksImportTemplate, exportBooks } from '../api/booksApi';
import { CATALOG_KINDS } from '../api/catalogApi';
import { usePermission } from '../auth/authContext';
import { ApiErrorState } from '../components/ApiErrorState';
import { BookCover } from '../components/BookCover';
import { BookCopiesDrawer } from '../components/books/BookCopiesDrawer';
import { BookFilterBar } from '../components/books/BookFilterBar';
import { BookFormDrawer } from '../components/books/BookFormDrawer';
import { BookImportModal } from '../components/books/BookImportModal';
import { CatalogOptionsErrorAlert } from '../components/books/CatalogOptionsErrorAlert';
import { EmptyState } from '../components/EmptyState';
import { ExportExcelButton } from '../components/ExportExcelButton';
import { LoadingState } from '../components/LoadingState';
import { useBookManagement } from '../hooks/useBookManagement';
import { useCatalogOptions } from '../hooks/useCatalogOptions';

const PAGE_SIZE_OPTIONS = ['10', '20', '50', '100'];
const NOWRAP_STYLE = { whiteSpace: 'nowrap' };

function formatAuthors(authors) {
  if (!Array.isArray(authors) || authors.length === 0) {
    return '—';
  }
  return authors.map((author) => author.name).join(', ');
}

export function BooksManagementPage() {
  const canManage = usePermission('BOOK_MANAGE');
  const canImport = usePermission('BOOK_IMPORT');
  const { message } = AntdApp.useApp();

  const {
    items,
    filters,
    page,
    size,
    totalItems,
    hasLoaded,
    isLoading,
    error,
    reload,
    applyFilters,
    resetFilters,
    changePage,
    removeBook,
  } = useBookManagement();

  const categoryOptions = useCatalogOptions(CATALOG_KINDS.CATEGORIES);
  const authorOptions = useCatalogOptions(CATALOG_KINDS.AUTHORS);
  const publisherOptions = useCatalogOptions(CATALOG_KINDS.PUBLISHERS);

  const [drawerState, setDrawerState] = useState({ open: false, bookId: null });
  const [copiesDrawerBook, setCopiesDrawerBook] = useState(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const isDownloadingTemplateRef = useRef(false);
  const [deletingBookId, setDeletingBookId] = useState(null);
  const isDeletingRef = useRef(false);

  function openCreateDrawer() {
    setDrawerState({ open: true, bookId: null });
  }

  function openEditDrawer(book) {
    setDrawerState({ open: true, bookId: book.id });
  }

  function closeDrawer() {
    setDrawerState({ open: false, bookId: null });
  }

  function openCopiesDrawer(book) {
    setCopiesDrawerBook(book);
  }

  function closeCopiesDrawer() {
    setCopiesDrawerBook(null);
  }

  async function handleDownloadTemplate() {
    if (isDownloadingTemplateRef.current) {
      return;
    }
    isDownloadingTemplateRef.current = true;
    setIsDownloadingTemplate(true);

    try {
      await downloadBooksImportTemplate();
    } catch (err) {
      if (err?.name !== 'AbortError') {
        message.error(err?.message || 'Không tải được file mẫu.');
      }
    } finally {
      isDownloadingTemplateRef.current = false;
      setIsDownloadingTemplate(false);
    }
  }

  function handleExportBooks() {
    return exportBooks(filters);
  }

  async function handleDelete(book) {
    if (isDeletingRef.current) {
      return;
    }
    isDeletingRef.current = true;
    setDeletingBookId(book.id);

    try {
      await removeBook(book.id);
      message.success(`Đã xóa đầu sách ${book.title}.`);
    } catch (err) {
      if (err?.status !== 403) {
        message.error(err?.message || 'Không xóa được đầu sách.');
      }
      if (err?.status === 404) {
        reload();
      }
    } finally {
      isDeletingRef.current = false;
      setDeletingBookId(null);
    }
  }

  const columns = [
    {
      title: 'Bìa',
      key: 'cover',
      width: 64,
      render: (_, book) => <BookCover coverUrl={book.coverUrl} title={book.title} width={44} />,
    },
    {
      title: 'ISBN',
      dataIndex: 'isbn',
      key: 'isbn',
      render: (isbn) => <span style={NOWRAP_STYLE}>{isbn}</span>,
    },
    {
      title: 'Tên sách',
      dataIndex: 'title',
      key: 'title',
      render: (title) => (
        <Typography.Text strong className="table-wrap-text">
          {title}
        </Typography.Text>
      ),
    },
    {
      title: 'Tác giả',
      dataIndex: 'authors',
      key: 'authors',
      render: (authors) => (
        <span className="table-wrap-text table-wrap-text--narrow">{formatAuthors(authors)}</span>
      ),
    },
    {
      title: 'Thể loại',
      dataIndex: 'category',
      key: 'category',
      render: (category) => (
        <span className="table-wrap-text table-wrap-text--narrow">{category?.name || '—'}</span>
      ),
    },
    {
      title: 'NXB',
      dataIndex: 'publisher',
      key: 'publisher',
      render: (publisher) => (
        <span className="table-wrap-text table-wrap-text--narrow">{publisher?.name || '—'}</span>
      ),
    },
    {
      title: 'Năm',
      dataIndex: 'publishYear',
      key: 'publishYear',
      render: (publishYear) => publishYear ?? '—',
    },
    {
      title: 'Còn/Tổng',
      key: 'copies',
      render: (_, book) => (
        <span style={NOWRAP_STYLE}>
          {book.availableCopies ?? 0}/{book.totalCopies ?? 0}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_, book) => (
        <Space size="small" wrap>
          <Button
            size="small"
            aria-label={`Bản sao sách ${book.title}`}
            onClick={() => openCopiesDrawer(book)}
          >
            Bản sao
          </Button>
          {canManage ? (
            <>
              <Button
                size="small"
                aria-label={`Sửa sách ${book.title}`}
                onClick={() => openEditDrawer(book)}
              >
                Sửa
              </Button>
              <Popconfirm
                title={`Xóa sách ${book.title}?`}
                description="Thao tác này không thể hoàn tác."
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
                onConfirm={() => handleDelete(book)}
              >
                <Button
                  size="small"
                  danger
                  loading={deletingBookId === book.id}
                  disabled={deletingBookId === book.id}
                  aria-label={`Xóa sách ${book.title}`}
                >
                  Xóa
                </Button>
              </Popconfirm>
            </>
          ) : null}
        </Space>
      ),
    },
  ];

  if (error?.status === 403) {
    return <ApiErrorState error={error} title="Không thể tải danh sách sách" onRetry={reload} />;
  }

  let body;
  if (isLoading && !hasLoaded) {
    body = <LoadingState label="Đang tải danh sách sách" />;
  } else if (error) {
    body = <ApiErrorState error={error} title="Không thể tải danh sách sách" onRetry={reload} />;
  } else if (items.length === 0 && isLoading) {
    body = <LoadingState label="Đang tải danh sách sách" />;
  } else if (items.length === 0) {
    body = <EmptyState description="Không có sách phù hợp" />;
  } else {
    body = (
      <Table
        rowKey="id"
        size="middle"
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
          showTotal: (total) => `Tổng ${total} đầu sách`,
          onChange: (nextCurrent, nextSize) => {
            changePage(nextCurrent - 1, nextSize);
          },
        }}
      />
    );
  }

  return (
    <section aria-labelledby="books-management-page-title">
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Space style={{ width: '100%', justifyContent: 'space-between' }} wrap>
          <Typography.Title level={2} id="books-management-page-title" style={{ margin: 0 }}>
            Quản lý sách
          </Typography.Title>
          <Space size="small" wrap>
            {canImport ? (
              <>
                <Button
                  icon={<FileExcelOutlined />}
                  loading={isDownloadingTemplate}
                  disabled={isDownloadingTemplate}
                  onClick={handleDownloadTemplate}
                >
                  Tải file mẫu
                </Button>
                <Button icon={<UploadOutlined />} onClick={() => setIsImportModalOpen(true)}>
                  Import Excel
                </Button>
                <ExportExcelButton onExport={handleExportBooks} />
              </>
            ) : null}
            {canManage ? (
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreateDrawer}>
                Thêm sách
              </Button>
            ) : null}
          </Space>
        </Space>

        <CatalogOptionsErrorAlert
          categoryOptions={categoryOptions}
          authorOptions={authorOptions}
          publisherOptions={publisherOptions}
        />

        <BookFilterBar
          filters={filters}
          categoryOptions={categoryOptions}
          authorOptions={authorOptions}
          publisherOptions={publisherOptions}
          onApplyFilters={applyFilters}
          onResetFilters={resetFilters}
        />

        {body}
      </Space>

      {drawerState.open ? (
        <BookFormDrawer
          editingBookId={drawerState.bookId}
          categoryOptions={categoryOptions}
          authorOptions={authorOptions}
          publisherOptions={publisherOptions}
          onSaved={reload}
          onClose={closeDrawer}
        />
      ) : null}

      {copiesDrawerBook ? (
        <BookCopiesDrawer
          book={copiesDrawerBook}
          onCopiesChanged={reload}
          onClose={closeCopiesDrawer}
        />
      ) : null}

      {isImportModalOpen ? (
        <BookImportModal onImported={reload} onClose={() => setIsImportModalOpen(false)} />
      ) : null}
    </section>
  );
}
