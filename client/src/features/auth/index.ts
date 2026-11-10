export { AuthProvider, useAuth } from "./context/AuthContext";
export type {
  AuthContextType,
  AuthProviderProps,
  AuthUser,
  BackendLoginResponse,
  LoginResult,
  UserProfileUpdates,
} from "./types/authTypes";

export {
  getRoleCategory,
  invalidatePermissionsCache,
  isBootstrapAdminEmail,
  usePermissions,
} from "./hooks/usePermissions";
export type {
  RoleCategoryKey,
  UsePermissionsReturn,
  UserRole,
} from "./hooks/permissions/types";
