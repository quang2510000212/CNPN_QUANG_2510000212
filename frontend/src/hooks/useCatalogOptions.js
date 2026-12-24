import { useCallback, useEffect, useState } from 'react';
import { fetchAllCatalogItems } from '../api/catalogApi';

/** Lựa chọn { value: id, label: tên } cho ô chọn thể loại, tác giả, nhà xuất bản. */
export function useCatalogOptions(kind) {
  const [state, setState] = useState({ options: [], isLoading: true, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, isLoading: true, error: null }));
    fetchAllCatalogItems(kind, { signal: controller.signal })
      .then((items) => {
        if (!controller.signal.aborted) {
          const options = items.map((item) => ({ value: item.id, label: item.name }));
          setState({ options, isLoading: false, error: null });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setState({ options: [], isLoading: false, error });
        }
      });
    return () => controller.abort();
  }, [kind, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  return { ...state, reload };
}
