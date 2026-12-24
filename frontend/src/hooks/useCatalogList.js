import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createCatalogItem,
  deleteCatalogItem,
  fetchCatalogItems,
  updateCatalogItem,
} from '../api/catalogApi';

export const DEFAULT_CATALOG_PAGE_SIZE = 20;

function resolveTotalPages(data, totalItems, size) {
  if (typeof data?.totalPages === 'number') {
    return data.totalPages;
  }
  return totalItems > 0 ? Math.ceil(totalItems / size) : 0;
}

export function useCatalogList(kind, initialPageSize = DEFAULT_CATALOG_PAGE_SIZE) {
  const [query, setQuery] = useState({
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

    fetchCatalogItems(kind, { page: query.page, size: query.size }, { signal: controller.signal })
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
  }, [kind, query.page, query.size, query.reloadToken]);

  const reload = useCallback(() => {
    setQuery((prev) => ({ ...prev, reloadToken: prev.reloadToken + 1 }));
  }, []);

  const changePage = useCallback((nextPage, nextSize) => {
    setQuery((prev) => {
      const normalizedSize = typeof nextSize === 'number' && nextSize > 0 ? nextSize : prev.size;
      if (normalizedSize !== prev.size) {
        return { page: 0, size: normalizedSize, reloadToken: prev.reloadToken };
      }
      const normalizedPage = Math.max(0, nextPage);
      if (normalizedPage === prev.page) {
        return prev;
      }
      return { ...prev, page: normalizedPage };
    });
  }, []);

  const addItem = useCallback(
    async ({ name, description }) => {
      const created = await createCatalogItem(kind, { name, description });
      setQuery((prev) => ({ ...prev, reloadToken: prev.reloadToken + 1 }));
      return created;
    },
    [kind],
  );

  const editItem = useCallback(
    async (id, { name, description }) => {
      const updated = await updateCatalogItem(kind, id, { name, description });
      setQuery((prev) => ({ ...prev, reloadToken: prev.reloadToken + 1 }));
      return updated;
    },
    [kind],
  );

  const removeItem = useCallback(
    async (id) => {
      await deleteCatalogItem(kind, id);
      const snapshot = paginationSnapshotRef.current;
      const isLastPage = snapshot.totalPages <= 1 || snapshot.page >= snapshot.totalPages - 1;
      const shouldStepBack = snapshot.page > 0 && isLastPage && snapshot.itemsCount <= 1;

      setQuery((prev) => ({
        ...prev,
        page: shouldStepBack ? Math.max(0, prev.page - 1) : prev.page,
        reloadToken: prev.reloadToken + 1,
      }));
    },
    [kind],
  );

  return {
    items,
    page: query.page,
    size: query.size,
    totalItems,
    totalPages,
    hasLoaded,
    isLoading,
    error,
    reload,
    changePage,
    addItem,
    editItem,
    removeItem,
  };
}
