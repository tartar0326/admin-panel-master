"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useResourcePermissions } from "@/lib/auth";
import { fetchJson } from "@/lib/fetch";
import { getCountryLabel } from "@/lib/utils";
import {
  reuploadDetailImages,
  type ReuploadResult,
} from "@/app/admin/products/detail-image-reupload-action";

export default function MarketProductsPage() {
  const params = useParams();
  const marketId = params.id as string;
  const { canUpdate } = useResourcePermissions("products");

  const [market, setMarket] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productFilter, setProductFilter] = useState<"all" | "KR" | "VN">("all");
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());

  // 일괄 수정 관련 상태
  const [bulkLoading, setBulkLoading] = useState(false);
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [stockValue, setStockValue] = useState<string>("");

  // 상세이미지 재업로드 관련 상태
  const [reuploadLoading, setReuploadLoading] = useState(false);
  const [reuploadModal, setReuploadModal] = useState(false);
  const [reuploadResults, setReuploadResults] = useState<ReuploadResult[]>([]);

  const fetchMarket = useCallback(async () => {
    try {
      const data = await fetchJson(`/api/markets/${marketId}`);
      setMarket(data);
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("마켓 정보 조회 실패:", error);
      }
    } finally {
      setLoading(false);
    }
  }, [marketId]);

  const fetchProducts = useCallback(async (id: string) => {
    setProductsLoading(true);
    try {
      const data = await fetchJson<any[]>(`/api/products?market_id=${id}`);
      setProducts(data || []);
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("상품 목록 조회 실패:", error);
      }
      setProducts([]);
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (marketId) {
      fetchMarket();
      fetchProducts(marketId);
    }
  }, [marketId, fetchMarket, fetchProducts]);

  // 필터링 + 코드 기준 정렬 (KR/VN 쌍이 인접하게 나열)
  const filteredProducts = useMemo(() => {
    let filtered = [...products];
    if (productFilter === "KR") {
      filtered = filtered.filter((p) => (p.product_code || p.code || "").startsWith("KR-"));
    } else if (productFilter === "VN") {
      filtered = filtered.filter((p) => (p.product_code || p.code || "").startsWith("VN-"));
    }
    return filtered.sort((a, b) =>
      (a.product_code || a.code || "").localeCompare(b.product_code || b.code || "")
    );
  }, [products, productFilter]);

  // 체크박스 토글
  const toggleProductSelection = (productId: string) => {
    const newSelected = new Set(selectedProducts);
    if (newSelected.has(productId)) {
      newSelected.delete(productId);
    } else {
      newSelected.add(productId);
    }
    setSelectedProducts(newSelected);
  };

  // 전체 선택/해제
  const toggleAllSelection = () => {
    if (selectedProducts.size === filteredProducts.length) {
      setSelectedProducts(new Set());
    } else {
      const allIds = new Set(filteredProducts.map((p) => p.id));
      setSelectedProducts(allIds);
    }
  };

  // 일괄 수정 실행
  const handleBulkAction = async (
    action: "display" | "undisplay" | "sold_out" | "activate" | "set_stock",
    stock?: number
  ) => {
    if (selectedProducts.size === 0) return;

    setBulkLoading(true);
    try {
      const res = await fetch("/api/products/bulk-update", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_ids: Array.from(selectedProducts),
          action,
          ...(stock !== undefined && { stock }),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "일괄 수정에 실패했습니다.");
        return;
      }

      // 목록 새로고침
      await fetchProducts(marketId);
      setSelectedProducts(new Set());
    } catch {
      alert("일괄 수정 중 오류가 발생했습니다.");
    } finally {
      setBulkLoading(false);
    }
  };

  // 재고 일괄 수정 확인
  const handleStockUpdate = async () => {
    const stock = parseInt(stockValue, 10);
    if (isNaN(stock) || stock < 0) {
      alert("0 이상의 숫자를 입력해주세요.");
      return;
    }
    setStockModalOpen(false);
    setStockValue("");
    await handleBulkAction("set_stock", stock);
  };

  const handleDetailImageReupload = async () => {
    if (selectedProducts.size === 0) return;
    if (!confirm(`선택한 ${selectedProducts.size}개 상품의 상세이미지를 재업로드하시겠습니까?\n처리 시간이 걸릴 수 있습니다.`)) return;
    setReuploadLoading(true);
    setReuploadResults([]);
    setReuploadModal(true);
    try {
      const results = await reuploadDetailImages(Array.from(selectedProducts));
      setReuploadResults(results);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "오류가 발생했습니다.";
      alert(msg);
    } finally {
      setReuploadLoading(false);
    }
  };

  const formatPrice = (price: number, currency?: string) => {
    if (!price) return "-";
    const formatted = new Intl.NumberFormat("ko-KR").format(price);
    return currency ? `${formatted} ${currency}` : formatted;
  };

  const getDisplayBadge = (product: any) => {
    if (product.is_published && product.is_active) {
      return (
        <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full font-medium">
          진열중
        </span>
      );
    }
    if (!product.is_published) {
      return (
        <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full font-medium">
          미진열
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs rounded-full font-medium">
        비활성
      </span>
    );
  };

  const getStockBadge = (stock: number) => {
    if (stock === 0) {
      return (
        <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full font-medium">
          품절
        </span>
      );
    }
    if (stock <= 10) {
      return (
        <span className="px-2 py-0.5 bg-orange-100 text-orange-700 text-xs rounded-full font-medium">
          {stock}개
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs rounded-full font-medium">
        {stock}개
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

  if (!market) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 mb-4">마켓을 찾을 수 없습니다.</p>
        <Link
          href="/admin/markets"
          className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-700 transition-colors"
        >
          마켓 관리로 돌아가기
        </Link>
      </div>
    );
  }

  const tableHeaders = (
    <tr>
      <th className="px-4 py-3 text-left">
        <input
          type="checkbox"
          checked={selectedProducts.size > 0 && selectedProducts.size === filteredProducts.length}
          onChange={toggleAllSelection}
          className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
        />
      </th>
      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
        국가
      </th>
      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
        상품번호
      </th>
      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
        수정
      </th>
      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
        상품이미지
      </th>
      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
        상품명
      </th>
      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
        가격정보
      </th>
      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
        진열여부
      </th>
      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
        재고
      </th>
      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
        상품등록일
      </th>
    </tr>
  );

  const renderProductRow = (product: any) => {
    if (!product) return null;
    const images = product.images || product.image_urls || [];
    const mainImage =
      Array.isArray(images) && images.length > 0
        ? typeof images[0] === "string"
          ? images[0]
          : images[0]?.url
        : product.image_url || product.thumbnail_url || null;
    const productCode = product.product_code || product.code || "";
    const isKR = productCode.startsWith("KR-");
    const totalStock = Number(product.total_stock ?? 0);

    return (
      <tr
        key={product.id}
        className={`hover:bg-gray-50 ${selectedProducts.has(product.id) ? "bg-primary/5" : ""}`}
        onClick={(e) => {
          if (
            (e.target as HTMLElement).tagName !== "INPUT" &&
            (e.target as HTMLElement).tagName !== "A" &&
            (e.target as HTMLElement).tagName !== "BUTTON"
          ) {
            toggleProductSelection(product.id);
          }
        }}
      >
        <td className="px-4 py-3">
          <input
            type="checkbox"
            checked={selectedProducts.has(product.id)}
            onChange={(e) => {
              e.stopPropagation();
              toggleProductSelection(product.id);
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
          />
        </td>
        <td className="px-4 py-3">
          <span
            className={`px-2 py-1 text-xs rounded-full font-medium ${
              isKR ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-purple-700"
            }`}
          >
            {isKR ? "한국" : "베트남"}
          </span>
        </td>
        <td className="px-4 py-3">
          <span className="text-sm font-medium text-dark font-mono">{product.id || "-"}</span>
        </td>
        <td className="px-4 py-3">
          {canUpdate && (
            <div className="flex items-center gap-1">
              <Link
                href={`/admin/products/${product.id}/edit`}
                onClick={(e) => e.stopPropagation()}
                className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors"
              >
                수정
              </Link>
              <button
                onClick={async (e) => {
                  e.stopPropagation();
                  if (!confirm("이 상품의 상세이미지를 재업로드하시겠습니까?")) return;
                  setReuploadLoading(true);
                  setReuploadResults([]);
                  setReuploadModal(true);
                  try {
                    const results = await reuploadDetailImages([product.id]);
                    setReuploadResults(results);
                  } catch (err: unknown) {
                    alert(err instanceof Error ? err.message : "오류가 발생했습니다.");
                  } finally {
                    setReuploadLoading(false);
                  }
                }}
                disabled={reuploadLoading}
                className="px-2 py-1 text-xs bg-orange-100 text-orange-700 rounded hover:bg-orange-200 transition-colors disabled:opacity-50"
              >
                상세재업로드
              </button>
            </div>
          )}
        </td>
        <td className="px-4 py-3">
          {mainImage ? (
            <img
              src={mainImage}
              alt={product.name || product.title || "상품"}
              className="w-16 h-16 object-cover rounded-lg border border-gray-200"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.src = "/placeholder-image.png";
              }}
            />
          ) : (
            <div className="w-16 h-16 bg-gray-100 rounded-lg border border-gray-200 flex items-center justify-center">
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
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </div>
          )}
        </td>
        <td className="px-4 py-3">
          <Link
            href={`/admin/products/${product.id}`}
            onClick={(e) => e.stopPropagation()}
            className="text-sm font-medium text-dark hover:text-primary transition-colors"
          >
            {product.name || product.title || "상품명 없음"}
          </Link>
        </td>
        <td className="px-4 py-3">
          <span className="text-sm font-semibold text-primary">
            {formatPrice(product.display_price || product.price, product.currency)}
          </span>
        </td>
        <td className="px-4 py-3">{getDisplayBadge(product)}</td>
        <td className="px-4 py-3">{getStockBadge(totalStock)}</td>
        <td className="px-4 py-3">
          <span className="text-sm text-gray-600">
            {new Date(product.created_at).toLocaleDateString("ko-KR", {
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            })}
          </span>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href={`/admin/markets/${marketId}`}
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
              {market.descriptions?.ko || market.tag} - 상품 목록
            </h1>
            <p className="text-sm text-gray-500 mt-1">등록된 상품을 확인하고 관리합니다</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/admin/markets/${marketId}/upload`}
            className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-1.5"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            상품 업로드
          </Link>
          <Link
            href={`/admin/markets/${marketId}`}
            className="px-4 py-2 bg-gray-600 text-white text-sm rounded-lg hover:bg-gray-700 transition-colors"
          >
            마켓 상세로 돌아가기
          </Link>
        </div>
      </div>

      {/* 상품 필터 */}
      <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-dark">등록된 상품</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setProductFilter("all")}
              className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                productFilter === "all"
                  ? "bg-primary text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              전체
            </button>
            <button
              onClick={() => setProductFilter("KR")}
              className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                productFilter === "KR"
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              🇰🇷 한국
            </button>
            <button
              onClick={() => setProductFilter("VN")}
              className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                productFilter === "VN"
                  ? "bg-purple-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              🇻🇳 베트남
            </button>
          </div>
        </div>
        <p className="text-sm text-gray-600 mt-2">
          {productFilter === "all"
            ? `전체 ${products.length}개`
            : productFilter === "KR"
              ? `한국 ${filteredProducts.length}개`
              : `베트남 ${filteredProducts.length}개`}
        </p>
      </div>

      {/* 선택된 항목 액션 바 */}
      {selectedProducts.size > 0 && canUpdate && (
        <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 flex items-center justify-between">
          <span className="text-sm font-medium text-dark">
            선택한 항목 ({selectedProducts.size}개)
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => handleBulkAction("display")}
              disabled={bulkLoading}
              className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
            >
              진열
            </button>
            <button
              onClick={() => handleBulkAction("undisplay")}
              disabled={bulkLoading}
              className="px-3 py-1.5 text-sm bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors disabled:opacity-50"
            >
              진열중지
            </button>
            <button
              onClick={() => handleBulkAction("sold_out")}
              disabled={bulkLoading}
              className="px-3 py-1.5 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
            >
              품절처리
            </button>
            <button
              onClick={() => handleBulkAction("activate")}
              disabled={bulkLoading}
              className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              판매중
            </button>
            <button
              onClick={() => setStockModalOpen(true)}
              disabled={bulkLoading}
              className="px-3 py-1.5 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
            >
              재고 수정
            </button>
            <button
              onClick={handleDetailImageReupload}
              disabled={bulkLoading || reuploadLoading}
              className="px-3 py-1.5 text-sm bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50"
            >
              상세이미지 재업로드
            </button>
            {(bulkLoading || reuploadLoading) && (
              <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            )}
          </div>
        </div>
      )}

      {/* 상품 목록 */}
      <div className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden min-w-0">
        {productsLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-12 text-gray-500">등록된 상품이 없습니다.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">{tableHeaders}</thead>
              <tbody className="divide-y divide-gray-200">
                {filteredProducts.map(renderProductRow)}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 재고 수정 모달 */}
      {stockModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm mx-4">
            <h3 className="text-lg font-bold text-dark mb-1">재고 일괄 수정</h3>
            <p className="text-sm text-gray-500 mb-4">
              선택한 {selectedProducts.size}개 상품의 모든 옵션 재고가 변경됩니다.
            </p>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">재고 수량</label>
              <input
                type="number"
                min="0"
                value={stockValue}
                onChange={(e) => setStockValue(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleStockUpdate();
                  if (e.key === "Escape") {
                    setStockModalOpen(false);
                    setStockValue("");
                  }
                }}
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => {
                  setStockModalOpen(false);
                  setStockValue("");
                }}
                className="px-4 py-2 text-sm text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                취소
              </button>
              <button
                onClick={handleStockUpdate}
                className="px-4 py-2 text-sm text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
              >
                적용
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 상세이미지 재업로드 모달 */}
      {reuploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-lg mx-4 max-h-[80vh] flex flex-col">
            <h3 className="text-lg font-bold text-dark mb-1">상세이미지 재업로드</h3>
            {reuploadLoading ? (
              <div className="flex flex-col items-center justify-center py-8 gap-3">
                <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm text-gray-600">처리 중... ({selectedProducts.size}개 상품)</p>
                <p className="text-xs text-gray-400">이미지 다운로드 및 업로드 중입니다. 잠시 기다려주세요.</p>
              </div>
            ) : (
              <>
                <p className="text-sm text-gray-500 mb-3">
                  완료: {reuploadResults.filter((r) => r.success).length}성공 /{" "}
                  {reuploadResults.filter((r) => !r.success).length}실패
                </p>
                <div className="overflow-y-auto flex-1 border border-gray-200 rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600">상품 ID</th>
                        <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600">결과</th>
                        <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600">청크 수</th>
                        <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600">오류</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {reuploadResults.map((r) => (
                        <tr key={r.productId}>
                          <td className="px-3 py-2 font-mono text-xs text-gray-700">{r.productId}</td>
                          <td className="px-3 py-2">
                            {r.success ? (
                              <span className="px-1.5 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">성공</span>
                            ) : (
                              <span className="px-1.5 py-0.5 bg-red-100 text-red-700 text-xs rounded-full">실패</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-xs text-gray-600">{r.chunkCount ?? "-"}</td>
                          <td className="px-3 py-2 text-xs text-red-500">{r.error ?? ""}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex justify-end mt-4">
                  <button
                    onClick={() => setReuploadModal(false)}
                    className="px-4 py-2 text-sm text-white bg-gray-600 rounded-lg hover:bg-gray-700 transition-colors"
                  >
                    닫기
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
