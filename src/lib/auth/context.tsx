"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import type { AdminUserInfo } from "./types";

interface AuthContextType {
  user: AdminUserInfo | null;
  hasPermission: (resource: string, action?: string) => boolean;
  isSuperAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

interface AuthProviderProps {
  children: ReactNode;
  user: AdminUserInfo | null;
}

export function AuthProvider({ children, user }: AuthProviderProps) {
  const isSuperAdmin = user?.roleName === "super_admin";

  const hasPermission = useCallback(
    (resource: string, action: string = "read"): boolean => {
      if (!user) return false;
      if (isSuperAdmin) return true;
      return user.permissions.includes(`${resource}:${action}`);
    },
    [user, isSuperAdmin]
  );

  const value = useMemo(
    () => ({ user, hasPermission, isSuperAdmin }),
    [user, hasPermission, isSuperAdmin]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}

/**
 * 특정 권한이 있는지 확인하는 훅
 */
export function usePermission(resource: string, action: string = "read"): boolean {
  const { hasPermission } = useAuth();
  return hasPermission(resource, action);
}

/**
 * 리소스별 read/create/update/delete 권한을 한 번에 반환.
 * 각 페이지에서 const { canRead, canCreate, canUpdate, canDelete } = useResourcePermissions("markets"); 형태로 사용.
 */
export function useResourcePermissions(resource: string): {
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
} {
  const { hasPermission } = useAuth();
  return {
    canRead: hasPermission(resource, "read"),
    canCreate: hasPermission(resource, "create"),
    canUpdate: hasPermission(resource, "update"),
    canDelete: hasPermission(resource, "delete"),
  };
}
