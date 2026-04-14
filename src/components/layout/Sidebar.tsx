"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth";

// ── 아이콘 컴포넌트 ──────────────────────────────────────────────
const icons = {
  dashboard: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
  ),
  clipboard: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
    </svg>
  ),
  market: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
    </svg>
  ),
  product: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
    </svg>
  ),
  upload: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  ),
  logistics: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  ),
  settlement: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  ),
  coupon: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
    </svg>
  ),
  app: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
  ),
  appManage: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  accounts: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
  ),
  sellerMarket: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-9.286C17 5.573 15.427 4 13.714 4H10c-.722 0-1.39.213-1.95.572M7 20v-2a3 3 0 015.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M10 9h.01M13 9h.01" />
    </svg>
  ),
  hk: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  orders: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
    </svg>
  ),
  building: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    </svg>
  ),
  admin: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  shield: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  ),
  beauty: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
    </svg>
  ),
  chevron: (
    <svg className="w-4 h-4 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
    </svg>
  ),
};

// ── 메뉴 타입 ─────────────────────────────────────────────────────
interface MenuItem {
  name: string;
  path: string;
  resource: string;
  icon: React.ReactNode;
}

interface MenuGroup {
  label: string;
  resource: string;  // 그룹 전체에 적용할 권한 (빈 문자열이면 하위 아이템별 체크)
  items: MenuItem[];
}

// ── 메뉴 구조 ─────────────────────────────────────────────────────
const menuGroups: (MenuItem | MenuGroup)[] = [
  {
    name: "대시보드",
    path: "/admin",
    resource: "dashboard",
    icon: icons.dashboard,
  },
  {
    label: "마켓 · 상품",
    resource: "",
    items: [
      { name: "마켓 관리", path: "/admin/markets", resource: "markets", icon: icons.market },
      { name: "상품 관리", path: "/admin/products", resource: "products", icon: icons.product },
      { name: "상품 등록", path: "/admin/product-upload", resource: "products", icon: icons.upload },
    ],
  },
  {
    label: "운영",
    resource: "",
    items: [
      { name: "입점 신청 관리", path: "/admin/applications", resource: "applications", icon: icons.clipboard },
      { name: "국제 물류 관리", path: "/admin/logistics/vn", resource: "international_logistics", icon: icons.logistics },
      { name: "정산 관리", path: "/admin/settlements/kr", resource: "settlements", icon: icons.settlement },
      { name: "쿠폰 관리", path: "/admin/coupons", resource: "coupons", icon: icons.coupon },
    ],
  },
  {
    label: "앱 · 계정",
    resource: "",
    items: [
      { name: "앱 관리", path: "/admin/apps", resource: "apps", icon: icons.app },
      { name: "앱 사용 직접 관리", path: "/admin/app-management", resource: "app_management", icon: icons.appManage },
      { name: "계정 관리", path: "/admin/accounts", resource: "accounts", icon: icons.accounts },
      { name: "뷰티 마켓 관리", path: "/admin/beauty-markets", resource: "markets", icon: icons.beauty },
      { name: "셀러-마켓 관리", path: "/admin/sellers-markets", resource: "sellers_markets", icon: icons.sellerMarket },
    ],
  },
];

const hkGroup: MenuGroup = {
  label: "香港",
  resource: "hong_kong",
  items: [
    { name: "管理員頁面", path: "/admin/hk", resource: "hong_kong", icon: icons.hk },
    { name: "訂單管理", path: "/admin/hk/orders", resource: "hong_kong", icon: icons.orders },
    { name: "賣家管理", path: "/admin/hk/sellers", resource: "hong_kong", icon: icons.building },
  ],
};

const settingsGroup: MenuGroup = {
  label: "설정",
  resource: "",
  items: [
    { name: "어드민 계정 관리", path: "/admin/settings/admins", resource: "admin_management", icon: icons.admin },
    { name: "역할 관리", path: "/admin/settings/roles", resource: "role_management", icon: icons.shield },
  ],
};

// ── 그룹 항목인지 판별 ──
function isGroup(item: MenuItem | MenuGroup): item is MenuGroup {
  return "items" in item;
}

// ── 링크 항목 렌더 ──
function NavLink({ item, pathname }: { item: MenuItem; pathname: string }) {
  const isActive =
    pathname === item.path || (item.path !== "/admin" && pathname.startsWith(item.path));

  return (
    <Link
      href={item.path}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all text-sm ${
        isActive
          ? "bg-white text-dark shadow-lg font-semibold"
          : "text-gray-300 hover:bg-primary-800 hover:text-white"
      }`}
    >
      {item.icon}
      <span>{item.name}</span>
    </Link>
  );
}

// ── 접힘/펼침 그룹 렌더 ──
function NavGroup({
  group,
  pathname,
  hasPermission,
}: {
  group: MenuGroup;
  pathname: string;
  hasPermission: (r: string) => boolean;
}) {
  const visibleItems = group.resource
    ? (hasPermission(group.resource) ? group.items : [])
    : group.items.filter((item) => hasPermission(item.resource));

  const hasActiveChild = visibleItems.some(
    (item) => pathname === item.path || (item.path !== "/admin" && pathname.startsWith(item.path))
  );

  const [open, setOpen] = useState(hasActiveChild);

  if (visibleItems.length === 0) return null;

  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider hover:text-gray-300 transition-colors"
      >
        {group.label}
        <span className={`transition-transform ${open ? "" : "-rotate-90"}`}>{icons.chevron}</span>
      </button>
      {open && (
        <ul className="space-y-0.5 mt-0.5">
          {visibleItems.map((item) => (
            <li key={item.path}>
              <NavLink item={item} pathname={pathname} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── 사이드바 본체 ─────────────────────────────────────────────────
export default function Sidebar() {
  const pathname = usePathname();
  const { hasPermission } = useAuth();

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 bg-dark text-white flex flex-col shadow-xl z-20">
      {/* 로고 */}
      <div className="p-6 border-b border-primary-800">
        <Link href="/admin" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
          <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center">
            <span className="text-dark text-xl font-bold">T</span>
          </div>
          <div>
            <h1 className="text-xl font-bold">TEENZ</h1>
            <p className="text-xs text-gray-400">Admin Panel</p>
          </div>
        </Link>
      </div>

      {/* 네비게이션 메뉴 */}
      <nav className="flex-1 p-3 overflow-y-auto space-y-1">
        {menuGroups.map((entry, i) =>
          isGroup(entry) ? (
            <NavGroup key={i} group={entry} pathname={pathname} hasPermission={hasPermission} />
          ) : hasPermission(entry.resource) ? (
            <NavLink key={entry.path} item={entry} pathname={pathname} />
          ) : null
        )}

        {/* 홍콩 */}
        <NavGroup group={hkGroup} pathname={pathname} hasPermission={hasPermission} />

        {/* 구분선 + 설정 */}
        <div className="!mt-3 pt-3 border-t border-primary-800">
          <NavGroup group={settingsGroup} pathname={pathname} hasPermission={hasPermission} />
        </div>
      </nav>

      {/* 푸터 */}
      <div className="p-4 border-t border-primary-800">
        <p className="text-xs text-gray-500 text-center">
          &copy; 2025 TEENZ Corp.
        </p>
      </div>
    </aside>
  );
}
