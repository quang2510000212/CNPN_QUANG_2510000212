import { useRef, useState } from 'react';
import { App as AntdApp, Form, Input, Modal } from 'antd';

const ROLE_NAME_PATTERN = /^[A-Z][A-Z0-9_]{2,30}$/;
const MAX_DESCRIPTION_LENGTH = 255;

function applySubmitError(form, error, messageApi, fallbackMessage) {
  if (error?.status === 403) {
    return;
  }

  const rawFieldErrors = [];
  const apiErrors = Array.isArray(error?.errors) ? error.errors : [];

  for (const item of apiErrors) {
    if ((item?.field === 'name' || item?.field === 'description') && item?.message) {
      rawFieldErrors.push({ name: item.field, message: item.message });
    }
  }

  if (error?.status === 409 && !rawFieldErrors.some((entry) => entry.name === 'name')) {
    rawFieldErrors.push({
      name: 'name',
      message: error.message || 'Tên vai trò đã tồn tại.',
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

export function RoleFormModal({ editingRole = null, onSubmit, onCancel }) {
  const isEdit = Boolean(editingRole);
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

    const trimmedDescription =
      typeof values.description === 'string' ? values.description.trim() : '';
    const payload = isEdit
      ? { description: trimmedDescription || null }
      : {
          name: values.name,
          description: trimmedDescription || null,
        };

    try {
      await onSubmit(payload);
      message.success(isEdit ? 'Đã cập nhật mô tả vai trò.' : 'Đã thêm vai trò mới.');
      onCancel();
    } catch (error) {
      const fallbackMessage = isEdit ? 'Không cập nhật được vai trò.' : 'Không thêm được vai trò.';
      applySubmitError(form, error, message, fallbackMessage);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open
      title={isEdit ? 'Sửa mô tả vai trò' : 'Thêm vai trò'}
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
          name: editingRole?.name || '',
          description: editingRole?.description || '',
        }}
      >
        <Form.Item
          name="name"
          label="Tên vai trò"
          rules={
            isEdit
              ? undefined
              : [
                  { required: true, message: 'Vui lòng nhập tên vai trò.' },
                  {
                    pattern: ROLE_NAME_PATTERN,
                    message:
                      'Tên vai trò gồm 3–31 ký tự, bắt đầu bằng chữ in hoa (A-Z), chỉ gồm A-Z, 0-9 và dấu gạch dưới (_).',
                  },
                ]
          }
        >
          <Input disabled={isEdit} placeholder="Ví dụ: ARCHIVIST" />
        </Form.Item>

        <Form.Item
          name="description"
          label="Mô tả"
          rules={[
            {
              max: MAX_DESCRIPTION_LENGTH,
              message: `Mô tả không được vượt quá ${MAX_DESCRIPTION_LENGTH} ký tự.`,
            },
          ]}
        >
          <Input.TextArea rows={3} placeholder="Nhập mô tả vai trò (không bắt buộc)" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
