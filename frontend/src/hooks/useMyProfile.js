import { useCallback, useEffect, useRef, useState } from 'react';
import { updateMyProfile } from '../api/accountApi';
import { useAuth } from '../auth/authContext';

/** Quản lý dữ liệu tài khoản và thao tác cập nhật hồ sơ cá nhân (FR-03, FR-23). */
export function useMyProfile() {
  const { account, isLoadingAccount, accountError, reloadAccount, refreshPermissions } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refreshAccount = useCallback(async () => {
    if (typeof refreshPermissions === 'function') {
      return refreshPermissions();
    }
    if (typeof reloadAccount === 'function') {
      return reloadAccount();
    }
    return null;
  }, [refreshPermissions, reloadAccount]);

  const saveProfile = useCallback(
    async ({ fullName, phone }) => {
      if (isSavingRef.current) {
        return { skipped: true };
      }

      isSavingRef.current = true;
      setIsSaving(true);

      try {
        const updatedReader = await updateMyProfile({ fullName, phone });
        await refreshAccount();
        return { skipped: false, reader: updatedReader };
      } catch (error) {
        if (error?.status === 404) {
          void Promise.resolve(refreshAccount()).catch(() => {});
        }
        throw error;
      } finally {
        isSavingRef.current = false;
        if (isMountedRef.current) {
          setIsSaving(false);
        }
      }
    },
    [refreshAccount],
  );

  return {
    account,
    isLoading: isLoadingAccount,
    error: accountError,
    reload: reloadAccount,
    isSaving,
    saveProfile,
  };
}
