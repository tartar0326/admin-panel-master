import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(process.cwd(), ".env.local") });

import postgres from "postgres";

async function main() {
  const sql = postgres(process.env.DATABASE_URL!, { max: 1 });

  const tables = await sql`
    SELECT table_name FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name IN ('admin_roles', 'admin_users', 'admin_permissions', 'admin_role_permissions') 
    ORDER BY table_name
  `;
  console.log("Admin 테이블:", tables.length ? tables.map((t) => t.table_name) : "없음");

  if (tables.length > 0) {
    const roles = await sql`SELECT id, name, display_name FROM admin_roles`;
    const users = await sql`SELECT id, email, name FROM admin_users`;
    console.log("admin_roles:", roles.length, "개");
    console.log("admin_users:", users.length, "개");
  }
  await sql.end();
}

main();
