-- 어드민 RBAC 테이블 생성
-- 실행: Supabase SQL Editor에서 실행 또는 psql -f scripts/migrate-admin-tables.sql

-- admin_roles
CREATE TABLE IF NOT EXISTS "admin_roles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" varchar(50) NOT NULL UNIQUE,
  "display_name" varchar(100) NOT NULL,
  "description" text,
  "is_system" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "idx_admin_roles_name" ON "admin_roles" ("name");

-- admin_permissions
CREATE TABLE IF NOT EXISTS "admin_permissions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "resource" varchar(50) NOT NULL,
  "action" varchar(20) NOT NULL,
  "display_name" varchar(100) NOT NULL,
  "description" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "admin_permissions_resource_action_key" UNIQUE("resource","action")
);
CREATE INDEX IF NOT EXISTS "idx_admin_permissions_resource" ON "admin_permissions" ("resource");

-- admin_users
CREATE TABLE IF NOT EXISTS "admin_users" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "email" varchar(255) NOT NULL UNIQUE,
  "password_hash" varchar(255) NOT NULL,
  "name" varchar(100) NOT NULL,
  "role_id" uuid NOT NULL REFERENCES "admin_roles"("id") ON DELETE RESTRICT,
  "is_active" boolean DEFAULT true NOT NULL,
  "last_login_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_by" uuid REFERENCES "admin_users"("id")
);
CREATE INDEX IF NOT EXISTS "idx_admin_users_email" ON "admin_users" ("email");
CREATE INDEX IF NOT EXISTS "idx_admin_users_role_id" ON "admin_users" ("role_id");

-- admin_role_permissions
CREATE TABLE IF NOT EXISTS "admin_role_permissions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "role_id" uuid NOT NULL REFERENCES "admin_roles"("id") ON DELETE CASCADE,
  "permission_id" uuid NOT NULL REFERENCES "admin_permissions"("id") ON DELETE CASCADE,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "admin_role_permissions_unique" UNIQUE("role_id","permission_id")
);
CREATE INDEX IF NOT EXISTS "idx_admin_role_permissions_role_id" ON "admin_role_permissions" ("role_id");
