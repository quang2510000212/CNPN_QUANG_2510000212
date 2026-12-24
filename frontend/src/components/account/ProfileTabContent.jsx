import { useEffect, useRef } from 'react';
import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  Descriptions,
  Form,
  Grid,
  Input,
  Space,
  Tag,
} from 'antd';
import {
  formatDateVn,
  getReaderCardStatus,
  getReaderTypeLabel,
  getRoleLabel,
} from '../../utils/accountFormatters';
import { READER_FULL_NAME_RULES, READER_PHONE_RULES } from '../../utils/readerRules';
import './ProfileTabContent.css';

const DESCRIPTIONS_COLUMN = { xs: 1, sm: 2, md: 2, lg: 2, xl: 2, xxl: 2 };
const NOWRAP_STYLE = { whiteSpace: 'nowrap' };
const PROFILE_EDITABLE_FIELDS = new Set(['fullName', 'phone']);
const NO_PHONE_WARNING_MESSAGE =
  'Bạn chưa có số điện thoại. Vui lòng bổ sung để thư viện liên hệ khi cần.';
const UPDATE_SUCCESS_MESSAGE = 'Đã cập nhật hồ sơ';
const UPDATE_FALLBACK_ERROR_MESSAGE = 'Không cập nhật được hồ sơ.';

function buildNonFieldErrorMessage(error, nonFieldMessages, fallbackMessage) {
  const trimmedMessage = typeof error?.message === 'string' ? error.message.trim() : '';
  const mainMessage = trimmedMessage ? error.message : fallbackMessage;
  if (nonFieldMessages.length === 0) {
    return mainMessage;
  }
  if (!mainMessage) {
    return nonFieldMessages.join('; ');
  }
  return `${mainMessage}: ${nonFieldMessages.join('; ')}`;
}

function applyProfileSubmitError(form, error, messageApi) {
  if (error?.status === 403) {
    return;
  }

  const apiErrors = Array.isArray(error?.errors) ? error.errors : [];
  const fieldErrorsMap = new Map();
  const nonFieldMessages = [];

  for (const item of apiErrors) {
    const trimmedItemMessage = typeof item?.message === 'string' ? item.message.trim() : '';
    if (!trimmedItemMessage) {
      continue;
    }
    if (PROFILE_EDITABLE_FIELDS.has(item?.field)) {
      const existing = fieldErrorsMap.get(item.field) || [];
      fieldErrorsMap.set(item.field, [...existing, item.message]);
    } else {
      nonFieldMessages.push(item.message);
    }
  }

  if (fieldErrorsMap.size > 0) {
    form.setFields(
      Array.from(fieldErrorsMap.entries()).map(([fieldName, errors]) => ({
        name: fieldName,
        errors,
      })),
    );
    if (nonFieldMessages.length > 0) {
      messageApi.error(
        buildNonFieldErrorMessage(error, nonFieldMessages, UPDATE_FALLBACK_ERROR_MESSAGE),
      );
    }
    return;
  }

  messageApi.error(
    buildNonFieldErrorMessage(error, nonFieldMessages, UPDATE_FALLBACK_ERROR_MESSAGE),
  );
}

function ProfileEditForm({ reader, isSaving, onSave }) {
  const [form] = Form.useForm();
  const { message } = AntdApp.useApp();
  const isDirtyRef = useRef(false);
  const editVersionRef = useRef(0);
  const lastReaderIdRef = useRef(reader.id);
  const isSubmittingRef = useRef(false);

  const readerFullName = reader.fullName || '';
  const readerPhone = reader.phone || '';
  const hasMissingPhone = !readerPhone.trim();

  useEffect(() => {
    if (lastReaderIdRef.current !== reader.id) {
      lastReaderIdRef.current = reader.id;
      isDirtyRef.current = false;
      form.setFieldsValue({
        fullName: readerFullName,
        phone: readerPhone,
      });
      return;
    }

    if (!isDirtyRef.current) {
      const currentValues = form.getFieldsValue(['fullName', 'phone']);
      if (currentValues.fullName !== readerFullName || currentValues.phone !== readerPhone) {
        form.setFieldsValue({
          fullName: readerFullName,
          phone: readerPhone,
        });
      }
    }
  }, [form, reader.id, readerFullName, readerPhone]);

  async function handleFinish(values) {
    if (isSubmittingRef.current || isSaving || typeof onSave !== 'function') {
      return;
    }

    isSubmittingRef.current = true;
    const editVersionAtSubmit = editVersionRef.current;
    const trimmedFullName = typeof values.fullName === 'string' ? values.fullName.trim() : '';
    const trimmedPhone = typeof values.phone === 'string' ? values.phone.trim() : '';

    try {
      const result = await onSave({
        fullName: trimmedFullName,
        phone: trimmedPhone,
      });
      if (result?.skipped) {
        return;
      }
      if (editVersionRef.current === editVersionAtSubmit) {
        isDirtyRef.current = false;
        form.setFieldsValue({
          fullName: result?.reader ? result.reader.fullName || '' : trimmedFullName,
          phone: result?.reader ? result.reader.phone || '' : trimmedPhone,
        });
      }
      message.success(UPDATE_SUCCESS_MESSAGE);
    } catch (error) {
      applyProfileSubmitError(form, error, message);
    } finally {
      isSubmittingRef.current = false;
    }
  }

  return (
    <Card title="Cập nhật hồ sơ" className="account-profile-card">
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        {hasMissingPhone ? (
          <Alert type="warning" showIcon message={NO_PHONE_WARNING_MESSAGE} />
        ) : null}

        <Form
          form={form}
          layout="vertical"
          className="account-profile-form"
          initialValues={{
            fullName: readerFullName,
            phone: readerPhone,
          }}
          onValuesChange={() => {
            isDirtyRef.current = true;
            editVersionRef.current += 1;
          }}
          onFinish={handleFinish}
        >
          <Form.Item name="fullName" label="Họ tên" rules={READER_FULL_NAME_RULES}>
            <Input placeholder="Nhập họ tên" />
          </Form.Item>

          <Form.Item name="phone" label="Số điện thoại" rules={READER_PHONE_RULES}>
            <Input placeholder="Nhập số điện thoại (không bắt buộc)" />
          </Form.Item>

          <Form.Item className="account-profile-actions">
            <Button
              type="primary"
              htmlType="submit"
              className="account-profile-submit"
              loading={isSaving}
              disabled={isSaving}
            >
              Lưu hồ sơ
            </Button>
          </Form.Item>
        </Form>
      </Space>
    </Card>
  );
}

/** Nội dung tab Hồ sơ: thông tin chỉ đọc và form sửa họ tên, số điện thoại khi có hồ sơ độc giả (FR-03, FR-23, SCR-05). */
export function ProfileTabContent({ account, isSaving = false, onSave }) {
  const screens = Grid.useBreakpoint();
  const hasBreakpointInfo = Object.keys(screens).length > 0;
  const isMobile = hasBreakpointInfo ? !screens.sm : false;
  const descriptionsLayout = isMobile ? 'vertical' : 'horizontal';
  const descriptionsSize = isMobile ? 'small' : 'default';

  const roles = Array.isArray(account.roles) ? account.roles : [];
  const reader = account.reader || null;
  const cardStatus = reader ? getReaderCardStatus(reader) : null;

  const roleContent =
    roles.length > 0 ? (
      <Space size="small" wrap>
        {roles.map((role) => (
          <Tag key={role}>{getRoleLabel(role)}</Tag>
        ))}
      </Space>
    ) : (
      'Chưa có vai trò'
    );

  const accountItems = reader
    ? [
        {
          key: 'email',
          label: 'Email',
          children: account.email || reader.email || 'Chưa cập nhật',
        },
        {
          key: 'roles',
          label: 'Vai trò',
          children: roleContent,
        },
      ]
    : [
        {
          key: 'fullName',
          label: 'Họ tên',
          children: account.fullName || 'Chưa cập nhật',
        },
        {
          key: 'email',
          label: 'Email',
          children: account.email || 'Chưa cập nhật',
        },
        {
          key: 'roles',
          label: 'Vai trò',
          span: 2,
          children: roleContent,
        },
      ];

  const readerItems = reader
    ? [
        {
          key: 'cardNumber',
          label: 'Mã thẻ',
          children: <span style={NOWRAP_STYLE}>{reader.cardNumber}</span>,
        },
        {
          key: 'type',
          label: 'Loại độc giả',
          children: getReaderTypeLabel(reader.type),
        },
        {
          key: 'cardExpiryDate',
          label: 'Hạn thẻ',
          children: (
            <Space size="small" wrap>
              <span style={NOWRAP_STYLE}>{formatDateVn(reader.cardExpiryDate)}</span>
              {reader.status === 'LOCKED' && cardStatus.isExpired ? (
                <Tag color="warning">Hết hạn</Tag>
              ) : null}
            </Space>
          ),
        },
        {
          key: 'status',
          label: 'Trạng thái thẻ',
          children: <Tag color={cardStatus.color}>{cardStatus.label}</Tag>,
        },
      ]
    : [];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Descriptions
        bordered
        className="account-descriptions"
        layout={descriptionsLayout}
        size={descriptionsSize}
        column={DESCRIPTIONS_COLUMN}
        title="Thông tin tài khoản"
        items={accountItems}
      />

      {reader ? (
        <>
          <Descriptions
            bordered
            className="account-descriptions"
            layout={descriptionsLayout}
            size={descriptionsSize}
            column={DESCRIPTIONS_COLUMN}
            title="Hồ sơ độc giả"
            items={readerItems}
          />
          <ProfileEditForm reader={reader} isSaving={isSaving} onSave={onSave} />
        </>
      ) : account.readerIssue === 'EMAIL_IN_USE' ? (
        <Alert
          type="warning"
          showIcon
          message="Email này đã gắn với hồ sơ khác, vui lòng liên hệ thủ thư"
        />
      ) : (
        <Alert type="info" showIcon message="Tài khoản của bạn không có hồ sơ độc giả" />
      )}
    </Space>
  );
}
