"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import {
  adminUsers,
  adminRoles,
  adminPermissions,
  adminRolePermissions,
} from "@drizzle/schemas/admin";
import { eq, sql } from "drizzle-orm";
import { hashPassword } from "@/lib/auth/password";
import { revalidatePath } from "next/cache";

/** 사용자 전용 역할 이름 생성 (admin_{이메일}) */
function toUserRoleName(email: string) {
  return `admin_${email.toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
}

/** 사용자 전용 역할인지 확인 */
function isUserRole(roleName: string) {
  return roleName.startsWith("admin_");
}

/**
 * 모든 어드민 사용자 조회 (권한 수 포함)
 */
export async function getAdminUsers() {
  await requirePermission("admin_management", "read");
  const users = await db
    .select({
      id: adminUsers.id,
      email: adminUsers.email,
      name: adminUsers.name,
      roleId: adminUsers.roleId,
      roleName: adminRoles.name,
      roleDisplayName: adminRoles.displayName,
      isActive: adminUsers.isActive,
      lastLoginAt: adminUsers.lastLoginAt,
      createdAt: adminUsers.createdAt,
    })
    .from(adminUsers)
    .innerJoin(adminRoles, eq(adminUsers.roleId, adminRoles.id))
    .orderBy(adminUsers.createdAt);

  // 각 사용자별 권한 수 조회
  const usersWithPermCount = await Promise.all(
    users.map(async (u) => {
      const [count] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(adminRolePermissions)
        .where(eq(adminRolePermissions.roleId, u.roleId));
      const permCount = u.roleName === "super_admin" ? -1 : count?.count ?? 0;
      return {
        ...u,
        permissionCount: permCount,
        isUserRole: isUserRole(u.roleName),
      };
    })
  );

  return usersWithPermCount;
}

/**
 * 모든 권한 조회
 */
export async function getAllPermissions() {
  await requirePermission("admin_management", "read");
  const perms = await db
    .select()
    .from(adminPermissions)
    .orderBy(adminPermissions.resource, adminPermissions.action);

  return perms;
}

/**
 * 어드민 사용자별 권한 조회
 */
export async function getAdminUserPermissions(userId: string): Promise<string[]> {
  await requirePermission("admin_management", "read");
  const [user] = await db
    .select({ roleId: adminUsers.roleId, roleName: adminRoles.name })
    .from(adminUsers)
    .innerJoin(adminRoles, eq(adminUsers.roleId, adminRoles.id))
    .where(eq(adminUsers.id, userId))
    .limit(1);

  if (!user) return [];
  if (user.roleName === "super_admin") return ["*"];

  const perms = await db
    .select({
      resource: adminPermissions.resource,
      action: adminPermissions.action,
    })
    .from(adminRolePermissions)
    .innerJoin(adminPermissions, eq(adminRolePermissions.permissionId, adminPermissions.id))
    .where(eq(adminRolePermissions.roleId, user.roleId));

  return perms.map((p) => `${p.resource}:${p.action}`);
}

/**
 * 어드민 사용자 권한 업데이트
 */
export async function updateAdminUserPermissions(userId: string, permissionKeys: string[]) {
  await requirePermission("admin_management", "update");
  const [user] = await db
    .select({ roleId: adminUsers.roleId, roleName: adminRoles.name })
    .from(adminUsers)
    .innerJoin(adminRoles, eq(adminUsers.roleId, adminRoles.id))
    .where(eq(adminUsers.id, userId))
    .limit(1);

  if (!user) throw new Error("사용자를 찾을 수 없습니다.");
  if (user.roleName === "super_admin") throw new Error("슈퍼 어드민 권한은 수정할 수 없습니다.");

  await db.delete(adminRolePermissions).where(eq(adminRolePermissions.roleId, user.roleId));

  if (permissionKeys.length > 0) {
    const allPerms = await db.select().from(adminPermissions);
    const permMap = new Map(allPerms.map((p) => [`${p.resource}:${p.action}`, p.id]));

    const newMappings = permissionKeys
      .map((key) => ({
        roleId: user.roleId,
        permissionId: permMap.get(key),
      }))
      .filter((m) => m.permissionId);

    if (newMappings.length > 0) {
      await db.insert(adminRolePermissions).values(
        newMappings.map((m) => ({
          roleId: m.roleId,
          permissionId: m.permissionId!,
        }))
      );
    }
  }

  revalidatePath("/admin/settings/admins");
}

/**
 * 어드민 사용자 생성 (개인 역할 자동 생성 + 권한 개별 부여)
 */
export async function createAdminUser(data: {
  email: string;
  name: string;
  password: string;
}) {
  await requirePermission("admin_management", "create");
  const email = data.email.toLowerCase();

  const [existing] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.email, email))
    .limit(1);

  if (existing) {
    throw new Error("이미 사용 중인 이메일입니다.");
  }

  const roleName = toUserRoleName(email);
  const [existingRole] = await db
    .select()
    .from(adminRoles)
    .where(eq(adminRoles.name, roleName))
    .limit(1);

  let roleId: string;

  if (existingRole) {
    roleId = existingRole.id;
  } else {
    const [newRole] = await db
      .insert(adminRoles)
      .values({
        name: roleName,
        displayName: `${data.name}의 권한`,
        description: `${data.name} 관리자 접근 권한`,
        isSystem: false,
      })
      .returning({ id: adminRoles.id });
    roleId = newRole!.id;
  }

  const passwordHash = await hashPassword(data.password);

  await db.insert(adminUsers).values({
    email,
    name: data.name,
    passwordHash,
    roleId,
    isActive: true,
  });

  revalidatePath("/admin/settings/admins");
}

/**
 * 어드민 사용자 수정 (이름, 비밀번호)
 */
export async function updateAdminUser(
  userId: string,
  data: {
    name?: string;
    password?: string;
  }
) {
  await requirePermission("admin_management", "update");
  const updateData: Record<string, any> = {
    updatedAt: new Date().toISOString(),
  };

  if (data.name) updateData.name = data.name;
  if (data.password) {
    updateData.passwordHash = await hashPassword(data.password);
  }

  await db.update(adminUsers).set(updateData).where(eq(adminUsers.id, userId));

  revalidatePath("/admin/settings/admins");
}

/**
 * 어드민 사용자 삭제 (사용자 전용 역할도 함께 삭제)
 */
export async function deleteAdminUser(userId: string) {
  await requirePermission("admin_management", "delete");
  const [user] = await db
    .select({
      roleId: adminUsers.roleId,
      roleName: adminRoles.name,
    })
    .from(adminUsers)
    .innerJoin(adminRoles, eq(adminUsers.roleId, adminRoles.id))
    .where(eq(adminUsers.id, userId))
    .limit(1);

  if (user?.roleName === "super_admin") {
    throw new Error("슈퍼 어드민 계정은 삭제할 수 없습니다.");
  }

  await db.delete(adminUsers).where(eq(adminUsers.id, userId));

  // 사용자 전용 역할이면 역할도 삭제 (다른 사용자가 없을 때)
  if (user && isUserRole(user.roleName)) {
    const [remaining] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(adminUsers)
      .where(eq(adminUsers.roleId, user.roleId));

    if (remaining && remaining.count === 0) {
      await db.delete(adminRolePermissions).where(eq(adminRolePermissions.roleId, user.roleId));
      await db.delete(adminRoles).where(eq(adminRoles.id, user.roleId));
    }
  }

  revalidatePath("/admin/settings/admins");
}

/**
 * 어드민 상태 토글
 */
export async function toggleAdminStatus(userId: string, isActive: boolean) {
  await requirePermission("admin_management", "update");
  await db
    .update(adminUsers)
    .set({ isActive, updatedAt: new Date().toISOString() })
    .where(eq(adminUsers.id, userId));

  revalidatePath("/admin/settings/admins");
}
