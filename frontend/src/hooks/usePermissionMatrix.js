import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchPermissions, fetchRolePermissions, updateRolePermissions } from '../api/rolesApi';

function normalizePermissionCodes(codes) {
  if (!Array.isArray(codes)) {
    return [];
  }
  return Array.from(new Set(codes));
}

function arePermissionSetsEqual(listA, listB) {
  const setA = new Set(listA || []);
  const setB = new Set(listB || []);
  if (setA.size !== setB.size) {
    return false;
  }
  for (const code of setA) {
    if (!setB.has(code)) {
      return false;
    }
  }
  return true;
}

function buildSavedMap(rolePermissionsList) {
  const map = {};
  if (!Array.isArray(rolePermissionsList)) {
    return map;
  }
  for (const entry of rolePermissionsList) {
    if (entry?.roleName) {
      map[entry.roleName] = normalizePermissionCodes(entry.permissionCodes);
    }
  }
  return map;
}

function pruneMapByKeys(sourceMap, validKeys) {
  let hasRemoved = false;
  const nextMap = {};
  for (const [key, value] of Object.entries(sourceMap)) {
    if (validKeys.has(key)) {
      nextMap[key] = value;
    } else {
      hasRemoved = true;
    }
  }
  return hasRemoved ? nextMap : sourceMap;
}

export function usePermissionMatrix({
  roles,
  isRolesLoading,
  rolesError,
  isActive,
  onAfterSave = null,
}) {
  const [permissions, setPermissions] = useState([]);
  const [savedByRole, setSavedByRole] = useState({});
  const [draftByRole, setDraftByRole] = useState({});
  const [savingRoles, setSavingRoles] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasLoaded, setHasLoaded] = useState(false);

  const hasLoadedRef = useRef(false);
  const isLoadingRef = useRef(false);
  const abortControllerRef = useRef(null);
  const savedByRoleRef = useRef(savedByRole);
  const draftByRoleRef = useRef(draftByRole);
  const savingRolesRef = useRef(new Set());

  savedByRoleRef.current = savedByRole;
  draftByRoleRef.current = draftByRole;

  const loadMatrix = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    isLoadingRef.current = true;
    setIsLoading(true);
    setError(null);

    try {
      const [permissionsData, rolePermissionsData] = await Promise.all([
        fetchPermissions({ signal: controller.signal }),
        fetchRolePermissions({ signal: controller.signal }),
      ]);
      if (controller.signal.aborted) {
        return;
      }
      setPermissions(Array.isArray(permissionsData) ? permissionsData : []);
      setSavedByRole(buildSavedMap(rolePermissionsData));
      hasLoadedRef.current = true;
      setHasLoaded(true);
      setIsLoading(false);
    } catch (err) {
      if (controller.signal.aborted || err?.name === 'AbortError') {
        return;
      }
      setError(err);
      setIsLoading(false);
    } finally {
      if (abortControllerRef.current === controller) {
        isLoadingRef.current = false;
      }
    }
  }, []);

  useEffect(() => {
    if (isActive && !hasLoadedRef.current && !isLoadingRef.current) {
      void loadMatrix();
    }
  }, [isActive, loadMatrix]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (isRolesLoading || rolesError || !hasLoaded) {
      return;
    }
    const activeRoleNames = new Set(roles.map((role) => role.name));
    setSavedByRole((prev) => pruneMapByKeys(prev, activeRoleNames));
    setDraftByRole((prev) => pruneMapByKeys(prev, activeRoleNames));
  }, [roles, isRolesLoading, rolesError, hasLoaded]);

  const clearRoleState = useCallback((roleName) => {
    setSavedByRole((prev) => {
      if (!(roleName in prev)) {
        return prev;
      }
      const next = { ...prev };
      delete next[roleName];
      return next;
    });
    setDraftByRole((prev) => {
      if (!(roleName in prev)) {
        return prev;
      }
      const next = { ...prev };
      delete next[roleName];
      return next;
    });
  }, []);

  const getSelectedPermissions = useCallback(
    (roleName) => {
      if (roleName in draftByRole) {
        return draftByRole[roleName];
      }
      return savedByRole[roleName] || [];
    },
    [draftByRole, savedByRole],
  );

  const isRoleDirty = useCallback(
    (roleName) => {
      if (!(roleName in draftByRole)) {
        return false;
      }
      return !arePermissionSetsEqual(draftByRole[roleName], savedByRole[roleName] || []);
    },
    [draftByRole, savedByRole],
  );

  const togglePermission = useCallback((roleName, permissionCode, isChecked) => {
    if (savingRolesRef.current.has(roleName)) {
      return;
    }

    setDraftByRole((prev) => {
      const savedCodes = savedByRoleRef.current[roleName] || [];
      const currentCodes = roleName in prev ? prev[roleName] : savedCodes;
      const nextCodes = isChecked
        ? normalizePermissionCodes([...currentCodes, permissionCode])
        : currentCodes.filter((code) => code !== permissionCode);

      if (arePermissionSetsEqual(nextCodes, savedCodes)) {
        if (!(roleName in prev)) {
          return prev;
        }
        const nextDraft = { ...prev };
        delete nextDraft[roleName];
        return nextDraft;
      }

      return {
        ...prev,
        [roleName]: nextCodes,
      };
    });
  }, []);

  const saveRole = useCallback(
    async (roleName) => {
      if (savingRolesRef.current.has(roleName)) {
        return null;
      }

      const codesToSave =
        roleName in draftByRoleRef.current
          ? draftByRoleRef.current[roleName]
          : savedByRoleRef.current[roleName] || [];

      savingRolesRef.current.add(roleName);
      setSavingRoles((prev) => ({ ...prev, [roleName]: true }));

      try {
        const result = await updateRolePermissions(roleName, codesToSave);
        const persistedCodes = normalizePermissionCodes(result?.permissionCodes ?? codesToSave);

        setSavedByRole((prev) => ({
          ...prev,
          [roleName]: persistedCodes,
        }));
        setDraftByRole((prev) => {
          if (!(roleName in prev)) {
            return prev;
          }
          const next = { ...prev };
          delete next[roleName];
          return next;
        });

        await onAfterSave?.();
        return result;
      } finally {
        savingRolesRef.current.delete(roleName);
        setSavingRoles((prev) => {
          const next = { ...prev };
          delete next[roleName];
          return next;
        });
      }
    },
    [onAfterSave],
  );

  return {
    permissions,
    isLoading,
    error,
    hasLoaded,
    savingRoles,
    reload: loadMatrix,
    clearRoleState,
    getSelectedPermissions,
    isRoleDirty,
    togglePermission,
    saveRole,
  };
}
