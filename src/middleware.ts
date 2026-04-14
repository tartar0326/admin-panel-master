import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const JWT_SECRET = new TextEncoder().encode(
  process.env.ADMIN_JWT_SECRET || "fallback-secret-change-in-production"
);

const SESSION_COOKIE_NAME = "admin_session";

// 경로별 필요 권한 매핑
const ROUTE_PERMISSIONS: Record<string, { resource: string; action: string }> = {
  "/admin": { resource: "dashboard", action: "read" },
  "/admin/applications": { resource: "applications", action: "read" },
  "/admin/markets": { resource: "markets", action: "read" },
  "/admin/products": { resource: "products", action: "read" },
  "/admin/settlements": { resource: "settlements", action: "read" },
  "/admin/coupons": { resource: "coupons", action: "read" },
  "/admin/apps": { resource: "apps", action: "read" },
  "/admin/app-management": { resource: "app_management", action: "read" },
  "/admin/accounts": { resource: "accounts", action: "read" },
  "/admin/sellers-markets": { resource: "sellers_markets", action: "read" },
  "/admin/logistics": { resource: "international_logistics", action: "read" },
  "/admin/settings/admins": { resource: "admin_management", action: "read" },
  "/admin/settings/roles": { resource: "role_management", action: "read" },
};

/**
 * 경로에 맞는 권한 찾기
 */
function findRequiredPermission(pathname: string): { resource: string; action: string } | null {
  // 정확히 일치하는 경로 먼저 확인
  if (ROUTE_PERMISSIONS[pathname]) {
    return ROUTE_PERMISSIONS[pathname];
  }

  // 하위 경로 확인 (예: /admin/markets/123 -> /admin/markets)
  for (const [route, permission] of Object.entries(ROUTE_PERMISSIONS)) {
    if (pathname.startsWith(route + "/") || pathname === route) {
      return permission;
    }
  }

  return null;
}

/**
 * JWT 토큰 검증
 */
async function verifyToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET, {
      issuer: "teenz-admin",
      audience: "teenz-admin-panel",
    });
    return payload;
  } catch {
    return null;
  }
}

/**
 * 미들웨어 - 관리자 권한 체크
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 로그인 페이지는 인증 체크 제외
  if (pathname === "/login") {
    // 이미 로그인된 경우 어드민으로 리다이렉트
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
      const payload = await verifyToken(token);
      if (payload) {
        return NextResponse.redirect(new URL("/admin", request.url));
      }
    }
    return NextResponse.next();
  }

  // 관리자 API (국제 물류 엑셀 등) — 세션 필수
  if (pathname.startsWith("/api/admin")) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const payload = await verifyToken(token);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.next();
  }

  // /admin 경로 체크
  if (pathname.startsWith("/admin")) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

    // 토큰이 없으면 로그인 페이지로
    if (!token) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    // 토큰 검증
    const payload = await verifyToken(token);
    if (!payload) {
      // 토큰 무효 - 쿠키 삭제 후 로그인으로
      const response = NextResponse.redirect(new URL("/login", request.url));
      response.cookies.delete(SESSION_COOKIE_NAME);
      return response;
    }

    // super_admin은 모든 접근 허용
    if (payload.roleName === "super_admin") {
      // 요청 헤더에 사용자 정보 추가
      const requestHeaders = new Headers(request.headers);
      requestHeaders.set("x-admin-user-id", payload.userId as string);
      requestHeaders.set("x-admin-role-id", payload.roleId as string);
      requestHeaders.set("x-admin-email", payload.email as string);

      return NextResponse.next({
        request: { headers: requestHeaders },
      });
    }

    // 권한 체크는 레이아웃/페이지 레벨에서 수행
    // 미들웨어에서는 토큰 유효성만 확인
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-admin-user-id", payload.userId as string);
    requestHeaders.set("x-admin-role-id", payload.roleId as string);
    requestHeaders.set("x-admin-email", payload.email as string);

    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/login"],
};
