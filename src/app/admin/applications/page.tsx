"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { getAllApplications } from "./queries";
import { getApplicationStatusDisplay, getCountryFlag, formatDate } from "@/lib/utils";
import type { MarketVerificationRequest } from "@/types/admin.types";

function ApplicationsListContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [applications, setApplications] = useState<MarketVerificationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: searchParams.get("status") || "all",
    country: searchParams.get("country") || "all",
    search: searchParams.get("search") || "",
  });

  // Service Role로 데이터 가져오기
  useEffect(() => {
    async function fetchApplications() {
      try {
        const data = await getAllApplications();
        setApplications(data);
      } catch (error) {
        console.error("신청 목록 로딩 오류:", error);
        alert("신청 목록을 불러오는데 실패했습니다.");
      } finally {
        setLoading(false);
      }
    }

    fetchApplications();

    // 주기적으로 데이터 새로고침 (2분마다로 변경)
    const interval = setInterval(() => {
      // 페이지가 활성 상태일 때만 새로고침
      if (!document.hidden) {
        fetchApplications();
      }
    }, 2 * 60 * 1000); // 2분

    // 페이지 포커스 시 데이터 새로고침
    const handleFocus = () => {
      fetchApplications();
    };

    // 페이지 가시성 변경 시 처리
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchApplications();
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

  // URL 파라미터 업데이트
  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.status !== "all") params.set("status", filters.status);
    if (filters.country !== "all") params.set("country", filters.country);
    if (filters.search) params.set("search", filters.search);

    const queryString = params.toString();
    const newUrl = queryString ? `?${queryString}` : "/admin/applications";
    router.push(newUrl, { scroll: false });
  }, [filters, router]);

  // 필터링된 신청서 목록
  const filteredApplications = applications.filter((app) => {
    if (filters.status !== "all" && app.status !== filters.status) return false;
    if (filters.country !== "all" && app.country !== filters.country) return false;
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      return (
        app.marketName.toLowerCase().includes(searchLower) ||
        app.marketInquiryEmail.toLowerCase().includes(searchLower)
      );
    }
    return true;
  });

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
        <h1 className="text-3xl font-bold text-gray-900 mb-2">입점 신청 목록</h1>
        <p className="text-gray-600">셀러 마켓 입점 신청서를 관리합니다.</p>
      </div>

      {/* 필터 영역 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* 상태 필터 */}
          <div>
            <label className="block text-sm font-medium text-dark mb-2">상태</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-dark focus:border-dark transition-all"
            >
              <option value="all">전체</option>
              <option value="pending">대기중</option>
              <option value="approved">승인됨</option>
              <option value="rejected">반려됨</option>
            </select>
          </div>

          {/* 국가 필터 */}
          <div>
            <label className="block text-sm font-medium text-dark mb-2">국가</label>
            <select
              value={filters.country}
              onChange={(e) => setFilters({ ...filters, country: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-dark focus:border-dark transition-all"
            >
              <option value="all">전체</option>
              <option value="KR">🇰🇷 한국</option>
              <option value="VN">🇻🇳 베트남</option>
            </select>
          </div>

          {/* 검색 */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-dark mb-2">검색</label>
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              placeholder="마켓명 또는 이메일로 검색..."
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-dark focus:border-dark transition-all"
            />
          </div>
        </div>
      </div>

      {/* 신청 목록 테이블 */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden border border-gray-100 min-w-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-primary-50">
              <tr>
                <th className="text-left py-3 px-4 font-semibold text-dark">상태</th>
                <th className="text-left py-3 px-4 font-semibold text-dark">마켓명</th>
                <th className="text-left py-3 px-4 font-semibold text-dark">이메일</th>
                <th className="text-left py-3 px-4 font-semibold text-dark">국가</th>
                <th className="text-left py-3 px-4 font-semibold text-dark">신청일</th>
                <th className="text-left py-3 px-4 font-semibold text-dark">작업</th>
              </tr>
            </thead>
            <tbody>
              {filteredApplications.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-500">
                    검색 결과가 없습니다.
                  </td>
                </tr>
              ) : (
                filteredApplications.map((app) => (
                  <tr
                    key={app.id}
                    className="border-t border-gray-200 hover:bg-primary-50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <span
                        className={`px-3 py-1 text-xs rounded-full font-medium border ${getApplicationStatusDisplay(app).badgeClass}`}
                      >
                        {getApplicationStatusDisplay(app).text}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-dark">{app.marketName}</td>
                    <td className="py-3 px-4 text-gray-600">{app.marketInquiryEmail}</td>
                    <td className="py-3 px-4">
                      <span className="text-xl">{getCountryFlag(app.country)}</span>
                      <span className="ml-2 text-gray-600">
                        {app.country === "KR" ? "한국" : "베트남"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-gray-600">{formatDate(app.createdAt)}</td>
                    <td className="py-3 px-4">
                      <Link
                        href={`/admin/applications/${app.id}`}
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

        {/* 페이지네이션 (추후 구현) */}
        <div className="border-t border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="text-sm text-gray-600">
            총 <span className="font-semibold">{filteredApplications.length}</span>개의 신청서
          </div>
          <div className="text-sm text-gray-500">페이지네이션은 추후 구현 예정</div>
        </div>
      </div>
    </div>
  );
}

export default function ApplicationsListPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-96">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-dark border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600">로딩 중...</p>
          </div>
        </div>
      }
    >
      <ApplicationsListContent />
    </Suspense>
  );
}
