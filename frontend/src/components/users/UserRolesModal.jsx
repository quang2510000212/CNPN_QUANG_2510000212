import { useRef, useState } from 'react';
import { App as AntdApp, Form, Modal, Select, Typography } from 'antd';

function applySubmitError(form, error, messageApi) {
  if (error?.status === 403) {
    return;
  }

  const apiErrors = Array.isArray(error?.errors) ? error.errors : [];
  const roleErrors = apiErrors
    .filter((item) => item?.field === 'roles' && item?.message)
    .map((item) => item.message);

  if (roleErrors.length > 0) {
    form.setFields([{ name: 'roles', errors: roleErrors }]);
    return;
  }

  messageApi.error(error?.message || 'Không cập nhật được vai trò người dùng.');
}

/** Modal gán hoặc thu hồi vai trò của người dùng; tối thiểu một vai trò (FR-09, SCR-15). */
export function UserRolesModal({
  user,
  roleOptions = [],
  isRolesLoading = false,
  onSubmit,
  onCancel,
}) {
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

    try {
      await onSubmit(user, values.roles);
      message.success(`Đã cập nhật vai trò cho ${user.username}.`);
      onCancel();
    } catch (error) {
      applySubmitError(form, error, message);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open
      title="Đổi vai trò người dùng"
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
      <Typography.Paragraph>
        Tài khoản: <Typography.Text strong>{user.username}</Typography.Text>
      </Typography.Paragraph>

      <Form
        form={form}
        layout="vertical"
        initialValues={{
          roles: Array.isArray(user.roles) ? user.roles : [],
        }}
      >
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
      </Form>
    </Modal>
  );
}
