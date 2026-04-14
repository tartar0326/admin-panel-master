// Types
export * from "./types";

// JWT utilities
export { createToken, verifyToken, decodeToken } from "./jwt";

// Password: 서버 전용. import from "@/lib/auth/password" (bcrypt는 클라이언트 번들에서 제외)

// Session management
export { createSession, deleteSession, getSession, refreshSession } from "./session";

// Permission utilities
export {
  getRoleById,
  getPermissionsByRoleId,
  checkPermission,
  requirePermission,
  getAdminUserWithPermissions,
  getAdminUserByEmail,
  updateLastLogin,
} from "./permissions";

// React context
export { AuthProvider, useAuth, usePermission, useResourcePermissions } from "./context";
