import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchMyFines } from '../api/myLoansApi';

export const DEFAULT_MY_FINES_PAGE_SIZE = 20;

const EMPTY_FINES_PAGE = {
  items: [],
  page: 0,
  size: DEFAULT_MY_FINES_PAGE_SIZE,
  totalItems: 0,
  totalPages: 0,
  totalUnpaid: 0,
};

/** Tải danh sách khoản phạt của độc giả kèm tổng tiền phạt chưa đóng từ server (FR-32). */
export function useMyFines({ page = 0, size = DEFAULT_MY_FINES_PAGE_SIZE } = {}) {
  const [data, setData] = useState(() => ({
    ...EMPTY_FINES_PAGE,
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

    fetchMyFines({ page, size }, { signal: controller.signal })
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
          totalUnpaid: typeof result?.totalUnpaid === 'number' ? result.totalUnpaid : 0,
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
  }, [page, size, attempt]);

  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  return {
    items: data.items,
    page: data.page,
    size: data.size,
    totalItems: data.totalItems,
    totalPages: data.totalPages,
    totalUnpaid: data.totalUnpaid,
    hasLoaded,
    isLoading,
    error,
    reload,
  };
}
