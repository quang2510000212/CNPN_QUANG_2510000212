import { useRef, useState } from 'react';
import { App as AntdApp, Form, Input, Modal, Select } from 'antd';

const MIN_TEMP_PASSWORD_LENGTH = 8;
const CREATE_FIELDS = new Set([
  'username',
  'email',
  'firstName',
  'lastName',
  'temporaryPassword',
  'roles',
]);
const EDIT_FIELDS = new Set(['email', 'firstName', 'lastName']);

function detectConflictField(errorMessage, isEdit) {
  if (isEdit) {
    return 'email';
  }
  const text = String(errorMessage || '');
  if (/email/i.test(text)) {
    return 'email';
  }
  if (/tên đăng nhập|username/i.test(text)) {
    return 'username';
  }
  return null;
}

function applySubmitError(form, error, messageApi, fallbackMessage, isEdit) {
  if (error?.status === 403) {
    return;
  }

  const allowedFields = isEdit ? EDIT_FIELDS : CREATE_FIELDS;
  const rawFieldErrors = [];
  const apiErrors = Array.isArray(error?.errors) ? error.errors : [];

  for (const item of apiErrors) {
    if (allowedFields.has(item?.field) && item?.message) {
      rawFieldErrors.push({ name: item.field, message: item.message });
    }
  }

  if (error?.status === 409 && rawFieldErrors.length === 0) {
    const conflictField = detectConflictField(error.message, isEdit);
    if (conflictField) {
      rawFieldErrors.push({
        name: conflictField,
        message: error.message || 'Dữ liệu đã tồn tại.',
      });
    }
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

/** Modal tạo hoặc sửa người dùng; tên đăng nhập không sửa được sau khi tạo (FR-08, SCR-15). */
export function UserFormModal({
  editingUser = null,
  roleOptions = [],
  isRolesLoading = false,
  onSubmit,
  onCancel,
}) {
  const isEdit = Boolean(editingUser);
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

    const payload = isEdit
      ? {
          email: values.email.trim(),
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
        }
      : {
          username: values.username.trim(),
          email: values.email.trim(),
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          temporaryPassword: values.temporaryPassword,
          roles: values.roles,
        };

    try {
      await onSubmit(payload);
      message.success(isEdit ? 'Đã cập nhật người dùng.' : 'Đã tạo người dùng mới.');
      onCancel();
    } catch (error) {
      const fallbackMessage = isEdit
        ? 'Không cập nhật được người dùng.'
        : 'Không tạo được người dùng.';
      applySubmitError(form, error, message, fallbackMessage, isEdit);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open
      title={isEdit ? 'Sửa người dùng' : 'Tạo người dùng'}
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
          username: editingUser?.username || '',
          email: editingUser?.email || '',
          lastName: editingUser?.lastName || '',
          firstName: editingUser?.firstName || '',
          temporaryPassword: '',
          roles: [],
        }}
      >
        <Form.Item
          name="username"
          label="Tên đăng nhập"
          rules={
            isEdit
              ? undefined
              : [{ required: true, whitespace: true, message: 'Vui lòng nhập tên đăng nhập.' }]
          }
        >
          <Input disabled={isEdit} autoComplete="off" placeholder="Ví dụ: thuthu02" />
        </Form.Item>

        <Form.Item
          name="email"
          label="Email"
          rules={[
            { required: true, whitespace: true, message: 'Vui lòng nhập email.' },
            { type: 'email', message: 'Email không hợp lệ' },
          ]}
        >
          <Input placeholder="nguoidung@example.com" />
        </Form.Item>

        <Form.Item
          name="lastName"
          label="Họ"
          rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập họ.' }]}
        >
          <Input placeholder="Ví dụ: Nguyễn" />
        </Form.Item>

        <Form.Item
          name="firstName"
          label="Tên"
          rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tên.' }]}
        >
          <Input placeholder="Ví dụ: Văn An" />
        </Form.Item>

        {!isEdit ? (
          <>
            <Form.Item
              name="temporaryPassword"
              label="Mật khẩu tạm"
              rules={[
                { required: true, message: 'Vui lòng nhập mật khẩu tạm.' },
                {
                  min: MIN_TEMP_PASSWORD_LENGTH,
                  message: `Mật khẩu tạm phải có ít nhất ${MIN_TEMP_PASSWORD_LENGTH} ký tự.`,
                },
              ]}
            >
              <Input.Password
                autoComplete="new-password"
                placeholder={`Tối thiểu ${MIN_TEMP_PASSWORD_LENGTH} ký tự`}
              />
            </Form.Item>

            <Form.Item
              name="roles"
              label="Vai trò"
              rules={[
                {
                  required: true,
                  type: 'array',
                  min: 1,
                  message: 'Vui lòng chọn ít nhất một vai trò.',
                },
              ]}
            >
              <Select
                mode="multiple"
                placeholder="Chọn ít nhất một vai trò"
                options={roleOptions}
                loading={isRolesLoading}
              />
            </Form.Item>
          </>
        ) : null}
      </Form>
    </Modal>
  );
}
