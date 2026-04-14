import { relations } from "drizzle-orm";
import {
  boolean,
  foreignKey,
  index,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

/**
 * 어드민 역할 테이블
 * - 슈퍼어드민, 마켓관리자, 정산관리자 등
 */
export const adminRoles = pgTable(
  "admin_roles",
  {
    id: uuid().primaryKey().defaultRandom(),
    name: varchar({ length: 50 }).notNull().unique(), // "super_admin", "market_manager" 등
    displayName: varchar("display_name", { length: 100 }).notNull(), // "슈퍼 어드민", "마켓 관리자"
    description: text(),
    isSystem: boolean("is_system").default(false).notNull(), // 시스템 역할은 삭제/수정 불가
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("idx_admin_roles_name").using("btree", table.name)]
);

/**
 * 어드민 사용자 테이블
 */
export const adminUsers = pgTable(
  "admin_users",
  {
    id: uuid().primaryKey().defaultRandom(),
    email: varchar({ length: 255 }).notNull().unique(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    name: varchar({ length: 100 }).notNull(),
    roleId: uuid("role_id").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true, mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"), // 생성한 어드민 ID
  },
  (table) => [
    foreignKey({
      columns: [table.roleId],
      foreignColumns: [adminRoles.id],
      name: "admin_users_role_id_fkey",
    }).onDelete("restrict"),
    index("idx_admin_users_email").using("btree", table.email),
    index("idx_admin_users_role_id").using("btree", table.roleId),
  ]
);

/**
 * 권한 테이블
 * - 리소스(메뉴)별 CRUD 권한
 */
export const adminPermissions = pgTable(
  "admin_permissions",
  {
    id: uuid().primaryKey().defaultRandom(),
    resource: varchar({ length: 50 }).notNull(), // "dashboard", "applications", "markets" 등
    action: varchar({ length: 20 }).notNull(), // "read", "create", "update", "delete"
    displayName: varchar("display_name", { length: 100 }).notNull(),
    description: text(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    unique("admin_permissions_resource_action_key").on(table.resource, table.action),
    index("idx_admin_permissions_resource").using("btree", table.resource),
  ]
);

/**
 * 역할-권한 매핑 테이블
 */
export const adminRolePermissions = pgTable(
  "admin_role_permissions",
  {
    id: uuid().primaryKey().defaultRandom(),
    roleId: uuid("role_id").notNull(),
    permissionId: uuid("permission_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.roleId],
      foreignColumns: [adminRoles.id],
      name: "admin_role_permissions_role_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.permissionId],
      foreignColumns: [adminPermissions.id],
      name: "admin_role_permissions_permission_id_fkey",
    }).onDelete("cascade"),
    unique("admin_role_permissions_unique").on(table.roleId, table.permissionId),
    index("idx_admin_role_permissions_role_id").using("btree", table.roleId),
  ]
);

// Relations
export const adminRolesRelations = relations(adminRoles, ({ many }) => ({
  users: many(adminUsers),
  rolePermissions: many(adminRolePermissions),
}));

export const adminUsersRelations = relations(adminUsers, ({ one }) => ({
  role: one(adminRoles, {
    fields: [adminUsers.roleId],
    references: [adminRoles.id],
  }),
  createdByUser: one(adminUsers, {
    fields: [adminUsers.createdBy],
    references: [adminUsers.id],
  }),
}));

export const adminPermissionsRelations = relations(adminPermissions, ({ many }) => ({
  rolePermissions: many(adminRolePermissions),
}));

export const adminRolePermissionsRelations = relations(adminRolePermissions, ({ one }) => ({
  role: one(adminRoles, {
    fields: [adminRolePermissions.roleId],
    references: [adminRoles.id],
  }),
  permission: one(adminPermissions, {
    fields: [adminRolePermissions.permissionId],
    references: [adminPermissions.id],
  }),
}));

// Types
export type AdminRole = typeof adminRoles.$inferSelect;
export type NewAdminRole = typeof adminRoles.$inferInsert;
export type AdminUser = typeof adminUsers.$inferSelect;
export type NewAdminUser = typeof adminUsers.$inferInsert;
export type AdminPermission = typeof adminPermissions.$inferSelect;
export type NewAdminPermission = typeof adminPermissions.$inferInsert;
export type AdminRolePermission = typeof adminRolePermissions.$inferSelect;
export type NewAdminRolePermission = typeof adminRolePermissions.$inferInsert;
