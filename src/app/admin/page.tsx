"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  getDashboardStats,
  getRecentApplications,
  getComprehensiveStats,
} from "@/app/admin/applications/queries";

interface Stats {
  pending: number;
  todayApplications: number;
  avgProcessingDays: number;
  approved: number;
  rejected: number;
  total: number;
}

interface ComprehensiveStats {
  sellers: {
    total: number;
    active: number;
    pending: number;
    verified: number;
    kr: number;
    vn: number;
  };
  markets: {
    total: number;
    active: number;
    verified: number;
    pending: number;
    kr: number;
    vn: number;
  };
  buyers: {
    total: number;
    active: number;
    kr: number;
    vn: number;
  };
}

interface RecentApplication {
  id: string;
  seller_realname: string;
  seller_email: string;
  country: "KR" | "VN" | "US" | "JP" | "CN";
  created_at: string;
  status: "pending" | "approved" | "rejected";
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats>({
    pending: 0,
    todayApplications: 0,
    avgProcessingDays: 0,
    approved: 0,
    rejected: 0,
    total: 0,
  });
  const [comprehensiveStats, setComprehensiveStats] = useState<ComprehensiveStats>({
    sellers: { total: 0, active: 0, pending: 0, verified: 0, kr: 0, vn: 0 },
    markets: { total: 0, active: 0, verified: 0, pending: 0, kr: 0, vn: 0 },
    buyers: { total: 0, active: 0, kr: 0, vn: 0 },
  });
  const [recentApplications, setRecentApplications] = useState<RecentApplication[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        // Service Role로 통계 데이터 가져오기
        const [statsData, compStats, recentData] = await Promise.all([
          getDashboardStats(),
          getComprehensiveStats(),
          getRecentApplications(5),
        ]);
        setStats(statsData);
        setComprehensiveStats(compStats);
        setRecentApplications(recentData);
      } catch (error) {
        console.error("대시보드 데이터 로딩 오류:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchDashboardData();

    // 주기적으로 데이터 새로고침 (5분마다로 변경)
    const interval = setInterval(() => {
      // 페이지가 활성 상태일 때만 새로고침
      if (!document.hidden) {
        fetchDashboardData();
      }
    }, 5 * 60 * 1000); // 5분

    // 페이지 포커스 시 데이터 새로고침
    const handleFocus = () => {
      fetchDashboardData();
    };

    // 페이지 가시성 변경 시 처리
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchDashboardData();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // 클린업
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-dark border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">로딩 중...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* 페이지 헤더 */}
      <div>
        <h1 className="text-3xl font-bold text-dark mb-2">관리자 대시보드</h1>
        <p className="text-gray-600">TEENZ 플랫폼 종합 현황</p>
      </div>

      {/* 종합 통계 대시보드 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 셀러 통계 */}
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-lg shadow-lg p-6 text-white">
          <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
              />
            </svg>
            셀러 현황
          </h2>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm opacity-90">전체 셀러</span>
              <span className="text-2xl font-bold">{comprehensiveStats.sellers.total}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm opacity-90">활성 셀러</span>
              <span className="text-xl font-semibold text-green-300">
                {comprehensiveStats.sellers.active}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm opacity-90">미승인 셀러</span>
              <span className="text-xl font-semibold text-yellow-300">
                {comprehensiveStats.sellers.pending}
              </span>
            </div>
            <div className="border-t border-white/20 pt-3 mt-3">
              <div className="flex justify-between text-sm">
                <span>🇰🇷 한국 {comprehensiveStats.sellers.kr}</span>
                <span>🇻🇳 베트남 {comprehensiveStats.sellers.vn}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 마켓 통계 */}
        <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-lg shadow-lg p-6 text-white">
          <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
              />
            </svg>
            마켓 현황
          </h2>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm opacity-90">전체 마켓</span>
              <span className="text-2xl font-bold">{comprehensiveStats.markets.total}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm opacity-90">활성 마켓</span>
              <span className="text-xl font-semibold text-green-300">
                {comprehensiveStats.markets.active}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm opacity-90">대기중 마켓</span>
              <span className="text-xl font-semibold text-yellow-300">
                {comprehensiveStats.markets.pending}
              </span>
            </div>
            <div className="border-t border-white/20 pt-3 mt-3">
              <div className="flex justify-between text-sm">
                <span>🇰🇷 한국 {comprehensiveStats.markets.kr}</span>
                <span>🇻🇳 베트남 {comprehensiveStats.markets.vn}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 바이어 통계 */}
        <div className="bg-gradient-to-br from-purple-600 to-purple-700 rounded-lg shadow-lg p-6 text-white">
          <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
              />
            </svg>
            바이어 현황
          </h2>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm opacity-90">전체 바이어</span>
              <span className="text-2xl font-bold">{comprehensiveStats.buyers.total}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm opacity-90">활성 바이어</span>
              <span className="text-xl font-semibold text-green-300">
                {comprehensiveStats.buyers.active}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm opacity-90">비활성</span>
              <span className="text-xl font-semibold text-gray-300">
                {comprehensiveStats.buyers.total - comprehensiveStats.buyers.active}
              </span>
            </div>
            <div className="border-t border-white/20 pt-3 mt-3">
              <div className="flex justify-between text-sm">
                <span>🇰🇷 한국 {comprehensiveStats.buyers.kr}</span>
                <span>🇻🇳 베트남 {comprehensiveStats.buyers.vn}</span>
              </div>
            </div>
          </div>
        </div>
      </div>



      {/* 빠른 액션 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
        <h2 className="text-xl font-bold text-dark mb-4">빠른 액션</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/admin/applications?status=pending"
            className="flex items-center gap-4 p-4 border border-gray-200 rounded-lg hover:border-dark hover:bg-primary-50 transition-all group"
          >
            <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg
                className="w-6 h-6 text-dark"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                />
              </svg>
            </div>
            <div>
              <p className="font-semibold text-dark">대기중 신청 확인</p>
              <p className="text-sm text-gray-500">처리 대기중인 {stats.pending}건</p>
            </div>
          </Link>

          <Link
            href="/admin/applications"
            className="flex items-center gap-4 p-4 border border-gray-200 rounded-lg hover:border-dark hover:bg-primary-50 transition-all group"
          >
            <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg
                className="w-6 h-6 text-dark"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <div>
              <p className="font-semibold text-dark">전체 신청 목록</p>
              <p className="text-sm text-gray-500">모든 입점 신청 관리</p>
            </div>
          </Link>

          <Link
            href="/admin/applications?status=approved"
            className="flex items-center gap-4 p-4 border border-gray-200 rounded-lg hover:border-dark hover:bg-primary-50 transition-all group"
          >
            <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg
                className="w-6 h-6 text-dark"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div>
              <p className="font-semibold text-dark">승인된 마켓</p>
              <p className="text-sm text-gray-500">승인 완료 {stats.approved}건</p>
            </div>
          </Link>
        </div>
      </div>

      {/* 최근 활동 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100 min-w-0">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-dark">최근 신청 내역</h2>
          <Link
            href="/admin/applications"
            className="text-dark hover:underline text-sm font-medium"
          >
            전체 보기 →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-primary-50">
                <th className="text-left py-3 px-4 font-semibold text-dark">신청일</th>
                <th className="text-left py-3 px-4 font-semibold text-dark">이름</th>
                <th className="text-left py-3 px-4 font-semibold text-dark">이메일</th>
                <th className="text-left py-3 px-4 font-semibold text-dark">국가</th>
                <th className="text-left py-3 px-4 font-semibold text-dark">상태</th>
                <th className="text-left py-3 px-4 font-semibold text-dark">작업</th>
              </tr>
            </thead>
            <tbody>
              {recentApplications.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-500">
                    최근 신청 내역이 없습니다.
                  </td>
                </tr>
              ) : (
                recentApplications.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-gray-100 hover:bg-primary-50 transition-colors"
                  >
                    <td className="py-3 px-4 text-gray-600">
                      {new Date(item.created_at).toLocaleDateString("ko-KR")}
                    </td>
                    <td className="py-3 px-4 font-medium text-dark">{item.seller_realname}</td>
                    <td className="py-3 px-4 text-gray-600">{item.seller_email}</td>
                    <td className="py-3 px-4">
                      <span className="text-xl">{item.country === "KR" ? "🇰🇷" : "🇻🇳"}</span>
                      <span className="ml-2 text-sm text-gray-600">
                        {item.country === "KR" ? "한국" : "베트남"}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-3 py-1 text-xs rounded-full font-medium border ${
                          item.status === "pending"
                            ? "bg-yellow-50 text-yellow-700 border-yellow-200"
                            : item.status === "approved"
                              ? "bg-green-50 text-green-700 border-green-200"
                              : "bg-red-50 text-red-700 border-red-200"
                        }`}
                      >
                        {item.status === "pending"
                          ? "대기중"
                          : item.status === "approved"
                            ? "승인됨"
                            : "반려됨"}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <Link
                        href={`/admin/applications/${item.id}`}
                        className="text-dark hover:underline font-medium"
                      >
                        상세보기 →
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
