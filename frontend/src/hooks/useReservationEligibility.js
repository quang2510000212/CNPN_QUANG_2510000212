import { useCallback, useEffect, useRef, useState } from 'react';
import { createReservation, fetchReservationEligibility } from '../api/reservationsApi';

const DEFAULT_RESERVE_ERROR_MESSAGE = 'Không đặt trước được sách';

const INITIAL_ELIGIBILITY_STATE = {
  bookId: null,
  eligible: false,
  reasons: [],
  activeReservation: null,
  hasLoaded: false,
  isLoading: false,
  error: null,
};

const INITIAL_RESERVE_STATE = {
  bookId: null,
  isSubmitting: false,
  error: null,
};

function normalizeReserveError(err) {
  const details = Array.isArray(err?.errors)
    ? err.errors
        .map((item) => item?.message)
        .filter((text) => typeof text === 'string' && text.trim() !== '')
    : [];
  return {
    message: err?.message || DEFAULT_RESERVE_ERROR_MESSAGE,
    details,
  };
}

/**
 * Kiểm tra điều kiện đặt trước và gửi yêu cầu đặt trước sách (FR-30, SCR-04).
 * Chỉ gọi API khi enabled = true; đổi sách không lộ trạng thái sách cũ và bỏ phản hồi về muộn.
 */
export function useReservationEligibility(bookId, { enabled = false } = {}) {
  const normalizedBookId = bookId === null || bookId === undefined ? '' : String(bookId).trim();

  const [eligibilityState, setEligibilityState] = useState(INITIAL_ELIGIBILITY_STATE);
  const [reserveState, setReserveState] = useState(INITIAL_RESERVE_STATE);
  const [attempt, setAttempt] = useState(0);

  const isMountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const submitSeqRef = useRef(0);
  const isLoadingRef = useRef(false);
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    submitSeqRef.current += 1;
    isSubmittingRef.current = false;
  }, [normalizedBookId]);

  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    if (!enabled || !normalizedBookId) {
      isLoadingRef.current = false;
      return undefined;
    }

    const controller = new AbortController();
    isLoadingRef.current = true;
    setEligibilityState((prev) =>
      prev.bookId === normalizedBookId
        ? { ...prev, isLoading: true, error: null }
        : { ...INITIAL_ELIGIBILITY_STATE, bookId: normalizedBookId, isLoading: true },
    );

    fetchReservationEligibility(normalizedBookId, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        isLoadingRef.current = false;
        setEligibilityState({
          bookId: normalizedBookId,
          eligible: Boolean(result?.eligible),
          reasons: Array.isArray(result?.reasons) ? result.reasons : [],
          activeReservation: result?.activeReservation ?? null,
          hasLoaded: true,
          isLoading: false,
          error: null,
        });
      })
      .catch((err) => {
        if (
          controller.signal.aborted ||
          err?.name === 'AbortError' ||
          requestId !== requestIdRef.current
        ) {
          return;
        }
        isLoadingRef.current = false;
        setEligibilityState((prev) => ({
          ...(prev.bookId === normalizedBookId ? prev : INITIAL_ELIGIBILITY_STATE),
          bookId: normalizedBookId,
          isLoading: false,
          error: err,
        }));
      });

    return () => {
      controller.abort();
    };
  }, [enabled, normalizedBookId, attempt]);

  const reload = useCallback(() => {
    // Khóa thao tác đặt trước ngay, không chờ effect chạy lại.
    isLoadingRef.current = true;
    setEligibilityState((prev) =>
      prev.bookId === normalizedBookId ? { ...prev, isLoading: true, error: null } : prev,
    );
    setAttempt((value) => value + 1);
  }, [normalizedBookId]);

  const clearReserveError = useCallback(() => {
    setReserveState((prev) => {
      if (prev.bookId !== normalizedBookId) {
        return prev;
      }
      return { ...prev, error: null };
    });
  }, [normalizedBookId]);

  const reserveBook = useCallback(
    async ({ onSuccess, onReserveNotAllowed } = {}) => {
      if (!enabled || !normalizedBookId || isSubmittingRef.current || isLoadingRef.current) {
        return;
      }

      const submitSeq = submitSeqRef.current + 1;
      submitSeqRef.current = submitSeq;
      isSubmittingRef.current = true;
      setReserveState({
        bookId: normalizedBookId,
        isSubmitting: true,
        error: null,
      });

      const numericBookId = Number(normalizedBookId);
      const payloadBookId = Number.isSafeInteger(numericBookId) ? numericBookId : normalizedBookId;

      try {
        const reservation = await createReservation(payloadBookId);
        if (!isMountedRef.current || submitSeq !== submitSeqRef.current) {
          return;
        }
        onSuccess?.(reservation);
        reload();
      } catch (err) {
        if (!isMountedRef.current || submitSeq !== submitSeqRef.current) {
          return;
        }
        // 403 khi ghi đã có thông báo chung.
        if (err?.status !== 403) {
          setReserveState({
            bookId: normalizedBookId,
            isSubmitting: false,
            error: normalizeReserveError(err),
          });
        }
        if (err?.code === 'RESERVE_NOT_ALLOWED') {
          reload();
          onReserveNotAllowed?.(err);
        }
      } finally {
        if (submitSeq === submitSeqRef.current) {
          isSubmittingRef.current = false;
          if (isMountedRef.current) {
            setReserveState((prev) =>
              prev.bookId === normalizedBookId ? { ...prev, isSubmitting: false } : prev,
            );
          }
        }
      }
    },
    [enabled, normalizedBookId, reload],
  );

  const isMatchingEligibility = eligibilityState.bookId === normalizedBookId;
  const isMatchingReserve = reserveState.bookId === normalizedBookId;
  const isLoading =
    enabled && normalizedBookId ? !isMatchingEligibility || eligibilityState.isLoading : false;

  return {
    eligible: isMatchingEligibility ? eligibilityState.eligible : false,
    reasons: isMatchingEligibility ? eligibilityState.reasons : [],
    activeReservation: isMatchingEligibility ? eligibilityState.activeReservation : null,
    hasLoaded: isMatchingEligibility ? eligibilityState.hasLoaded : false,
    isLoading,
    eligibilityError: isMatchingEligibility ? eligibilityState.error : null,
    isSubmitting: isMatchingReserve ? reserveState.isSubmitting : false,
    reserveError: isMatchingReserve ? reserveState.error : null,
    reload,
    clearReserveError,
    reserveBook,
  };
}
