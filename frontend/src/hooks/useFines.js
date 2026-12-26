import { useCallback, useEffect, useRef, useState } from 'react';
import { downloadFineReceipt, fetchFines, payFine } from '../api/finesApi';

export const DEFAULT_FINES_PAGE_SIZE = 20;

const EMPTY_PAGE = {
  items: [],
  page: 0,
  size: DEFAULT_FINES_PAGE_SIZE,
  totalItems: 0,
  totalPages: 0,
};

/** Tải, thu và xuất biên nhận khoản phạt; hủy và bỏ qua phản hồi cũ về muộn (FR-34, FR-35, FR-36). */
export function useFines(params = {}, { onStepBackPage = null } = {}) {
  const { status, readerQuery, page = 0, size = DEFAULT_FINES_PAGE_SIZE } = params;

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

    fetchFines(
      {
        status: status || undefined,
        readerQuery: readerQuery || undefined,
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
  }, [status, readerQuery, page, size, attempt, onStepBackPage]);

  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  const collectFine = useCallback(
    async (id) => {
      const paid = await payFine(id);
      reload();
      return paid;
    },
    [reload],
  );

  const downloadReceipt = useCallback((id, options) => downloadFineReceipt(id, options), []);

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
    collectFine,
    downloadReceipt,
  };
}
