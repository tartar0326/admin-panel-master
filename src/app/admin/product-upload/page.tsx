"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fetchJson } from "@/lib/fetch";

export default function ProductUploadPage() {
  const [markets, setMarkets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState<"all" | "KR" | "VN">("all");

  useEffect(() => {
    fetchJson("/api/markets")
      .then((data: any) => setMarkets(Array.isArray(data) ? data : []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return markets.filter((m) => {
      const name = (m.descriptions?.ko ?? m.tag ?? "").toLowerCase();
      const tag = (m.tag ?? "").toLowerCase();
      const matchSearch =
        !search || name.includes(search.toLowerCase()) || tag.includes(search.toLowerCase());
      const matchCountry =
        countryFilter === "all" || m.country === countryFilter;
      return matchSearch && matchCountry;
    });
  }, [markets, search, countryFilter]);

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div>
        <h1 className="text-2xl font-bold text-dark">상품등록</h1>
        <p className="text-sm text-gray-500 mt-1">
          마켓을 선택하여 상품을 등록하거나 관리합니다
        </p>
      </div>

      {/* 검색 + 필터 */}
      <div className="bg-white rounded-xl shadow-md p-4 border border-gray-100 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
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
          <input
            type="text"
            placeholder="마켓명 또는 태그 검색..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          />
        </div>
        <div className="flex gap-2">
          {(["all", "KR", "VN"] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCountryFilter(c)}
              className={`px-3 py-2 text-sm rounded-lg transition-colors ${
                countryFilter === c
                  ? c === "KR"
                    ? "bg-blue-600 text-white"
                    : c === "VN"
                      ? "bg-purple-600 text-white"
                      : "bg-primary text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {c === "all" ? "전체" : c === "KR" ? "🇰🇷 한국" : "🇻🇳 베트남"}
            </button>
          ))}
        </div>
        <span className="text-sm text-gray-500 ml-auto">
          {loading ? "불러오는 중..." : `${filtered.length}개 마켓`}
        </span>
      </div>

      {/* 마켓 목록 */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center text-gray-500">
          {search || countryFilter !== "all" ? "검색 결과가 없습니다." : "등록된 마켓이 없습니다."}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((market) => (
            <MarketCard key={market.id} market={market} />
          ))}
        </div>
      )}
    </div>
  );
}

function MarketCard({ market }: { market: any }) {
  const name = market.descriptions?.ko ?? market.tag ?? "-";
  const isKR = market.country === "KR";
  const logoUrl =
    typeof market.logo === "string"
      ? market.logo
      : market.logo?.url ?? null;

  return (
    <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden hover:shadow-lg transition-shadow">
      {/* 마켓 로고 / 배너 영역 */}
      <div className="h-28 bg-gradient-to-br from-gray-100 to-gray-50 flex items-center justify-center relative">
        {logoUrl ? (
          <img
            src={logoUrl}
            alt={name}
            className="h-20 w-full object-contain px-4"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
        ) : (
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
            <span className="text-2xl font-bold text-primary">
              {name.charAt(0).toUpperCase()}
            </span>
          </div>
        )}
        {/* 국가 배지 */}
        <span
          className={`absolute top-2 right-2 px-2 py-0.5 text-xs font-medium rounded-full ${
            isKR ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-purple-700"
          }`}
        >
          {isKR ? "🇰🇷 KR" : "🇻🇳 VN"}
        </span>
      </div>

      {/* 정보 */}
      <div className="p-4">
        <p className="font-semibold text-dark truncate" title={name}>
          {name}
        </p>
        <p className="text-xs text-gray-400 mt-0.5 truncate">@{market.tag}</p>

        {/* 활성 상태 */}
        <div className="mt-2 flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${market.is_active ? "bg-green-500" : "bg-gray-300"}`}
          />
          <span className="text-xs text-gray-500">
            {market.is_active ? "활성" : "비활성"}
          </span>
        </div>

        {/* 버튼 */}
        <div className="mt-3 flex flex-col gap-2">
          <Link
            href={`/admin/markets/${market.id}/upload`}
            className="flex items-center justify-center gap-1.5 w-full px-3 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
              />
            </svg>
            상품 업로드
          </Link>
          <Link
            href={`/admin/markets/${market.id}/products`}
            className="flex items-center justify-center gap-1.5 w-full px-3 py-2 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 10h16M4 14h16M4 18h16"
              />
            </svg>
            상품 관리
          </Link>
        </div>
      </div>
    </div>
  );
}
