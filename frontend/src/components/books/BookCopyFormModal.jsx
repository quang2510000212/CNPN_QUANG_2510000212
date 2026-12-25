import { useRef, useState } from 'react';
import { App as AntdApp, Form, Input, Modal, Select } from 'antd';
import {
  ALL_COPY_STATUS_OPTIONS,
  COPY_STATUS,
  EDITABLE_COPY_STATUS_OPTIONS,
  isCopyStatusLocked,
} from './copyConfig';

const FORM_FIELDS = new Set(['barcode', 'shelfLocation', 'status']);

function applySubmitError(form, error, messageApi, fallbackMessage, isEdit) {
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

  const hasBarcodeError = rawFieldErrors.some((entry) => entry.name === 'barcode');
  if (!isEdit && error?.status === 409 && !hasBarcodeError) {
    rawFieldErrors.push({
      name: 'barcode',
      message: error.message || 'Mã vạch đã tồn tại',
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

export function BookCopyFormModal({ editingCopy = null, onSubmit, onCancel }) {
  const isEdit = Boolean(editingCopy);
  const isStatusLocked = isEdit && isCopyStatusLocked(editingCopy.status);
  const [form] = Form.useForm();
  const { message } = AntdApp.useApp();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  async function handleOk() {
    if (isSubmittingRef.current) {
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

    const trimmedShelf =
      typeof values.shelfLocation === 'string' ? values.shelfLocation.trim() : '';
    const payload = isEdit
      ? {
          shelfLocation: trimmedShelf || null,
          status: isStatusLocked ? editingCopy.status : values.status,
        }
      : {
          barcode: typeof values.barcode === 'string' ? values.barcode.trim() : '',
          shelfLocation: trimmedShelf || null,
        };

    try {
      const result = await onSubmit(payload);
      if (isEdit) {
        const wasReservedByQueue =
          result?.status === COPY_STATUS.RESERVED && payload.status !== COPY_STATUS.RESERVED;
        message.success(
          wasReservedByQueue
            ? 'Đã cập nhật bản sao. Bản sao đã chuyển sang Đã đặt trước cho người đang chờ.'
            : 'Đã cập nhật bản sao.',
        );
      } else {
        const wasReservedByQueue = result?.status === COPY_STATUS.RESERVED;
        message.success(
          wasReservedByQueue
            ? 'Đã thêm bản sao mới. Bản sao đã được giữ cho người đặt trước.'
            : 'Đã thêm bản sao mới.',
        );
      }
      onCancel();
    } catch (error) {
      const fallbackMessage = isEdit ? 'Không cập nhật được bản sao.' : 'Không thêm được bản sao.';
      applySubmitError(form, error, message, fallbackMessage, isEdit);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open
      title={isEdit ? 'Sửa bản sao' : 'Thêm bản sao'}
      okText="Lưu"
      cancelText="Hủy"
      confirmLoading={isSubmitting}
      okButtonProps={{ disabled: isSubmitting }}
      cancelButtonProps={{ disabled: isSubmitting }}
      closable={!isSubmitting}
      maskClosable={!isSubmitting}
      onOk={handleOk}
      onCancel={isSubmitting ? undefined : onCancel}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          barcode: editingCopy?.barcode || '',
          shelfLocation: editingCopy?.shelfLocation || '',
          status: editingCopy?.status || COPY_STATUS.AVAILABLE,
        }}
      >
        <Form.Item
          name="barcode"
          label="Mã vạch"
          rules={
            isEdit
              ? undefined
              : [{ required: true, whitespace: true, message: 'Vui lòng nhập mã vạch.' }]
          }
        >
          <Input disabled={isEdit} placeholder="Ví dụ: BC-000123" />
        </Form.Item>

        <Form.Item name="shelfLocation" label="Vị trí kệ">
          <Input placeholder="Ví dụ: Kệ A1 - Tầng 2" />
        </Form.Item>

        {isEdit ? (
          <Form.Item
            name="status"
            label="Trạng thái"
            extra={
              isStatusLocked
                ? 'Không thể đổi tay trạng thái Đang mượn hoặc Đã đặt trước.'
                : undefined
            }
            rules={
              isStatusLocked
                ? undefined
                : [{ required: true, message: 'Vui lòng chọn trạng thái.' }]
            }
          >
            <Select
              disabled={isStatusLocked}
              options={isStatusLocked ? ALL_COPY_STATUS_OPTIONS : EDITABLE_COPY_STATUS_OPTIONS}
            />
          </Form.Item>
        ) : null}
      </Form>
    </Modal>
  );
}
