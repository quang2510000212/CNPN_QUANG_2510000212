import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchCategoryShare,
  fetchDashboardSummary,
  fetchLoansByMonth,
  fetchTopBooks,
} from '../api/reportsApi';

const EMPTY_LIST = [];

function toNonNegativeNumber(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue) || numericValue < 0) {
    return 0;
  }
  return numericValue;
}

function normalizeSummary(result) {
  if (!result || typeof result !== 'object') {
    return null;
  }
  return {
    totalBooks: toNonNegativeNumber(result.totalBooks),
    totalCopies: toNonNegativeNumber(result.totalCopies),
    borrowedCopies: toNonNegativeNumber(result.borrowedCopies),
    overdueItems: toNonNegativeNumber(result.overdueItems),
    activeReaders: toNonNegativeNumber(result.activeReaders),
    unpaidFineAmount: toNonNegativeNumber(result.unpaidFineAmount),
  };
}

function normalizeLoansByMonth(result) {
  if (!Array.isArray(result)) {
    return EMPTY_LIST;
  }
  return result.map((item) => ({
    month: typeof item?.month === 'string' ? item.month : '',
    count: toNonNegativeNumber(item?.count),
  }));
}

function normalizeCategoryShare(result) {
  if (!Array.isArray(result)) {
    return EMPTY_LIST;
  }
  return result.map((item) => ({
    categoryId: item?.categoryId ?? null,
    name: typeof item?.name === 'string' ? item.name : '',
    loanCount: toNonNegativeNumber(item?.loanCount),
  }));
}

function normalizeTopBooks(result) {
  if (!Array.isArray(result)) {
    return EMPTY_LIST;
  }
  return result.slice(0, 10).map((item) => ({
    bookId: item?.bookId ?? null,
    title: typeof item?.title === 'string' ? item.title : '',
    loanCount: toNonNegativeNumber(item?.loanCount),
  }));
}

function useDashboardQuery(fetcher, normalize, initialData) {
  const [data, setData] = useState(initialData);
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

    fetcher({ signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        setData(normalize(result));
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
  }, [fetcher, normalize, attempt]);

  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  return {
    data,
    isLoading,
    error,
    reload,
  };
}

/** Tải 6 chỉ số tổng quan dashboard (FR-37). */
export function useDashboardSummary() {
  return useDashboardQuery(fetchDashboardSummary, normalizeSummary, null);
}

/** Tải lượt mượn 12 tháng gần nhất (FR-37). */
export function useLoansByMonth() {
  return useDashboardQuery(fetchLoansByMonth, normalizeLoansByMonth, EMPTY_LIST);
}

/** Tải tỷ lệ lượt mượn theo thể loại (FR-37). */
export function useCategoryShare() {
  return useDashboardQuery(fetchCategoryShare, normalizeCategoryShare, EMPTY_LIST);
}

/** Tải top 10 sách mượn nhiều (FR-37). */
export function useTopBooks() {
  return useDashboardQuery(fetchTopBooks, normalizeTopBooks, EMPTY_LIST);
}
