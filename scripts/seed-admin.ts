/**
 * 어드민 RBAC 초기 데이터 Seed 스크립트
 *
 * 실행: yarn seed:admin
 *
 * 주의: bcrypt 패키지가 필요합니다.
 */

import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(process.cwd(), ".env.local") });

// DB만 사용 (supabaseClient 미사용으로 env 부담 감소)
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../drizzle/schemas";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("❌ DATABASE_URL이 .env.local에 설정되어 있어야 합니다.");
  process.exit(1);
}
const client = postgres(connectionString, { max: 1 });
const db = drizzle(client, { schema });
import {
  adminRoles,
  adminUsers,
  adminPermissions,
  adminRolePermissions,
} from "../drizzle/schemas/admin";
import { eq } from "drizzle-orm";

// bcrypt 동적 import
async function hashPassword(password: string): Promise<string> {
  const bcrypt = await import("bcrypt");
  return bcrypt.hash(password, 12);
}

// 기본 역할 정의
const DEFAULT_ROLES = [
  {
    name: "super_admin",
    displayName: "슈퍼 어드민",
    description: "모든 권한을 가진 최고 관리자",
    isSystem: true,
  },
  {
    name: "market_manager",
    displayName: "마켓 관리자",
    description: "마켓 및 입점 신청 관리",
    isSystem: false,
  },
  {
    name: "settlement_manager",
    displayName: "정산 관리자",
    description: "정산 관리",
    isSystem: false,
  },
  {
    name: "coupon_manager",
    displayName: "쿠폰 관리자",
    description: "쿠폰 관리",
    isSystem: false,
  },
  {
    name: "app_manager",
    displayName: "앱 관리자",
    description: "앱 배너 및 사용자 관리",
    isSystem: false,
  },
  {
    name: "viewer",
    displayName: "뷰어",
    description: "읽기 전용 권한",
    isSystem: false,
  },
];

// 권한 정의 (리소스 + 액션)
const DEFAULT_PERMISSIONS = [
  // 대시보드
  { resource: "dashboard", action: "read", displayName: "대시보드 조회" },

  // 입점 신청 관리
  { resource: "applications", action: "read", displayName: "입점 신청 조회" },
  { resource: "applications", action: "create", displayName: "입점 신청 생성" },
  { resource: "applications", action: "update", displayName: "입점 신청 수정/승인/반려" },
  { resource: "applications", action: "delete", displayName: "입점 신청 삭제" },

  // 마켓 관리
  { resource: "markets", action: "read", displayName: "마켓 조회" },
  { resource: "markets", action: "create", displayName: "마켓 생성" },
  { resource: "markets", action: "update", displayName: "마켓 수정" },
  { resource: "markets", action: "delete", displayName: "마켓 삭제" },

  // 상품 관리
  { resource: "products", action: "read", displayName: "상품 조회" },
  { resource: "products", action: "update", displayName: "상품 수정" },

  // 국제 물류 관리
  { resource: "international_logistics", action: "read", displayName: "국제 물류 관리 조회" },

  // 정산 관리
  { resource: "settlements", action: "read", displayName: "정산 조회" },
  { resource: "settlements", action: "update", displayName: "정산 처리" },

  // 쿠폰 관리
  { resource: "coupons", action: "read", displayName: "쿠폰 조회" },
  { resource: "coupons", action: "create", displayName: "쿠폰 생성" },
  { resource: "coupons", action: "update", displayName: "쿠폰 수정" },
  { resource: "coupons", action: "delete", displayName: "쿠폰 삭제" },

  // 앱 관리
  { resource: "apps", action: "read", displayName: "앱 배너 조회" },
  { resource: "apps", action: "create", displayName: "앱 배너 생성" },
  { resource: "apps", action: "update", displayName: "앱 배너 수정" },
  { resource: "apps", action: "delete", displayName: "앱 배너 삭제" },

  // 앱 사용 직접 관리
  { resource: "app_management", action: "read", displayName: "앱 사용 관리 조회" },
  { resource: "app_management", action: "create", displayName: "앱 사용 관리 생성" },
  { resource: "app_management", action: "update", displayName: "앱 사용 관리 수정" },
  { resource: "app_management", action: "delete", displayName: "앱 사용 관리 삭제" },

  // 계정 관리
  { resource: "accounts", action: "read", displayName: "계정 조회" },
  { resource: "accounts", action: "update", displayName: "계정 수정" },
  { resource: "accounts", action: "delete", displayName: "계정 삭제" },

  // 셀러-마켓 관리
  { resource: "sellers_markets", action: "read", displayName: "셀러-마켓 조회" },
  { resource: "sellers_markets", action: "create", displayName: "셀러-마켓 생성" },
  { resource: "sellers_markets", action: "update", displayName: "셀러-마켓 수정" },

  // 어드민 계정 관리
  { resource: "admin_management", action: "read", displayName: "어드민 계정 조회" },
  { resource: "admin_management", action: "create", displayName: "어드민 계정 생성" },
  { resource: "admin_management", action: "update", displayName: "어드민 계정 수정" },
  { resource: "admin_management", action: "delete", displayName: "어드민 계정 삭제" },

  // 역할 관리
  { resource: "role_management", action: "read", displayName: "역할 조회" },
  { resource: "role_management", action: "create", displayName: "역할 생성" },
  { resource: "role_management", action: "update", displayName: "역할 수정" },
  { resource: "role_management", action: "delete", displayName: "역할 삭제" },

  // 香港菜單（홍콩 메뉴）
  { resource: "hong_kong", action: "read", displayName: "香港菜單（香港區管理）" },
];

// 역할별 권한 매핑
const ROLE_PERMISSIONS: Record<string, string[]> = {
  // super_admin은 코드에서 모든 권한 허용 처리
  market_manager: [
    "dashboard:read",
    "applications:read",
    "applications:create",
    "applications:update",
    "markets:read",
    "markets:create",
    "markets:update",
    "products:read",
    "products:update",
    "international_logistics:read",
    "sellers_markets:read",
    "sellers_markets:create",
    "sellers_markets:update",
  ],
  settlement_manager: ["dashboard:read", "settlements:read", "settlements:update", "markets:read"],
  coupon_manager: [
    "dashboard:read",
    "coupons:read",
    "coupons:create",
    "coupons:update",
    "coupons:delete",
    "markets:read",
  ],
  app_manager: [
    "dashboard:read",
    "apps:read",
    "apps:create",
    "apps:update",
    "apps:delete",
    "app_management:read",
    "app_management:create",
    "app_management:update",
    "app_management:delete",
  ],
  viewer: [
    "dashboard:read",
    "applications:read",
    "markets:read",
    "products:read",
    "settlements:read",
    "coupons:read",
    "apps:read",
    "accounts:read",
    "sellers_markets:read",
    "international_logistics:read",
    "hong_kong:read",
  ],
};

async function seed() {
  console.log("🌱 어드민 RBAC 초기 데이터 시딩 시작...\n");

  try {
    // 1. 역할 생성
    console.log("1️⃣ 역할 생성 중...");
    const roleMap: Record<string, string> = {};

    for (const role of DEFAULT_ROLES) {
      const [existing] = await db
        .select()
        .from(adminRoles)
        .where(eq(adminRoles.name, role.name))
        .limit(1);

      if (existing) {
        console.log(`   ⏭️  역할 "${role.displayName}" 이미 존재`);
        roleMap[role.name] = existing.id;
      } else {
        const [created] = await db
          .insert(adminRoles)
          .values({
            name: role.name,
            displayName: role.displayName,
            description: role.description,
            isSystem: role.isSystem,
          })
          .returning();
        console.log(`   ✅ 역할 "${role.displayName}" 생성됨`);
        roleMap[role.name] = created.id;
      }
    }

    // 2. 권한 생성
    console.log("\n2️⃣ 권한 생성 중...");
    const permissionMap: Record<string, string> = {};

    for (const perm of DEFAULT_PERMISSIONS) {
      const key = `${perm.resource}:${perm.action}`;
      const [existing] = await db
        .select()
        .from(adminPermissions)
        .where(eq(adminPermissions.resource, perm.resource))
        .limit(1);

      // resource와 action 조합으로 확인
      const [exactMatch] = await db
        .select()
        .from(adminPermissions)
        .where(eq(adminPermissions.resource, perm.resource))
        .limit(100);

      const found = exactMatch
        ? await db
            .select()
            .from(adminPermissions)
            .where(eq(adminPermissions.resource, perm.resource))
            .then((results) => results.find((r) => r.action === perm.action))
        : null;

      if (found) {
        permissionMap[key] = found.id;
      } else {
        const [created] = await db
          .insert(adminPermissions)
          .values({
            resource: perm.resource,
            action: perm.action,
            displayName: perm.displayName,
          })
          .returning();
        console.log(`   ✅ 권한 "${perm.displayName}" 생성됨`);
        permissionMap[key] = created.id;
      }
    }

    // 3. 역할-권한 매핑
    console.log("\n3️⃣ 역할-권한 매핑 중...");

    for (const [roleName, permissions] of Object.entries(ROLE_PERMISSIONS)) {
      const roleId = roleMap[roleName];
      if (!roleId) continue;

      for (const permKey of permissions) {
        const permissionId = permissionMap[permKey];
        if (!permissionId) {
          console.log(`   ⚠️  권한 "${permKey}" 찾을 수 없음`);
          continue;
        }

        // 이미 매핑되어 있는지 확인
        const [existing] = await db
          .select()
          .from(adminRolePermissions)
          .where(eq(adminRolePermissions.roleId, roleId))
          .limit(100);

        const alreadyMapped = existing
          ? await db
              .select()
              .from(adminRolePermissions)
              .where(eq(adminRolePermissions.roleId, roleId))
              .then((results) => results.find((r) => r.permissionId === permissionId))
          : null;

        if (!alreadyMapped) {
          await db.insert(adminRolePermissions).values({
            roleId,
            permissionId,
          });
        }
      }
      console.log(`   ✅ "${roleName}" 역할에 ${permissions.length}개 권한 매핑됨`);
    }

    // 4. 기본 슈퍼어드민 사용자 생성
    console.log("\n4️⃣ 기본 슈퍼어드민 계정 생성 중...");

    const superAdminEmail = "admin@teenz.com";
    const [existingUser] = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.email, superAdminEmail))
      .limit(1);

    if (existingUser) {
      console.log(`   ⏭️  슈퍼어드민 "${superAdminEmail}" 이미 존재`);
    } else {
      const passwordHash = await hashPassword("admin1234!");

      await db.insert(adminUsers).values({
        email: superAdminEmail,
        passwordHash,
        name: "슈퍼 어드민",
        roleId: roleMap["super_admin"],
        isActive: true,
      });
      console.log(`   ✅ 슈퍼어드민 "${superAdminEmail}" 생성됨`);
      console.log(`   📧 이메일: ${superAdminEmail}`);
      console.log(`   🔐 비밀번호: admin1234!`);
    }

    console.log("\n✨ 시딩 완료!\n");
  } catch (error) {
    console.error("❌ 시딩 오류:", error);
    process.exit(1);
  }

  process.exit(0);
}

seed();
