"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useResourcePermissions } from "@/lib/auth";
import { fetchJson } from "@/lib/fetch";
import { getCountryDisplay } from "@/lib/utils";

export default function ActiveMarketsPage() {
  const router = useRouter();
  const { canUpdate } = useResourcePermissions("markets");
  const [markets, setMarkets] = useState<any[]>([]);
  const [products, setProducts] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState(true);
  const [expandedMarket, setExpandedMarket] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [countryFilter, setCountryFilter] = useState<"all" | "KR" | "VN">("all");

  const fetchActiveMarkets = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchJson<any[]>("/api/markets");
      const activeMarkets = data.filter((market: any) => market.is_active);

      const marketsWithFiles = await Promise.all(
        activeMarkets.map(async (market: any) => {
          try {
            const marketDetail = await fetchJson<{ application_files?: unknown }>(
              `/api/markets/${market.id}`
            );
            if (marketDetail?.application_files) {
              market.application_files = marketDetail.application_files;
            }
          } catch (error) {
            if (process.env.NODE_ENV === "development") {
              console.error(`마켓 ${market.id}의 파일 정보 조회 실패:`, error);
            }
          }
          return market;
        })
      );

      setMarkets(marketsWithFiles);

      const productsMap: Record<string, any[]> = {};
      await Promise.all(
        marketsWithFiles.map(async (market: any) => {
          try {
            const productsData = await fetchJson<any[]>(`/api/products?market_id=${market.id}`);
            productsMap[market.id] = productsData || [];
          } catch (error) {
            if (process.env.NODE_ENV === "development") {
              console.error(`마켓 ${market.id}의 상품 조회 실패:`, error);
            }
            productsMap[market.id] = [];
          }
        })
      );
      setProducts(productsMap);
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("활성화된 마켓 목록 조회 실패:", error);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActiveMarkets();
  }, [fetchActiveMarkets]);

  // 필터링
  const filteredMarkets = useMemo(() => {
    let filtered = [...markets];

    // 검색
    if (searchTerm) {
      filtered = filtered.filter((market) => {
        const searchLower = searchTerm.toLowerCase();
        return (
          market.descriptions?.ko?.toLowerCase().includes(searchLower) ||
          market.tag.toLowerCase().includes(searchLower)
        );
      });
    }

    // 국가 필터
    if (countryFilter !== "all") {
      filtered = filtered.filter((m) => m.country === countryFilter);
    }

    return filtered;
  }, [markets, searchTerm, countryFilter]);

  const toggleMarket = (marketId: string) => {
    setExpandedMarket(expandedMarket === marketId ? null : marketId);
  };

  const formatPrice = (price: number, currency?: string) => {
    if (!price) return "-";
    const formatted = new Intl.NumberFormat("ko-KR").format(price);
    return currency ? `${formatted} ${currency}` : formatted;
  };

  const getStatusBadge = (product: any) => {
    const status = product.status || (product.is_active ? "active" : "inactive");
    const stock = product.stock;

    if (status === "sold_out" || stock === 0) {
      return (
        <span className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full font-medium">
          품절
        </span>
      );
    }

    if (status === "active" || product.is_active) {
      return (
        <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full font-medium">
          판매중
        </span>
      );
    }

    return (
      <span className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full font-medium">
        비활성
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-dark">활성화된 마켓 관리</h1>
          <p className="text-sm text-gray-500 mt-1">
            운영 중인 마켓의 정보, 상품, 배너를 확인하고 관리합니다
          </p>
        </div>
        <Link
          href="/admin/markets"
          className="px-4 py-2 bg-gray-600 text-white text-sm rounded-lg hover:bg-gray-700 transition-colors"
        >
          전체 마켓 보기
        </Link>
      </div>

      {/* 통계 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">활성화된 마켓</p>
              <p className="text-2xl font-bold text-green-600 mt-1">{markets.length}</p>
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
              <p className="text-sm text-gray-600">전체 상품</p>
              <p className="text-2xl font-bold text-primary mt-1">
                {Object.values(products).reduce((sum, prods) => sum + prods.length, 0)}
              </p>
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
                  d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">한국 마켓</p>
              <p className="text-2xl font-bold text-blue-600 mt-1">
                {markets.filter((m) => m.country === "KR").length}
              </p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-2xl">
              🇰🇷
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
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value as any)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="all">전체 국가</option>
              <option value="KR">🇰🇷 한국</option>
              <option value="VN">🇻🇳 베트남</option>
            </select>
          </div>
        </div>
      </div>

      {/* 마켓 목록 */}
      <div className="space-y-4">
        {filteredMarkets.length === 0 ? (
          <div className="bg-white rounded-lg shadow-md border border-gray-100 text-center py-12">
            <svg
              className="mx-auto h-12 w-12 text-gray-400"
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
            <p className="mt-4 text-gray-500">활성화된 마켓이 없습니다.</p>
          </div>
        ) : (
          filteredMarkets.map((market) => {
            const isExpanded = expandedMarket === market.id;
            const marketProducts = products[market.id] || [];
            const banners = market.banner || {};
            const bannerImages = Array.isArray(banners) ? banners : banners.images || [];
            const hasBanners = bannerImages.length > 0 || banners.url || banners.image_url;

            return (
              <div
                key={market.id}
                className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden transition-all"
              >
                {/* 마켓 헤더 */}
                <div
                  className="px-6 py-4 cursor-pointer hover:bg-gray-50 transition-colors"
                  onClick={() => toggleMarket(market.id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4 flex-1">
                      {/* 마켓 로고 */}
                      {(() => {
                        let files = market.application_files;
                        if (typeof files === "string") {
                          try {
                            files = JSON.parse(files);
                          } catch {
                            files = null;
                          }
                        }
                        const logo = Array.isArray(files)
                          ? files.find((file: any) => file.type === "logo")
                          : null;

                        return logo ? (
                          <img
                            src={logo.url}
                            alt={market.descriptions?.ko || market.tag}
                            className="w-16 h-16 object-cover rounded-lg border-2 border-gray-200"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.style.display = "none";
                            }}
                          />
                        ) : (
                          <div className="w-16 h-16 bg-primary rounded-lg flex items-center justify-center text-white text-xl font-bold">
                            {(market.descriptions?.ko || market.tag).charAt(0)}
                          </div>
                        );
                      })()}

                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-1">
                          <h3 className="text-lg font-bold text-dark">
                            {market.descriptions?.ko || market.tag}
                          </h3>
                          <span
                            className={`px-2 py-1 text-xs rounded-full ${
                              market.country === "KR"
                                ? "bg-blue-100 text-blue-700"
                                : "bg-purple-100 text-purple-700"
                            }`}
                          >
                            {getCountryDisplay(market.country)}
                          </span>
                          <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full font-medium">
                            ✅ 운영중
                          </span>
                        </div>
                        <p className="text-sm text-gray-600">
                          태그: {market.tag} • 상품 {marketProducts.length}개
                          {hasBanners && " • 배너 있음"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/admin/markets/${market.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        상세보기
                      </Link>
                      <svg
                        className={`w-6 h-6 text-gray-400 transition-transform ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    </div>
                  </div>
                </div>

                {/* 확장된 내용 */}
                {isExpanded && (
                  <div className="border-t border-gray-200 bg-gray-50">
                    <div className="p-6 space-y-6">
                      {/* 마켓 기본 정보 */}
                      <div>
                        <h4 className="text-md font-bold text-dark mb-3 flex items-center gap-2">
                          <span className="text-xl">📋</span>
                          마켓 정보
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div>
                            <p className="text-xs text-gray-600 mb-1">마켓 태그</p>
                            <p className="text-sm font-medium text-dark">{market.tag}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-600 mb-1">등록일</p>
                            <p className="text-sm font-medium text-dark">
                              {new Date(market.created_at).toLocaleDateString("ko-KR")}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-600 mb-1">상태</p>
                            <p className="text-sm font-medium text-dark">{market.status}</p>
                          </div>
                          {market.descriptions?.en && (
                            <div className="md:col-span-3">
                              <p className="text-xs text-gray-600 mb-1">영문명</p>
                              <p className="text-sm font-medium text-dark">
                                {market.descriptions.en}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 배너 정보 */}
                      {hasBanners && (
                        <div>
                          <h4 className="text-md font-bold text-dark mb-3 flex items-center gap-2">
                            <span className="text-xl">🖼️</span>
                            배너
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {bannerImages.length > 0 ? (
                              bannerImages.map((banner: any, index: number) => (
                                <div
                                  key={index}
                                  className="border border-gray-200 rounded-lg overflow-hidden"
                                >
                                  <img
                                    src={
                                      typeof banner === "string"
                                        ? banner
                                        : banner.url || banner.image_url
                                    }
                                    alt={`배너 ${index + 1}`}
                                    className="w-full h-32 object-cover"
                                    onError={(e) => {
                                      const target = e.target as HTMLImageElement;
                                      target.style.display = "none";
                                    }}
                                  />
                                </div>
                              ))
                            ) : (
                              <div className="border border-gray-200 rounded-lg overflow-hidden">
                                <img
                                  src={banners.url || banners.image_url}
                                  alt="배너"
                                  className="w-full h-32 object-cover"
                                  onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.style.display = "none";
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* 상품 목록 */}
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-md font-bold text-dark flex items-center gap-2">
                            <span className="text-xl">📦</span>
                            등록된 상품 ({marketProducts.length}개)
                          </h4>
                          <Link
                            href={`/admin/products?market_id=${market.id}`}
                            className="text-sm text-primary hover:underline"
                          >
                            전체 상품 보기 →
                          </Link>
                        </div>
                        {marketProducts.length === 0 ? (
                          <div className="text-center py-8 bg-white rounded-lg border border-gray-200">
                            <p className="text-gray-500 text-sm">등록된 상품이 없습니다.</p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {marketProducts.slice(0, 6).map((product) => {
                              const images = product.images || product.image_urls || [];
                              const mainImage =
                                Array.isArray(images) && images.length > 0
                                  ? images[0]
                                  : product.image_url || product.thumbnail_url || null;

                              return (
                                <div
                                  key={product.id}
                                  className="border border-gray-200 rounded-lg overflow-hidden bg-white hover:shadow-md transition-shadow"
                                >
                                  {mainImage && (
                                    <div className="aspect-square bg-gray-100 relative">
                                      <img
                                        src={mainImage}
                                        alt={product.name || product.title}
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                          const target = e.target as HTMLImageElement;
                                          target.style.display = "none";
                                        }}
                                      />
                                    </div>
                                  )}
                                  <div className="p-3">
                                    <div className="flex items-start justify-between mb-2">
                                      <h5 className="text-sm font-medium text-dark line-clamp-2 flex-1">
                                        {product.name || product.title || "상품명 없음"}
                                      </h5>
                                      {getStatusBadge(product)}
                                    </div>
                                    <p className="text-sm font-bold text-primary mb-1">
                                      {formatPrice(product.price, product.currency)}
                                    </p>
                                    <div className="flex items-center justify-between text-xs text-gray-500">
                                      <span>
                                        재고: {product.stock !== undefined ? product.stock : "-"}
                                      </span>
                                      <Link
                                        href={`/admin/products/${product.id}`}
                                        className="text-primary hover:underline"
                                      >
                                        상세보기 →
                                      </Link>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {marketProducts.length > 6 && (
                          <div className="mt-4 text-center">
                            <Link
                              href={`/admin/products?market_id=${market.id}`}
                              className="inline-block px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
                            >
                              나머지 {marketProducts.length - 6}개 상품 보기
                            </Link>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
