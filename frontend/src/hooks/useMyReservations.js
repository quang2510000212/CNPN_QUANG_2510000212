import { useCallback, useEffect, useRef, useState } from 'react';
import { cancelMyReservation, fetchMyReservations } from '../api/reservationsApi';

export const DEFAULT_MY_RESERVATIONS_PAGE_SIZE = 20;

const EMPTY_PAGE = {
  items: [],
  page: 0,
  size: DEFAULT_MY_RESERVATIONS_PAGE_SIZE,
  totalItems: 0,
  totalPages: 0,
};

function normalizeCancelError(err) {
  const details = Array.isArray(err?.errors)
    ? err.errors
        .map((item) => item?.message)
        .filter((text) => typeof text === 'string' && text.trim() !== '')
    : [];
  return {
    message: err?.message || 'Không hủy được đặt trước',
    details,
  };
}

/**
 * Tải và hủy danh sách đặt trước của độc giả theo phân trang server (FR-30, SCR-06).
 * Khi trang hiện tại (> 0) trả về rỗng (ví dụ sau khi hủy dòng cuối), tự chuyển về trang trước.
 */
export function useMyReservations({
  page = 0,
  size = DEFAULT_MY_RESERVATIONS_PAGE_SIZE,
  onPageChange,
} = {}) {
  const [data, setData] = useState(() => ({
    ...EMPTY_PAGE,
    size,
  }));
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [cancellingId, setCancellingId] = useState(null);
  const [cancelError, setCancelError] = useState(null);

  const isMountedRef = useRef(true);
  const onPageChangeRef = useRef(onPageChange);
  const requestIdRef = useRef(0);
  const isLoadingRef = useRef(true);
  const isCancellingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    onPageChangeRef.current = onPageChange;
  }, [onPageChange]);

  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const controller = new AbortController();

    isLoadingRef.current = true;
    setIsLoading(true);
    setError(null);

    fetchMyReservations({ page, size }, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        const nextItems = Array.isArray(result?.items) ? result.items : [];
        if (nextItems.length === 0 && page > 0 && typeof onPageChangeRef.current === 'function') {
          onPageChangeRef.current(page - 1);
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
  }, [page, size, attempt]);

  const reload = useCallback(() => {
    // Khóa thao tác hủy ngay, không chờ effect chạy lại.
    isLoadingRef.current = true;
    setIsLoading(true);
    setAttempt((value) => value + 1);
  }, []);

  const clearCancelError = useCallback(() => {
    setCancelError(null);
  }, []);

  const cancelReservation = useCallback(
    async (id, { onSuccess } = {}) => {
      if (isCancellingRef.current || isLoadingRef.current) {
        return;
      }
      isCancellingRef.current = true;
      setCancellingId(id);
      setCancelError(null);

      try {
        const updatedReservation = await cancelMyReservation(id);
        if (isMountedRef.current) {
          onSuccess?.(updatedReservation);
        }
      } catch (err) {
        // 403 khi ghi đã có thông báo chung.
        if (isMountedRef.current && err?.status !== 403) {
          setCancelError(normalizeCancelError(err));
        }
      } finally {
        isCancellingRef.current = false;
        if (isMountedRef.current) {
          reload();
          setCancellingId(null);
        }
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
    cancellingId,
    cancelError,
    clearCancelError,
    cancelReservation,
  };
}
