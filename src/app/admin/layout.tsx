import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import dynamic from "next/dynamic";
import { AuthProvider, verifyToken, getAdminUserWithPermissions } from "@/lib/auth";

// 동적 임포트로 컴포넌트 분할
const Sidebar = dynamic(() => import("@/components/layout/Sidebar"), {
  loading: () => (
    <div className="w-64 h-screen bg-gray-900 animate-pulse">
      <div className="p-4">
        <div className="h-8 bg-gray-700 rounded mb-6"></div>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-10 bg-gray-700 rounded mb-2"></div>
        ))}
      </div>
    </div>
  ),
});

const Header = dynamic(() => import("@/components/layout/Header"), {
  loading: () => (
    <div className="h-16 bg-white border-b border-gray-200 animate-pulse">
      <div className="flex items-center justify-between h-full px-6">
        <div className="h-6 w-48 bg-gray-200 rounded"></div>
        <div className="h-8 w-32 bg-gray-200 rounded"></div>
      </div>
    </div>
  ),
});

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_session")?.value;

  // 토큰이 없으면 로그인으로 (미들웨어에서도 처리하지만 이중 체크)
  if (!token) {
    redirect("/login");
  }

  // 토큰 검증
  const payload = await verifyToken(token);
  if (!payload) {
    redirect("/login");
  }

  // 사용자 정보 + 권한 조회
  const user = await getAdminUserWithPermissions(payload.userId);
  if (!user) {
    redirect("/login");
  }

  return (
    <AuthProvider user={user}>
      <div className="flex min-h-screen bg-gray-50">
        <Sidebar />
        <div className="flex-1 flex flex-col ml-64 min-w-0">
          <Header />
          <main className="flex-1 min-h-0 p-6 overflow-auto custom-scrollbar">{children}</main>
        </div>
      </div>
    </AuthProvider>
  );
}
