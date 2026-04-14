"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useResourcePermissions } from "@/lib/auth";
import { fetchJson } from "@/lib/fetch";
import { showError, showSuccess } from "@/lib/notify";
import { formatAddress, getCountryDisplay, getCountryLabel } from "@/lib/utils";
import { deleteMarket, syncMarketData, updateSellerCountry } from "@/app/admin/markets/actions";

type TabType = "info" | "products" | "orders";

export default function MarketDetailPage() {
  const params = useParams();
  const router = useRouter();
  const marketId = params.id as string;
  const { canUpdate, canDelete } = useResourcePermissions("markets");

  const [market, setMarket] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>("info");
  const [productsData, setProductsData] = useState<any[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [ordersData, setOrdersData] = useState<any[]>([]);
  const [orderStats, setOrderStats] = useState<any>(null);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [productFilter, setProductFilter] = useState("all");
  const [orderFilter, setOrderFilter] = useState("all");
  const [bulkDisplayLoading, setBulkDisplayLoading] = useState(false);

  useEffect(() => {
    fetchMarketData();
  }, [marketId]);

  useEffect(() => {
    if (activeTab === "products" && productsData.length === 0) {
      fetchProducts();
    }
    if (activeTab === "orders" && ordersData.length === 0) {
      fetchOrders();
    }
  }, [activeTab]);

  const fetchProducts = async () => {
    setProductsLoading(true);
    try {
      const response = await fetch(`/api/markets/${marketId}/products`);
      const data = await response.json();
      setProductsData(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("상품 목록 조회 실패:", error);
    } finally {
      setProductsLoading(false);
    }
  };

  const handleBulkDisplay = async () => {
    if (
      !confirm(
        "이 마켓의 모든 상품을 일괄 진열처리하시겠습니까?\n\n• 모든 상품: 진열중\n• 모든 옵션 재고: 1000개\n• 모든 옵션: 진열중"
      )
    ) {
      return;
    }
    setBulkDisplayLoading(true);
    try {
      const res = await fetch(`/api/markets/${marketId}/products/bulk-display`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || "일괄 진열처리에 실패했습니다.");
        return;
      }
      showSuccess(data.message || "일괄 진열처리되었습니다.");
      await fetchProducts();
    } catch {
      showError("일괄 진열처리 중 오류가 발생했습니다.");
    } finally {
      setBulkDisplayLoading(false);
    }
  };

  const fetchOrders = async () => {
    setOrdersLoading(true);
    try {
      const response = await fetch(`/api/markets/${marketId}/orders`);
      const data = await response.json();
      setOrdersData(data.orders || []);
      setOrderStats(data.stats || null);
    } catch (error) {
      console.error("주문 목록 조회 실패:", error);
    } finally {
      setOrdersLoading(false);
    }
  };

  const fetchMarketData = useCallback(async () => {
    try {
      const data = await fetchJson(`/api/markets/${marketId}`);
      setMarket(data);
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("마켓 데이터 조회 실패:", error);
      }
    } finally {
      setLoading(false);
    }
  }, [marketId]);

  useEffect(() => {
    fetchMarketData();
  }, [fetchMarketData]);

  const handleDeleteMarket = async () => {
    const marketName = market?.descriptions?.ko || market?.tag || "이 마켓";

    if (
      !confirm(
        `정말로 "${marketName}"을(를) 삭제하시겠습니까?\n\n⚠️ 이 작업은 되돌릴 수 없으며, 관련된 모든 데이터가 삭제됩니다:\n- 사업자 정보\n- 문의 정보\n- 정산 정보\n- 은행 계좌\n- 셀러 연결`
      )
    ) {
      return;
    }

    if (!confirm(`한 번 더 확인합니다. "${marketName}"을(를) 완전히 삭제하시겠습니까?`)) {
      return;
    }

    const result = await deleteMarket(marketId);

    if (result.success) {
      showSuccess(result.message);
      router.push("/admin/markets");
    } else {
      showError(result.message);
    }
  };

  const handleSyncData = async () => {
    if (
      !confirm(
        "이 마켓의 누락된 데이터를 입점 신청서로부터 동기화하시겠습니까?\n\n다음 데이터가 확인 및 생성됩니다:\n- 사업자 정보\n- 은행 계좌\n- 문의 정보\n- 정산 정보"
      )
    ) {
      return;
    }

    const result = await syncMarketData(marketId);

    if (result.success) {
      showSuccess(result.message);
      await fetchMarketData();
    } else {
      showError(result.message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!market) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">마켓을 찾을 수 없습니다.</p>
      </div>
    );
  }

  // 1:1 관계는 객체 또는 배열로 올 수 있음
  const businessInfo = Array.isArray(market.market_business_info)
    ? market.market_business_info[0]
    : market.market_business_info;
  const inquiryInfo = Array.isArray(market.market_inquiry_info)
    ? market.market_inquiry_info[0]
    : market.market_inquiry_info;
  const settlementInfo = Array.isArray(market.market_settlements)
    ? market.market_settlements[0]
    : market.market_settlements;
  const bankAccounts = market.market_bank_accounts || [];
  const sellers = market.market_sellers || [];

  // 마켓 이름 (market_names 테이블)
  const marketNames = (() => {
    const names = { ko: "", en: "", vi: "" };
    if (market.market_names && Array.isArray(market.market_names)) {
      for (const item of market.market_names) {
        if (item.language === "ko") names.ko = item.name || "";
        if (item.language === "en") names.en = item.name || "";
        if (item.language === "vi") names.vi = item.name || "";
      }
    }
    return names;
  })();

  // 마켓 정보 입력 상태 체크 (descriptions.seller_info)
  const sellerInfo = market.descriptions?.seller_info;
  const adInfo = sellerInfo?.ad;
  const taxInfo = sellerInfo?.tax;
  const csInfo = sellerInfo?.cs;
  const hasAdInfo = adInfo && (adInfo.managerName || adInfo.managerEmail || adInfo.managerPhone);
  const hasTaxInfo =
    taxInfo && (taxInfo.managerName || taxInfo.managerEmail || taxInfo.managerPhone);
  const hasInquiryInfo =
    csInfo?.email ||
    csInfo?.phone ||
    sellerInfo?.instagram ||
    sellerInfo?.facebook ||
    sellerInfo?.tiktok;
  const hasMarketInfo = hasAdInfo && hasTaxInfo && hasInquiryInfo;

  // 데이터 완성도 체크
  const completionStatus = {
    business: !!businessInfo,
    inquiry: !!inquiryInfo,
    settlement: !!settlementInfo,
    bankAccount: bankAccounts.length > 0,
    seller: sellers.length > 0,
    marketInfo: hasMarketInfo,
  };

  const completionPercentage = Math.round(
    (Object.values(completionStatus).filter(Boolean).length / 6) * 100
  );

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* 상단 헤더 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/admin/markets"
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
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
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-dark">
              {market.descriptions?.ko || market.tag}
            </h1>
            <p className="text-sm text-gray-500 mt-1">마켓 상세 정보</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {market.is_active ? (
            <span className="px-3 py-1 bg-green-100 text-green-700 text-sm rounded-full font-medium">
              ✅ 운영중
            </span>
          ) : (
            <span className="px-3 py-1 bg-gray-100 text-gray-700 text-sm rounded-full font-medium">
              ⏸️ 중지됨
            </span>
          )}
          <Link
            href={`/admin/markets/${marketId}/application`}
            className={`px-4 py-2 text-sm rounded-lg transition-colors flex items-center gap-2 ${
              market.application_data
                ? "bg-green-600 text-white hover:bg-green-700"
                : "bg-yellow-600 text-white hover:bg-yellow-700"
            }`}
            title={market.application_data ? "입점 신청서 보기" : "입점 신청서 작성"}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            {market.application_data ? "입점 신청서" : "신청서 작성"}
          </Link>
          {canUpdate && (
            <button
              onClick={handleSyncData}
              className="px-4 py-2 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2"
              title="누락된 데이터 동기화"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              데이터 동기화
            </button>
          )}
          <Link
            href={`/admin/markets/${marketId}/products`}
            className="px-4 py-2 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
              />
            </svg>
            상품보기
          </Link>
          {canUpdate && (
            <Link
              href={`/admin/markets/${marketId}/edit`}
              className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
            >
              수정
            </Link>
          )}
          {canDelete && (
            <button
              onClick={handleDeleteMarket}
              className="px-4 py-2 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 transition-colors"
            >
              삭제
            </button>
          )}
        </div>
      </div>

      {/* 탭 네비게이션 */}
      <div className="bg-white rounded-lg shadow-md border border-gray-100">
        <div className="flex border-b border-gray-200">
          <button
            onClick={() => setActiveTab("info")}
            className={`px-6 py-3 text-sm font-medium transition-colors ${
              activeTab === "info"
                ? "text-dark border-b-2 border-dark"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            기본 정보
          </button>
          <button
            onClick={() => setActiveTab("products")}
            className={`px-6 py-3 text-sm font-medium transition-colors ${
              activeTab === "products"
                ? "text-dark border-b-2 border-dark"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            상품 관리
          </button>
          <button
            onClick={() => setActiveTab("orders")}
            className={`px-6 py-3 text-sm font-medium transition-colors ${
              activeTab === "orders"
                ? "text-dark border-b-2 border-dark"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            주문/판매 관리
          </button>
        </div>
      </div>

      {/* ===== 상품 관리 탭 ===== */}
      {activeTab === "products" && (
        <div className="space-y-6">
          {productsLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : (
            <>
              {/* 상품 통계 */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
                  <p className="text-sm text-gray-500">전체 상품</p>
                  <p className="text-2xl font-bold text-dark">{productsData.length}</p>
                </div>
                <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
                  <p className="text-sm text-gray-500">활성 상품</p>
                  <p className="text-2xl font-bold text-green-600">
                    {productsData.filter((p) => p.isActive && !p.isDeleted).length}
                  </p>
                </div>
                <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
                  <p className="text-sm text-gray-500">비활성 상품</p>
                  <p className="text-2xl font-bold text-gray-500">
                    {productsData.filter((p) => !p.isActive && !p.isDeleted).length}
                  </p>
                </div>
                <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
                  <p className="text-sm text-gray-500">삭제된 상품</p>
                  <p className="text-2xl font-bold text-red-500">
                    {productsData.filter((p) => p.isDeleted).length}
                  </p>
                </div>
              </div>

              {/* 검색/필터 */}
              <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
                <div className="flex flex-col md:flex-row gap-4 md:items-center md:justify-between">
                  <div className="flex flex-col md:flex-row gap-4 flex-1">
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="상품명 또는 상품코드 검색..."
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-dark focus:border-dark"
                    />
                    <select
                      value={productFilter}
                      onChange={(e) => setProductFilter(e.target.value)}
                      className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-dark focus:border-dark"
                    >
                      <option value="all">전체</option>
                      <option value="active">활성</option>
                      <option value="inactive">비활성</option>
                      <option value="published">게시됨</option>
                      <option value="deleted">삭제됨</option>
                    </select>
                  </div>
                  {canUpdate && (
                    <button
                      type="button"
                      onClick={handleBulkDisplay}
                      disabled={bulkDisplayLoading || productsData.length === 0}
                      className="px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
                    >
                      {bulkDisplayLoading ? "처리 중…" : "일괄 진열처리"}
                    </button>
                  )}
                </div>
              </div>

              {/* 상품 테이블 */}
              <div className="bg-white rounded-lg shadow-md overflow-hidden border border-gray-100">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="text-left py-3 px-4 font-semibold text-dark text-sm">이미지</th>
                        <th className="text-left py-3 px-4 font-semibold text-dark text-sm">상품명</th>
                        <th className="text-left py-3 px-4 font-semibold text-dark text-sm">상품코드</th>
                        <th className="text-left py-3 px-4 font-semibold text-dark text-sm">가격</th>
                        <th className="text-left py-3 px-4 font-semibold text-dark text-sm">할인</th>
                        <th className="text-left py-3 px-4 font-semibold text-dark text-sm">상태</th>
                        <th className="text-left py-3 px-4 font-semibold text-dark text-sm">등록일</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        let filtered = productsData;
                        if (productFilter === "active") filtered = filtered.filter((p) => p.isActive && !p.isDeleted);
                        else if (productFilter === "inactive") filtered = filtered.filter((p) => !p.isActive && !p.isDeleted);
                        else if (productFilter === "published") filtered = filtered.filter((p) => p.isPublished && !p.isDeleted);
                        else if (productFilter === "deleted") filtered = filtered.filter((p) => p.isDeleted);

                        if (productSearch) {
                          const search = productSearch.toLowerCase();
                          filtered = filtered.filter(
                            (p) =>
                              p.displayName?.toLowerCase().includes(search) ||
                              p.productCode?.toLowerCase().includes(search)
                          );
                        }

                        if (filtered.length === 0) {
                          return (
                            <tr>
                              <td colSpan={7} className="py-12 text-center text-gray-500">
                                상품이 없습니다.
                              </td>
                            </tr>
                          );
                        }

                        return filtered.map((product: any) => (
                          <tr key={product.id} className="border-t border-gray-200 hover:bg-gray-50 transition-colors">
                            <td className="py-3 px-4">
                              {product.thumbnailImage?.url ? (
                                <img
                                  src={product.thumbnailImage.url}
                                  alt={product.displayName}
                                  className="w-12 h-12 object-cover rounded-lg border"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).style.display = "none";
                                  }}
                                />
                              ) : (
                                <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
                                  <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                  </svg>
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-dark text-sm">{product.displayName}</p>
                            </td>
                            <td className="py-3 px-4 text-sm text-gray-600">{product.productCode || "-"}</td>
                            <td className="py-3 px-4 text-sm font-medium text-dark">
                              {product.displayPrice?.toLocaleString()} {product.currency}
                            </td>
                            <td className="py-3 px-4 text-sm">
                              {product.discount > 0 ? (
                                <span className="text-red-600 font-medium">
                                  {product.discountIsPercentage ? `${product.discount}%` : `${product.discount?.toLocaleString()} ${product.currency}`}
                                </span>
                              ) : (
                                <span className="text-gray-400">-</span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-col gap-1">
                                {product.isDeleted ? (
                                  <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full w-fit">삭제됨</span>
                                ) : (
                                  <>
                                    <span className={`px-2 py-0.5 text-xs rounded-full w-fit ${product.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                                      {product.isActive ? "활성" : "비활성"}
                                    </span>
                                    {product.isPublished && (
                                      <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full w-fit">게시됨</span>
                                    )}
                                  </>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-sm text-gray-600">
                              {new Date(product.createdAt).toLocaleDateString("ko-KR")}
                            </td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                  </table>
                </div>
                <div className="border-t border-gray-200 px-6 py-3 text-sm text-gray-600">
                  총 <span className="font-semibold">{productsData.length}</span>개 상품
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ===== 주문/판매 관리 탭 ===== */}
      {activeTab === "orders" && (
        <div className="space-y-6">
          {ordersLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : (
            <>
              {/* 매출 통계 */}
              {orderStats && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
                    <p className="text-sm text-gray-500">총 주문</p>
                    <p className="text-2xl font-bold text-dark">{orderStats.total}</p>
                  </div>
                  <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
                    <p className="text-sm text-gray-500">대기중</p>
                    <p className="text-2xl font-bold text-yellow-600">{orderStats.pending}</p>
                  </div>
                  <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
                    <p className="text-sm text-gray-500">확인됨</p>
                    <p className="text-2xl font-bold text-blue-600">{orderStats.confirmed}</p>
                  </div>
                  <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
                    <p className="text-sm text-gray-500">완료</p>
                    <p className="text-2xl font-bold text-green-600">{orderStats.ended}</p>
                  </div>
                </div>
              )}

              {/* 총 매출 */}
              {orderStats?.totalRevenue && Object.keys(orderStats.totalRevenue).length > 0 && (
                <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg shadow-md p-6 border border-green-100">
                  <h3 className="text-lg font-bold text-dark mb-3">총 매출</h3>
                  <div className="flex flex-wrap gap-6">
                    {Object.entries(orderStats.totalRevenue).map(([currency, amount]) => (
                      <div key={currency}>
                        <p className="text-sm text-gray-500">{currency}</p>
                        <p className="text-2xl font-bold text-green-700">
                          {(amount as number).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 주문 필터 */}
              <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
                <select
                  value={orderFilter}
                  onChange={(e) => setOrderFilter(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-dark focus:border-dark"
                >
                  <option value="all">전체 상태</option>
                  <option value="pending">대기중</option>
                  <option value="confirmed">확인됨</option>
                  <option value="ended">완료</option>
                </select>
              </div>

              {/* 주문 테이블 */}
              <div className="bg-white rounded-lg shadow-md overflow-hidden border border-gray-100">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="text-left py-3 px-4 font-semibold text-dark text-sm">주문번호</th>
                        <th className="text-left py-3 px-4 font-semibold text-dark text-sm">상태</th>
                        <th className="text-left py-3 px-4 font-semibold text-dark text-sm">주문금액</th>
                        <th className="text-left py-3 px-4 font-semibold text-dark text-sm">환불금액</th>
                        <th className="text-left py-3 px-4 font-semibold text-dark text-sm">비고</th>
                        <th className="text-left py-3 px-4 font-semibold text-dark text-sm">주문일</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        let filtered = ordersData;
                        if (orderFilter !== "all") {
                          filtered = filtered.filter((o) => o.status === orderFilter);
                        }

                        if (filtered.length === 0) {
                          return (
                            <tr>
                              <td colSpan={6} className="py-12 text-center text-gray-500">
                                주문이 없습니다.
                              </td>
                            </tr>
                          );
                        }

                        return filtered.map((order: any) => (
                          <tr key={order.id} className="border-t border-gray-200 hover:bg-gray-50 transition-colors">
                            <td className="py-3 px-4 font-medium text-dark text-sm">
                              {order.orderNumber || order.id}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2 py-1 text-xs rounded-full font-medium ${
                                  order.status === "pending"
                                    ? "bg-yellow-100 text-yellow-700"
                                    : order.status === "confirmed"
                                      ? "bg-blue-100 text-blue-700"
                                      : order.status === "ended"
                                        ? "bg-green-100 text-green-700"
                                        : "bg-gray-100 text-gray-700"
                                }`}
                              >
                                {order.status === "pending" ? "대기중" : order.status === "confirmed" ? "확인됨" : order.status === "ended" ? "완료" : order.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-sm font-medium text-dark">
                              {order.totalAmount?.toLocaleString()} {order.currency}
                            </td>
                            <td className="py-3 px-4 text-sm">
                              {order.refundedAmount > 0 ? (
                                <span className="text-red-600 font-medium">
                                  {order.refundedAmount?.toLocaleString()} {order.currency}
                                </span>
                              ) : (
                                <span className="text-gray-400">-</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-sm text-gray-600">
                              {order.notes || "-"}
                            </td>
                            <td className="py-3 px-4 text-sm text-gray-600">
                              {new Date(order.createdAt).toLocaleDateString("ko-KR")}
                            </td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                  </table>
                </div>
                <div className="border-t border-gray-200 px-6 py-3 text-sm text-gray-600">
                  총 <span className="font-semibold">{ordersData.length}</span>개 주문
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ===== 기본 정보 탭 ===== */}
      {activeTab === "info" && <>
      {/* 데이터 완성도 표시 */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg shadow-md p-6 border border-blue-100">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-dark">데이터 완성도</h3>
          <span
            className={`text-2xl font-bold ${completionPercentage === 100 ? "text-green-600" : "text-orange-600"}`}
          >
            {completionPercentage}%
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3 mb-4">
          <div
            className={`h-3 rounded-full transition-all ${completionPercentage === 100 ? "bg-green-600" : "bg-orange-600"}`}
            style={{ width: `${completionPercentage}%` }}
          ></div>
        </div>
        <div className="grid grid-cols-3 md:grid-cols-6 gap-2 text-sm">
          <div
            className={`flex items-center gap-1 ${completionStatus.business ? "text-green-600" : "text-red-600"}`}
          >
            {completionStatus.business ? "✓" : "✗"} 사업자 정보
          </div>
          <div
            className={`flex items-center gap-1 ${completionStatus.inquiry ? "text-green-600" : "text-red-600"}`}
          >
            {completionStatus.inquiry ? "✓" : "✗"} 문의 정보
          </div>
          <div
            className={`flex items-center gap-1 ${completionStatus.settlement ? "text-green-600" : "text-red-600"}`}
          >
            {completionStatus.settlement ? "✓" : "✗"} 정산 정보
          </div>
          <div
            className={`flex items-center gap-1 ${completionStatus.bankAccount ? "text-green-600" : "text-red-600"}`}
          >
            {completionStatus.bankAccount ? "✓" : "✗"} 은행 계좌
          </div>
          <div
            className={`flex items-center gap-1 ${completionStatus.seller ? "text-green-600" : "text-red-600"}`}
          >
            {completionStatus.seller ? "✓" : "✗"} 셀러 연결
          </div>
          <div
            className={`flex items-center gap-1 ${completionStatus.marketInfo ? "text-green-600" : "text-red-600"}`}
          >
            {completionStatus.marketInfo ? "✓" : "✗"} 마켓 정보 입력
          </div>
        </div>
        {completionPercentage < 100 && (
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p className="text-sm text-yellow-800">
              ⚠️ 일부 데이터가 누락되었습니다. 상단의 &quot;데이터 동기화&quot; 버튼을 클릭하여
              자동으로 채울 수 있습니다.
            </p>
          </div>
        )}
      </div>

      {/* 마켓 이름 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
        <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
          <span className="text-2xl">🏷️</span>
          마켓 이름
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg">🇰🇷</span>
              <span className="text-sm font-medium text-gray-600">한국어</span>
            </div>
            <p className="text-gray-800 font-medium">
              {marketNames.ko || <span className="text-gray-400">미입력</span>}
            </p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg">🇺🇸</span>
              <span className="text-sm font-medium text-gray-600">English</span>
            </div>
            <p className="text-gray-800 font-medium">
              {marketNames.en || <span className="text-gray-400">미입력</span>}
            </p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg">🇻🇳</span>
              <span className="text-sm font-medium text-gray-600">Tiếng Việt</span>
            </div>
            <p className="text-gray-800 font-medium">
              {marketNames.vi || <span className="text-gray-400">미입력</span>}
            </p>
          </div>
        </div>
      </div>

      {/* 기본 정보 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
        <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
          <span className="text-2xl">🏪</span>
          마켓 기본 정보
        </h2>

        {/* 로고 표시 - markets.logo에서 가져오기 */}
        {(() => {
          let logo = market.logo;

          // logo가 문자열인 경우 JSON 파싱
          if (typeof logo === "string") {
            try {
              logo = JSON.parse(logo);
            } catch {
              logo = null;
            }
          }

          // logo가 객체이고 url이 있는 경우
          const logoUrl = logo?.url || logo?.image_url || logo?.src || null;
          const logoName = logo?.name || logo?.filename || "마켓 로고";

          return logoUrl ? (
            <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border-2 border-blue-200">
              <div className="flex items-center gap-4">
                <div className="flex-shrink-0">
                  <img
                    src={logoUrl}
                    alt="마켓 로고"
                    className="w-32 h-32 object-contain rounded-lg border-2 border-white shadow-lg bg-white p-2"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.style.display = "none";
                    }}
                  />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                    <span className="text-lg">📸</span>
                    마켓 로고
                  </p>
                  <p className="font-medium text-dark mb-3">{logoName}</p>
                  <a
                    href={logoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-700 transition-colors text-sm font-medium"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                      />
                    </svg>
                    원본 보기
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200 text-center">
              <svg
                className="w-16 h-16 text-gray-400 mx-auto mb-2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              <p className="text-sm text-gray-500">마켓 로고가 없습니다</p>
            </div>
          );
        })()}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <p className="text-sm text-gray-600">마켓 태그</p>
            <p className="font-medium text-dark text-lg">{market.tag}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">국가</p>
            <p className="font-medium text-dark">
              {getCountryDisplay(market.country)}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-600">상태</p>
            <p className="font-medium text-dark">{market.status}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">등록일</p>
            <p className="font-medium text-dark">
              {new Date(market.created_at).toLocaleDateString("ko-KR")}
            </p>
          </div>
          {market.descriptions?.ko && (
            <div className="md:col-span-2">
              <p className="text-sm text-gray-600">마켓명 (한글)</p>
              <p className="font-medium text-dark">{market.descriptions.ko}</p>
            </div>
          )}
          {market.descriptions?.en && (
            <div className="md:col-span-2">
              <p className="text-sm text-gray-600">마켓명 (영문)</p>
              <p className="font-medium text-dark">{market.descriptions.en}</p>
            </div>
          )}
        </div>
      </div>

      {/* 출고지 정보 */}
      {(() => {
        const addresses = market.market_addresses || [];
        return (
          <div
            className={`bg-white rounded-lg shadow-md p-6 border ${addresses.length > 0 ? "border-gray-100" : "border-gray-100"}`}
          >
            <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
              <span className="text-2xl">📍</span>
              출고지 정보
              {addresses.length > 0 && (
                <span className="ml-2 px-2 py-1 bg-slate-100 text-slate-700 text-xs rounded-full">
                  {addresses.length}곳
                </span>
              )}
            </h2>
            {addresses.length > 0 ? (
              <div className="space-y-3">
                {addresses.map((addr: any) => (
                  <div key={addr.id} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <p className="font-medium text-dark mb-1">{addr.displayName || addr.display_name || "-"}</p>
                    <p className="text-sm text-gray-600">
                      {[addr.address, addr.detailedAddress || addr.detailed_address].filter(Boolean).join(" ")}
                      {addr.zipCode || addr.zip_code ? ` (${addr.zipCode || addr.zip_code})` : ""}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-sm">등록된 출고지가 없습니다. 수정 페이지에서 출고지를 추가할 수 있습니다.</p>
            )}
            <div className="mt-4">
              <Link
                href={`/admin/markets/${marketId}/edit`}
                className="text-sm text-blue-600 hover:underline"
              >
                마켓 수정에서 출고지 관리 →
              </Link>
            </div>
          </div>
        );
      })()}

      {/* 사업자 정보 & 문의 정보 (2열 배치) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 사업자 정보 */}
        <div
          className={`bg-white rounded-lg shadow-md p-6 border ${businessInfo ? "border-gray-100" : "border-red-200 bg-red-50/30"}`}
        >
          <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
            <span className="text-2xl">🏢</span>
            사업자 정보
            {!businessInfo && (
              <span className="ml-2 px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full">
                데이터 없음
              </span>
            )}
          </h2>
          {businessInfo ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600">사업자 유형</p>
                <p className="font-medium text-dark">
                  {businessInfo.business_type === "individual" ? "개인사업자" : "법인사업자"}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">사업자명</p>
                <p className="font-medium text-dark">{businessInfo.business_name || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">대표자명</p>
                <p className="font-medium text-dark">{businessInfo.representative_name || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">사업자등록번호</p>
                <p className="font-medium text-dark">{businessInfo.tax_code || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">과세 유형</p>
                <p className="font-medium text-dark">
                  {businessInfo.tax_type === "general"
                    ? "일반과세"
                    : businessInfo.tax_type === "simplified"
                      ? "간이과세"
                      : businessInfo.tax_type === "exempt"
                        ? "면세"
                        : businessInfo.tax_type || "-"}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">통신판매업신고번호</p>
                <p className="font-medium text-dark">{businessInfo.ecommerce_code || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">이메일</p>
                <p className="font-medium text-dark">{businessInfo.email || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">전화번호</p>
                <p className="font-medium text-dark">{businessInfo.phone || "-"}</p>
              </div>
              <div className="col-span-2">
                <p className="text-sm text-gray-600">주소</p>
                <p className="font-medium text-dark">{formatAddress(businessInfo.address)}</p>
              </div>
              <div className="col-span-2 border-t border-gray-200 pt-4 mt-2">
                <p className="text-sm text-gray-600 mb-3">📎 첨부 파일</p>
                {(() => {
                  // 원본 신청서 파일 배열에서 가져오기
                  let files = market.application_files;
                  if (typeof files === "string") {
                    try {
                      files = JSON.parse(files);
                    } catch {
                      files = null;
                    }
                  }

                  const businessLicense = Array.isArray(files)
                    ? files.find((file: any) => file.type === "businessLicense")
                    : null;
                  const ecommerceLicense = Array.isArray(files)
                    ? files.find((file: any) => file.type === "ecommerceLicense")
                    : null;

                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <p className="text-xs text-gray-500 mb-1">사업자등록증</p>
                        {businessLicense ? (
                          <a
                            href={businessLicense.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-blue-600 hover:underline flex items-center gap-1"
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
                                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                              />
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                              />
                            </svg>
                            파일 보기 ({businessLicense.name})
                          </a>
                        ) : (
                          <p className="text-sm text-gray-400">파일 없음</p>
                        )}
                      </div>
                      <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <p className="text-xs text-gray-500 mb-1">통신판매업신고증</p>
                        {ecommerceLicense ? (
                          <a
                            href={ecommerceLicense.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-blue-600 hover:underline flex items-center gap-1"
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
                                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                              />
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                              />
                            </svg>
                            파일 보기 ({ecommerceLicense.name})
                          </a>
                        ) : (
                          <p className="text-sm text-gray-400">파일 없음</p>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-gray-500 mb-2">사업자 정보가 등록되지 않았습니다.</p>
              <p className="text-sm text-gray-400">
                상단의 &quot;데이터 동기화&quot; 버튼을 클릭하여 추가하세요.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 정산 정보 */}
      <div
        className={`bg-white rounded-lg shadow-md p-6 border ${settlementInfo ? "border-gray-100" : "border-red-200 bg-red-50/30"}`}
      >
        <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
          <span className="text-2xl">💰</span>
          정산 정보
          {!settlementInfo && (
            <span className="ml-2 px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full">
              데이터 없음
            </span>
          )}
        </h2>
        {settlementInfo ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600">예금주</p>
                <p className="font-medium text-dark">{settlementInfo.account_holder || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">계좌번호</p>
                <p className="font-medium text-dark">{settlementInfo.account_number || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">통화</p>
                <p className="font-medium text-dark">{settlementInfo.currency || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">검증 상태</p>
                <span
                  className={`inline-block px-3 py-1 text-sm rounded-full font-medium ${
                    settlementInfo.verification_status === "verified"
                      ? "bg-green-100 text-green-700"
                      : "bg-yellow-100 text-yellow-700"
                  }`}
                >
                  {settlementInfo.verification_status === "verified" ? "검증완료" : "검증대기"}
                </span>
              </div>
              <div>
                <p className="text-sm text-gray-600">상태</p>
                <span
                  className={`inline-block px-3 py-1 text-sm rounded-full font-medium ${
                    settlementInfo.status === "active"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {settlementInfo.status === "active" ? "활성" : "비활성"}
                </span>
              </div>
            </div>

            {/* 통장 사본 */}
            {(() => {
              let files = market.application_files;
              if (typeof files === "string") {
                try {
                  files = JSON.parse(files);
                } catch {
                  files = null;
                }
              }

              // 배열에서 bankAccount 타입 파일 찾기
              const bankStatement = Array.isArray(files)
                ? files.find((file: any) => file.type === "bankAccount")
                : null;

              return bankStatement ? (
                <div className="pt-4 border-t border-gray-200">
                  <p className="text-sm text-gray-600 mb-2">📎 통장 사본</p>
                  <a
                    href={bankStatement.url || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors border border-blue-200"
                    onClick={(e) => {
                      if (!bankStatement.url || !bankStatement.url.startsWith("http")) {
                        e.preventDefault();
                        alert("유효하지 않은 파일 URL입니다.");
                      }
                    }}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    통장 사본 다운로드 ({bankStatement.name})
                  </a>
                </div>
              ) : null;
            })()}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-gray-500 mb-2">정산 정보가 등록되지 않았습니다.</p>
            <p className="text-sm text-gray-400">
              상단의 &quot;데이터 동기화&quot; 버튼을 클릭하여 추가하세요.
            </p>
          </div>
        )}
      </div>

      {/* 은행 계좌 & 셀러 정보 (정산 정보가 있는 경우 2열, 없는 경우 전체폭) */}
      <div className={`grid grid-cols-1 ${settlementInfo ? "lg:grid-cols-2" : ""} gap-6`}>
        {/* 은행 계좌 목록 */}
        <div
          className={`bg-white rounded-lg shadow-md p-6 border ${bankAccounts.length > 0 ? "border-gray-100" : "border-red-200 bg-red-50/30"}`}
        >
          <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
            <span className="text-2xl">🏦</span>
            은행 계좌 목록
            {bankAccounts.length === 0 && (
              <span className="ml-2 px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full">
                데이터 없음
              </span>
            )}
            {bankAccounts.length > 0 && (
              <span className="ml-2 px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
                {bankAccounts.length}개
              </span>
            )}
          </h2>
          {bankAccounts.length > 0 ? (
            <div className="space-y-3">
              {bankAccounts.map((account: any) => (
                <div
                  key={account.id}
                  className="border border-gray-200 rounded-lg p-3 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-dark text-sm">
                        {account.account_holder_name}
                      </h3>
                      {account.is_primary && (
                        <span className="px-2 py-0.5 bg-primary text-white text-xs rounded-full">
                          주계좌
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {account.is_active ? (
                        <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">
                          활성
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-700 text-xs rounded-full">
                          비활성
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 text-xs rounded-full ${
                          account.verification_status === "verified"
                            ? "bg-green-100 text-green-700"
                            : "bg-yellow-100 text-yellow-700"
                        }`}
                      >
                        {account.verification_status === "verified" ? "검증완료" : "검증대기"}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-gray-600">은행명</p>
                      <p className="font-medium text-dark">
                        {account.bank_name || account.bank_code}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-600">계좌번호</p>
                      <p className="font-medium text-dark">{account.account_number}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">통화</p>
                      <p className="font-medium text-dark">{account.currency}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">국가</p>
                      <p className="font-medium text-dark">
                        {getCountryDisplay(account.country)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-gray-500 mb-2">등록된 은행 계좌가 없습니다.</p>
              <p className="text-sm text-gray-400">
                상단의 &quot;데이터 동기화&quot; 버튼을 클릭하여 추가하세요.
              </p>
            </div>
          )}
        </div>

        {/* 셀러 정보 */}
        <div
          className={`bg-white rounded-lg shadow-md p-6 border ${sellers.length > 0 ? "border-gray-100" : "border-yellow-200 bg-yellow-50/30"}`}
        >
          <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
            <span className="text-2xl">👥</span>
            셀러 정보
            {sellers.length === 0 && (
              <span className="ml-2 px-2 py-1 bg-yellow-100 text-yellow-700 text-xs rounded-full">
                셀러 없음
              </span>
            )}
            {sellers.length > 0 && (
              <span className="ml-2 px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
                {sellers.length}명
              </span>
            )}
          </h2>
          {sellers.length > 0 ? (
            <div className="space-y-4">
              {sellers.map((seller: any) => {
                const sellerData = seller.sellers;
                return (
                  <div
                    key={seller.id}
                    className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-gray-600">이름</p>
                        <p className="font-medium text-dark">
                          {sellerData?.real_name || sellerData?.realname || "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">이메일</p>
                        <p className="font-medium text-dark">{sellerData?.email || "-"}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">전화번호</p>
                        <p className="font-medium text-dark">
                          {sellerData?.phone_number || sellerData?.phone || "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">국가</p>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-dark">
                            {sellerData?.country === "KR"
                              ? "🇰🇷 한국"
                              : sellerData?.country === "VN"
                                ? "🇻🇳 베트남"
                                : "-"}
                          </p>
                          <select
                            value={sellerData?.country || ""}
                            onChange={async (e) => {
                              const newCountry = e.target.value as "KR" | "VN";
                              if (
                                confirm(
                                  `셀러 국가를 ${getCountryLabel(newCountry)}으로 변경하시겠습니까?`
                                )
                              ) {
                                const result = await updateSellerCountry(sellerData.id, newCountry);
                                if (result.success) {
                                  alert(result.message);
                                  fetchMarketData();
                                } else {
                                  alert(result.message);
                                }
                              } else {
                                e.target.value = sellerData?.country || "";
                              }
                            }}
                            className="px-2 py-1 text-xs border border-gray-300 rounded hover:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          >
                            <option value="KR">🇰🇷 한국</option>
                            <option value="VN">🇻🇳 베트남</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">상태</p>
                        <p className="font-medium text-dark">
                          {sellerData?.status === "active"
                            ? "✅ 활성화됨"
                            : sellerData?.status === "pending"
                              ? "⏳ 대기중"
                              : sellerData?.status === "rejected"
                                ? "❌ 거부됨"
                                : "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">연결일</p>
                        <p className="font-medium text-dark">
                          {new Date(seller.created_at).toLocaleDateString("ko-KR")}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-gray-500 mb-2">연결된 셀러가 없습니다.</p>
              <p className="text-sm text-gray-400">셀러가 마켓에 입점하면 자동으로 표시됩니다.</p>
            </div>
          )}
        </div>
      </div>

      {/* 광고 담당자 정보 & 세금계산서 담당자 정보 (2열 배치) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 광고 담당자 정보 */}
        {(() => {
          const adInfo = market.descriptions?.seller_info?.ad;
          const hasAdInfo =
            adInfo && (adInfo.managerName || adInfo.managerEmail || adInfo.managerPhone);

          return (
            <div
              className={`bg-white rounded-lg shadow-md p-6 border ${hasAdInfo ? "border-gray-100" : "border-red-200 bg-red-50/30"}`}
            >
              <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
                <span className="text-2xl">📢</span>
                광고 담당자 정보
                {!hasAdInfo && (
                  <span className="ml-2 px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full">
                    데이터 없음
                  </span>
                )}
              </h2>
              {hasAdInfo ? (
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">광고 운영 담당자명</p>
                    <p className="font-medium text-dark">{adInfo.managerName || "-"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">광고 운영 담당자 이메일</p>
                    <p className="font-medium text-dark">{adInfo.managerEmail || "-"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">광고 운영 담당자 전화번호</p>
                    <p className="font-medium text-dark">{adInfo.managerPhone || "-"}</p>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12">
                  <p className="text-gray-500 mb-2">광고 담당자 정보가 등록되지 않았습니다.</p>
                  <p className="text-sm text-gray-400">
                    마켓 설정에서 광고 담당자 정보를 추가하세요.
                  </p>
                </div>
              )}
            </div>
          );
        })()}

        {/* 세금계산서 담당자 정보 */}
        {(() => {
          const taxInfo = market.descriptions?.seller_info?.tax;
          const hasTaxInfo =
            taxInfo && (taxInfo.managerName || taxInfo.managerEmail || taxInfo.managerPhone);

          return (
            <div
              className={`bg-white rounded-lg shadow-md p-6 border ${hasTaxInfo ? "border-gray-100" : "border-red-200 bg-red-50/30"}`}
            >
              <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
                <span className="text-2xl">🧾</span>
                세금계산서 담당자 정보
                {!hasTaxInfo && (
                  <span className="ml-2 px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full">
                    데이터 없음
                  </span>
                )}
              </h2>
              {hasTaxInfo ? (
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">세금계산서 담당자명</p>
                    <p className="font-medium text-dark">{taxInfo.managerName || "-"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">세금계산서 담당자 이메일</p>
                    <p className="font-medium text-dark">{taxInfo.managerEmail || "-"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">세금계산서 담당자 휴대전화</p>
                    <p className="font-medium text-dark">{taxInfo.managerPhone || "-"}</p>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12">
                  <p className="text-gray-500 mb-2">
                    세금계산서 담당자 정보가 등록되지 않았습니다.
                  </p>
                  <p className="text-sm text-gray-400">
                    마켓 설정에서 세금계산서 담당자 정보를 추가하세요.
                  </p>
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* 문의 정보 */}
      {(() => {
        const csInfo = market.descriptions?.seller_info?.cs;
        const instagram = market.descriptions?.seller_info?.instagram;
        const facebook = market.descriptions?.seller_info?.facebook;
        const tiktok = market.descriptions?.seller_info?.tiktok;
        const hasInquiryInfo = csInfo?.email || csInfo?.phone || instagram || facebook || tiktok;

        return (
          <div
            className={`bg-white rounded-lg shadow-md p-6 border ${hasInquiryInfo ? "border-gray-100" : "border-red-200 bg-red-50/30"}`}
          >
            <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
              <span className="text-2xl">📞</span>
              문의 정보
              {!hasInquiryInfo && (
                <span className="ml-2 px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full">
                  데이터 없음
                </span>
              )}
            </h2>
            {hasInquiryInfo ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {csInfo?.email && (
                  <div>
                    <p className="text-sm text-gray-600">이메일</p>
                    <p className="font-medium text-dark">{csInfo.email}</p>
                  </div>
                )}
                {csInfo?.phone && (
                  <div>
                    <p className="text-sm text-gray-600">전화번호</p>
                    <p className="font-medium text-dark">{csInfo.phone}</p>
                  </div>
                )}
                {instagram && (
                  <div>
                    <p className="text-sm text-gray-600">인스타그램</p>
                    <p className="font-medium text-dark">{instagram}</p>
                  </div>
                )}
                {facebook && (
                  <div>
                    <p className="text-sm text-gray-600">페이스북</p>
                    <p className="font-medium text-dark">{facebook}</p>
                  </div>
                )}
                {tiktok && (
                  <div>
                    <p className="text-sm text-gray-600">틱톡</p>
                    <p className="font-medium text-dark">{tiktok}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12">
                <p className="text-gray-500 mb-2">문의 정보가 등록되지 않았습니다.</p>
                <p className="text-sm text-gray-400">마켓 설정에서 문의 정보를 추가하세요.</p>
              </div>
            )}
          </div>
        );
      })()}

      {/* 📎 첨부 파일 - market_verification_requests.files에서 가져오기 */}
      {(() => {
        // market_verification_requests.files에서 가져오기
        let files = market.application_files;

        console.log("📎 첨부파일 원본 데이터:", {
          application_files: market.application_files,
          type: typeof market.application_files,
        });

        if (typeof files === "string") {
          try {
            files = JSON.parse(files);
          } catch (e) {
            console.error("📎 [첨부파일 섹션] JSON 파싱 실패:", e);
            files = null;
          }
        }

        // 파일이 배열인지 확인
        const hasFiles = Array.isArray(files) && files.length > 0;

        console.log("📎 첨부파일 처리 결과:", {
          hasFiles,
          files_count: Array.isArray(files) ? files.length : 0,
          files: files,
        });

        // 파일 타입별 한글 이름 매핑
        const getFileTypeName = (type: string) => {
          const typeMap: Record<string, string> = {
            logo: "로고",
            businessLicense: "사업자등록증",
            ecommerceLicense: "통신판매업신고증",
            bankAccount: "통장 사본",
            idCard: "신분증 사본",
            taxDocument: "세금 관련 서류",
          };
          return typeMap[type] || type;
        };

        return (
          <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
            <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
              <span className="text-2xl">📎</span>
              첨부 파일
            </h2>
            {hasFiles ? (
              <div className="space-y-3">
                {files.map((file: any, index: number) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors border border-gray-200"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                        <svg
                          className="w-5 h-5 text-blue-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                          />
                        </svg>
                      </div>
                      <div>
                        <p className="font-medium text-dark">{getFileTypeName(file.type)}</p>
                        <p className="text-xs text-gray-500">
                          {file.name} · {file.mimeType?.split("/")[1]?.toUpperCase() || "파일"}
                        </p>
                      </div>
                    </div>
                    <a
                      href={file.url || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-700 transition-colors text-sm font-medium"
                      onClick={(e) => {
                        if (!file.url || !file.url.startsWith("http")) {
                          e.preventDefault();
                          alert("유효하지 않은 파일 URL입니다.");
                        }
                      }}
                    >
                      다운로드
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                <svg
                  className="w-12 h-12 text-gray-400 mx-auto mb-3"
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
                <p className="text-gray-500 font-medium">첨부된 파일이 없습니다</p>
                <p className="text-sm text-gray-400 mt-1">입점 신청 시 첨부된 파일이 없습니다</p>
              </div>
            )}
          </div>
        );
      })()}

      {/* 입점 신청서 링크 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-dark flex items-center gap-2">
              <span className="text-2xl">📋</span>
              입점 신청서
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              {market.application_data
                ? "이 마켓의 입점 신청서 정보를 확인하고 수정할 수 있습니다."
                : "이 마켓의 입점 신청서가 없습니다. 입점 신청서를 작성하세요."}
            </p>
          </div>
          <Link
            href={`/admin/markets/${marketId}/application`}
            className={`px-4 py-2 rounded-md text-sm font-medium flex items-center gap-2 ${
              market.application_data
                ? "bg-primary-600 text-white hover:bg-primary-700"
                : "bg-yellow-600 text-white hover:bg-yellow-700"
            }`}
          >
            {market.application_data ? (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
                입점 신청서 보기
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 4v16m8-8H4"
                  />
                </svg>
                입점 신청서 작성
              </>
            )}
          </Link>
        </div>
        {market.application_data && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="flex items-center gap-4 text-sm text-gray-600">
              <span>
                상태:
                <span
                  className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${
                    market.application_data.status === "approved"
                      ? "bg-green-100 text-green-800"
                      : market.application_data.status === "pending"
                        ? "bg-yellow-100 text-yellow-800"
                        : "bg-red-100 text-red-800"
                  }`}
                >
                  {market.application_data.status === "approved"
                    ? "승인"
                    : market.application_data.status === "pending"
                      ? "대기"
                      : "반려"}
                </span>
              </span>
              {market.application_data.created_at && (
                <span>
                  신청일: {new Date(market.application_data.created_at).toLocaleDateString("ko-KR")}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
      </>}
    </div>
  );
}
