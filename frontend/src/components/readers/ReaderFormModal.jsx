import { useRef, useState } from 'react';
import dayjs from 'dayjs';
import { App as AntdApp, DatePicker, Form, Input, Modal, Select } from 'antd';

const READER_TYPE_OPTIONS = [
  { value: 'STUDENT', label: 'Sinh viên' },
  { value: 'LECTURER', label: 'Giảng viên' },
];

const ALLOWED_FIELDS = new Set(['fullName', 'email', 'phone', 'type', 'cardExpiryDate']);

function isPastDate(current) {
  return Boolean(current) && current.isBefore(dayjs().startOf('day'));
}

function applySubmitError(form, error, messageApi, fallbackMessage, isEdit) {
  if (error?.status === 403) {
    return;
  }

  const rawFieldErrors = [];
  const apiErrors = Array.isArray(error?.errors) ? error.errors : [];

  for (const item of apiErrors) {
    const isVisibleField =
      ALLOWED_FIELDS.has(item?.field) && !(isEdit && item?.field === 'cardExpiryDate');
    if (isVisibleField && item?.message) {
      rawFieldErrors.push({ name: item.field, message: item.message });
    }
  }

  if (error?.status === 409 && !rawFieldErrors.some((entry) => entry.name === 'email')) {
    rawFieldErrors.push({
      name: 'email',
      message: error.message || 'Email đã được sử dụng',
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

/** Modal thêm hoặc sửa độc giả; form sửa không có hạn thẻ (FR-21, SCR-09). */
export function ReaderFormModal({ editingReader = null, onSubmit, onCancel }) {
  const isEdit = Boolean(editingReader);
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

    const trimmedPhone = typeof values.phone === 'string' ? values.phone.trim() : '';
    const basePayload = {
      fullName: values.fullName.trim(),
      email: values.email.trim(),
      phone: trimmedPhone || null,
      type: values.type,
    };
    const payload = isEdit
      ? basePayload
      : {
          ...basePayload,
          cardExpiryDate: values.cardExpiryDate.format('YYYY-MM-DD'),
        };

    try {
      await onSubmit(payload);
      message.success(isEdit ? 'Đã cập nhật độc giả.' : 'Đã thêm độc giả mới.');
      onCancel();
    } catch (error) {
      const fallbackMessage = isEdit ? 'Không cập nhật được độc giả.' : 'Không thêm được độc giả.';
      applySubmitError(form, error, message, fallbackMessage, isEdit);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open
      title={isEdit ? 'Sửa độc giả' : 'Thêm độc giả'}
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
          fullName: editingReader?.fullName || '',
          email: editingReader?.email || '',
          phone: editingReader?.phone || '',
          type: editingReader?.type || 'STUDENT',
        }}
      >
        <Form.Item
          name="fullName"
          label="Họ tên"
          rules={[
            { required: true, whitespace: true, message: 'Vui lòng nhập họ tên.' },
            { max: 255, message: 'Họ tên không được vượt quá 255 ký tự.' },
          ]}
        >
          <Input placeholder="Nhập họ tên độc giả" />
        </Form.Item>

        <Form.Item
          name="email"
          label="Email"
          rules={[
            { required: true, whitespace: true, message: 'Vui lòng nhập email.' },
            { type: 'email', message: 'Email không hợp lệ' },
          ]}
        >
          <Input placeholder="docgia@example.com" />
        </Form.Item>

        <Form.Item
          name="phone"
          label="Số điện thoại"
          rules={[{ max: 30, message: 'Số điện thoại không được vượt quá 30 ký tự.' }]}
        >
          <Input placeholder="Nhập số điện thoại (không bắt buộc)" />
        </Form.Item>

        <Form.Item
          name="type"
          label="Loại độc giả"
          rules={[{ required: true, message: 'Vui lòng chọn loại độc giả.' }]}
        >
          <Select options={READER_TYPE_OPTIONS} />
        </Form.Item>

        {!isEdit ? (
          <Form.Item
            name="cardExpiryDate"
            label="Hạn thẻ"
            rules={[
              { required: true, message: 'Vui lòng chọn hạn thẻ.' },
              {
                validator: (_, value) => {
                  if (!value) {
                    return Promise.resolve();
                  }
                  if (isPastDate(value)) {
                    return Promise.reject(new Error('Hạn thẻ không được ở quá khứ.'));
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <DatePicker
              format="DD/MM/YYYY"
              style={{ width: '100%' }}
              placeholder="Chọn ngày hết hạn"
              disabledDate={isPastDate}
            />
          </Form.Item>
        ) : null}
      </Form>
    </Modal>
  );
}
