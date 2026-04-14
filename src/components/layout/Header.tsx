"use client";

import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { logoutAction } from "@/app/login/actions";

export default function Header() {
  const pathname = usePathname();
  const { user } = useAuth();

  const getPageTitle = () => {
    // 구체적인 경로부터 매칭 (긴 경로 우선)
    if (pathname === "/admin") return "대시보드";
    if (pathname.includes("/product-upload")) return "상품 등록";
    if (pathname.includes("/markets") && pathname.includes("/upload")) return "상품 업로드";
    if (pathname.includes("/markets") && pathname.includes("/products")) return "마켓 상품 관리";
    if (pathname.includes("/markets") && pathname.includes("/edit")) return "마켓 수정";
    if (pathname.includes("/markets")) return "마켓 관리";
    if (pathname.includes("/products")) return "상품 관리";
    if (pathname.includes("/applications")) return "입점 신청 관리";
    if (pathname.includes("/logistics")) return "국제 물류 관리";
    if (pathname.includes("/settlements")) return "정산 관리";
    if (pathname.includes("/coupons")) return "쿠폰 관리";
    if (pathname.includes("/app-management")) return "앱 사용 직접 관리";
    if (pathname.includes("/apps")) return "앱 관리";
    if (pathname.includes("/beauty-markets")) return "뷰티 마켓 관리";
    if (pathname.includes("/accounts")) return "계정 관리";
    if (pathname.includes("/sellers-markets")) return "셀러-마켓 관리";
    if (pathname.includes("/settings/admins")) return "어드민 계정 관리";
    if (pathname.includes("/settings/roles")) return "역할 관리";
    if (pathname.includes("/hk/orders")) return "訂單管理";
    if (pathname.includes("/hk/sellers")) return "賣家管理";
    if (pathname.includes("/hk")) return "香港 管理";
    return "관리자 페이지";
  };

  const handleLogout = async () => {
    if (confirm("로그아웃 하시겠습니까?")) {
      await logoutAction();
    }
  };

  // 이름의 첫 글자 (아바타용)
  const getInitials = () => {
    if (!user?.name) return "?";
    return user.name.charAt(0).toUpperCase();
  };

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-10 shadow-sm">
      <div className="flex justify-between items-center">
        {/* 페이지 제목 */}
        <div>
          <h2 className="text-2xl font-bold text-dark" suppressHydrationWarning>{getPageTitle()}</h2>
          <p className="text-sm text-gray-500 mt-1">TEENZ 셀러 마켓 입점 관리</p>
        </div>

        {/* 우측 액션 영역 */}
        <div className="flex items-center gap-4">
          {/* 알림 버튼 */}
          <button className="relative p-2 text-gray-600 hover:text-dark hover:bg-gray-100 rounded-lg transition-colors">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
              />
            </svg>
            <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
          </button>

          {/* 사용자 프로필 */}
          <div className="flex items-center gap-3 pl-4 border-l border-gray-200">
            <div className="text-right">
              <p className="text-sm font-medium text-dark">{user?.name || "사용자"}</p>
              <p className="text-xs text-gray-500">{user?.roleDisplayName || "역할 없음"}</p>
            </div>
            <div className="w-10 h-10 bg-dark rounded-full flex items-center justify-center">
              <span className="text-white font-semibold text-sm">{getInitials()}</span>
            </div>
            <button
              onClick={handleLogout}
              className="ml-2 px-3 py-1.5 text-sm text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="로그아웃"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
