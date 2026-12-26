import { useRef, useState } from 'react';
import { App as AntdApp, Form, InputNumber, Modal, Typography } from 'antd';
import { formatDateVn } from '../../utils/accountFormatters';

const MIN_EXTEND_MONTHS = 1;
const MAX_EXTEND_MONTHS = 48;

function applySubmitError(form, error, messageApi) {
  if (error?.status === 403) {
    return;
  }

  const apiErrors = Array.isArray(error?.errors) ? error.errors : [];
  const monthErrors = apiErrors
    .filter((item) => item?.field === 'months' && item?.message)
    .map((item) => item.message);

  if (monthErrors.length > 0) {
    form.setFields([{ name: 'months', errors: monthErrors }]);
    return;
  }

  messageApi.error(error?.message || 'Không gia hạn được thẻ độc giả.');
}

/** Modal gia hạn thẻ độc giả từ 1 đến 48 tháng (FR-21, SCR-09). */
export function ExtendCardModal({ reader, onSubmit, onCancel }) {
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
      await onSubmit(reader.id, { months: Number(values.months) });
      message.success(`Đã gia hạn thẻ cho độc giả ${reader.fullName}.`);
      onCancel();
    } catch (error) {
      applySubmitError(form, error, message);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  const currentExpiry = formatDateVn(reader.cardExpiryDate);

  return (
    <Modal
      open
      title="Gia hạn thẻ độc giả"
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
        <Typography.Text strong>{reader.fullName}</Typography.Text> ({reader.cardNumber})
      </Typography.Paragraph>
      <Typography.Paragraph type="secondary">
        {`Hạn thẻ hiện tại: ${currentExpiry}`}
      </Typography.Paragraph>

      <Form form={form} layout="vertical" initialValues={{ months: 12 }}>
        <Form.Item
          name="months"
          label="Số tháng gia hạn"
          rules={[
            { required: true, message: 'Vui lòng nhập số tháng gia hạn.' },
            {
              validator: (_, value) => {
                if (value === null || value === undefined || value === '') {
                  return Promise.resolve();
                }
                const parsed = Number(value);
                if (
                  !Number.isInteger(parsed) ||
                  parsed < MIN_EXTEND_MONTHS ||
                  parsed > MAX_EXTEND_MONTHS
                ) {
                  return Promise.reject(
                    new Error(
                      `Số tháng gia hạn phải là số nguyên từ ${MIN_EXTEND_MONTHS} đến ${MAX_EXTEND_MONTHS}.`,
                    ),
                  );
                }
                return Promise.resolve();
              },
            },
          ]}
        >
          <InputNumber
            step={1}
            style={{ width: '100%' }}
            placeholder={`Nhập số nguyên từ ${MIN_EXTEND_MONTHS} đến ${MAX_EXTEND_MONTHS}`}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
