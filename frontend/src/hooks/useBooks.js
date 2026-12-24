import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchBooks } from '../api/booksApi';

const DEFAULT_PAGE_SIZE = 12;

const EMPTY_PAGE = {
  items: [],
  page: 0,
  size: DEFAULT_PAGE_SIZE,
  totalItems: 0,
  totalPages: 0,
};

/** Tải danh sách đầu sách có phân trang; bỏ qua phản hồi cũ về muộn. */
export function useBooks(params = {}, { enabled = true } = {}) {
  const { q, categoryId, authorId, publisherId, yearFrom, yearTo, available, page, size, sort } =
    params;

  const [data, setData] = useState(() => ({
    ...EMPTY_PAGE,
    size: size ?? DEFAULT_PAGE_SIZE,
  }));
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

    fetchBooks(
      {
        q,
        categoryId,
        authorId,
        publisherId,
        yearFrom,
        yearTo,
        available,
        page,
        size,
        sort,
      },
      { signal: controller.signal },
    )
      .then((result) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        const fallbackSize = size ?? DEFAULT_PAGE_SIZE;
        setData({
          items: Array.isArray(result?.items) ? result.items : [],
          page: typeof result?.page === 'number' ? result.page : 0,
          size: typeof result?.size === 'number' ? result.size : fallbackSize,
          totalItems: typeof result?.totalItems === 'number' ? result.totalItems : 0,
          totalPages: typeof result?.totalPages === 'number' ? result.totalPages : 0,
        });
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
  }, [
    enabled,
    q,
    categoryId,
    authorId,
    publisherId,
    yearFrom,
    yearTo,
    available,
    page,
    size,
    sort,
    attempt,
  ]);

  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  return {
    items: data.items,
    page: data.page,
    size: data.size,
    totalItems: data.totalItems,
    totalPages: data.totalPages,
    isLoading,
    error,
    reload,
  };
}
