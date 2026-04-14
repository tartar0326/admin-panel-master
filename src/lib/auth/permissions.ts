"use server";

import { db } from "@/lib/db";
import {
  adminUsers,
  adminRoles,
  adminPermissions,
  adminRolePermissions,
} from "@drizzle/schemas/admin";
import { eq, and } from "drizzle-orm";
import type { AdminUserInfo } from "./types";
import { getSession } from "./session";

/**
 * 역할 ID로 역할 정보 조회
 */
export async function getRoleById(roleId: string) {
  const [role] = await db.select().from(adminRoles).where(eq(adminRoles.id, roleId)).limit(1);

  return role || null;
}

/**
 * 역할 ID로 권한 목록 조회
 */
export async function getPermissionsByRoleId(roleId: string): Promise<string[]> {
  const results = await db
    .select({
      resource: adminPermissions.resource,
      action: adminPermissions.action,
    })
    .from(adminRolePermissions)
    .innerJoin(adminPermissions, eq(adminRolePermissions.permissionId, adminPermissions.id))
    .where(eq(adminRolePermissions.roleId, roleId));

  return results.map((r) => `${r.resource}:${r.action}`);
}

/**
 * 권한 확인
 */
export async function checkPermission(
  roleId: string,
  resource: string,
  action: string
): Promise<boolean> {
  // super_admin은 모든 권한
  const role = await getRoleById(roleId);
  if (role?.name === "super_admin") {
    return true;
  }

  // DB에서 역할-권한 매핑 확인
  const [permission] = await db
    .select()
    .from(adminRolePermissions)
    .innerJoin(adminPermissions, eq(adminRolePermissions.permissionId, adminPermissions.id))
    .where(
      and(
        eq(adminRolePermissions.roleId, roleId),
        eq(adminPermissions.resource, resource),
        eq(adminPermissions.action, action)
      )
    )
    .limit(1);

  return !!permission;
}

/**
 * 현재 세션 사용자의 권한 검사. 없으면 throw.
 * 서버 액션 맨 앞에서 await requirePermission("markets", "update"); 형태로 사용.
 */
export async function requirePermission(resource: string, action: string): Promise<void> {
  const session = await getSession();
  if (!session) {
    throw new Error("로그인이 필요합니다.");
  }
  const allowed = await checkPermission(session.roleId, resource, action);
  if (!allowed) {
    throw new Error("권한이 없습니다.");
  }
}

/**
 * 사용자 ID로 사용자 정보 + 권한 조회
 */
export async function getAdminUserWithPermissions(userId: string): Promise<AdminUserInfo | null> {
  const [user] = await db
    .select({
      id: adminUsers.id,
      email: adminUsers.email,
      name: adminUsers.name,
      roleId: adminUsers.roleId,
      roleName: adminRoles.name,
      roleDisplayName: adminRoles.displayName,
      isActive: adminUsers.isActive,
    })
    .from(adminUsers)
    .innerJoin(adminRoles, eq(adminUsers.roleId, adminRoles.id))
    .where(eq(adminUsers.id, userId))
    .limit(1);

  if (!user || !user.isActive) {
    return null;
  }

  // 권한 조회
  const permissions = await getPermissionsByRoleId(user.roleId);

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    roleId: user.roleId,
    roleName: user.roleName,
    roleDisplayName: user.roleDisplayName,
    permissions,
  };
}

/**
 * 이메일로 어드민 사용자 조회
 */
export async function getAdminUserByEmail(email: string) {
  const [user] = await db
    .select({
      id: adminUsers.id,
      email: adminUsers.email,
      name: adminUsers.name,
      passwordHash: adminUsers.passwordHash,
      roleId: adminUsers.roleId,
      roleName: adminRoles.name,
      roleDisplayName: adminRoles.displayName,
      isActive: adminUsers.isActive,
    })
    .from(adminUsers)
    .innerJoin(adminRoles, eq(adminUsers.roleId, adminRoles.id))
    .where(eq(adminUsers.email, email.toLowerCase()))
    .limit(1);

  return user || null;
}

/**
 * 마지막 로그인 시간 업데이트
 */
export async function updateLastLogin(userId: string): Promise<void> {
  await db
    .update(adminUsers)
    .set({ lastLoginAt: new Date().toISOString() })
    .where(eq(adminUsers.id, userId));
}
