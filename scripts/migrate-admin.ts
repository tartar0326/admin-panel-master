/**
 * 어드민 테이블 마이그레이션
 * 실행: npx tsx scripts/migrate-admin.ts
 */

import { config } from "dotenv";
import { resolve } from "path";
import { readFileSync } from "fs";
import postgres from "postgres";

config({ path: resolve(process.cwd(), ".env.local") });

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("❌ DATABASE_URL이 .env.local에 설정되어 있어야 합니다.");
  process.exit(1);
}

async function migrate() {
  const sql = postgres(connectionString as string, { max: 1 });
  const migrationSql = readFileSync(
    resolve(process.cwd(), "scripts/migrate-admin-tables.sql"),
    "utf8"
  );

  try {
    await sql.unsafe(migrationSql);
    console.log("✅ 어드민 테이블 마이그레이션 완료");
  } catch (e) {
    console.error("❌ 마이그레이션 실패:", e);
    process.exit(1);
  } finally {
    await sql.end();
  }
}

migrate();
