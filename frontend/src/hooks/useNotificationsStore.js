import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchMyNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notificationsApi';
import { useAuth } from '../auth/authContext';
import { formatNotificationApiError } from '../utils/notificationFormatters';

export const NOTIFICATIONS_PAGE_SIZE = 10;
export const UNREAD_COUNT_POLL_INTERVAL_MS = 60000;

const MARK_READ_FALLBACK_ERROR = 'Không thể đánh dấu thông báo đã đọc.';
const MARK_ALL_READ_FALLBACK_ERROR = 'Không thể đánh dấu tất cả thông báo đã đọc.';

const EMPTY_LIST_STATE = Object.freeze({
  items: [],
  page: 0,
  size: NOTIFICATIONS_PAGE_SIZE,
  totalItems: 0,
  totalPages: 0,
  hasLoaded: false,
  isLoading: false,
  error: null,
});

function applyOptimisticReadPatch(items, startMutationSeq, markedReadVersions) {
  if (markedReadVersions.size === 0) {
    return items;
  }
  return items.map((item) => {
    const markedSeq = markedReadVersions.get(item.id);
    if (markedSeq !== undefined && markedSeq > startMutationSeq && !item.read) {
      return { ...item, read: true };
    }
    return item;
  });
}

function normalizePageResult(result, requestedPage, size, startMutationSeq, markedReadVersions) {
  const rawItems = Array.isArray(result?.items) ? result.items : [];
  const items = applyOptimisticReadPatch(rawItems, startMutationSeq, markedReadVersions);
  return {
    items,
    page: typeof result?.page === 'number' ? result.page : requestedPage,
    size: typeof result?.size === 'number' ? result.size : size,
    totalItems: typeof result?.totalItems === 'number' ? result.totalItems : items.length,
    totalPages: typeof result?.totalPages === 'number' ? result.totalPages : 0,
    hasLoaded: true,
    isLoading: false,
    error: null,
  };
}

/** Quản lý nguồn dữ liệu thông báo dùng chung giữa chuông ở header và tab Thông báo (FR-40). */
export function useNotificationsStore({ onActionError } = {}) {
  const { isAuthenticated, account, user } = useAuth();
  const currentUserId = account?.id ?? user?.id ?? account?.username ?? user?.username ?? null;

  const [unreadCount, setUnreadCount] = useState(0);
  const [popoverList, setPopoverList] = useState(EMPTY_LIST_STATE);
  const [tabList, setTabList] = useState(EMPTY_LIST_STATE);
  const [markingIds, setMarkingIds] = useState(() => new Set());
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [sessionVersion, setSessionVersion] = useState(0);

  const isMountedRef = useRef(true);
  const isAuthenticatedRef = useRef(isAuthenticated);
  const wasAuthenticatedRef = useRef(false);
  const lastConfirmedUserIdRef = useRef(null);
  const onActionErrorRef = useRef(onActionError);

  const sessionVersionRef = useRef(0);
  const mutationSeqRef = useRef(0);
  const markedReadVersionsRef = useRef(new Map());
  const unreadCountLoadedSeqRef = useRef(0);

  const unreadCountRef = useRef(0);
  const popoverListRef = useRef(EMPTY_LIST_STATE);
  const tabListRef = useRef(EMPTY_LIST_STATE);

  const unreadCountSeqRef = useRef(0);
  const popoverSeqRef = useRef(0);
  const tabSeqRef = useRef(0);

  const unreadCountAbortRef = useRef(null);
  const popoverAbortRef = useRef(null);
  const tabAbortRef = useRef(null);

  const markingIdsRef = useRef(new Set());
  const isMarkingAllRef = useRef(false);
  const isPopoverOpenRef = useRef(false);
  const isTabMountedRef = useRef(false);
  const tabPageRef = useRef(0);

  useEffect(() => {
    onActionErrorRef.current = onActionError;
  }, [onActionError]);

  const updateUnreadCount = useCallback((updater) => {
    const next = typeof updater === 'function' ? updater(unreadCountRef.current) : updater;
    const normalized = Math.max(0, Number.isFinite(next) ? next : 0);
    unreadCountRef.current = normalized;
    setUnreadCount(normalized);
  }, []);

  const updatePopoverList = useCallback((updater) => {
    const next = typeof updater === 'function' ? updater(popoverListRef.current) : updater;
    popoverListRef.current = next;
    setPopoverList(next);
  }, []);

  const updateTabList = useCallback((updater) => {
    const next = typeof updater === 'function' ? updater(tabListRef.current) : updater;
    tabListRef.current = next;
    setTabList(next);
  }, []);

  const cancelPopoverLoad = useCallback(() => {
    popoverAbortRef.current?.abort();
    popoverAbortRef.current = null;
    popoverSeqRef.current += 1;
  }, []);

  const cancelTabLoad = useCallback(() => {
    tabAbortRef.current?.abort();
    tabAbortRef.current = null;
    tabSeqRef.current += 1;
  }, []);

  const setPopoverOpen = useCallback(
    (isOpen) => {
      isPopoverOpenRef.current = Boolean(isOpen);
      if (!isOpen) {
        cancelPopoverLoad();
      }
    },
    [cancelPopoverLoad],
  );

  const setTabMounted = useCallback(
    (isMounted) => {
      isTabMountedRef.current = Boolean(isMounted);
      if (!isMounted) {
        cancelTabLoad();
      }
    },
    [cancelTabLoad],
  );

  const loadUnreadCount = useCallback(
    ({ allowDuringMutation = false } = {}) => {
      if (!isAuthenticatedRef.current) {
        return;
      }
      if (!allowDuringMutation && (isMarkingAllRef.current || markingIdsRef.current.size > 0)) {
        return;
      }

      unreadCountAbortRef.current?.abort();
      const controller = new AbortController();
      unreadCountAbortRef.current = controller;

      const requestSeq = unreadCountSeqRef.current + 1;
      unreadCountSeqRef.current = requestSeq;
      const startedSessionVersion = sessionVersionRef.current;
      const startedMutationSeq = mutationSeqRef.current;

      fetchUnreadNotificationCount({ signal: controller.signal })
        .then((result) => {
          if (
            !isMountedRef.current ||
            controller.signal.aborted ||
            requestSeq !== unreadCountSeqRef.current ||
            startedSessionVersion !== sessionVersionRef.current
          ) {
            return;
          }
          if (
            typeof result?.count === 'number' &&
            Number.isFinite(result.count) &&
            result.count >= 0
          ) {
            unreadCountLoadedSeqRef.current = startedMutationSeq;
            updateUnreadCount(result.count);
          }
        })
        .catch(() => {
          // FR-40: lỗi tải số chưa đọc thì im lặng, giữ nguyên số cũ.
        });
    },
    [updateUnreadCount],
  );

  const loadPopoverNotifications = useCallback(
    ({ silent = false } = {}) => {
      if (!isAuthenticatedRef.current) {
        return;
      }

      popoverAbortRef.current?.abort();
      const controller = new AbortController();
      popoverAbortRef.current = controller;

      const requestSeq = popoverSeqRef.current + 1;
      popoverSeqRef.current = requestSeq;
      const startedSessionVersion = sessionVersionRef.current;
      const startedMutationSeq = mutationSeqRef.current;

      if (!silent) {
        updatePopoverList((prev) => ({
          ...prev,
          isLoading: true,
          error: null,
        }));
      }

      fetchMyNotifications(
        { page: 0, size: NOTIFICATIONS_PAGE_SIZE },
        { signal: controller.signal },
      )
        .then((result) => {
          if (
            !isMountedRef.current ||
            controller.signal.aborted ||
            requestSeq !== popoverSeqRef.current ||
            startedSessionVersion !== sessionVersionRef.current
          ) {
            return;
          }
          updatePopoverList(
            normalizePageResult(
              result,
              0,
              NOTIFICATIONS_PAGE_SIZE,
              startedMutationSeq,
              markedReadVersionsRef.current,
            ),
          );
        })
        .catch((error) => {
          if (
            !isMountedRef.current ||
            controller.signal.aborted ||
            error?.name === 'AbortError' ||
            requestSeq !== popoverSeqRef.current ||
            startedSessionVersion !== sessionVersionRef.current
          ) {
            return;
          }
          if (silent) {
            return;
          }
          updatePopoverList((prev) => ({
            ...prev,
            isLoading: false,
            error,
          }));
        });
    },
    [updatePopoverList],
  );

  const loadTabNotifications = useCallback(
    (page = 0, { silent = false } = {}) => {
      if (!isAuthenticatedRef.current) {
        return;
      }

      const safePage = Math.max(0, Number.isInteger(page) ? page : 0);
      tabPageRef.current = safePage;

      tabAbortRef.current?.abort();
      const controller = new AbortController();
      tabAbortRef.current = controller;

      const requestSeq = tabSeqRef.current + 1;
      tabSeqRef.current = requestSeq;
      const startedSessionVersion = sessionVersionRef.current;
      const startedMutationSeq = mutationSeqRef.current;

      if (!silent) {
        updateTabList((prev) => ({
          ...prev,
          page: safePage,
          isLoading: true,
          error: null,
        }));
      }

      fetchMyNotifications(
        { page: safePage, size: NOTIFICATIONS_PAGE_SIZE },
        { signal: controller.signal },
      )
        .then((result) => {
          if (
            !isMountedRef.current ||
            controller.signal.aborted ||
            requestSeq !== tabSeqRef.current ||
            startedSessionVersion !== sessionVersionRef.current
          ) {
            return;
          }
          updateTabList(
            normalizePageResult(
              result,
              safePage,
              NOTIFICATIONS_PAGE_SIZE,
              startedMutationSeq,
              markedReadVersionsRef.current,
            ),
          );
        })
        .catch((error) => {
          if (
            !isMountedRef.current ||
            controller.signal.aborted ||
            error?.name === 'AbortError' ||
            requestSeq !== tabSeqRef.current ||
            startedSessionVersion !== sessionVersionRef.current
          ) {
            return;
          }
          if (silent) {
            return;
          }
          updateTabList((prev) => ({
            ...prev,
            isLoading: false,
            error,
          }));
        });
    },
    [updateTabList],
  );

  const resetAllState = useCallback(() => {
    unreadCountAbortRef.current?.abort();
    unreadCountAbortRef.current = null;
    popoverAbortRef.current?.abort();
    popoverAbortRef.current = null;
    tabAbortRef.current?.abort();
    tabAbortRef.current = null;

    sessionVersionRef.current += 1;
    unreadCountSeqRef.current += 1;
    popoverSeqRef.current += 1;
    tabSeqRef.current += 1;
    mutationSeqRef.current += 1;
    unreadCountLoadedSeqRef.current = mutationSeqRef.current;

    markedReadVersionsRef.current.clear();
    markingIdsRef.current.clear();
    isMarkingAllRef.current = false;
    tabPageRef.current = 0;

    unreadCountRef.current = 0;
    popoverListRef.current = EMPTY_LIST_STATE;
    tabListRef.current = EMPTY_LIST_STATE;

    setUnreadCount(0);
    setPopoverList(EMPTY_LIST_STATE);
    setTabList(EMPTY_LIST_STATE);
    setMarkingIds(new Set());
    setIsMarkingAll(false);
    setSessionVersion(sessionVersionRef.current);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      wasAuthenticatedRef.current = false;
      unreadCountAbortRef.current?.abort();
      popoverAbortRef.current?.abort();
      tabAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    isAuthenticatedRef.current = isAuthenticated;

    if (!isAuthenticated) {
      const hadSession =
        wasAuthenticatedRef.current ||
        lastConfirmedUserIdRef.current !== null ||
        unreadCountRef.current > 0 ||
        popoverListRef.current.hasLoaded ||
        tabListRef.current.hasLoaded;
      wasAuthenticatedRef.current = false;
      lastConfirmedUserIdRef.current = null;
      if (hadSession) {
        resetAllState();
      }
      return;
    }

    const previousUserId = lastConfirmedUserIdRef.current;
    const isUserSwitched =
      previousUserId !== null && currentUserId !== null && previousUserId !== currentUserId;
    const isNewLogin = !wasAuthenticatedRef.current;

    wasAuthenticatedRef.current = true;
    if (currentUserId !== null) {
      lastConfirmedUserIdRef.current = currentUserId;
    }

    if (isUserSwitched) {
      resetAllState();
      loadUnreadCount({ allowDuringMutation: true });
    } else if (isNewLogin) {
      loadUnreadCount({ allowDuringMutation: true });
    }
  }, [isAuthenticated, currentUserId, loadUnreadCount, resetAllState]);

  useEffect(() => {
    if (!isAuthenticated) {
      return undefined;
    }

    const handleFocus = () => {
      if (document.visibilityState === 'visible') {
        loadUnreadCount();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadUnreadCount();
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadUnreadCount();
      }
    }, UNREAD_COUNT_POLL_INTERVAL_MS);

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated, loadUnreadCount]);

  const markAsRead = useCallback(
    async (notificationId) => {
      if (
        !isAuthenticatedRef.current ||
        notificationId === null ||
        notificationId === undefined ||
        isMarkingAllRef.current ||
        markingIdsRef.current.has(notificationId)
      ) {
        return { ok: false, skipped: true };
      }

      const inPopover = popoverListRef.current.items.find((item) => item.id === notificationId);
      const inTab = tabListRef.current.items.find((item) => item.id === notificationId);
      const isUnreadInPopover = Boolean(inPopover && !inPopover.read);
      const isUnreadInTab = Boolean(inTab && !inTab.read);

      if (!isUnreadInPopover && !isUnreadInTab) {
        return { ok: false, skipped: true };
      }

      markingIdsRef.current.add(notificationId);
      setMarkingIds(new Set(markingIdsRef.current));

      const startedSessionVersion = sessionVersionRef.current;
      const mutationSeq = mutationSeqRef.current + 1;
      mutationSeqRef.current = mutationSeq;
      markedReadVersionsRef.current.set(notificationId, mutationSeq);

      // Hủy yêu cầu tải số chưa đọc đang chạy để phản hồi cũ không ghi đè cập nhật lạc quan.
      unreadCountAbortRef.current?.abort();
      unreadCountSeqRef.current += 1;

      const appliedDelta = unreadCountRef.current > 0 ? 1 : 0;
      if (appliedDelta > 0) {
        updateUnreadCount((prev) => Math.max(0, prev - appliedDelta));
      }

      const patchRead = (list, readValue) => ({
        ...list,
        items: list.items.map((item) =>
          item.id === notificationId ? { ...item, read: readValue } : item,
        ),
      });

      if (isUnreadInPopover) {
        updatePopoverList((prev) => patchRead(prev, true));
      }
      if (isUnreadInTab) {
        updateTabList((prev) => patchRead(prev, true));
      }

      try {
        await markNotificationRead(notificationId);
        return { ok: true, skipped: false };
      } catch (error) {
        if (!isMountedRef.current || startedSessionVersion !== sessionVersionRef.current) {
          return { ok: false, skipped: false };
        }

        if (markedReadVersionsRef.current.get(notificationId) === mutationSeq) {
          markedReadVersionsRef.current.delete(notificationId);
        }

        updatePopoverList((prev) => patchRead(prev, false));
        updateTabList((prev) => patchRead(prev, false));

        if (appliedDelta > 0 && unreadCountLoadedSeqRef.current < mutationSeq) {
          updateUnreadCount((prev) => prev + appliedDelta);
        }

        if (error?.status !== 403) {
          const errorMessage = formatNotificationApiError(error, MARK_READ_FALLBACK_ERROR);
          onActionErrorRef.current?.(errorMessage);
        }
        return { ok: false, skipped: false, error };
      } finally {
        if (startedSessionVersion === sessionVersionRef.current) {
          markingIdsRef.current.delete(notificationId);
          if (isMountedRef.current) {
            setMarkingIds(new Set(markingIdsRef.current));
          }
        }
      }
    },
    [updatePopoverList, updateTabList, updateUnreadCount],
  );

  const markAllAsRead = useCallback(async () => {
    if (!isAuthenticatedRef.current || isMarkingAllRef.current) {
      return { ok: false, skipped: true };
    }

    const affectedIds = new Set();
    for (const item of popoverListRef.current.items) {
      if (!item.read) {
        affectedIds.add(item.id);
      }
    }
    for (const item of tabListRef.current.items) {
      if (!item.read) {
        affectedIds.add(item.id);
      }
    }

    const previousUnreadCount = unreadCountRef.current;
    if (previousUnreadCount === 0 && affectedIds.size === 0) {
      return { ok: false, skipped: true };
    }

    isMarkingAllRef.current = true;
    setIsMarkingAll(true);

    const startedSessionVersion = sessionVersionRef.current;
    const mutationSeq = mutationSeqRef.current + 1;
    mutationSeqRef.current = mutationSeq;

    for (const id of affectedIds) {
      markedReadVersionsRef.current.set(id, mutationSeq);
    }

    // Hủy yêu cầu tải số chưa đọc đang chạy để phản hồi cũ không ghi đè cập nhật lạc quan.
    unreadCountAbortRef.current?.abort();
    unreadCountSeqRef.current += 1;
    updateUnreadCount(0);

    const patchIds = (list, readValue) => ({
      ...list,
      items: list.items.map((item) =>
        affectedIds.has(item.id) ? { ...item, read: readValue } : item,
      ),
    });

    if (affectedIds.size > 0) {
      updatePopoverList((prev) => patchIds(prev, true));
      updateTabList((prev) => patchIds(prev, true));
    }

    try {
      await markAllNotificationsRead();
      if (!isMountedRef.current || startedSessionVersion !== sessionVersionRef.current) {
        return { ok: true, skipped: false };
      }

      // Xóa dấu lạc quan trước khi tải lại từ server để thông báo mới tới không bị coi là đã đọc.
      for (const id of affectedIds) {
        if (markedReadVersionsRef.current.get(id) === mutationSeq) {
          markedReadVersionsRef.current.delete(id);
        }
      }

      loadUnreadCount({ allowDuringMutation: true });
      if (isPopoverOpenRef.current) {
        loadPopoverNotifications({ silent: true });
      }
      if (isTabMountedRef.current) {
        loadTabNotifications(tabPageRef.current, { silent: true });
      }

      return { ok: true, skipped: false };
    } catch (error) {
      if (!isMountedRef.current || startedSessionVersion !== sessionVersionRef.current) {
        return { ok: false, skipped: false };
      }

      for (const id of affectedIds) {
        if (markedReadVersionsRef.current.get(id) === mutationSeq) {
          markedReadVersionsRef.current.delete(id);
        }
      }

      if (affectedIds.size > 0) {
        updatePopoverList((prev) => patchIds(prev, false));
        updateTabList((prev) => patchIds(prev, false));
      }

      if (unreadCountLoadedSeqRef.current < mutationSeq) {
        updateUnreadCount(previousUnreadCount);
      }

      if (error?.status !== 403) {
        const errorMessage = formatNotificationApiError(error, MARK_ALL_READ_FALLBACK_ERROR);
        onActionErrorRef.current?.(errorMessage);
      }
      return { ok: false, skipped: false, error };
    } finally {
      if (startedSessionVersion === sessionVersionRef.current) {
        isMarkingAllRef.current = false;
        if (isMountedRef.current) {
          setIsMarkingAll(false);
        }
      }
    }
  }, [
    loadPopoverNotifications,
    loadTabNotifications,
    loadUnreadCount,
    updatePopoverList,
    updateTabList,
    updateUnreadCount,
  ]);

  return useMemo(
    () => ({
      unreadCount,
      popoverList,
      tabList,
      markingIds,
      isMarkingAll,
      sessionVersion,
      loadUnreadCount,
      loadPopoverNotifications,
      loadTabNotifications,
      cancelPopoverLoad,
      cancelTabLoad,
      setPopoverOpen,
      setTabMounted,
      markAsRead,
      markAllAsRead,
    }),
    [
      unreadCount,
      popoverList,
      tabList,
      markingIds,
      isMarkingAll,
      sessionVersion,
      loadUnreadCount,
      loadPopoverNotifications,
      loadTabNotifications,
      cancelPopoverLoad,
      cancelTabLoad,
      setPopoverOpen,
      setTabMounted,
      markAsRead,
      markAllAsRead,
    ],
  );
}
