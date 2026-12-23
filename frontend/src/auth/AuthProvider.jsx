import { AuthContext, GUEST_AUTH_STATE } from './authContext';

export function AuthProvider({ value = GUEST_AUTH_STATE, children }) {
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
