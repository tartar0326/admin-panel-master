/**
 * 서버 사이드 전용 Supabase 클라이언트
 * ⚠️ 클라이언트 컴포넌트에서는 사용하지 마세요!
 * 클라이언트 컴포넌트에서는 supabase-browser.ts를 사용하세요.
 */
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  throw new Error("Supabase 환경 변수가 설정되지 않았습니다. .env.local 파일을 확인하세요.");
}

// 서버 사이드 전용 (관리자 권한 - Service Role Key)
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});
