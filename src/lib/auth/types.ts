/**
 * JWT 토큰 페이로드
 */
export interface AdminTokenPayload {
  userId: string;
  email: string;
  roleId: string;
  roleName: string;
  iat?: number;
  exp?: number;
}

/**
 * 어드민 사용자 정보 (클라이언트용)
 */
export interface AdminUserInfo {
  id: string;
  email: string;
  name: string;
  roleId: string;
  roleName: string;
  roleDisplayName: string;
  permissions: string[]; // "resource:action" 형태
}

/**
 * 세션 쿠키 설정
 */
export const SESSION_COOKIE_NAME = "admin_session";
export const SESSION_MAX_AGE = 60 * 60 * 24; // 24시간

/**
 * 경로별 필요 권한 매핑
 */
export const ROUTE_PERMISSIONS: Record<string, { resource: string; action: string }> = {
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
 * 리소스별 한글명
 */
export const RESOURCE_LABELS: Record<string, string> = {
  dashboard: "대시보드",
  applications: "입점 신청 관리",
  markets: "마켓 관리",
  products: "상품 관리",
  settlements: "정산 관리",
  coupons: "쿠폰 관리",
  apps: "앱 관리",
  app_management: "앱 사용 직접 관리",
  accounts: "계정 관리",
  sellers_markets: "셀러-마켓 관리",
  international_logistics: "국제 물류 관리",
  admin_management: "어드민 계정 관리",
  role_management: "역할 관리",
};

/**
 * 액션별 한글명
 */
export const ACTION_LABELS: Record<string, string> = {
  read: "조회",
  create: "생성",
  update: "수정",
  delete: "삭제",
};
