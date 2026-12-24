import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchLoan } from '../api/loansApi';

/** Quản lý trạng thái tải, dữ liệu và lỗi chi tiết độc lập theo từng phiếu mượn (FR-27). */
export function useLoanDetails() {
  const [detailsById, setDetailsById] = useState({});
  const detailsByIdRef = useRef({});
  const controllersRef = useRef(new Map());
  const requestIdByLoanRef = useRef(new Map());
  const generationRef = useRef(0);

  const abortAll = useCallback(() => {
    for (const controller of controllersRef.current.values()) {
      controller.abort();
    }
    controllersRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      abortAll();
    };
  }, [abortAll]);

  const loadLoanDetail = useCallback((loanId, { force = false } = {}) => {
    const existing = detailsByIdRef.current[loanId];
    if (!force && (existing?.isLoading || (existing?.data && !existing?.error))) {
      return;
    }

    const previousController = controllersRef.current.get(loanId);
    if (previousController) {
      previousController.abort();
    }

    const controller = new AbortController();
    controllersRef.current.set(loanId, controller);

    const generation = generationRef.current;
    const nextRequestId = (requestIdByLoanRef.current.get(loanId) || 0) + 1;
    requestIdByLoanRef.current.set(loanId, nextRequestId);

    const loadingEntry = { data: null, isLoading: true, error: null };
    detailsByIdRef.current = { ...detailsByIdRef.current, [loanId]: loadingEntry };
    setDetailsById((prev) => ({ ...prev, [loanId]: loadingEntry }));

    fetchLoan(loanId, { signal: controller.signal })
      .then((result) => {
        if (
          controller.signal.aborted ||
          generation !== generationRef.current ||
          requestIdByLoanRef.current.get(loanId) !== nextRequestId
        ) {
          return;
        }
        controllersRef.current.delete(loanId);
        const loadedEntry = { data: result, isLoading: false, error: null };
        detailsByIdRef.current = { ...detailsByIdRef.current, [loanId]: loadedEntry };
        setDetailsById((prev) => ({ ...prev, [loanId]: loadedEntry }));
      })
      .catch((err) => {
        if (
          controller.signal.aborted ||
          err?.name === 'AbortError' ||
          generation !== generationRef.current ||
          requestIdByLoanRef.current.get(loanId) !== nextRequestId
        ) {
          return;
        }
        controllersRef.current.delete(loanId);
        const errorEntry = { data: null, isLoading: false, error: err };
        detailsByIdRef.current = { ...detailsByIdRef.current, [loanId]: errorEntry };
        setDetailsById((prev) => ({ ...prev, [loanId]: errorEntry }));
      });
  }, []);

  const retryLoanDetail = useCallback(
    (loanId) => {
      loadLoanDetail(loanId, { force: true });
    },
    [loadLoanDetail],
  );

  const resetDetails = useCallback(() => {
    generationRef.current += 1;
    abortAll();
    requestIdByLoanRef.current.clear();
    detailsByIdRef.current = {};
    setDetailsById({});
  }, [abortAll]);

  return {
    detailsById,
    loadLoanDetail,
    retryLoanDetail,
    resetDetails,
  };
}
