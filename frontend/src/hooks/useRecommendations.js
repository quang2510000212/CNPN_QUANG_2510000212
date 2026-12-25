import { useEffect, useRef, useState } from 'react';
import { fetchRecommendations } from '../api/booksApi';

export const DEFAULT_RECOMMENDATIONS_LIMIT = 8;

const EMPTY_STATE = Object.freeze({
  requestKey: null,
  items: [],
  isLoading: false,
  error: null,
});

/** Tải sách gợi ý cho người đang đăng nhập (FR-17); hủy khi rời trang và bỏ phản hồi cũ. */
export function useRecommendations({
  enabled = false,
  userKey = null,
  limit = DEFAULT_RECOMMENDATIONS_LIMIT,
} = {}) {
  const isEnabled = Boolean(enabled);
  const normalizedUserKey = userKey === null || userKey === undefined ? '' : String(userKey);
  const requestKey = isEnabled ? `${normalizedUserKey}:${limit}` : null;

  const [state, setState] = useState(EMPTY_STATE);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    if (!isEnabled) {
      setState(EMPTY_STATE);
      return undefined;
    }

    const controller = new AbortController();
    setState({
      requestKey,
      items: [],
      isLoading: true,
      error: null,
    });

    fetchRecommendations({ limit, signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        const rawItems = Array.isArray(result) ? result : [];
        const items = typeof limit === 'number' && limit > 0 ? rawItems.slice(0, limit) : rawItems;
        setState({
          requestKey,
          items,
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
          requestKey,
          items: [],
          isLoading: false,
          error: err,
        });
      });

    return () => {
      controller.abort();
    };
  }, [isEnabled, requestKey, limit]);

  if (!isEnabled) {
    return {
      items: [],
      isLoading: false,
      error: null,
    };
  }

  const isMatchingRequest = state.requestKey === requestKey;

  return {
    items: isMatchingRequest ? state.items : [],
    isLoading: !isMatchingRequest || state.isLoading,
    error: isMatchingRequest ? state.error : null,
  };
}
