import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchLoanRules, updateLoanRules } from '../api/loanRulesApi';

/** Tải và cập nhật 8 tham số quy định mượn (FR-24, SCR-17). */
export function useLoanRules() {
  const [rules, setRules] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const abortControllerRef = useRef(null);
  const requestIdRef = useRef(0);

  const loadRules = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    setIsLoading(true);
    setError(null);

    try {
      const data = await fetchLoanRules({ signal: controller.signal });
      if (controller.signal.aborted || requestId !== requestIdRef.current) {
        return;
      }
      setRules(data);
      setIsLoading(false);
    } catch (err) {
      if (
        controller.signal.aborted ||
        err?.name === 'AbortError' ||
        requestId !== requestIdRef.current
      ) {
        return;
      }
      setRules(null);
      setError(err);
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRules();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [loadRules]);

  const saveRules = useCallback(async (payload) => {
    const updated = await updateLoanRules(payload);
    setRules(updated);
    return updated;
  }, []);

  return {
    rules,
    isLoading,
    error,
    reload: loadRules,
    saveRules,
  };
}
