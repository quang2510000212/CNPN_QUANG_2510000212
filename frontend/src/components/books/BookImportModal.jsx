import { useRef, useState } from 'react';
import { Alert, App as AntdApp, Checkbox, Modal, Space, Table, Typography } from 'antd';
import { importBooks } from '../../api/booksApi';
import { validateImportExcelFile } from './bookValidation';

const ERROR_COLUMNS = [
  {
    title: 'Dòng',
    dataIndex: 'row',
    key: 'row',
    width: 80,
  },
  {
    title: 'Lỗi',
    dataIndex: 'message',
    key: 'message',
  },
];

export function BookImportModal({ onImported, onClose }) {
  const { message } = AntdApp.useApp();
  const [selectedFile, setSelectedFile] = useState(null);
  const [skipInvalidRows, setSkipInvalidRows] = useState(false);
  const [fileValidationError, setFileValidationError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [isImporting, setIsImporting] = useState(false);
  const isImportingRef = useRef(false);

  function handleFileChange(event) {
    const file = event.target.files?.[0] || null;
    event.target.value = '';

    setImportResult(null);
    setSubmitError(null);

    if (!file) {
      return;
    }

    const validationMessage = validateImportExcelFile(file);
    if (validationMessage) {
      setSelectedFile(null);
      setFileValidationError(validationMessage);
      return;
    }

    setFileValidationError(null);
    setSelectedFile(file);
  }

  async function handleImport() {
    if (isImportingRef.current || !selectedFile) {
      return;
    }
    isImportingRef.current = true;
    setIsImporting(true);
    setSubmitError(null);

    try {
      const result = await importBooks(selectedFile, { skipInvalidRows });
      const normalized = {
        importedRows: typeof result?.importedRows === 'number' ? result.importedRows : 0,
        skippedRows: typeof result?.skippedRows === 'number' ? result.skippedRows : 0,
        errors: Array.isArray(result?.errors) ? result.errors : [],
      };
      setImportResult(normalized);

      if (normalized.importedRows >= 1) {
        onImported?.();
        message.success(`Đã nhập ${normalized.importedRows} dòng sách.`);
      }
    } catch (error) {
      setImportResult(null);
      if (error?.status !== 403) {
        setSubmitError(error?.message || 'Không thể import file sách.');
      }
    } finally {
      isImportingRef.current = false;
      setIsImporting(false);
    }
  }

  const hasZeroImportedWithErrors =
    importResult !== null && importResult.importedRows === 0 && importResult.errors.length > 0;
  const hasFullSuccess =
    importResult !== null && importResult.importedRows > 0 && importResult.errors.length === 0;

  return (
    <Modal
      open
      width={640}
      title="Import sách từ Excel"
      okText="Import"
      cancelText="Đóng"
      confirmLoading={isImporting}
      okButtonProps={{ disabled: isImporting || !selectedFile }}
      cancelButtonProps={{ disabled: isImporting }}
      closable={!isImporting}
      maskClosable={!isImporting}
      onOk={handleImport}
      onCancel={isImporting ? undefined : onClose}
    >
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Space direction="vertical" size="small" style={{ width: '100%' }}>
          <label htmlFor="book-import-file-input">File Excel (.xlsx, tối đa 5 MB)</label>
          <input
            id="book-import-file-input"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={handleFileChange}
            disabled={isImporting}
          />
          {selectedFile ? <Typography.Text>{selectedFile.name}</Typography.Text> : null}
          {fileValidationError ? (
            <Typography.Text type="danger" role="alert">
              {fileValidationError}
            </Typography.Text>
          ) : null}
        </Space>

        <Checkbox
          checked={skipInvalidRows}
          onChange={(event) => setSkipInvalidRows(event.target.checked)}
          disabled={isImporting}
        >
          Bỏ qua dòng lỗi
        </Checkbox>

        {submitError ? <Alert type="error" showIcon message={submitError} /> : null}

        {importResult ? (
          <Space direction="vertical" size="small" style={{ width: '100%' }}>
            {hasZeroImportedWithErrors ? (
              <Alert type="warning" showIcon message="Chưa nhập dòng nào, sửa file rồi thử lại" />
            ) : null}
            {hasFullSuccess ? (
              <Alert
                type="success"
                showIcon
                message={`Đã nhập thành công ${importResult.importedRows} dòng.`}
              />
            ) : null}

            <Space size="large" wrap>
              <Typography.Text>
                Số dòng đã nhập: <strong>{importResult.importedRows}</strong>
              </Typography.Text>
              <Typography.Text>
                Số dòng bỏ qua: <strong>{importResult.skippedRows}</strong>
              </Typography.Text>
            </Space>

            {importResult.errors.length > 0 ? (
              <Table
                rowKey={(item, index) => `${item.row}-${index}`}
                size="small"
                columns={ERROR_COLUMNS}
                dataSource={importResult.errors}
                pagination={false}
                scroll={{ x: 'max-content' }}
              />
            ) : null}
          </Space>
        ) : null}
      </Space>
    </Modal>
  );
}
