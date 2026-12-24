import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createReader,
  extendReaderCard,
  fetchReaders,
  updateReader,
  updateReaderStatus,
} from '../api/readersApi';

export const DEFAULT_READERS_PAGE_SIZE = 20;

const EMPTY_PAGE = {
  items: [],
  page: 0,
  size: DEFAULT_READERS_PAGE_SIZE,
  totalItems: 0,
  totalPages: 0,
};

/** Tải và cập nhật danh sách độc giả phân trang phía server; bỏ qua phản hồi cũ về muộn (FR-20, FR-21). */
export function useReaders(params = {}, { onStepBackPage = null } = {}) {
  const { q, type, status, page = 0, size = DEFAULT_READERS_PAGE_SIZE, sort } = params;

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

    fetchReaders(
      {
        q: q || undefined,
        type: type || undefined,
        status: status || undefined,
        page,
        size,
        sort: sort || undefined,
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
  }, [q, type, status, page, size, sort, attempt, onStepBackPage]);

  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  const addReader = useCallback(
    async (payload) => {
      const created = await createReader(payload);
      reload();
      return created;
    },
    [reload],
  );

  const editReader = useCallback(
    async (id, payload) => {
      const updated = await updateReader(id, payload);
      reload();
      return updated;
    },
    [reload],
  );

  const extendCard = useCallback(
    async (id, payload) => {
      const updated = await extendReaderCard(id, payload);
      reload();
      return updated;
    },
    [reload],
  );

  const changeReaderStatus = useCallback(
    async (id, nextStatus) => {
      const updated = await updateReaderStatus(id, { status: nextStatus });
      reload();
      return updated;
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
    addReader,
    editReader,
    extendCard,
    changeReaderStatus,
  };
}
