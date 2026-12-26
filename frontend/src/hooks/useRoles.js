import { useCallback, useEffect, useRef, useState } from 'react';
import { createRole, deleteRole, fetchRoles, updateRole } from '../api/rolesApi';

export function useRoles() {
  const [roles, setRoles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const abortControllerRef = useRef(null);

  const loadRoles = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setError(null);

    try {
      const data = await fetchRoles({ signal: controller.signal });
      if (controller.signal.aborted) {
        return;
      }
      setRoles(Array.isArray(data) ? data : []);
      setIsLoading(false);
    } catch (err) {
      if (controller.signal.aborted || err?.name === 'AbortError') {
        return;
      }
      setError(err);
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRoles();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [loadRoles]);

  const addRole = useCallback(async ({ name, description }) => {
    const created = await createRole({ name, description });
    setRoles((prev) => [...prev, created]);
    return created;
  }, []);

  const editRole = useCallback(async (name, { description }) => {
    const updated = await updateRole(name, { description });
    setRoles((prev) => prev.map((role) => (role.name === name ? updated : role)));
    return updated;
  }, []);

  const removeRole = useCallback(async (name) => {
    await deleteRole(name);
    setRoles((prev) => prev.filter((role) => role.name !== name));
  }, []);

  return {
    roles,
    isLoading,
    error,
    reload: loadRoles,
    addRole,
    editRole,
    removeRole,
  };
}
