import { useCallback, useEffect, useRef, useState } from 'react';
import { deleteBook, fetchBooks } from '../api/booksApi';

export const DEFAULT_BOOKS_PAGE_SIZE = 20;

export const INITIAL_BOOK_FILTERS = {
  q: '',
  categoryId: undefined,
  authorId: undefined,
  publisherId: undefined,
  yearFrom: null,
  yearTo: null,
  availableOnly: false,
};

function resolveTotalPages(data, totalItems, size) {
  if (typeof data?.totalPages === 'number') {
    return data.totalPages;
  }
  return totalItems > 0 ? Math.ceil(totalItems / size) : 0;
}

function buildBookQueryParams(filters, page, size) {
  const trimmedKeyword = typeof filters.q === 'string' ? filters.q.trim() : '';
  return {
    q: trimmedKeyword || undefined,
    categoryId: filters.categoryId,
    authorId: filters.authorId,
    publisherId: filters.publisherId,
    yearFrom: filters.yearFrom ?? undefined,
    yearTo: filters.yearTo ?? undefined,
    available: filters.availableOnly ? true : undefined,
    page,
    size,
  };
}

export function useBooks(initialPageSize = DEFAULT_BOOKS_PAGE_SIZE) {
  const [query, setQuery] = useState({
    filters: INITIAL_BOOK_FILTERS,
    page: 0,
    size: initialPageSize,
    reloadToken: 0,
  });
  const [items, setItems] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const requestIdRef = useRef(0);
  const paginationSnapshotRef = useRef({
    itemsCount: 0,
    page: 0,
    totalPages: 0,
  });

  useEffect(() => {
    const controller = new AbortController();
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    setIsLoading(true);
    setError(null);

    const params = buildBookQueryParams(query.filters, query.page, query.size);

    fetchBooks(params, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        const nextItems = Array.isArray(data?.items) ? data.items : [];
        const nextSize = typeof data?.size === 'number' && data.size > 0 ? data.size : query.size;
        const nextTotalItems =
          typeof data?.totalItems === 'number' ? data.totalItems : nextItems.length;
        const nextTotalPages = resolveTotalPages(data, nextTotalItems, nextSize);
        const nextPage = typeof data?.page === 'number' ? data.page : query.page;

        paginationSnapshotRef.current = {
          itemsCount: nextItems.length,
          page: nextPage,
          totalPages: nextTotalPages,
        };
        setItems(nextItems);
        setTotalItems(nextTotalItems);
        setTotalPages(nextTotalPages);
        setHasLoaded(true);
        setIsLoading(false);
      })
      .catch((err) => {
        const isStale = controller.signal.aborted || requestId !== requestIdRef.current;
        if (isStale || err?.name === 'AbortError') {
          return;
        }
        setError(err);
        setIsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [query.filters, query.page, query.size, query.reloadToken]);

  const reload = useCallback(() => {
    setQuery((prev) => ({ ...prev, reloadToken: prev.reloadToken + 1 }));
  }, []);

  const applyFilters = useCallback((nextFilters) => {
    setQuery((prev) => ({
      ...prev,
      filters: { ...prev.filters, ...nextFilters },
      page: 0,
      reloadToken: prev.reloadToken + 1,
    }));
  }, []);

  const resetFilters = useCallback(() => {
    setQuery((prev) => ({
      ...prev,
      filters: INITIAL_BOOK_FILTERS,
      page: 0,
      reloadToken: prev.reloadToken + 1,
    }));
  }, []);

  const changePage = useCallback((nextPage, nextSize) => {
    setQuery((prev) => {
      const normalizedSize = typeof nextSize === 'number' && nextSize > 0 ? nextSize : prev.size;
      if (normalizedSize !== prev.size) {
        return { ...prev, page: 0, size: normalizedSize };
      }
      const normalizedPage = Math.max(0, nextPage);
      if (normalizedPage === prev.page) {
        return prev;
      }
      return { ...prev, page: normalizedPage };
    });
  }, []);

  const removeBook = useCallback(async (id) => {
    await deleteBook(id);
    const snapshot = paginationSnapshotRef.current;
    const isLastPage = snapshot.totalPages <= 1 || snapshot.page >= snapshot.totalPages - 1;
    const shouldStepBack = snapshot.page > 0 && isLastPage && snapshot.itemsCount <= 1;

    setQuery((prev) => ({
      ...prev,
      page: shouldStepBack ? Math.max(0, prev.page - 1) : prev.page,
      reloadToken: prev.reloadToken + 1,
    }));
  }, []);

  return {
    items,
    filters: query.filters,
    page: query.page,
    size: query.size,
    totalItems,
    totalPages,
    hasLoaded,
    isLoading,
    error,
    reload,
    applyFilters,
    resetFilters,
    changePage,
    removeBook,
  };
}
