import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { setForbiddenMutationHandler } from '../api/apiClient';
import { deleteRole, updateRole } from '../api/rolesApi';
import { GUEST_AUTH_STATE } from '../auth/authContext';
import { AuthProvider } from '../auth/AuthProvider';
import { ApiFeedbackBridge } from '../components/ApiFeedbackBridge';
import { appTheme } from '../theme/themeConfig';
import { RolesPermissionsPage } from './RolesPermissionsPage';

function createJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => (status === 204 ? '' : JSON.stringify(data)),
  };
}

function renderRolesPage() {
  return render(
    <ConfigProvider
      locale={viVN}
      theme={{ ...appTheme, token: { ...appTheme.token, motion: false } }}
    >
      <AntdApp>
        <ApiFeedbackBridge />
        <AuthProvider
          value={{
            ...GUEST_AUTH_STATE,
            isAuthenticated: true,
            permissions: ['ROLE_MANAGE'],
          }}
        >
          <MemoryRouter initialEntries={['/quan-tri/vai-tro']}>
            <RolesPermissionsPage />
          </MemoryRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>,
  );
}

const SAMPLE_ROLES = [
  { name: 'ADMIN', description: 'Quản trị hệ thống', system: true },
  { name: 'LIBRARIAN', description: 'Thủ thư', system: true },
  { name: 'ARCHIVIST', description: 'Nhân viên lưu trữ', system: false },
];

describe('RolesPermissionsPage - Tab Vai trò (FR-06, CQ2-39)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setForbiddenMutationHandler(null);
    vi.restoreAllMocks();
  });

  // FR-06, TC-06-02, SCR-16: hiển thị trạng thái tải, danh sách vai trò, nhãn Hệ thống, và nút Xóa vô hiệu kèm lý do nhìn thấy được cho vai trò hệ thống.
  it('hiển thị danh sách vai trò và vô hiệu nút Xóa kèm lý do nhìn thấy được với vai trò hệ thống (TC-06-02)', async () => {
    let resolveRoles;
    globalThis.fetch = vi.fn().mockReturnValue(
      new Promise((resolve) => {
        resolveRoles = resolve;
      }),
    );

    renderRolesPage();

    expect(screen.getByRole('tab', { name: 'Vai trò' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();

    resolveRoles(createJsonResponse(SAMPLE_ROLES));

    await waitFor(() => {
      expect(screen.getByText('ADMIN')).toBeInTheDocument();
    });

    expect(screen.getAllByText('Hệ thống')).toHaveLength(2);
    expect(screen.getByText('ARCHIVIST')).toBeInTheDocument();
    expect(screen.getByText('Nhân viên lưu trữ')).toBeInTheDocument();

    const deleteAdminBtn = screen.getByRole('button', { name: 'Xóa vai trò ADMIN' });
    expect(deleteAdminBtn).toBeDisabled();
    expect(screen.getAllByText('Không thể xóa vai trò hệ thống')).toHaveLength(2);

    const deleteArchivistBtn = screen.getByRole('button', { name: 'Xóa vai trò ARCHIVIST' });
    expect(deleteArchivistBtn).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Sửa mô tả vai trò ARCHIVIST' })).toBeEnabled();
  });

  // FR-06, NFR-09: hiển thị trạng thái rỗng khi chưa có vai trò và trạng thái lỗi kèm nút Thử lại khi tải thất bại.
  it('hiển thị trạng thái lỗi kèm Thử lại rồi hiển thị trạng thái rỗng khi danh sách trống', async () => {
    const user = userEvent.setup();
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse({ status: 500, code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ' }, 500),
      )
      .mockResolvedValueOnce(createJsonResponse([]));

    renderRolesPage();

    await waitFor(() => {
      expect(screen.getByText('Không thể tải danh sách vai trò')).toBeInTheDocument();
    });
    expect(screen.getByText('Lỗi máy chủ')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => {
      expect(screen.getByText('Chưa có vai trò nào.')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Thêm vai trò/i })).toBeEnabled();
  });

  // FR-04, FR-06: nếu GET /api/roles trả 403 thì ApiErrorState hiển thị trang 403 dùng chung.
  it('hiển thị trang 403 khi GET /api/roles trả mã 403', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(
        createJsonResponse({ status: 403, code: 'FORBIDDEN', message: 'Thiếu quyền' }, 403),
      );

    renderRolesPage();

    await waitFor(() => {
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });

  // FR-06, TC-06-02: kiểm tra sai mẫu tên vai trò, trùng tên 409 CONFLICT, lỗi field name từ server và thêm vai trò thành công không gửi đúp.
  it('báo lỗi dưới trường tên khi sai mẫu hoặc trùng tên 409, giữ nguyên modal và dữ liệu; thêm mới thành công (TC-06-02)', async () => {
    const user = userEvent.setup();
    let resolveCreate;
    const createPromise = new Promise((resolve) => {
      resolveCreate = resolve;
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse(SAMPLE_ROLES))
      .mockResolvedValueOnce(
        createJsonResponse(
          {
            status: 409,
            code: 'CONFLICT',
            message: 'Vai trò đã tồn tại',
            errors: [],
          },
          409,
        ),
      )
      .mockResolvedValueOnce(
        createJsonResponse(
          {
            status: 400,
            code: 'VALIDATION_ERROR',
            message: 'Dữ liệu không hợp lệ',
            errors: [
              { field: 'name', code: 'INVALID_NAME', message: 'Tên vai trò bị server từ chối' },
            ],
          },
          400,
        ),
      )
      .mockReturnValueOnce(createPromise);
    globalThis.fetch = fetchMock;

    renderRolesPage();

    await waitFor(() => {
      expect(screen.getByText('ADMIN')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Thêm vai trò/i }));

    const nameInput = screen.getByLabelText('Tên vai trò');
    const descriptionInput = screen.getByLabelText('Mô tả');
    const saveButton = screen.getByRole('button', { name: 'Lưu' });

    // Sai mẫu (chữ thường): chặn ngay phía client, không gọi POST.
    await user.type(nameInput, 'thu_kho');
    await user.type(descriptionInput, 'Quản lý kho sách');
    await user.click(saveButton);

    await waitFor(() => {
      expect(screen.getByText(/bắt đầu bằng chữ in hoa/i)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(nameInput).toHaveValue('thu_kho');
    expect(descriptionInput).toHaveValue('Quản lý kho sách');

    // Trùng tên 409 CONFLICT: lỗi hiện dưới trường tên, modal không đóng, dữ liệu giữ nguyên.
    await user.clear(nameInput);
    await user.type(nameInput, 'ARCHIVIST');
    await user.click(saveButton);

    await waitFor(() => {
      expect(screen.getByText('Vai trò đã tồn tại')).toBeInTheDocument();
    });
    expect(nameInput).toHaveValue('ARCHIVIST');
    expect(descriptionInput).toHaveValue('Quản lý kho sách');

    // Lỗi errors[] field name từ server: hiện dưới trường tên, giữ nguyên modal.
    await user.clear(nameInput);
    await user.type(nameInput, 'CATALOGER');
    await user.click(saveButton);

    await waitFor(() => {
      expect(screen.getByText('Tên vai trò bị server từ chối')).toBeInTheDocument();
    });
    expect(nameInput).toHaveValue('CATALOGER');

    // Thành công và bấm đúp nút Lưu khi đang xử lý: chỉ gửi đúng một POST.
    await user.clear(nameInput);
    await user.type(nameInput, 'INVENTORY_STAFF');
    await user.click(saveButton);
    await user.click(saveButton);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(4);
    });
    expect(saveButton).toBeDisabled();

    resolveCreate(
      createJsonResponse(
        { name: 'INVENTORY_STAFF', description: 'Quản lý kho sách', system: false },
        201,
      ),
    );

    await waitFor(() => {
      expect(screen.getByText('INVENTORY_STAFF')).toBeInTheDocument();
    });
    expect(screen.queryByLabelText('Tên vai trò')).not.toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toEqual({
      name: 'INVENTORY_STAFF',
      description: 'Quản lý kho sách',
    });
  });

  // FR-06: sửa mô tả vai trò không cho sửa tên và gửi PUT đúng đường dẫn mã hóa tên.
  it('cho phép sửa mô tả vai trò trong khi khóa ô tên và cập nhật bảng sau khi lưu', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse(SAMPLE_ROLES))
      .mockResolvedValueOnce(
        createJsonResponse({ name: 'ARCHIVIST', description: 'Lưu trữ tài liệu', system: false }),
      );
    globalThis.fetch = fetchMock;

    renderRolesPage();

    await waitFor(() => {
      expect(screen.getByText('ARCHIVIST')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Sửa mô tả vai trò ARCHIVIST' }));

    const nameInput = screen.getByLabelText('Tên vai trò');
    const descriptionInput = screen.getByLabelText('Mô tả');
    expect(nameInput).toBeDisabled();
    expect(nameInput).toHaveValue('ARCHIVIST');

    await user.clear(descriptionInput);
    await user.type(descriptionInput, 'Lưu trữ tài liệu');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      expect(screen.getByText('Lưu trữ tài liệu')).toBeInTheDocument();
    });
    expect(fetchMock.mock.calls[1][0]).toBe('/api/roles/ARCHIVIST');
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      description: 'Lưu trữ tài liệu',
    });
  });

  // FR-06, FR-04: xóa vai trò tùy chỉnh có xác nhận; khi 403 không hiện hai thông báo trùng nhau; lỗi khác hiện message từ server.
  it('xác nhận trước khi xóa vai trò tùy chỉnh, không hiện trùng thông báo khi 403 và hiện message server khi lỗi khác', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse(SAMPLE_ROLES))
      .mockResolvedValueOnce(
        createJsonResponse(
          { status: 403, code: 'FORBIDDEN', message: 'Bạn không có quyền xóa vai trò này.' },
          403,
        ),
      )
      .mockResolvedValueOnce(
        createJsonResponse(
          { status: 400, code: 'SYSTEM_ROLE', message: 'Không thể xóa vai trò hệ thống.' },
          400,
        ),
      )
      .mockResolvedValueOnce(createJsonResponse(undefined, 204));
    globalThis.fetch = fetchMock;

    renderRolesPage();

    await waitFor(() => {
      expect(screen.getByText('ARCHIVIST')).toBeInTheDocument();
    });

    // Lần 1: 403 chỉ hiện đúng một thông báo (từ ApiFeedbackBridge), không trùng lặp.
    await user.click(screen.getByRole('button', { name: 'Xóa vai trò ARCHIVIST' }));
    await user.click(await screen.findByRole('button', { name: 'Xóa' }));

    await waitFor(() => {
      expect(screen.getAllByText('Bạn không có quyền xóa vai trò này.')).toHaveLength(1);
    });
    expect(screen.getByText('ARCHIVIST')).toBeInTheDocument();

    // Lần 2: lỗi server khác 403 (ví dụ SYSTEM_ROLE) phải hiện đúng message từ server.
    await user.click(screen.getByRole('button', { name: 'Xóa vai trò ARCHIVIST' }));
    await user.click(await screen.findByRole('button', { name: 'Xóa' }));

    await waitFor(() => {
      expect(screen.getByText('Không thể xóa vai trò hệ thống.')).toBeInTheDocument();
    });

    // Lần 3: xóa thành công (204) và bỏ vai trò khỏi bảng.
    await user.click(screen.getByRole('button', { name: 'Xóa vai trò ARCHIVIST' }));
    await user.click(await screen.findByRole('button', { name: 'Xóa' }));

    await waitFor(() => {
      expect(screen.queryByText('ARCHIVIST')).not.toBeInTheDocument();
    });
    expect(fetchMock.mock.calls[3][0]).toBe('/api/roles/ARCHIVIST');
    expect(fetchMock.mock.calls[3][1].method).toBe('DELETE');
  });

  // FR-06: đường dẫn PUT/DELETE luôn encodeURIComponent tên vai trò để tránh lỗi ký tự đặc biệt.
  it('mã hóa tên vai trò trên đường dẫn PUT và DELETE bằng encodeURIComponent', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse({ name: 'A/B', description: null, system: false }))
      .mockResolvedValueOnce(createJsonResponse(undefined, 204));
    globalThis.fetch = fetchMock;

    await updateRole('A/B', { description: null });
    await deleteRole('A/B');

    expect(fetchMock.mock.calls[0][0]).toBe('/api/roles/A%2FB');
    expect(fetchMock.mock.calls[1][0]).toBe('/api/roles/A%2FB');
  });

  // FR-06: khi xóa vai trò mà server trả 404 (đã bị xóa trước đó), hiện thông báo và tải lại danh sách để đồng bộ.
  it('tải lại danh sách vai trò khi thao tác xóa nhận mã 404 từ server', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse(SAMPLE_ROLES))
      .mockResolvedValueOnce(
        createJsonResponse(
          { status: 404, code: 'NOT_FOUND', message: 'Vai trò không còn tồn tại.' },
          404,
        ),
      )
      .mockResolvedValueOnce(
        createJsonResponse(SAMPLE_ROLES.filter((role) => role.name !== 'ARCHIVIST')),
      );
    globalThis.fetch = fetchMock;

    renderRolesPage();

    await waitFor(() => {
      expect(screen.getByText('ARCHIVIST')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Xóa vai trò ARCHIVIST' }));
    await user.click(await screen.findByRole('button', { name: 'Xóa' }));

    await waitFor(() => {
      expect(screen.getByText('Vai trò không còn tồn tại.')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.queryByText('ARCHIVIST')).not.toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2][0]).toBe('/api/roles');
  });
});
