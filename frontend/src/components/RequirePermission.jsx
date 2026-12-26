import { usePermission } from '../auth/authContext';

export function RequirePermission({ permission, fallback = null, children }) {
  const hasPermission = usePermission(permission);
  if (!hasPermission) {
    return fallback;
  }
  return children;
}
