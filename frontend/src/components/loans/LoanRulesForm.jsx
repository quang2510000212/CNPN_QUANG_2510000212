import { useMemo, useRef, useState } from 'react';
import { Alert, App as AntdApp, Button, Card, Form, Input } from 'antd';

const FALLBACK_SAVE_ERROR = 'Không lưu được quy định mượn';
const INTEGER_PATTERN = /^\d+$/;
const NEGATIVE_INTEGER_PATTERN = /^-[1-9]\d*$/;
const DECIMAL_PATTERN = /^\d+([.,]\d+)?$/;
const MAX_RATE_FRACTION_DIGITS = 3;

const LOAN_RULE_FIELDS = [
  {
    name: 'loanDays',
    label: 'Số ngày mượn',
    kind: 'integer',
    min: 1,
    max: 365,
    requiredMessage: 'Số ngày mượn là bắt buộc',
    rangeMessage: 'Số ngày mượn từ 1 đến 365',
    formatMessage: 'Số ngày mượn phải là số nguyên',
  },
  {
    name: 'maxBooksStudent',
    label: 'Số sách tối đa của sinh viên',
    kind: 'integer',
    min: 1,
    max: 100,
    requiredMessage: 'Số sách tối đa của sinh viên là bắt buộc',
    rangeMessage: 'Số sách tối đa từ 1 đến 100',
    formatMessage: 'Số sách tối đa phải là số nguyên',
  },
  {
    name: 'maxBooksLecturer',
    label: 'Số sách tối đa của giảng viên',
    kind: 'integer',
    min: 1,
    max: 100,
    requiredMessage: 'Số sách tối đa của giảng viên là bắt buộc',
    rangeMessage: 'Số sách tối đa từ 1 đến 100',
    formatMessage: 'Số sách tối đa phải là số nguyên',
  },
  {
    name: 'finePerDay',
    label: 'Phạt mỗi ngày trễ (đ)',
    kind: 'integer',
    min: 0,
    max: 1000000,
    requiredMessage: 'Mức phạt mỗi ngày là bắt buộc',
    rangeMessage: 'Mức phạt mỗi ngày từ 0 đến 1.000.000',
    formatMessage: 'Mức phạt mỗi ngày phải là số nguyên',
  },
  {
    name: 'damageFineRate',
    label: 'Tỷ lệ phạt hư hỏng',
    kind: 'decimal',
    min: 0,
    max: 100,
    requiredMessage: 'Tỷ lệ phạt hỏng là bắt buộc',
    rangeMessage: 'Tỷ lệ phạt hỏng từ 0 đến 100',
    formatMessage: 'Tỷ lệ tối đa 3 chữ số thập phân',
  },
  {
    name: 'lostFineRate',
    label: 'Tỷ lệ phạt mất',
    kind: 'decimal',
    min: 0,
    max: 100,
    requiredMessage: 'Tỷ lệ phạt mất là bắt buộc',
    rangeMessage: 'Tỷ lệ phạt mất từ 0 đến 100',
    formatMessage: 'Tỷ lệ tối đa 3 chữ số thập phân',
  },
  {
    name: 'holdDays',
    label: 'Số ngày giữ sách đặt trước',
    kind: 'integer',
    min: 1,
    max: 30,
    requiredMessage: 'Số ngày giữ sách là bắt buộc',
    rangeMessage: 'Số ngày giữ sách từ 1 đến 30',
    formatMessage: 'Số ngày giữ sách phải là số nguyên',
  },
  {
    name: 'maxRenewals',
    label: 'Số lần gia hạn tối đa',
    kind: 'integer',
    min: 0,
    max: 100,
    requiredMessage: 'Số lần gia hạn là bắt buộc',
    rangeMessage: 'Số lần gia hạn từ 0 đến 100',
    formatMessage: 'Số lần gia hạn phải là số nguyên',
  },
];

const FIELD_NAME_SET = new Set(LOAN_RULE_FIELDS.map((field) => field.name));

function toFormValues(rules) {
  const values = {};
  for (const field of LOAN_RULE_FIELDS) {
    const raw = rules?.[field.name];
    if (raw === null || raw === undefined) {
      values[field.name] = '';
    } else if (field.kind === 'decimal') {
      values[field.name] = String(raw).replace('.', ',');
    } else {
      values[field.name] = String(raw);
    }
  }
  return values;
}

function buildPayload(values) {
  const payload = {};
  for (const field of LOAN_RULE_FIELDS) {
    const text = String(values[field.name]).trim();
    const normalized = field.kind === 'decimal' ? text.replace(',', '.') : text;
    payload[field.name] = Number(normalized);
  }
  return payload;
}

function normalizeInputText(value) {
  if (typeof value === 'string') {
    return value.trim();
  }
  if (value === null || value === undefined) {
    return '';
  }
  return String(value).trim();
}

function validateRuleField(field, value) {
  const text = normalizeInputText(value);

  if (!text) {
    return Promise.reject(new Error(field.requiredMessage));
  }

  if (field.kind === 'integer') {
    if (NEGATIVE_INTEGER_PATTERN.test(text)) {
      return Promise.reject(new Error(field.rangeMessage));
    }
    if (!INTEGER_PATTERN.test(text)) {
      return Promise.reject(new Error(field.formatMessage));
    }
    const parsed = Number(text);
    if (!Number.isSafeInteger(parsed) || parsed < field.min || parsed > field.max) {
      return Promise.reject(new Error(field.rangeMessage));
    }
    return Promise.resolve();
  }

  if (!DECIMAL_PATTERN.test(text)) {
    return Promise.reject(new Error(field.rangeMessage));
  }

  const [, fractionPart = ''] = text.split(/[.,]/);
  if (fractionPart.length > MAX_RATE_FRACTION_DIGITS) {
    return Promise.reject(new Error(field.formatMessage));
  }

  const parsed = Number(text.replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed < field.min || parsed > field.max) {
    return Promise.reject(new Error(field.rangeMessage));
  }

  return Promise.resolve();
}

function applyServerErrors(form, error) {
  const apiErrors = Array.isArray(error?.errors) ? error.errors : [];
  const fieldErrorMap = new Map();
  const generalErrors = [];

  for (const item of apiErrors) {
    if (!item?.message) {
      continue;
    }
    if (FIELD_NAME_SET.has(item.field)) {
      const existing = fieldErrorMap.get(item.field) || [];
      fieldErrorMap.set(item.field, [...existing, item.message]);
    } else {
      generalErrors.push(item.message);
    }
  }

  if (fieldErrorMap.size > 0) {
    form.setFields(
      Array.from(fieldErrorMap.entries()).map(([fieldName, errors]) => ({
        name: fieldName,
        errors,
      })),
    );
  }

  const serverMessage = typeof error?.message === 'string' ? error.message.trim() : '';

  return {
    title: FALLBACK_SAVE_ERROR,
    message: serverMessage,
    generalErrors,
  };
}

/** Form dọc cấu hình 8 tham số quy định mượn, giữ nguyên chuỗi người dùng gõ (FR-24, SCR-17). */
export function LoanRulesForm({ rules, onSubmit }) {
  const [form] = Form.useForm();
  const { message } = AntdApp.useApp();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const isSubmittingRef = useRef(false);

  const initialValues = useMemo(() => toFormValues(rules), [rules]);

  async function handleFinish(values) {
    if (isSubmittingRef.current) {
      return;
    }
    isSubmittingRef.current = true;
    setSubmitError(null);
    setIsSubmitting(true);

    const payload = buildPayload(values);

    try {
      const saved = await onSubmit(payload);
      form.setFieldsValue(toFormValues(saved || payload));
      message.success('Đã lưu quy định mượn');
    } catch (error) {
      if (error?.status !== 403) {
        setSubmitError(applyServerErrors(form, error));
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  function handleFinishFailed() {
    setSubmitError(null);
  }

  const hasDetailMessage =
    Boolean(submitError?.message) && submitError.message !== submitError.title;
  const hasGeneralErrors = Boolean(submitError?.generalErrors?.length);
  const submitErrorDescription =
    hasDetailMessage || hasGeneralErrors ? (
      <div>
        {hasDetailMessage ? <div>{submitError.message}</div> : null}
        {hasGeneralErrors ? (
          <ul style={{ margin: hasDetailMessage ? '8px 0 0' : 0, paddingLeft: 20 }}>
            {submitError.generalErrors.map((errText, index) => (
              <li key={`${index}-${errText}`}>{errText}</li>
            ))}
          </ul>
        ) : null}
      </div>
    ) : undefined;

  return (
    <Card style={{ maxWidth: 640 }}>
      {submitError ? (
        <Alert
          type="error"
          showIcon
          message={submitError.title}
          description={submitErrorDescription}
          style={{ marginBottom: 16 }}
        />
      ) : null}

      <Form
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onFinish={handleFinish}
        onFinishFailed={handleFinishFailed}
      >
        {LOAN_RULE_FIELDS.map((field) => (
          <Form.Item
            key={field.name}
            name={field.name}
            label={field.label}
            required
            rules={[
              {
                validator: (_, value) => validateRuleField(field, value),
              },
            ]}
          >
            <Input inputMode={field.kind === 'decimal' ? 'decimal' : 'numeric'} />
          </Form.Item>
        ))}

        <Form.Item style={{ marginBottom: 0 }}>
          <Button type="primary" htmlType="submit" loading={isSubmitting} disabled={isSubmitting}>
            Lưu quy định
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
}
