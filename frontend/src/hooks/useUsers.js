import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createUser,
  fetchUsers,
  resetUserPassword,
  updateUser,
  updateUserEnabled,
  updateUserRoles,
} from '../api/usersApi';

export const DEFAULT_USERS_PAGE_SIZE = 20;

const EMPTY_PAGE = {
  items: [],
  page: 0,
  size: DEFAULT_USERS_PAGE_SIZE,
  totalItems: 0,
  totalPages: 0,
};

/** Tải và cập nhật danh sách người dùng phân trang phía server; bỏ qua phản hồi cũ về muộn (FR-08, FR-09). */
export function useUsers(params = {}, { onStepBackPage = null } = {}) {
  const { q, role, enabled, page = 0, size = DEFAULT_USERS_PAGE_SIZE } = params;

  const [data, setData] = useState(() => ({
    ...EMPTY_PAGE,
    size,
  }));
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const controller = new AbortController();

    setIsLoading(true);
    setError(null);

    fetchUsers(
      {
        q: q || undefined,
        role: role || undefined,
        enabled: enabled === null || enabled === undefined ? undefined : enabled,
        page,
        size,
      },
      { signal: controller.signal },
    )
      .then((result) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        const nextItems = Array.isArray(result?.items) ? result.items : [];
        if (nextItems.length === 0 && page > 0 && onStepBackPage) {
          onStepBackPage();
          return;
        }
        setData({
          items: nextItems,
          page: typeof result?.page === 'number' ? result.page : page,
          size: typeof result?.size === 'number' ? result.size : size,
          totalItems: typeof result?.totalItems === 'number' ? result.totalItems : 0,
          totalPages: typeof result?.totalPages === 'number' ? result.totalPages : 0,
        });
        setHasLoaded(true);
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (
          controller.signal.aborted ||
          err?.name === 'AbortError' ||
          requestId !== requestIdRef.current
        ) {
          return;
        }
        setError(err);
        setIsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [q, role, enabled, page, size, attempt, onStepBackPage]);

  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  const addUser = useCallback(
    async (payload) => {
      const created = await createUser(payload);
      reload();
      return created;
    },
    [reload],
  );

  const editUser = useCallback(
    async (id, payload) => {
      const updated = await updateUser(id, payload);
      reload();
      return updated;
    },
    [reload],
  );

  const changeUserEnabled = useCallback(
    async (id, nextEnabled) => {
      const updated = await updateUserEnabled(id, { enabled: nextEnabled });
      reload();
      return updated;
    },
    [reload],
  );

  const changeUserRoles = useCallback(
    async (id, nextRoles) => {
      const updated = await updateUserRoles(id, { roles: nextRoles });
      reload();
      return updated;
    },
    [reload],
  );

  const sendResetPasswordEmail = useCallback(async (id) => {
    await resetUserPassword(id);
  }, []);

  return {
    items: data.items,
    page: data.page,
    size: data.size,
    totalItems: data.totalItems,
    totalPages: data.totalPages,
    hasLoaded,
    isLoading,
    error,
    reload,
    addUser,
    editUser,
    changeUserEnabled,
    changeUserRoles,
    sendResetPasswordEmail,
  };
}
