"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useResourcePermissions } from "@/lib/auth";
import { fetchJson } from "@/lib/fetch";
import { COUNTRY_OPTIONS, getCountryDisplay } from "@/lib/utils";
import { toggleMarketStatus, deleteMarket } from "./actions";

export default function MarketsPage() {
  const router = useRouter();
  const { canUpdate, canDelete } = useResourcePermissions("markets");
  const [markets, setMarkets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // 필터 및 검색 상태
  const [searchTerm, setSearchTerm] = useState("");
  const [countryFilter, setCountryFilter] = useState<"all" | "KR" | "VN">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [sortBy, setSortBy] = useState<"name" | "created" | "status">("created");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const fetchMarkets = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchJson<any[]>("/api/markets");
      setMarkets(data);
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("마켓 목록 조회 실패:", error);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMarkets();
  }, [fetchMarkets]);

  // 통계 계산
  const stats = useMemo(() => {
    return {
      total: markets.length,
      active: markets.filter((m) => m.is_active).length,
      inactive: markets.filter((m) => !m.is_active).length,
      kr: markets.filter((m) => m.country === "KR").length,
      vn: markets.filter((m) => m.country === "VN").length,
    };
  }, [markets]);

  // 필터링 및 검색
  const filteredMarkets = useMemo(() => {
    let filtered = [...markets];

    // 검색
    if (searchTerm) {
      filtered = filtered.filter((market) => {
        const searchLower = searchTerm.toLowerCase();
        const businessInfo = Array.isArray(market.market_business_info)
          ? market.market_business_info[0]
          : market.market_business_info;
        return (
          market.descriptions?.ko?.toLowerCase().includes(searchLower) ||
          market.tag.toLowerCase().includes(searchLower) ||
          businessInfo?.business_name?.toLowerCase().includes(searchLower)
        );
      });
    }

    // 국가 필터
    if (countryFilter !== "all") {
      filtered = filtered.filter((m) => m.country === countryFilter);
    }

    // 상태 필터
    if (statusFilter === "active") {
      filtered = filtered.filter((m) => m.is_active);
    } else if (statusFilter === "inactive") {
      filtered = filtered.filter((m) => !m.is_active);
    }

    // 정렬
    filtered.sort((a, b) => {
      let compareValue = 0;

      if (sortBy === "name") {
        const aName = a.descriptions?.ko || a.tag;
        const bName = b.descriptions?.ko || b.tag;
        compareValue = aName.localeCompare(bName);
      } else if (sortBy === "created") {
        compareValue = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      } else if (sortBy === "status") {
        compareValue = (a.is_active ? 1 : 0) - (b.is_active ? 1 : 0);
      }

      return sortOrder === "asc" ? compareValue : -compareValue;
    });

    return filtered;
  }, [markets, searchTerm, countryFilter, statusFilter, sortBy, sortOrder]);

  const handleToggleStatus = async (marketId: string, currentStatus: boolean) => {
    if (!confirm(`마켓을 ${currentStatus ? "비활성화" : "활성화"}하시겠습니까?`)) {
      return;
    }

    const result = await toggleMarketStatus(marketId, !currentStatus);

    if (result.success) {
      alert(result.message);
      await fetchMarkets();
    } else {
      alert(result.message);
    }
  };

  const handleDeleteMarket = async (marketId: string, marketName: string) => {
    if (
      !confirm(
        `정말로 "${marketName}" 마켓을 삭제하시겠습니까?\n\n⚠️ 이 작업은 되돌릴 수 없으며, 관련된 모든 데이터가 삭제됩니다:\n- 사업자 정보\n- 문의 정보\n- 정산 정보\n- 은행 계좌\n- 셀러 연결`
      )
    ) {
      return;
    }

    if (!confirm(`한 번 더 확인합니다. "${marketName}" 마켓을 완전히 삭제하시겠습니까?`)) {
      return;
    }

    const result = await deleteMarket(marketId);

    if (result.success) {
      alert(result.message);
      await fetchMarkets();
    } else {
      alert(result.message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-dark">마켓 관리</h1>
          <p className="text-sm text-gray-500 mt-1">승인 완료된 마켓을 관리합니다</p>
        </div>
        <Link
          href="/admin/markets/active"
          className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          활성화된 마켓 보기
        </Link>
      </div>

      {/* 통계 카드 */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">전체 마켓</p>
              <p className="text-2xl font-bold text-dark mt-1">{stats.total}</p>
            </div>
            <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
              <svg
                className="w-6 h-6 text-primary"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
                />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">운영중</p>
              <p className="text-2xl font-bold text-green-600 mt-1">{stats.active}</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
              <svg
                className="w-6 h-6 text-green-600"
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
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">중지됨</p>
              <p className="text-2xl font-bold text-gray-600 mt-1">{stats.inactive}</p>
            </div>
            <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
              <svg
                className="w-6 h-6 text-gray-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">한국 마켓</p>
              <p className="text-2xl font-bold text-blue-600 mt-1">{stats.kr}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-2xl">
              🇰🇷
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">베트남 마켓</p>
              <p className="text-2xl font-bold text-purple-600 mt-1">{stats.vn}</p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center text-2xl">
              🇻🇳
            </div>
          </div>
        </div>
      </div>

      {/* 검색 및 필터 */}
      <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* 검색 */}
          <div className="md:col-span-2">
            <div className="relative">
              <input
                type="text"
                placeholder="마켓명, 태그, 사업자명으로 검색..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              />
              <svg
                className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
          </div>

          {/* 국가 필터 */}
          <div>
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value as any)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="all">전체 국가</option>
              {COUNTRY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* 상태 필터 */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="all">전체 상태</option>
              <option value="active">운영중</option>
              <option value="inactive">중지됨</option>
            </select>
          </div>
        </div>

        {/* 정렬 옵션 */}
        <div className="flex items-center gap-4 mt-4 pt-4 border-t border-gray-200">
          <span className="text-sm text-gray-600 font-medium">정렬:</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSortBy("created")}
              className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                sortBy === "created"
                  ? "bg-primary text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              등록일
            </button>
            <button
              onClick={() => setSortBy("name")}
              className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                sortBy === "name"
                  ? "bg-primary text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              이름
            </button>
            <button
              onClick={() => setSortBy("status")}
              className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                sortBy === "status"
                  ? "bg-primary text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              상태
            </button>
            <button
              onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
              className="p-1.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <svg
                className={`w-5 h-5 transition-transform ${sortOrder === "desc" ? "rotate-180" : ""}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 15l7-7 7 7"
                />
              </svg>
            </button>
          </div>
          <div className="ml-auto text-sm text-gray-600">
            {filteredMarkets.length}개 마켓 표시 중
          </div>
        </div>
      </div>

      {/* 마켓 테이블 */}
      {filteredMarkets.length === 0 ? (
        <div className="bg-white rounded-lg shadow-md p-12 text-center border border-gray-100">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
              />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">승인된 마켓이 없습니다</h3>
          <p className="text-sm text-gray-500">입점 신청을 승인하면 이곳에 마켓이 표시됩니다</p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden min-w-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    마켓명
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    사업자명
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    국가
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    문의 연락처
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    정산 계좌
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    입점 신청서
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    상태
                  </th>
                  <th className="px-6 py-4 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    관리
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredMarkets.map((market: any) => {
                  const businessInfo = Array.isArray(market.market_business_info)
                    ? market.market_business_info[0]
                    : market.market_business_info;
                  const inquiryInfo = Array.isArray(market.market_inquiry_info)
                    ? market.market_inquiry_info[0]
                    : market.market_inquiry_info;
                  const settlementInfo = Array.isArray(market.market_settlements)
                    ? market.market_settlements[0]
                    : market.market_settlements;

                  return (
                    <tr key={market.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="font-semibold text-dark">
                            {market.descriptions?.ko || market.tag}
                          </div>
                          <div className="text-sm text-gray-500">{market.tag}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-dark">
                          {businessInfo?.business_name || "-"}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm text-dark">
                          {getCountryDisplay(market.country)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {inquiryInfo ? (
                          <div className="text-sm space-y-1">
                            <div className="text-dark truncate max-w-xs">{inquiryInfo.email}</div>
                            <div className="text-gray-500">{inquiryInfo.phone}</div>
                          </div>
                        ) : (
                          <span className="text-sm text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {settlementInfo ? (
                          <div className="text-sm">
                            <div className="text-dark font-medium">
                              {settlementInfo.account_holder}
                            </div>
                            <div className="text-gray-500 flex items-center gap-2 mt-1">
                              <span>{settlementInfo.account_number}</span>
                              <span
                                className={`px-2 py-0.5 text-xs rounded-full ${
                                  settlementInfo.verification_status === "verified"
                                    ? "bg-green-100 text-green-700"
                                    : "bg-yellow-100 text-yellow-700"
                                }`}
                              >
                                {settlementInfo.verification_status === "verified"
                                  ? "검증완료"
                                  : "검증대기"}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-sm text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {market.application_data ? (
                          <Link
                            href={`/admin/markets/${market.id}/application`}
                            className="px-3 py-1.5 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 transition-colors inline-flex items-center gap-1"
                            title="입점 신청서 보기"
                          >
                            <svg
                              className="w-4 h-4"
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
                            신청서 보기
                          </Link>
                        ) : (
                          <span className="text-sm text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {market.is_active ? (
                            <span className="px-3 py-1 bg-green-100 text-green-700 text-xs rounded-full font-medium inline-flex items-center gap-1">
                              <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                              운영중
                            </span>
                          ) : (
                            <span className="px-3 py-1 bg-gray-100 text-gray-700 text-xs rounded-full font-medium">
                              중지됨
                            </span>
                          )}
                          {canUpdate && (
                            <button
                              onClick={() => handleToggleStatus(market.id, market.is_active)}
                              className="p-1 hover:bg-gray-100 rounded transition-colors"
                              title={market.is_active ? "비활성화" : "활성화"}
                            >
                              <svg
                                className="w-4 h-4 text-gray-500"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
                                />
                              </svg>
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="flex items-center justify-center gap-2">
                          <Link
                            href={`/admin/markets/${market.id}`}
                            className="px-3 py-1.5 bg-gray-600 text-white text-sm rounded-lg hover:bg-gray-700 transition-colors"
                            title="상세 보기"
                          >
                            상세
                          </Link>
                          {canUpdate && (
                            <Link
                              href={`/admin/markets/${market.id}/edit`}
                              className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
                              title="정보 수정"
                            >
                              수정
                            </Link>
                          )}
                          {canDelete && (
                            <button
                              onClick={() =>
                                handleDeleteMarket(market.id, market.descriptions?.ko || market.tag)
                              }
                              className="px-3 py-1.5 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 transition-colors"
                              title="마켓 삭제"
                            >
                              삭제
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
