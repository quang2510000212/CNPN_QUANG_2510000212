import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchReader } from '../api/readersApi';

const INITIAL_STATE = {
  readerId: null,
  reader: null,
  isLoading: false,
  error: null,
};

/** Tải chi tiết một độc giả cho Drawer; đổi độc giả không lộ dữ liệu cũ (FR-20). */
export function useReaderDetail(readerId) {
  const hasReaderId = readerId !== null && readerId !== undefined;
  const [state, setState] = useState(INITIAL_STATE);
  const [attempt, setAttempt] = useState(0);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    if (!hasReaderId) {
      return undefined;
    }

    const controller = new AbortController();
    setState({
      readerId,
      reader: null,
      isLoading: true,
      error: null,
    });

    fetchReader(readerId, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        setState({
          readerId,
          reader: data,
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
        setState({
          readerId,
          reader: null,
          isLoading: false,
          error: err,
        });
      });

    return () => {
      controller.abort();
    };
  }, [hasReaderId, readerId, attempt]);

  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  if (!hasReaderId) {
    return {
      reader: null,
      isLoading: false,
      error: null,
      reload,
    };
  }

  const isMatchingReader = state.readerId === readerId;

  return {
    reader: isMatchingReader ? state.reader : null,
    isLoading: !isMatchingReader || state.isLoading,
    error: isMatchingReader ? state.error : null,
    reload,
  };
}
