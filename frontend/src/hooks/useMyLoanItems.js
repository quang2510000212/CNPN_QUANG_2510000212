import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchMyLoanItems, renewMyLoanItem } from '../api/myLoansApi';

export const DEFAULT_MY_BOOKS_PAGE_SIZE = 20;

const EMPTY_PAGE = {
  items: [],
  page: 0,
  size: DEFAULT_MY_BOOKS_PAGE_SIZE,
  totalItems: 0,
  totalPages: 0,
};

function normalizeRenewError(err) {
  const details = Array.isArray(err?.errors)
    ? err.errors
        .map((item) => item?.message)
        .filter((text) => typeof text === 'string' && text.trim() !== '')
    : [];
  return {
    message: err?.message || 'Không gia hạn được sách',
    details,
  };
}

/** Tải và gia hạn danh sách sách đang mượn hoặc lịch sử mượn của độc giả theo phân trang server (FR-32, FR-33). */
export function useMyLoanItems({ status, page = 0, size = DEFAULT_MY_BOOKS_PAGE_SIZE }) {
  const [data, setData] = useState(() => ({
    ...EMPTY_PAGE,
    size,
  }));
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [renewingItemId, setRenewingItemId] = useState(null);
  const [renewError, setRenewError] = useState(null);

  const requestIdRef = useRef(0);
  const isLoadingRef = useRef(true);
  const isRenewingRef = useRef(false);

  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const controller = new AbortController();

    isLoadingRef.current = true;
    setIsLoading(true);
    setError(null);

    fetchMyLoanItems({ status, page, size }, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        const nextItems = Array.isArray(result?.items) ? result.items : [];
        setData({
          items: nextItems,
          page: typeof result?.page === 'number' ? result.page : page,
          size: typeof result?.size === 'number' ? result.size : size,
          totalItems: typeof result?.totalItems === 'number' ? result.totalItems : 0,
          totalPages: typeof result?.totalPages === 'number' ? result.totalPages : 0,
        });
        setHasLoaded(true);
        setError(null);
        isLoadingRef.current = false;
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
        isLoadingRef.current = false;
        setIsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [status, page, size, attempt]);

  const reload = useCallback(() => {
    // Khóa gia hạn ngay, không chờ effect chạy lại.
    isLoadingRef.current = true;
    setAttempt((value) => value + 1);
  }, []);

  const clearRenewError = useCallback(() => {
    setRenewError(null);
  }, []);

  const renewLoanItem = useCallback(
    async (id, { onSuccess } = {}) => {
      if (isRenewingRef.current || isLoadingRef.current) {
        return;
      }
      isRenewingRef.current = true;
      setRenewingItemId(id);
      setRenewError(null);

      try {
        const updatedItem = await renewMyLoanItem(id);
        onSuccess?.(updatedItem);
      } catch (err) {
        // 403 khi ghi đã có thông báo chung.
        if (err?.status !== 403) {
          setRenewError(normalizeRenewError(err));
        }
      } finally {
        reload();
        isRenewingRef.current = false;
        setRenewingItemId(null);
      }
    },
    [reload],
  );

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
    renewingItemId,
    renewError,
    clearRenewError,
    renewLoanItem,
  };
}
