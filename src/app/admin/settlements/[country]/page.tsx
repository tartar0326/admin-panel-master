"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { fetchJson } from "@/lib/fetch";
import { getCountryDisplay, getCountryFlag, getCountryLabel } from "@/lib/utils";

export default function SettlementsByCountryPage() {
  const params = useParams();
  const router = useRouter();
  const country = (params.country as string)?.toUpperCase() as "KR" | "VN";

  const [markets, setMarkets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [verificationFilter, setVerificationFilter] = useState<
    "all" | "verified" | "pending" | "rejected"
  >("all");

  useEffect(() => {
    if (country !== "KR" && country !== "VN") {
      router.push("/admin/settlements/kr");
      return;
    }
    fetchSettlements();
  }, [country]);

  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const fetchSettlements = async (isRetry = false) => {
    setLoading(true);
    setError(null);
    
    try {
      const data = await fetchJson<any[]>(`/api/settlements/${country.toLowerCase()}`);
      
      // 데이터 검증
      if (!Array.isArray(data)) {
        throw new Error('서버에서 올바르지 않은 데이터 형식을 반환했습니다.');
      }
      
      setMarkets(data);
      setRetryCount(0); // 성공 시 재시도 카운트 리셋
      
      // 성공 로그
      console.log(`[SUCCESS] 정산 정보 조회 성공 - 국가: ${country}, 마켓 수: ${data.length}, 시각: ${new Date().toISOString()}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.';
      
      // 에러 로깅 강화
      console.error(`[ERROR] 정산 정보 조회 실패 - 국가: ${country}, 재시도: ${isRetry}, 시각: ${new Date().toISOString()}:`, {
        message: errorMessage,
        retryCount,
      });
      
      // 사용자 친화적인 에러 메시지 설정
      if (errorMessage.includes('권한')) {
        setError('정산 정보 조회 권한이 없습니다. 관리자에게 문의하세요.');
      } else if (errorMessage.includes('네트워크') || errorMessage.includes('fetch')) {
        setError('네트워크 연결을 확인하고 다시 시도해주세요.');
      } else if (errorMessage.includes('데이터베이스')) {
        setError('서버에 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      } else {
        setError(`정산 정보를 불러올 수 없습니다: ${errorMessage}`);
      }
      
      setMarkets([]);
    } finally {
      setLoading(false);
    }
  };

  // 재시도 함수
  const handleRetry = () => {
    if (retryCount < 3) {
      setRetryCount(prev => prev + 1);
      fetchSettlements(true);
    }
  };

  // 필터링된 마켓
  const filteredMarkets = useMemo(() => {
    let filtered = [...markets];

    if (searchTerm) {
      filtered = filtered.filter((market) => {
        const searchLower = searchTerm.toLowerCase();
        return (
          market.descriptions?.ko?.toLowerCase().includes(searchLower) ||
          market.tag.toLowerCase().includes(searchLower)
        );
      });
    }

    if (verificationFilter !== "all") {
      filtered = filtered.filter((market) => {
        const accounts = market.market_bank_accounts || [];
        if (accounts.length === 0) return verificationFilter === "pending";
        return accounts.some((acc: any) => acc.verification_status === verificationFilter);
      });
    }

    return filtered;
  }, [markets, searchTerm, verificationFilter]);

  // 통계 계산
  const stats = useMemo(() => {
    const total = markets.length;
    const withSettlement = markets.filter(
      (m) => m.market_settlements && m.market_settlements.length > 0
    ).length;
    const withBankAccount = markets.filter(
      (m) => m.market_bank_accounts && m.market_bank_accounts.length > 0
    ).length;
    const verifiedAccounts = markets.filter((m) =>
      m.market_bank_accounts?.some((acc: any) => acc.verification_status === "verified")
    ).length;

    return { total, withSettlement, withBankAccount, verifiedAccounts };
  }, [markets]);

  const countryName = getCountryLabel(country);
  const countryFlag = getCountryFlag(country);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">정산 정보를 불러오는 중...</p>
          {retryCount > 0 && (
            <p className="text-sm text-gray-500 mt-2">재시도 중... ({retryCount}/3)</p>
          )}
        </div>
      </div>
    );
  }

  // 에러 상태 표시
  if (error) {
    return (
      <div className="space-y-6 min-w-0 max-w-full">
        {/* 헤더 */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-dark flex items-center gap-2">
              {countryFlag} {countryName} 정산 관리
            </h1>
            <p className="text-sm text-gray-500 mt-1">{countryName} 마켓의 정산 정보를 관리합니다</p>
          </div>
        </div>

        {/* 에러 메시지 */}
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <div className="flex items-center mb-4">
            <svg className="w-6 h-6 text-red-600 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h3 className="text-lg font-semibold text-red-800">오류가 발생했습니다</h3>
          </div>
          <p className="text-red-700 mb-4">{error}</p>
          <div className="flex gap-3">
            <button
              onClick={handleRetry}
              disabled={retryCount >= 3}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {retryCount >= 3 ? '재시도 한도 초과' : '다시 시도'}
            </button>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
            >
              페이지 새로고침
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-dark flex items-center gap-2">
            {countryFlag} {countryName} 정산 관리
          </h1>
          <p className="text-sm text-gray-500 mt-1">{countryName} 마켓의 정산 정보를 관리합니다</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={country === "KR" ? "/admin/settlements/vn" : "/admin/settlements/kr"}
            className="px-4 py-2 bg-gray-600 text-white text-sm rounded-lg hover:bg-gray-700 transition-colors"
          >
            {country === "KR" ? getCountryDisplay("VN") : getCountryDisplay("KR")} 보기
          </Link>
        </div>
      </div>

      {/* 통계 카드 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">전체 마켓</p>
              <p className="text-2xl font-bold text-dark mt-1">{stats.total}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <svg
                className="w-6 h-6 text-blue-600"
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
              <p className="text-sm text-gray-600">정산 정보 등록</p>
              <p className="text-2xl font-bold text-dark mt-1">{stats.withSettlement}</p>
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
              <p className="text-sm text-gray-600">계좌 정보 등록</p>
              <p className="text-2xl font-bold text-dark mt-1">{stats.withBankAccount}</p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
              <svg
                className="w-6 h-6 text-purple-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">계좌 인증 완료</p>
              <p className="text-2xl font-bold text-dark mt-1">{stats.verifiedAccounts}</p>
            </div>
            <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
              <svg
                className="w-6 h-6 text-yellow-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* 검색 및 필터 */}
      <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <div className="relative">
              <input
                type="text"
                placeholder="마켓명, 태그로 검색..."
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

          <div>
            <select
              value={verificationFilter}
              onChange={(e) => setVerificationFilter(e.target.value as any)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="all">전체 인증 상태</option>
              <option value="verified">✅ 인증 완료</option>
              <option value="pending">⏳ 대기중</option>
              <option value="rejected">❌ 거부됨</option>
            </select>
          </div>
        </div>
      </div>

      {/* 마켓 목록 */}
      <div className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
          <h2 className="text-lg font-semibold text-dark">마켓 목록</h2>
          <p className="text-sm text-gray-500 mt-1">{filteredMarkets.length}개 마켓</p>
        </div>

        {filteredMarkets.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <svg
              className="w-16 h-16 text-gray-400 mx-auto mb-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
              />
            </svg>
            <p className="font-medium">마켓이 없습니다</p>
            <p className="text-sm mt-1">검색 조건을 변경해보세요</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {filteredMarkets.map((market) => {
              const settlement = Array.isArray(market.market_settlements)
                ? market.market_settlements[0]
                : market.market_settlements;
              const accounts = market.market_bank_accounts || [];
              const primaryAccount = accounts.find((acc: any) => acc.is_primary) || accounts[0];
              const hasSettlement = !!settlement;
              const hasBankAccount = accounts.length > 0;

              return (
                <div key={market.id} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-bold text-dark">
                          {market.descriptions?.ko || market.tag}
                        </h3>
                        <span className="text-sm text-gray-500">({market.tag})</span>
                        {hasSettlement && (
                          <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full">
                            정산 정보 ✓
                          </span>
                        )}
                        {hasBankAccount && (
                          <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
                            계좌 {accounts.length}개
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-3">
                        {/* 정산 정보 */}
                        <div className="p-3 bg-gray-50 rounded-lg">
                          <p className="text-xs text-gray-600 mb-1">정산 정보</p>
                          {hasSettlement ? (
                            <div className="text-sm">
                              <p className="font-medium text-dark">
                                {settlement.settlement_cycle || "-"} / {settlement.settlement_day}일
                              </p>
                              <p className="text-xs text-gray-500 mt-1">
                                {settlement.payment_terms || "정보 없음"}
                              </p>
                            </div>
                          ) : (
                            <p className="text-sm text-gray-500">등록되지 않음</p>
                          )}
                        </div>

                        {/* 은행 계좌 */}
                        <div className="p-3 bg-gray-50 rounded-lg">
                          <p className="text-xs text-gray-600 mb-1">주 계좌</p>
                          {primaryAccount ? (
                            <div className="text-sm">
                              <p className="font-medium text-dark">
                                {primaryAccount.bank_name} {primaryAccount.account_number}
                              </p>
                              <p className="text-xs text-gray-500 mt-1">
                                {primaryAccount.account_holder_name}
                              </p>
                              <div className="mt-1">
                                {primaryAccount.verification_status === "verified" && (
                                  <span className="text-xs text-green-600">✅ 인증 완료</span>
                                )}
                                {primaryAccount.verification_status === "pending" && (
                                  <span className="text-xs text-yellow-600">⏳ 대기중</span>
                                )}
                                {primaryAccount.verification_status === "rejected" && (
                                  <span className="text-xs text-red-600">❌ 거부됨</span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <p className="text-sm text-gray-500">등록되지 않음</p>
                          )}
                        </div>

                        {/* 기타 정보 */}
                        <div className="p-3 bg-gray-50 rounded-lg">
                          <p className="text-xs text-gray-600 mb-1">등록일</p>
                          <p className="text-sm font-medium text-dark">
                            {new Date(market.created_at).toLocaleDateString("ko-KR")}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            계좌 {accounts.length}개 등록
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="ml-4">
                      <Link
                        href={`/admin/markets/${market.id}`}
                        className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-700 transition-colors text-sm font-medium"
                      >
                        상세보기
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
