import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchMyLoanItems } from '../api/myLoansApi';

export const DEFAULT_MY_BOOKS_PAGE_SIZE = 20;

const EMPTY_PAGE = {
  items: [],
  page: 0,
  size: DEFAULT_MY_BOOKS_PAGE_SIZE,
  totalItems: 0,
  totalPages: 0,
};

/** Tải danh sách sách đang mượn hoặc lịch sử mượn của độc giả theo phân trang server (FR-32). */
export function useMyLoanItems({ status, page = 0, size = DEFAULT_MY_BOOKS_PAGE_SIZE }) {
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
  }, [status, page, size, attempt]);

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
