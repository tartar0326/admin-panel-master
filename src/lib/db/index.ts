import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@drizzle/schemas";
import * as relations from "@drizzle/relations";

// Supabase 연결 문자열 생성
// DATABASE_URL 형식: postgresql://postgres:[PASSWORD]@[HOST]:[PORT]/postgres
// Supabase의 경우: postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// DATABASE_URL이 있으면 사용, 없으면 Supabase URL에서 생성
const connectionString = process.env.DATABASE_URL;

if (!connectionString && supabaseUrl && supabaseServiceRoleKey) {
  // Supabase URL에서 연결 문자열 생성
  // 예: https://xxxxx.supabase.co -> postgresql://postgres.xxxxx:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres
  // 실제로는 Supabase 대시보드에서 제공하는 connection string을 사용해야 함
  console.warn("DATABASE_URL이 설정되지 않았습니다. Supabase connection string을 설정하세요.");
}

if (!connectionString) {
  throw new Error(
    "DATABASE_URL 환경 변수가 설정되지 않았습니다. .env.local 파일에 DATABASE_URL을 추가하세요."
  );
}

// postgres 클라이언트 생성
const client = postgres(connectionString, {
  max: 1, // Server Actions에서 사용하므로 연결 수 제한
});

// Drizzle 인스턴스 생성
export const db = drizzle(client, { schema: { ...schema, ...relations } });

// Supabase Storage는 별도로 유지
export { supabaseAdmin } from "@/lib/supabaseClient";
