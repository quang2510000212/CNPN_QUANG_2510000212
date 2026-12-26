import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  App as AntdApp,
  Button,
  Drawer,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Typography,
} from 'antd';
import { createBook, fetchBook, updateBook, uploadBookCover } from '../../api/booksApi';
import { ApiErrorState } from '../ApiErrorState';
import { BookCover } from '../BookCover';
import { LoadingState } from '../LoadingState';
import { CatalogOptionsErrorAlert } from './CatalogOptionsErrorAlert';
import {
  createPreviewObjectUrl,
  EMPTY_BOOK_FORM_VALUES,
  formatBookPriceForDisplay,
  formatBookPriceForEdit,
  mapBookDetailToFormValues,
  parseBookPriceInput,
  revokePreviewObjectUrl,
  validateBookPrice,
  validateCoverFile,
  validatePublishYear,
} from './bookValidation';

const FORM_FIELDS = new Set([
  'isbn',
  'title',
  'authorIds',
  'categoryId',
  'publisherId',
  'publishYear',
  'price',
  'description',
]);

function applySubmitError(form, error, messageApi, fallbackMessage) {
  if (error?.status === 403) {
    return;
  }

  const rawFieldErrors = [];
  const apiErrors = Array.isArray(error?.errors) ? error.errors : [];

  for (const item of apiErrors) {
    if (FORM_FIELDS.has(item?.field) && item?.message) {
      rawFieldErrors.push({ name: item.field, message: item.message });
    }
  }

  if (error?.status === 409 && !rawFieldErrors.some((entry) => entry.name === 'isbn')) {
    rawFieldErrors.push({
      name: 'isbn',
      message: error.message || 'ISBN đã tồn tại',
    });
  }

  if (rawFieldErrors.length > 0) {
    const grouped = new Map();
    for (const entry of rawFieldErrors) {
      const existing = grouped.get(entry.name) || [];
      grouped.set(entry.name, [...existing, entry.message]);
    }
    form.setFields(
      Array.from(grouped.entries()).map(([fieldName, errors]) => ({
        name: fieldName,
        errors,
      })),
    );
    return;
  }

  messageApi.error(error?.message || fallbackMessage);
}

function PriceInput({ value, onChange, onFocus, onBlur, onValidValue, ...restProps }) {
  const [isFocused, setIsFocused] = useState(false);
  const [draftText, setDraftText] = useState('');

  const displayedValue = isFocused ? draftText : formatBookPriceForDisplay(value);

  function handleFocus(event) {
    setIsFocused(true);
    setDraftText(formatBookPriceForEdit(value));
    onFocus?.(event);
  }

  function handleChange(event) {
    const rawText = event.target.value;
    if (isFocused) {
      setDraftText(rawText);
    }
    const nextValue = parseBookPriceInput(rawText);
    onChange?.(nextValue);
    if (typeof nextValue === 'number' && Number.isSafeInteger(nextValue) && nextValue > 0) {
      onValidValue?.();
    }
  }

  function handleBlur(event) {
    setIsFocused(false);
    onBlur?.(event);
  }

  return (
    <Input
      {...restProps}
      inputMode="numeric"
      value={displayedValue}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
    />
  );
}

export function BookFormDrawer({
  editingBookId = null,
  categoryOptions,
  authorOptions,
  publisherOptions,
  onSaved,
  onClose,
}) {
  const isInitialEdit = editingBookId !== null && editingBookId !== undefined;
  const [form] = Form.useForm();
  const { message } = AntdApp.useApp();

  const [detailState, setDetailState] = useState({
    isLoading: isInitialEdit,
    detail: null,
    error: null,
  });
  const [detailAttempt, setDetailAttempt] = useState(0);

  const [persistedBookId, setPersistedBookId] = useState(editingBookId);
  const persistedBookIdRef = useRef(editingBookId);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  const [selectedCoverFile, setSelectedCoverFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const previewUrlRef = useRef(null);
  const [coverValidationError, setCoverValidationError] = useState(null);
  const [coverUploadWarning, setCoverUploadWarning] = useState(null);

  const clearPreviewUrl = useCallback(() => {
    revokePreviewObjectUrl(previewUrlRef.current);
    previewUrlRef.current = null;
    setPreviewUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      revokePreviewObjectUrl(previewUrlRef.current);
      previewUrlRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isInitialEdit) {
      return undefined;
    }

    const controller = new AbortController();
    setDetailState({ isLoading: true, detail: null, error: null });

    fetchBook(editingBookId, { signal: controller.signal })
      .then((detail) => {
        if (!controller.signal.aborted) {
          setDetailState({ isLoading: false, detail, error: null });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted && err?.name !== 'AbortError') {
          setDetailState({ isLoading: false, detail: null, error: err });
        }
      });

    return () => {
      controller.abort();
    };
  }, [isInitialEdit, editingBookId, detailAttempt]);

  const reloadDetail = useCallback(() => {
    setDetailAttempt((value) => value + 1);
  }, []);

  function handleCoverFileChange(event) {
    const file = event.target.files?.[0] || null;
    event.target.value = '';

    if (!file) {
      return;
    }

    const validationMessage = validateCoverFile(file);
    if (validationMessage) {
      clearPreviewUrl();
      setSelectedCoverFile(null);
      setCoverValidationError(validationMessage);
      return;
    }

    revokePreviewObjectUrl(previewUrlRef.current);
    const nextUrl = createPreviewObjectUrl(file);
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
    setSelectedCoverFile(file);
    setCoverValidationError(null);
    setCoverUploadWarning(null);
  }

  function handleClearCoverFile() {
    clearPreviewUrl();
    setSelectedCoverFile(null);
    setCoverValidationError(null);
    setCoverUploadWarning(null);
  }

  const isDetailUnavailable =
    isInitialEdit && (detailState.isLoading || Boolean(detailState.error) || !detailState.detail);
  const isSaveDisabled = isSubmitting || isDetailUnavailable;

  async function handleSubmit() {
    if (isSubmittingRef.current || isDetailUnavailable) {
      return;
    }
    isSubmittingRef.current = true;

    let values;
    try {
      values = await form.validateFields();
    } catch {
      isSubmittingRef.current = false;
      return;
    }

    setIsSubmitting(true);
    setCoverUploadWarning(null);

    const trimmedIsbn = typeof values.isbn === 'string' ? values.isbn.trim() : '';
    const trimmedTitle = typeof values.title === 'string' ? values.title.trim() : '';
    const trimmedDescription =
      typeof values.description === 'string' ? values.description.trim() : '';

    const payload = {
      isbn: trimmedIsbn,
      title: trimmedTitle,
      authorIds: Array.isArray(values.authorIds) ? values.authorIds : [],
      categoryId: values.categoryId,
      publisherId: values.publisherId,
      publishYear: Number(values.publishYear),
      price: values.price,
      description: trimmedDescription || null,
    };

    const currentBookId = persistedBookIdRef.current;
    const isUpdating = currentBookId !== null && currentBookId !== undefined;

    try {
      let savedBook;
      try {
        savedBook = isUpdating
          ? await updateBook(currentBookId, payload)
          : await createBook(payload);
      } catch (error) {
        const fallbackMessage = isUpdating
          ? 'Không cập nhật được đầu sách.'
          : 'Không thêm được đầu sách.';
        applySubmitError(form, error, message, fallbackMessage);
        return;
      }

      const bookId = savedBook?.id ?? currentBookId;
      persistedBookIdRef.current = bookId;
      setPersistedBookId(bookId);

      if (selectedCoverFile) {
        try {
          await uploadBookCover(bookId, selectedCoverFile);
        } catch (coverError) {
          onSaved();
          const reason = coverError?.message ? `: ${coverError.message}` : '';
          setCoverUploadWarning(
            `Đầu sách đã được lưu, nhưng tải ảnh bìa chưa thành công${reason}. Bạn có thể bấm Lưu để thử tải lại ảnh hoặc chọn ảnh khác.`,
          );
          return;
        }
      }

      onSaved();
      message.success(isUpdating ? 'Đã cập nhật đầu sách.' : 'Đã thêm đầu sách mới.');
      onClose();
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  const isEditingTitle = persistedBookId !== null && persistedBookId !== undefined;
  const activeCoverUrl = previewUrl || detailState.detail?.coverUrl || null;
  const previewTitle = detailState.detail?.title || 'sách mới';

  let body;
  if (isInitialEdit && detailState.isLoading) {
    body = <LoadingState label="Đang tải chi tiết đầu sách" />;
  } else if (isInitialEdit && detailState.error) {
    body = (
      <ApiErrorState
        error={detailState.error}
        title="Không thể tải chi tiết đầu sách"
        onRetry={reloadDetail}
      />
    );
  } else {
    const formKey = isInitialEdit ? `edit-${detailState.detail.id}` : 'create';
    const initialValues = isInitialEdit
      ? mapBookDetailToFormValues(detailState.detail)
      : EMPTY_BOOK_FORM_VALUES;

    body = (
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <CatalogOptionsErrorAlert
          categoryOptions={categoryOptions}
          authorOptions={authorOptions}
          publisherOptions={publisherOptions}
        />

        {coverUploadWarning ? (
          <Alert
            type="warning"
            showIcon
            message="Ảnh bìa chưa được tải lên"
            description={coverUploadWarning}
          />
        ) : null}

        <Form key={formKey} form={form} layout="vertical" initialValues={initialValues}>
          <Form.Item
            name="isbn"
            label="ISBN"
            rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập ISBN.' }]}
          >
            <Input placeholder="Nhập mã ISBN" />
          </Form.Item>

          <Form.Item
            name="title"
            label="Tên sách"
            rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tên sách.' }]}
          >
            <Input placeholder="Nhập tên sách" />
          </Form.Item>

          <Form.Item
            name="authorIds"
            label="Tác giả"
            rules={[
              {
                required: true,
                type: 'array',
                min: 1,
                message: 'Vui lòng chọn ít nhất một tác giả.',
              },
            ]}
          >
            <Select
              mode="multiple"
              showSearch
              optionFilterProp="label"
              placeholder="Chọn tác giả"
              options={authorOptions.options}
              loading={authorOptions.isLoading}
            />
          </Form.Item>

          <Form.Item
            name="categoryId"
            label="Thể loại"
            rules={[{ required: true, message: 'Vui lòng chọn thể loại.' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Chọn thể loại"
              options={categoryOptions.options}
              loading={categoryOptions.isLoading}
            />
          </Form.Item>

          <Form.Item
            name="publisherId"
            label="Nhà xuất bản"
            rules={[{ required: true, message: 'Vui lòng chọn nhà xuất bản.' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Chọn nhà xuất bản"
              options={publisherOptions.options}
              loading={publisherOptions.isLoading}
            />
          </Form.Item>

          <Form.Item
            name="publishYear"
            label="Năm xuất bản"
            required
            rules={[{ validator: validatePublishYear }]}
          >
            <InputNumber placeholder="Ví dụ: 2024" style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="price"
            label="Giá sách (VND)"
            required
            validateTrigger="onBlur"
            rules={[{ validator: validateBookPrice }]}
          >
            <PriceInput
              placeholder="Ví dụ: 85.000"
              onValidValue={() => {
                if (form.getFieldError('price').length > 0) {
                  form.setFields([{ name: 'price', errors: [] }]);
                }
              }}
            />
          </Form.Item>

          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={3} placeholder="Nhập mô tả sách (không bắt buộc)" />
          </Form.Item>

          <Space direction="vertical" size="small" style={{ width: '100%' }}>
            <label htmlFor="book-cover-input">Ảnh bìa (JPG, PNG, tối đa 2 MB)</label>
            <input
              id="book-cover-input"
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              onChange={handleCoverFileChange}
              disabled={isSubmitting}
            />
            {coverValidationError ? (
              <Typography.Text type="danger" role="alert">
                {coverValidationError}
              </Typography.Text>
            ) : null}
            <Space align="start" size="middle">
              <BookCover coverUrl={activeCoverUrl} title={previewTitle} width={96} />
              {selectedCoverFile ? (
                <Space direction="vertical" size="small">
                  <Typography.Text>{selectedCoverFile.name}</Typography.Text>
                  <Button size="small" onClick={handleClearCoverFile} disabled={isSubmitting}>
                    Bỏ chọn ảnh
                  </Button>
                </Space>
              ) : null}
            </Space>
          </Space>
        </Form>
      </Space>
    );
  }

  return (
    <Drawer
      open
      width={560}
      title={isEditingTitle ? 'Sửa đầu sách' : 'Thêm đầu sách'}
      closable={!isSubmitting}
      maskClosable={!isSubmitting}
      onClose={isSubmitting ? undefined : onClose}
      footer={
        <Space style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button onClick={onClose} disabled={isSubmitting}>
            Hủy
          </Button>
          <Button
            type="primary"
            loading={isSubmitting}
            disabled={isSaveDisabled}
            onClick={handleSubmit}
          >
            Lưu
          </Button>
        </Space>
      }
    >
      {body}
    </Drawer>
  );
}
