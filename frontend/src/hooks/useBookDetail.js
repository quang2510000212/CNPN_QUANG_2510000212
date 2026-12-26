import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchBook, fetchSimilarBooks } from '../api/booksApi';

export const SIMILAR_BOOKS_LIMIT = 8;

/** Mã đầu sách hợp lệ là số nguyên dương (hợp đồng API mục 1). */
export function isValidBookId(rawId) {
  if (rawId === null || rawId === undefined) {
    return false;
  }
  const text = String(rawId).trim();
  if (!/^[1-9]\d*$/.test(text)) {
    return false;
  }
  return Number.isSafeInteger(Number(text));
}

const INITIAL_STATE = {
  bookId: null,
  book: null,
  similarBooks: [],
  isLoading: false,
  error: null,
};

/** Tải chi tiết sách và sách tương tự; đổi sang mã khác không lộ dữ liệu sách cũ (FR-16). */
export function useBookDetail(rawId) {
  const normalizedId = rawId === null || rawId === undefined ? '' : String(rawId).trim();
  const isIdValid = isValidBookId(normalizedId);

  const [state, setState] = useState(INITIAL_STATE);
  const [attempt, setAttempt] = useState(0);
  const effectIdRef = useRef(0);
  const bookRequestIdRef = useRef(0);
  const refreshControllerRef = useRef(null);

  useEffect(() => {
    refreshControllerRef.current?.abort();
    refreshControllerRef.current = null;

    const effectId = effectIdRef.current + 1;
    effectIdRef.current = effectId;
    const bookRequestId = bookRequestIdRef.current + 1;
    bookRequestIdRef.current = bookRequestId;

    if (!isIdValid) {
      return undefined;
    }

    const controller = new AbortController();
    setState({
      bookId: normalizedId,
      book: null,
      similarBooks: [],
      isLoading: true,
      error: null,
    });

    fetchBook(normalizedId, { signal: controller.signal })
      .then((bookData) => {
        if (controller.signal.aborted || bookRequestId !== bookRequestIdRef.current) {
          return;
        }
        setState((prev) => ({
          ...prev,
          bookId: normalizedId,
          book: bookData,
          isLoading: false,
          error: null,
        }));
      })
      .catch((err) => {
        if (
          controller.signal.aborted ||
          err?.name === 'AbortError' ||
          bookRequestId !== bookRequestIdRef.current
        ) {
          return;
        }
        setState({
          bookId: normalizedId,
          book: null,
          similarBooks: [],
          isLoading: false,
          error: err,
        });
      });

    fetchSimilarBooks(normalizedId, { limit: SIMILAR_BOOKS_LIMIT }, { signal: controller.signal })
      .then((similarData) => {
        if (controller.signal.aborted || effectId !== effectIdRef.current) {
          return;
        }
        const items = Array.isArray(similarData) ? similarData : [];
        setState((prev) => ({
          ...prev,
          bookId: normalizedId,
          similarBooks: items,
        }));
      })
      .catch(() => {
        if (controller.signal.aborted || effectId !== effectIdRef.current) {
          return;
        }
        setState((prev) => ({
          ...prev,
          bookId: normalizedId,
          similarBooks: [],
        }));
      });

    return () => {
      controller.abort();
      refreshControllerRef.current?.abort();
      refreshControllerRef.current = null;
    };
  }, [isIdValid, normalizedId, attempt]);

  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  /** Làm mới ngầm thông tin sách, giữ dữ liệu đang hiện để không nháy trang hay mất thông báo lỗi. */
  const refreshBook = useCallback(() => {
    if (!isIdValid) {
      return;
    }

    refreshControllerRef.current?.abort();
    const controller = new AbortController();
    refreshControllerRef.current = controller;
    const bookRequestId = bookRequestIdRef.current + 1;
    bookRequestIdRef.current = bookRequestId;

    fetchBook(normalizedId, { signal: controller.signal })
      .then((bookData) => {
        if (controller.signal.aborted || bookRequestId !== bookRequestIdRef.current) {
          return;
        }
        setState((prev) => {
          if (prev.bookId !== normalizedId) {
            return prev;
          }
          return {
            ...prev,
            book: bookData,
          };
        });
      })
      .catch(() => {
        // Làm mới ngầm lỗi thì giữ nguyên dữ liệu sách đang hiển thị.
      });
  }, [isIdValid, normalizedId]);

  if (!isIdValid) {
    return {
      isIdValid: false,
      book: null,
      similarBooks: [],
      isLoading: false,
      error: null,
      reload,
      refreshBook,
    };
  }

  const isMatchingBook = state.bookId === normalizedId;

  return {
    isIdValid: true,
    book: isMatchingBook ? state.book : null,
    similarBooks: isMatchingBook ? state.similarBooks : [],
    isLoading: !isMatchingBook || state.isLoading,
    error: isMatchingBook ? state.error : null,
    reload,
    refreshBook,
  };
}
