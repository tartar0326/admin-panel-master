"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import {
  adminRoles,
  adminUsers,
  adminPermissions,
  adminRolePermissions,
} from "@drizzle/schemas/admin";
import { eq, sql, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";

/**
 * 역할 목록 조회 (권한 포함)
 */
export async function getRolesWithPermissions() {
  await requirePermission("role_management", "read");
  // 모든 역할 조회
  const roles = await db.select().from(adminRoles).orderBy(adminRoles.name);

  // 각 역할별 권한 및 사용자 수 조회
  const result = await Promise.all(
    roles.map(async (role) => {
      // 권한 조회
      const rolePerms = await db
        .select({
          resource: adminPermissions.resource,
          action: adminPermissions.action,
        })
        .from(adminRolePermissions)
        .innerJoin(adminPermissions, eq(adminRolePermissions.permissionId, adminPermissions.id))
        .where(eq(adminRolePermissions.roleId, role.id));

      // 사용자 수 조회
      const [userCount] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(adminUsers)
        .where(eq(adminUsers.roleId, role.id));

      return {
        id: role.id,
        name: role.name,
        displayName: role.displayName,
        description: role.description,
        isSystem: role.isSystem,
        permissions: rolePerms.map((p) => `${p.resource}:${p.action}`),
        userCount: userCount?.count || 0,
      };
    })
  );

  return result;
}

/**
 * 모든 권한 조회
 */
export async function getAllPermissions() {
  await requirePermission("role_management", "read");
  const perms = await db
    .select()
    .from(adminPermissions)
    .orderBy(adminPermissions.resource, adminPermissions.action);

  return perms;
}

/**
 * 역할 생성
 */
export async function createRole(data: {
  name: string;
  displayName: string;
  description: string | null;
}) {
  await requirePermission("role_management", "create");
  // 이름 중복 확인
  const [existing] = await db
    .select()
    .from(adminRoles)
    .where(eq(adminRoles.name, data.name))
    .limit(1);

  if (existing) {
    throw new Error("이미 사용 중인 역할 이름입니다.");
  }

  await db.insert(adminRoles).values({
    name: data.name,
    displayName: data.displayName,
    description: data.description,
    isSystem: false,
  });

  revalidatePath("/admin/settings/roles");
}

/**
 * 역할 수정
 */
export async function updateRole(
  roleId: string,
  data: {
    displayName?: string;
    description?: string | null;
  }
) {
  await requirePermission("role_management", "update");
  // 시스템 역할 확인
  const [role] = await db.select().from(adminRoles).where(eq(adminRoles.id, roleId)).limit(1);

  if (role?.isSystem) {
    throw new Error("시스템 역할은 수정할 수 없습니다.");
  }

  await db
    .update(adminRoles)
    .set({
      ...data,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(adminRoles.id, roleId));

  revalidatePath("/admin/settings/roles");
}

/**
 * 역할 삭제
 */
export async function deleteRole(roleId: string) {
  await requirePermission("role_management", "delete");
  // 시스템 역할 확인
  const [role] = await db.select().from(adminRoles).where(eq(adminRoles.id, roleId)).limit(1);

  if (role?.isSystem) {
    throw new Error("시스템 역할은 삭제할 수 없습니다.");
  }

  // 사용 중인 사용자가 있는지 확인
  const [userCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(adminUsers)
    .where(eq(adminUsers.roleId, roleId));

  if (userCount && userCount.count > 0) {
    throw new Error(`이 역할을 사용 중인 ${userCount.count}명의 사용자가 있습니다.`);
  }

  // 역할-권한 매핑 삭제 (cascade로 자동 삭제되지만 명시적으로)
  await db.delete(adminRolePermissions).where(eq(adminRolePermissions.roleId, roleId));

  // 역할 삭제
  await db.delete(adminRoles).where(eq(adminRoles.id, roleId));

  revalidatePath("/admin/settings/roles");
}

/**
 * 역할 권한 업데이트
 */
export async function updateRolePermissions(roleId: string, permissionKeys: string[]) {
  await requirePermission("role_management", "update");
  // 시스템 역할 (super_admin) 확인
  const [role] = await db.select().from(adminRoles).where(eq(adminRoles.id, roleId)).limit(1);

  if (role?.name === "super_admin") {
    throw new Error("슈퍼 어드민 권한은 수정할 수 없습니다.");
  }

  // 기존 권한 모두 삭제
  await db.delete(adminRolePermissions).where(eq(adminRolePermissions.roleId, roleId));

  // 새 권한 추가
  if (permissionKeys.length > 0) {
    // 권한 ID 조회
    const allPerms = await db.select().from(adminPermissions);
    const permMap = new Map(allPerms.map((p) => [`${p.resource}:${p.action}`, p.id]));

    const newMappings = permissionKeys
      .map((key) => ({
        roleId,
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

  revalidatePath("/admin/settings/roles");
}
