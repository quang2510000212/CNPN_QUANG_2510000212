import { useRef, useState } from 'react';
import { App as AntdApp, Form, Input, Modal } from 'antd';
import { MAX_CATALOG_DESCRIPTION_LENGTH, MAX_CATALOG_NAME_LENGTH } from './catalogConfig';

const FORM_FIELDS = new Set(['name', 'description']);

function applySubmitError(form, error, messageApi, fallbackMessage, duplicateNameFallback) {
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

  if (error?.status === 409 && !rawFieldErrors.some((entry) => entry.name === 'name')) {
    rawFieldErrors.push({
      name: 'name',
      message: error.message || duplicateNameFallback,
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

export function CatalogFormModal({ config, editingItem = null, onSubmit, onCancel }) {
  const isEdit = Boolean(editingItem);
  const [form] = Form.useForm();
  const { message } = AntdApp.useApp();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  const nameRequiredMessage = `Vui lòng nhập ${config.nameLabel.toLowerCase()}.`;
  const nameMaxMessage = `${config.nameLabel} tối đa ${MAX_CATALOG_NAME_LENGTH} ký tự.`;
  const descriptionMaxMessage = `Mô tả tối đa ${MAX_CATALOG_DESCRIPTION_LENGTH} ký tự.`;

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

    const trimmedName = typeof values.name === 'string' ? values.name.trim() : '';
    const trimmedDescription =
      typeof values.description === 'string' ? values.description.trim() : '';
    const payload = {
      name: trimmedName,
      description: trimmedDescription || null,
    };

    try {
      await onSubmit(payload);
      const successText = isEdit
        ? `Đã cập nhật ${config.singularLower}.`
        : `Đã thêm ${config.singularLower} mới.`;
      message.success(successText);
      onCancel();
    } catch (error) {
      const fallbackMessage = isEdit
        ? `Không cập nhật được ${config.singularLower}.`
        : `Không thêm được ${config.singularLower}.`;
      applySubmitError(form, error, message, fallbackMessage, config.duplicateNameFallback);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open
      title={isEdit ? config.editModalTitle : config.createModalTitle}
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
          name: editingItem?.name || '',
          description: editingItem?.description || '',
        }}
      >
        <Form.Item
          name="name"
          label={config.nameLabel}
          rules={[
            {
              required: true,
              whitespace: true,
              message: nameRequiredMessage,
            },
            {
              max: MAX_CATALOG_NAME_LENGTH,
              message: nameMaxMessage,
            },
          ]}
        >
          <Input placeholder={config.namePlaceholder} />
        </Form.Item>

        <Form.Item
          name="description"
          label="Mô tả"
          rules={[
            {
              max: MAX_CATALOG_DESCRIPTION_LENGTH,
              message: descriptionMaxMessage,
            },
          ]}
        >
          <Input.TextArea rows={3} placeholder={config.descriptionPlaceholder} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
