"use client";

import { useEffect, useState, useMemo, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { updateAllProductImages, retryFailedProductImages } from "./actions";

type ViewMode = "all" | "byMarket";

interface ImageUpdateResult {
  productId: string;
  productName: string;
  success: boolean;
  movedCount?: number;
  error?: string;
}

function ProductsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<any[]>([]);
  const [markets, setMarkets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("all");

  // 이미지 갱신 관련 상태
  const [isUpdatingImages, setIsUpdatingImages] = useState(false);
  const [updateProgress, setUpdateProgress] = useState<{
    total: number;
    completed: number;
    failed: number;
    current?: string;
  } | null>(null);
  const [updateResults, setUpdateResults] = useState<ImageUpdateResult[]>([]);
  const [showUpdateModal, setShowUpdateModal] = useState(false);

  // 무결성 검사 관련 상태
  const [integrityData, setIntegrityData] = useState<{
    problemProductIds: Set<string>;
    imageStatusMap: Record<string, boolean>; // 상품별 이미지 상태 추가
    loading: boolean;
    lastChecked: Date | null;
  }>({
    problemProductIds: new Set(),
    imageStatusMap: {}, // 상품별 이미지 상태 추가
    loading: false,
    lastChecked: null,
  });

  // 필터 및 검색 상태
  const [searchTerm, setSearchTerm] = useState("");
  const [marketFilter, setMarketFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive" | "sold_out" | "no_detail">(
    "all"
  );
  const [sortBy, setSortBy] = useState<"name" | "created" | "price">("created");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    fetchMarkets();
    fetchProducts();
    fetchIntegrityData(); // 무결성 검사 추가
  }, []);

  // URL 파라미터에서 마켓 필터 읽기
  useEffect(() => {
    const marketId = searchParams.get("market_id");
    if (marketId) {
      setMarketFilter(marketId);
    }
  }, [searchParams]);

  const fetchMarkets = async () => {
    try {
      const response = await fetch("/api/markets");
      const data = await response.json();
      setMarkets(data);
    } catch (error) {
      console.error("마켓 목록 조회 실패:", error);
    }
  };

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/products");
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      console.log("상품 목록 조회 결과:", data);
      console.log("상품 개수:", Array.isArray(data) ? data.length : 0);
      setProducts(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("상품 목록 조회 실패:", error);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  // 무결성 검사 데이터 조회
  const fetchIntegrityData = async () => {
    setIntegrityData(prev => ({ ...prev, loading: true }));
    try {
      const response = await fetch("/api/products/integrity");
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      console.log("무결성 검사 결과:", data);
      
      setIntegrityData({
        problemProductIds: new Set(data.problemProductIds || []),
        imageStatusMap: data.imageStatusMap || {}, // 이미지 상태 정보 추가
        loading: false,
        lastChecked: new Date(),
      });
    } catch (error) {
      console.error("무결성 검사 실패:", error);
      setIntegrityData(prev => ({ ...prev, loading: false }));
    }
  };

  // 통계 계산
  const stats = useMemo(() => {
    return {
      total: products.length,
      active: products.filter((p) => p.status === "active" || p.is_active).length,
      inactive: products.filter((p) => p.status === "inactive" || !p.is_active).length,
      soldOut: products.filter((p) => p.status === "sold_out" || p.stock === 0).length,
    };
  }, [products]);

  // 필터링 및 검색
  const filteredProducts = useMemo(() => {
    let filtered = [...products];

    // 검색
    if (searchTerm) {
      filtered = filtered.filter((product) => {
        const searchLower = searchTerm.toLowerCase();
        const productName = product.name || product.title || "";
        const productDescription = product.description || "";
        const marketName = product.markets?.descriptions?.ko || product.markets?.tag || "";
        return (
          productName.toLowerCase().includes(searchLower) ||
          productDescription.toLowerCase().includes(searchLower) ||
          marketName.toLowerCase().includes(searchLower)
        );
      });
    }

    // 마켓 필터
    if (marketFilter !== "all") {
      filtered = filtered.filter((p) => p.market_id === marketFilter);
    }

    // 상태 필터
    if (statusFilter === "active") {
      filtered = filtered.filter((p) => p.status === "active" || p.is_active);
    } else if (statusFilter === "inactive") {
      filtered = filtered.filter((p) => p.status === "inactive" || !p.is_active);
    } else if (statusFilter === "sold_out") {
      filtered = filtered.filter((p) => p.status === "sold_out" || p.stock === 0);
    } else if (statusFilter === "no_detail") {
      filtered = filtered.filter((p) => integrityData.imageStatusMap[p.id] === false);
    }

    // 정렬
    filtered.sort((a, b) => {
      let compareValue = 0;

      if (sortBy === "name") {
        const aName = a.name || a.title || "";
        const bName = b.name || b.title || "";
        compareValue = aName.localeCompare(bName);
      } else if (sortBy === "created") {
        compareValue = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      } else if (sortBy === "price") {
        const aPrice = a.price || 0;
        const bPrice = b.price || 0;
        compareValue = aPrice - bPrice;
      }

      return sortOrder === "asc" ? compareValue : -compareValue;
    });

    return filtered;
  }, [products, searchTerm, marketFilter, statusFilter, sortBy, sortOrder]);

  // 마켓별로 그룹화
  const productsByMarket = useMemo(() => {
    const grouped: Record<string, any[]> = {};

    filteredProducts.forEach((product) => {
      const marketId = product.market_id || "no_market";
      if (!grouped[marketId]) {
        grouped[marketId] = [];
      }
      grouped[marketId].push(product);
    });

    // 각 마켓의 상품들을 최근순으로 정렬
    Object.keys(grouped).forEach((marketId) => {
      grouped[marketId].sort((a, b) => {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    });

    return grouped;
  }, [filteredProducts]);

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

  // 통합 상태 표시 함수 (무결성 + 이미지 상태)
  const getProductStatus = (productId: string) => {
    if (integrityData.loading) {
      return (
        <div className="flex flex-col gap-1 text-xs text-gray-400">
          <div>검사중...</div>
          <div>검사중...</div>
        </div>
      );
    }

    const hasIntegrityIssue = integrityData.problemProductIds.has(productId);
    const hasDetailImages = integrityData.imageStatusMap[productId] || false;
    
    return (
      <div className="flex flex-col gap-1 text-xs">
        <div className={`font-medium ${hasIntegrityIssue ? 'text-red-600' : 'text-green-600'}`}>
          {hasIntegrityIssue ? '비정상' : '정상'}
        </div>
        <div className={`font-medium ${hasDetailImages ? 'text-blue-600' : 'text-orange-600'}`}>
          {hasDetailImages ? '상세있음' : '상세없음'}
        </div>
      </div>
    );
  };

  const formatPrice = (price: number, currency?: string) => {
    if (!price) return "-";
    const formatted = new Intl.NumberFormat("ko-KR").format(price);
    return currency ? `${formatted} ${currency}` : formatted;
  };

  // 이미지 갱신 시작
  const handleUpdateImages = async () => {
    if (!confirm("모든 상품의 이미지를 products-tmp에서 products로 이동하시겠습니까?")) {
      return;
    }

    setIsUpdatingImages(true);
    setUpdateProgress({ total: 0, completed: 0, failed: 0 });
    setUpdateResults([]);
    setShowUpdateModal(true);

    try {
      const result = await updateAllProductImages();

      setUpdateProgress({
        total: result.total,
        completed: result.completed,
        failed: result.failed,
      });
      setUpdateResults(result.results);

      if (result.failed > 0) {
        alert(`이미지 갱신 완료: 성공 ${result.completed}개, 실패 ${result.failed}개`);
      } else {
        alert(`이미지 갱신 완료: 모든 상품(${result.completed}개) 처리 완료`);
        setShowUpdateModal(false);
        fetchProducts(); // 상품 목록 새로고침
      }
    } catch (error: any) {
      alert(`이미지 갱신 오류: ${error.message}`);
    } finally {
      setIsUpdatingImages(false);
    }
  };

  // 실패한 항목 재시도
  const handleRetryFailed = async () => {
    const failedIds = updateResults.filter((r) => !r.success).map((r) => r.productId);

    if (failedIds.length === 0) {
      alert("재시도할 실패 항목이 없습니다.");
      return;
    }

    setIsUpdatingImages(true);
    setUpdateProgress({ total: failedIds.length, completed: 0, failed: 0 });

    try {
      const result = await retryFailedProductImages(failedIds);

      // 기존 결과 업데이트
      const updatedResults = [...updateResults];
      result.results.forEach((newResult) => {
        const index = updatedResults.findIndex((r) => r.productId === newResult.productId);
        if (index >= 0) {
          updatedResults[index] = newResult;
        }
      });

      setUpdateProgress({
        total: result.total,
        completed: result.completed,
        failed: result.failed,
      });
      setUpdateResults(updatedResults);

      if (result.failed > 0) {
        alert(`재시도 완료: 성공 ${result.completed}개, 실패 ${result.failed}개`);
      } else {
        alert(`재시도 완료: 모든 항목(${result.completed}개) 처리 완료`);
        setShowUpdateModal(false);
        fetchProducts(); // 상품 목록 새로고침
      }
    } catch (error: any) {
      alert(`재시도 오류: ${error.message}`);
    } finally {
      setIsUpdatingImages(false);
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
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-dark">상품 관리</h1>
          <p className="text-sm text-gray-500 mt-1">마켓별 등록된 상품을 관리합니다</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/products/inspect"
            className="px-4 py-2 bg-sky-500 text-white rounded-lg hover:bg-sky-600 flex items-center gap-2 transition-colors"
          >
            🔍 상세 이미지 검사
          </Link>
          <Link
            href="/admin/products/option-check"
            className="px-4 py-2 bg-violet-500 text-white rounded-lg hover:bg-violet-600 flex items-center gap-2 transition-colors"
          >
            🌐 옵션 번역 체크
          </Link>
          <button
            onClick={handleUpdateImages}
            disabled={isUpdatingImages}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
              />
            </svg>
            이미지 갱신
          </button>
        </div>
      </div>

      {/* 통계 카드 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">전체 상품</p>
              <p className="text-2xl font-bold text-dark">{stats.total}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">판매중</p>
              <p className="text-2xl font-bold text-green-600">{stats.active}</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">비활성</p>
              <p className="text-2xl font-bold text-gray-600">{stats.inactive}</p>
            </div>
            <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636m12.728 12.728L5.636 5.636" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">품절</p>
              <p className="text-2xl font-bold text-red-600">{stats.soldOut}</p>
            </div>
            <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* 필터 및 검색 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
        <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-4 flex-1">
            {/* 검색 */}
            <div className="flex-1 max-w-md">
              <input
                type="text"
                placeholder="상품명, 설명, 마켓명으로 검색..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>

            {/* 마켓 필터 */}
            <select
              value={marketFilter}
              onChange={(e) => setMarketFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="all">모든 마켓</option>
              {markets.map((market) => (
                <option key={market.id} value={market.id}>
                  {market.descriptions?.ko || market.tag} ({market.country})
                </option>
              ))}
            </select>

            {/* 상태 필터 */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="all">모든 상태</option>
              <option value="active">판매중</option>
              <option value="inactive">비활성</option>
              <option value="sold_out">품절</option>
              <option value="no_detail">상세없음</option>
            </select>
          </div>

          <div className="flex items-center gap-4">
            {/* 정렬 */}
            <div className="flex items-center gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
              >
                <option value="created">등록일</option>
                <option value="name">상품명</option>
                <option value="price">가격</option>
              </select>
              <button
                onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
                className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 focus:ring-2 focus:ring-primary focus:border-transparent"
              >
                {sortOrder === "asc" ? "↑" : "↓"}
              </button>
            </div>

            {/* 보기 모드 */}
            <div className="flex items-center bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setViewMode("all")}
                className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                  viewMode === "all"
                    ? "bg-white text-dark shadow-sm"
                    : "text-gray-600 hover:text-dark"
                }`}
              >
                전체 보기
              </button>
              <button
                onClick={() => setViewMode("byMarket")}
                className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                  viewMode === "byMarket"
                    ? "bg-white text-dark shadow-sm"
                    : "text-gray-600 hover:text-dark"
                }`}
              >
                마켓별 보기
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 상품 목록 */}
      {viewMode === "all" ? (
        <div className="bg-white rounded-lg shadow-md border border-gray-100">
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredProducts.map((product) => {
                const images = product.images || product.image_urls || [];
                const mainImage =
                  Array.isArray(images) && images.length > 0
                    ? images[0]
                    : product.image_url || product.thumbnail_url || null;

                return (
                  <div
                    key={product.id}
                    className="border border-gray-200 rounded-lg overflow-hidden hover:shadow-lg transition-shadow bg-white"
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
                    <div className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="text-sm font-medium text-dark line-clamp-2 flex-1">
                          {product.name || product.title || "상품명 없음"}
                        </h4>
                        {getStatusBadge(product)}
                      </div>
                      <p className="text-lg font-bold text-primary mb-2">
                        {formatPrice(product.price, product.currency)}
                      </p>
                      <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
                        <span>
                          재고: {product.stock !== undefined ? product.stock : "-"}
                        </span>
                        <span>
                          {new Date(product.created_at).toLocaleDateString("ko-KR")}
                        </span>
                      </div>
                      {/* 통합 상태 표시 (무결성 + 이미지) */}
                      <div className="mb-2">
                        {getProductStatus(product.id)}
                      </div>
                      <div className="text-xs text-gray-500 mb-3">
                        <span className="font-medium">
                          {product.markets?.descriptions?.ko || product.markets?.tag || "마켓 정보 없음"}
                        </span>
                      </div>
                      <Link
                        href={`/admin/products/${product.id}`}
                        className="block w-full text-center px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
                      >
                        상세보기
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(productsByMarket).map(([marketId, marketProducts]) => {
            const market = markets.find((m) => m.id === marketId);
            const marketName = market
              ? `${market.descriptions?.ko || market.tag} (${market.country})`
              : marketId === "no_market"
              ? "마켓 정보 없음"
              : `마켓 ID: ${marketId}`;

            return (
              <div key={marketId} className="bg-white rounded-lg shadow-md border border-gray-100">
                {/* 마켓 헤더 */}
                <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-dark">{marketName}</h3>
                    <span className="text-sm text-gray-500">
                      {marketProducts.length}개 상품
                    </span>
                  </div>
                </div>

                {/* 상품 그리드 */}
                <div className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {marketProducts.map((product) => {
                      const images = product.images || product.image_urls || [];
                      const mainImage =
                        Array.isArray(images) && images.length > 0
                          ? images[0]
                          : product.image_url || product.thumbnail_url || null;

                      return (
                        <div
                          key={product.id}
                          className="border border-gray-200 rounded-lg overflow-hidden hover:shadow-lg transition-shadow bg-white"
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
                          <div className="p-4">
                            <div className="flex items-start justify-between mb-2">
                              <h4 className="text-sm font-medium text-dark line-clamp-2 flex-1">
                                {product.name || product.title || "상품명 없음"}
                              </h4>
                              {getStatusBadge(product)}
                            </div>
                            <p className="text-lg font-bold text-primary mb-2">
                              {formatPrice(product.price, product.currency)}
                            </p>
                            <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
                              <span>
                                재고: {product.stock !== undefined ? product.stock : "-"}
                              </span>
                              <span>
                                {new Date(product.created_at).toLocaleDateString("ko-KR")}
                              </span>
                            </div>
                            {/* 통합 상태 표시 (무결성 + 이미지) */}
                            <div className="mb-3">
                              {getProductStatus(product.id)}
                            </div>
                            <Link
                              href={`/admin/products/${product.id}`}
                              className="block w-full text-center px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
                            >
                              상세보기
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 페이지네이션 정보 */}
      {filteredProducts.length > 0 && (
        <div className="text-center text-sm text-gray-500">
          총 {filteredProducts.length}개의 상품이 표시됩니다.
        </div>
      )}

      {/* 이미지 갱신 모달 */}
      {showUpdateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] flex flex-col">
            {/* 헤더 */}
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-xl font-bold text-dark">이미지 갱신 진행 상황</h2>
              <button
                onClick={() => setShowUpdateModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {/* 진행 상황 */}
            {updateProgress && (
              <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">전체 진행률</span>
                  <span className="text-sm font-bold text-primary">
                    {updateProgress.completed + updateProgress.failed} / {updateProgress.total}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2.5 mb-2">
                  <div
                    className="bg-primary h-2.5 rounded-full transition-all duration-300"
                    style={{
                      width: `${updateProgress.total > 0 ? ((updateProgress.completed + updateProgress.failed) / updateProgress.total) * 100 : 0}%`,
                    }}
                  ></div>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 bg-green-500 rounded-full"></span>
                    <span>성공: {updateProgress.completed}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 bg-red-500 rounded-full"></span>
                    <span>실패: {updateProgress.failed}</span>
                  </div>
                </div>
              </div>
            )}

            {/* 결과 목록 */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {updateResults.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  {isUpdatingImages ? "처리 중..." : "결과가 없습니다."}
                </div>
              ) : (
                <div className="space-y-2">
                  {updateResults.map((result, index) => (
                    <div
                      key={result.productId}
                      className={`p-3 rounded-lg border ${
                        result.success ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm">
                              {index + 1}. {result.productName}
                            </span>
                            {result.success ? (
                              <span className="px-2 py-0.5 bg-green-200 text-green-800 text-xs rounded-full">
                                성공
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 bg-red-200 text-red-800 text-xs rounded-full">
                                실패
                              </span>
                            )}
                          </div>
                          {result.success && result.movedCount !== undefined && (
                            <p className="text-xs text-gray-600 mt-1">
                              이동된 이미지: {result.movedCount}개
                            </p>
                          )}
                          {!result.success && result.error && (
                            <p className="text-xs text-red-600 mt-1">{result.error}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 푸터 */}
            <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between bg-gray-50">
              <div className="text-sm text-gray-600">
                {updateProgress && updateProgress.failed > 0 && (
                  <span>실패한 항목 {updateProgress.failed}개를 재시도할 수 있습니다.</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {updateProgress && updateProgress.failed > 0 && (
                  <button
                    onClick={handleRetryFailed}
                    disabled={isUpdatingImages}
                    className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-sm transition-colors"
                  >
                    실패 항목 재시도
                  </button>
                )}
                <button
                  onClick={() => {
                    setShowUpdateModal(false);
                    fetchProducts();
                  }}
                  className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 text-sm transition-colors"
                >
                  닫기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProductsPage() {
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
      <ProductsContent />
    </Suspense>
  );
}