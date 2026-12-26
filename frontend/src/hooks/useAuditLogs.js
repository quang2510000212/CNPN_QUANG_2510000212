import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchAuditLogs } from '../api/auditLogsApi';

export const DEFAULT_AUDIT_PAGE_SIZE = 20;

const EMPTY_PAGE = {
  items: [],
  page: 0,
  size: DEFAULT_AUDIT_PAGE_SIZE,
  totalItems: 0,
  totalPages: 0,
};

/** Tải danh sách nhật ký hoạt động chỉ đọc phân trang server; bỏ qua phản hồi cũ về muộn (FR-10). */
export function useAuditLogs(params = {}, { enabled = true } = {}) {
  const { username, action, from, to, page = 0, size = DEFAULT_AUDIT_PAGE_SIZE } = params;

  const [data, setData] = useState(() => ({
    ...EMPTY_PAGE,
    size,
  }));
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(enabled);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    if (!enabled) {
      setIsLoading(false);
      setError(null);
      return undefined;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    fetchAuditLogs(
      {
        username: username || undefined,
        action: action || undefined,
        from: from || undefined,
        to: to || undefined,
        page,
        size,
      },
      { signal: controller.signal },
    )
      .then((result) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        setData({
          items: Array.isArray(result?.items) ? result.items : [],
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
  }, [enabled, username, action, from, to, page, size, attempt]);

  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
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
  };
}
