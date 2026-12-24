import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchLoanEligibility } from '../api/loansApi';

/** Kiểm tra điều kiện mượn theo mã thẻ; chặn gửi trùng khi đang tải và bỏ qua phản hồi cũ về muộn (FR-25). */
export function useLoanEligibility() {
  const [eligibility, setEligibility] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef(null);
  const isLoadingRef = useRef(false);
  const lastCardNumberRef = useRef('');

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      isLoadingRef.current = false;
    };
  }, []);

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    isLoadingRef.current = false;
    lastCardNumberRef.current = '';
    setIsLoading(false);
    setEligibility(null);
    setError(null);
  }, []);

  const checkEligibility = useCallback(async (rawCardNumber) => {
    const cardNumber = String(rawCardNumber ?? '').trim();
    if (!cardNumber || isLoadingRef.current) {
      return null;
    }

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    lastCardNumberRef.current = cardNumber;
    isLoadingRef.current = true;

    setIsLoading(true);
    setEligibility(null);
    setError(null);

    try {
      const result = await fetchLoanEligibility(cardNumber, { signal: controller.signal });
      if (controller.signal.aborted || requestId !== requestIdRef.current) {
        return null;
      }
      abortControllerRef.current = null;
      isLoadingRef.current = false;
      setEligibility(result);
      setError(null);
      setIsLoading(false);
      return result;
    } catch (err) {
      if (
        controller.signal.aborted ||
        err?.name === 'AbortError' ||
        requestId !== requestIdRef.current
      ) {
        return null;
      }
      abortControllerRef.current = null;
      isLoadingRef.current = false;
      setEligibility(null);
      setError(err);
      setIsLoading(false);
      return null;
    }
  }, []);

  const retry = useCallback(() => {
    if (!lastCardNumberRef.current) {
      return;
    }
    checkEligibility(lastCardNumberRef.current);
  }, [checkEligibility]);

  return {
    eligibility,
    isLoading,
    error,
    checkEligibility,
    reset,
    retry,
  };
}
