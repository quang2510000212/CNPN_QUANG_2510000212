import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchLoans } from '../api/loansApi';

export const DEFAULT_LOANS_PAGE_SIZE = 20;

const EMPTY_PAGE = {
  items: [],
  page: 0,
  size: DEFAULT_LOANS_PAGE_SIZE,
  totalItems: 0,
  totalPages: 0,
};

/** Tải danh sách phiếu mượn phân trang server; bỏ qua phản hồi cũ về muộn (FR-27). */
export function useLoans(params = {}) {
  const { readerQuery, status, overdue = false, page = 0, size = DEFAULT_LOANS_PAGE_SIZE } = params;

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

    fetchLoans(
      {
        readerQuery: readerQuery || undefined,
        status: status || undefined,
        overdue: overdue ? true : undefined,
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
  }, [readerQuery, status, overdue, page, size, attempt]);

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
