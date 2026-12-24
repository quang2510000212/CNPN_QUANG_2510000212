import { useCallback, useEffect, useRef, useState } from 'react';
import { createBookCopy, deleteBookCopy, fetchBookCopies, updateBookCopy } from '../api/booksApi';

export function useBookCopies(bookId) {
  const [items, setItems] = useState([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);

  const requestIdRef = useRef(0);

  useEffect(() => {
    if (bookId === null || bookId === undefined) {
      return undefined;
    }

    const controller = new AbortController();
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    setIsLoading(true);
    setError(null);

    fetchBookCopies(bookId, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        setItems(Array.isArray(data) ? data : []);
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
  }, [bookId, reloadToken]);

  const reload = useCallback(() => {
    setReloadToken((value) => value + 1);
  }, []);

  const addCopy = useCallback(
    async ({ barcode, shelfLocation }) => {
      const created = await createBookCopy(bookId, { barcode, shelfLocation });
      setItems((prev) => [...prev, created]);
      return created;
    },
    [bookId],
  );

  const editCopy = useCallback(async (copyId, { shelfLocation, status }) => {
    const updated = await updateBookCopy(copyId, { shelfLocation, status });
    setItems((prev) => prev.map((copy) => (copy.id === copyId ? updated : copy)));
    return updated;
  }, []);

  const removeCopy = useCallback(async (copyId) => {
    await deleteBookCopy(copyId);
    setItems((prev) => prev.filter((copy) => copy.id !== copyId));
  }, []);

  return {
    items,
    hasLoaded,
    isLoading,
    error,
    reload,
    addCopy,
    editCopy,
    removeCopy,
  };
}
