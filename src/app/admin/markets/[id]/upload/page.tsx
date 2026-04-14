"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as XLSX from "xlsx";
import { fetchJson } from "@/lib/fetch";
import type { SabangnetRow } from "@/app/api/markets/[id]/upload-products/route";
import type { AblyCrawledProduct } from "@/app/api/crawl-ably/route";
import type { SkuCheckResult } from "@/app/api/products/check-skus/route";
import type { ScanMissingVnResult } from "@/app/api/markets/[id]/scan-missing-vn/route";
import { parseExcelRows, parseMoocentExcelRows } from "./_lib/parsers";
import type { UploadMode } from "./_lib/types";

export default function MarketUploadPage() {
  const { id: marketId } = useParams() as { id: string };

  const [mode, setMode] = useState<UploadMode>("sabangnet");
  const [market, setMarket] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<SabangnetRow[]>([]);
  const [selectedIndexes, setSelectedIndexes] = useState<Set<number>>(new Set());
  const [fileName, setFileName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [results, setResults] = useState<{
    successCount: number;
    failCount: number;
    results: Array<{ productCode: string; success: boolean; error?: string; vnProductId?: string }>;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── VN 누락 검사 상태 ──
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanMissingVnResult | null>(null);

  // ── SKU 중복 체크 상태 ──
  const [skuChecking, setSkuChecking] = useState(false);
  const [skuCheckResults, setSkuCheckResults] = useState<SkuCheckResult[]>([]);

  // ── 에이블리 전용 상태 ──
  const [ablyUrls, setAblyUrls] = useState("");
  const [ablyCrawling, setAblyCrawling] = useState(false);
  const [ablyCrawled, setAblyCrawled] = useState<AblyCrawledProduct[]>([]);
  const [ablyMarketName, setAblyMarketName] = useState("");
  const [ablyMarketProducts, setAblyMarketProducts] = useState<string[]>([]);
  const [ablyMarketLoading, setAblyMarketLoading] = useState(false);
  const [ablyCrawlProgress, setAblyCrawlProgress] = useState<{ current: number; total: number; lastProduct: string } | null>(null);

  // 에이블리 마켓 링크 → 상품 목록 추출
  const handleAblyMarketFetch = async () => {
    const marketUrl = ablyUrls.trim();
    if (!marketUrl.includes("a-bly.com/markets/")) return;
    setAblyMarketLoading(true);
    setAblyMarketProducts([]);
    setAblyMarketName("");
    try {
      const res = await fetch("/api/crawl-ably", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marketUrl }),
      });
      const data = await res.json();
      setAblyMarketName(data.marketName ?? "");
      setAblyMarketProducts(data.productUrls ?? []);
    } catch (err) {
      console.error("[ably market]", err);
    } finally {
      setAblyMarketLoading(false);
    }
  };

  // 마켓에서 가져온 상품 URL로 청크 크롤링 (5개씩)
  const handleAblyMarketCrawl = async (urls: string[]) => {
    if (!urls.length) return;
    setAblyCrawling(true);
    setResults(null);
    setAblyCrawled([]);
    setRows([]);
    setAblyCrawlProgress({ current: 0, total: urls.length, lastProduct: "" });

    const allProducts: AblyCrawledProduct[] = [];
    const chunkSize = 5;

    try {
      for (let i = 0; i < urls.length; i += chunkSize) {
        const chunk = urls.slice(i, i + chunkSize);
        const res = await fetch("/api/crawl-ably", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ urls: chunk }),
        });
        const data = await res.json();
        const products: AblyCrawledProduct[] = data.results ?? [];
        allProducts.push(...products);
        const last = products[products.length - 1];
        setAblyCrawlProgress({ current: Math.min(i + chunkSize, urls.length), total: urls.length, lastProduct: last?.name?.substring(0, 25) ?? "" });
      }
      applyAblyCrawled(allProducts);
    } catch (err: any) {
      console.error("[ably crawl]", err);
      if (allProducts.length > 0) applyAblyCrawled(allProducts);
    } finally {
      setAblyCrawling(false);
      setAblyCrawlProgress(null);
    }
  };

  // AblyCrawledProduct → SabangnetRow 변환 (공용)
  const applyAblyCrawled = (products: AblyCrawledProduct[]) => {
    setAblyCrawled(products);
    const parsed: SabangnetRow[] = products.map((p) => {
      // 첫 번째 옵션 = option1, 두 번째 = option2 (이름 무관)
      const opt1 = p.options[0];
      const opt2 = p.options[1];
      const coverFirst = p.coverImages[0] ?? "";
      return {
        productCode: "", sku: p.sno, brand: p.brand,
        displayName: p.name,
        displayPrice: p.consumerPrice || p.price,
        consumerPrice: p.consumerPrice,
        discount: p.consumerPrice > p.price ? p.consumerPrice - p.price : 0,
        isActive: true, isPublished: true,
        thumbnailUrl: coverFirst,
        imageUrls: coverFirst ? [coverFirst] : [],
        option1Name: opt1?.name ?? "",
        option1Values: opt1?.values?.join(",") ?? "",
        option2Name: opt2?.name ?? "",
        option2Values: opt2?.values?.join(",") ?? "",
        stock: 10000,
        descriptionHtml: p.detailImageUrls.length > 0
          ? p.detailImageUrls.map((u) => `<img src="${u}" />`).join("\n")
          : "",
        material: "", manufacturingCompany: "", manufacturingCountry: "",
        warrantyOptions: "", genderCategory: "",
      };
    });
    setRows(parsed);
    setSelectedIndexes(new Set(parsed.map((_, i) => i)));
  };

  // 에이블리 개별 상품 URL 크롤링
  const handleAblyCrawl = async () => {
    const urls = ablyUrls
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter((u) => u.includes("a-bly.com/goods/"));
    if (!urls.length) return;

    setAblyCrawling(true);
    setResults(null);
    setAblyCrawled([]);
    setRows([]);
    setAblyCrawlProgress({ current: 0, total: urls.length, lastProduct: "" });

    const allProducts: AblyCrawledProduct[] = [];
    const chunkSize = 5;

    try {
      for (let i = 0; i < urls.length; i += chunkSize) {
        const chunk = urls.slice(i, i + chunkSize);
        const res = await fetch("/api/crawl-ably", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ urls: chunk }),
        });
        const data = await res.json();
        const products: AblyCrawledProduct[] = data.results ?? [];
        allProducts.push(...products);
        const last = products[products.length - 1];
        setAblyCrawlProgress({ current: Math.min(i + chunkSize, urls.length), total: urls.length, lastProduct: last?.name?.substring(0, 25) ?? "" });
      }
      applyAblyCrawled(allProducts);
    } catch (err: any) {
      console.error("[ably crawl]", err);
      if (allProducts.length > 0) applyAblyCrawled(allProducts);
    } finally {
      setAblyCrawling(false);
      setAblyCrawlProgress(null);
    }
  };

  // 전체 선택 상태
  const allSelected = rows.length > 0 && selectedIndexes.size === rows.length;
  const someSelected = selectedIndexes.size > 0 && !allSelected;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIndexes(new Set());
    } else {
      setSelectedIndexes(new Set(rows.map((_, i) => i)));
    }
  };

  const toggleRow = (idx: number) => {
    setSelectedIndexes((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  useEffect(() => {
    fetchJson(`/api/markets/${marketId}`)
      .then(setMarket)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [marketId]);

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setFileName(file.name);
      setResults(null);
      setScanResult(null);
      setSkuCheckResults([]);

      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1 });

      const parsed = mode === "moocent"
        ? parseMoocentExcelRows(raw as any[][])
        : parseExcelRows(raw as any[][]);
      setRows(parsed);
      setSelectedIndexes(new Set(parsed.map((_, i) => i)));

      // 무센트 모드: 엑셀 업로드 후 자동 SKU 중복 체크
      if (mode === "moocent" && parsed.length > 0) {
        const grouped = new Map<string, true>();
        for (const r of parsed) {
          const key = r.sku || r.productCode;
          if (key) grouped.set(key, true);
        }
        const skus = [...grouped.keys()];
        if (skus.length > 0) {
          setSkuChecking(true);
          try {
            const res = await fetch("/api/products/check-skus", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ skus, marketId }),
            });
            const data = await res.json();
            const checks: SkuCheckResult[] = data.results ?? [];
            setSkuCheckResults(checks);

            // 중복 아닌 것만 자동 선택
            const existingSkus = new Set(
              checks.filter((c) => c.krExists && c.vnExists).map((c) => c.sku)
            );
            const newSelection = new Set<number>();
            parsed.forEach((r, i) => {
              const key = r.sku || r.productCode;
              if (!key || !existingSkus.has(key)) newSelection.add(i);
            });
            setSelectedIndexes(newSelection);
          } catch (err) {
            console.error("[sku-check]", err);
          } finally {
            setSkuChecking(false);
          }
        }
      }

      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    [mode, marketId]
  );

  // VN 누락 검사 — 엑셀 SKU 기준으로 DB 조회 → 문제 KR 소프트 삭제
  const handleScan = async () => {
    if (scanning || !rows.length) return;
    setScanning(true);
    setScanResult(null);

    const grouped = new Map<string, SabangnetRow[]>();
    for (const row of rows) {
      const key = row.sku || row.productCode || `AUTO-${Math.random()}`;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(row);
    }
    const skus = [...grouped.keys()];

    try {
      const res = await fetch(`/api/markets/${marketId}/scan-missing-vn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skus }),
      });
      const data: ScanMissingVnResult = await res.json();
      setScanResult(data);
    } catch (err: unknown) {
      console.error("[scan]", err);
    } finally {
      setScanning(false);
    }
  };

  // 문제 SKU만 골라서 업로드
  const handleReregister = async (problematicSkus: Set<string>) => {
    const targetRows = rows.filter((r) => {
      const key = r.sku || r.productCode;
      return key && problematicSkus.has(key);
    });
    if (!targetRows.length || uploading) return;

    setUploading(true);
    setResults(null);
    setScanResult(null);

    const chunkSize = mode === "moocent" ? 5 : 10;
    const allResults: any[] = [];
    let totalSuccess = 0;
    let totalFail = 0;

    for (let i = 0; i < targetRows.length; i += chunkSize) {
      const chunk = targetRows.slice(i, i + chunkSize);
      setUploadProgress({ current: i, total: targetRows.length });

      try {
        const res = await fetch(`/api/markets/${marketId}/upload-products`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rows: chunk,
            country: market?.country ?? "KR",
            currency: market?.country === "VN" ? "VND" : "KRW",
            language: market?.country === "VN" ? "vi" : "ko",
          }),
        });
        const data = await res.json();
        if (data.results) allResults.push(...data.results);
        totalSuccess += data.successCount ?? 0;
        totalFail += data.failCount ?? 0;
      } catch (err: any) {
        for (const r of chunk) {
          allResults.push({ productCode: r.sku || r.productCode, success: false, error: err.message });
          totalFail++;
        }
      }
    }

    setUploadProgress(null);
    setResults({ successCount: totalSuccess, failCount: totalFail, results: allResults });
    setUploading(false);
  };

  const handleUpload = async () => {
    const targetRows = rows.filter((_, i) => selectedIndexes.has(i));
    if (!targetRows.length || uploading) return;

    setUploading(true);
    setResults(null);

    // 무센트: 크롤+Puppeteer 포함으로 상품당 시간이 길어 청크를 작게
    const chunkSize = mode === "moocent" ? 5 : 10;
    const allResults: any[] = [];
    let totalSuccess = 0;
    let totalFail = 0;

    for (let i = 0; i < targetRows.length; i += chunkSize) {
      const chunk = targetRows.slice(i, i + chunkSize);
      setUploadProgress({ current: i, total: targetRows.length });

      try {
        const res = await fetch(`/api/markets/${marketId}/upload-products`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rows: chunk,
            country: market?.country ?? "KR",
            currency: market?.country === "VN" ? "VND" : "KRW",
            language: market?.country === "VN" ? "vi" : "ko",
          }),
        });

        const data = await res.json();
        if (data.results) allResults.push(...data.results);
        totalSuccess += data.successCount ?? 0;
        totalFail += data.failCount ?? 0;
      } catch (err: any) {
        for (const r of chunk) {
          allResults.push({ productCode: r.sku || r.productCode, success: false, error: err.message });
          totalFail++;
        }
      }
    }

    setUploadProgress(null);
    setResults({ successCount: totalSuccess, failCount: totalFail, results: allResults });
    setUploading(false);

    if (totalSuccess > 0) {
      // 성공한 항목만 rows에서 제거, 실패한 항목은 유지
      const successCodes = new Set(
        allResults.filter((r) => r.success).map((r) => r.productCode)
      );
      setRows((prev) => prev.filter((r) => !successCodes.has(`${market?.country ?? "KR"}-${r.sku || r.productCode}`)));
      setSelectedIndexes(new Set());
    }
  };

  // ── 전체 상품 삭제 ──
  const [deleting, setDeleting] = useState(false);
  const [deleteResult, setDeleteResult] = useState<{ deletedKr: number; deletedVn: number } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleDeleteAll = async () => {
    setDeleting(true);
    setDeleteResult(null);
    try {
      const res = await fetch(`/api/markets/${marketId}/delete-all-products`, { method: "DELETE" });
      const data = await res.json();
      setDeleteResult({ deletedKr: data.deletedKr ?? 0, deletedVn: data.deletedVn ?? 0 });
    } catch (err: any) {
      alert("삭제 실패: " + err.message);
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const country = market?.country ?? "KR";
  const currencyLabel = country === "VN" ? "VND" : "KRW";

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href={`/admin/markets/${marketId}/products`}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-dark">
              {market?.descriptions?.ko ?? market?.tag} - 상품 업로드
            </h1>
          <p className="text-sm text-gray-500 mt-1">
            {mode === "ably" ? "에이블리 링크로 상품을 등록합니다" : "엑셀 파일로 상품을 일괄 등록합니다"} &nbsp;·&nbsp;
            <span
              className={`font-medium ${country === "KR" ? "text-blue-600" : "text-purple-600"}`}
            >
              {country === "KR" ? "🇰🇷 한국" : "🇻🇳 베트남"} ({currencyLabel})
            </span>
          </p>
          </div>
        </div>
        <button
          onClick={() => setShowDeleteConfirm(true)}
          disabled={deleting}
          className="px-4 py-2 bg-red-50 text-red-600 text-sm font-medium border border-red-200 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50"
        >
          전체 상품 삭제
        </button>
      </div>

      {/* 삭제 확인 모달 */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl p-6 max-w-sm w-full mx-4">
            <h3 className="text-lg font-bold text-red-700 mb-2">전체 상품 삭제</h3>
            <p className="text-sm text-gray-600 mb-1">
              <b>{market?.descriptions?.ko ?? market?.tag}</b> 마켓의 모든 상품을 삭제합니다.
            </p>
            <p className="text-sm text-red-500 mb-4">KR + VN 클론 상품 모두 삭제됩니다. 이 작업은 되돌릴 수 없습니다.</p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200"
              >
                취소
              </button>
              <button
                onClick={handleDeleteAll}
                disabled={deleting}
                className="px-4 py-2 text-sm text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center gap-2"
              >
                {deleting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    삭제 중...
                  </>
                ) : (
                  "삭제 확인"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 삭제 결과 */}
      {deleteResult && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between">
          <p className="text-sm text-red-700">
            삭제 완료 — KR <b>{deleteResult.deletedKr}</b>개, VN <b>{deleteResult.deletedVn}</b>개
          </p>
          <button onClick={() => setDeleteResult(null)} className="text-xs text-red-400 hover:text-red-600">닫기</button>
        </div>
      )}

      {/* 양식 선택 탭 */}
      <div className="flex gap-2">
        <button
          onClick={() => { setMode("sabangnet"); setRows([]); setFileName(""); setResults(null); }}
          className={`px-5 py-2.5 rounded-t-xl text-sm font-semibold border border-b-0 transition-colors ${
            mode === "sabangnet"
              ? "bg-white text-primary border-gray-200"
              : "bg-gray-100 text-gray-500 border-transparent hover:text-gray-700"
          }`}
        >
          사방넷
        </button>
        <button
          onClick={() => { setMode("moocent"); setRows([]); setFileName(""); setResults(null); }}
          className={`px-5 py-2.5 rounded-t-xl text-sm font-semibold border border-b-0 transition-colors ${
            mode === "moocent"
              ? "bg-white text-primary border-gray-200"
              : "bg-gray-100 text-gray-500 border-transparent hover:text-gray-700"
          }`}
        >
          무센트(전용)
        </button>
        <button
          onClick={() => { setMode("ably"); setRows([]); setFileName(""); setResults(null); setAblyCrawled([]); setAblyUrls(""); }}
          className={`px-5 py-2.5 rounded-t-xl text-sm font-semibold border border-b-0 transition-colors ${
            mode === "ably"
              ? "bg-white text-primary border-gray-200"
              : "bg-gray-100 text-gray-500 border-transparent hover:text-gray-700"
          }`}
        >
          에이블리
        </button>
      </div>

      {/* 업로드 영역 — 에이블리 모드 */}
      {mode === "ably" && (
        <div className="bg-white rounded-xl shadow-md p-6 border border-gray-100 -mt-[1px] space-y-5">
          {/* 마켓 링크로 일괄 등록 */}
          <div>
            <h2 className="text-lg font-semibold text-dark mb-1">마켓 링크로 상품 등록</h2>
            <p className="text-xs text-gray-500 mb-3">에이블리 마켓 페이지 URL을 넣으면 모든 상품을 자동으로 가져옵니다.</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={ablyMarketProducts.length > 0 ? ablyUrls : ablyUrls}
                onChange={(e) => { setAblyUrls(e.target.value); setAblyMarketProducts([]); setAblyMarketName(""); }}
                placeholder="https://mobile.a-bly.com/markets/97384"
                className="flex-1 px-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/40 font-mono"
              />
              <button
                onClick={handleAblyMarketFetch}
                disabled={ablyMarketLoading || !ablyUrls.includes("a-bly.com/markets/")}
                className="px-4 py-2.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap flex items-center gap-2"
              >
                {ablyMarketLoading ? (
                  <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> 조회 중</>
                ) : "상품 목록 조회"}
              </button>
            </div>

            {/* 마켓 상품 목록 결과 */}
            {ablyMarketProducts.length > 0 && (
              <div className="mt-3 border border-indigo-200 bg-indigo-50 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="text-sm font-semibold text-indigo-900">{ablyMarketName}</p>
                    <p className="text-xs text-indigo-600">{ablyMarketProducts.length}개 상품 발견</p>
                  </div>
                  <button
                    onClick={() => handleAblyMarketCrawl(ablyMarketProducts)}
                    disabled={ablyCrawling}
                    className="px-4 py-2 bg-indigo-700 text-white text-sm font-medium rounded-lg hover:bg-indigo-800 disabled:opacity-50 flex items-center gap-2"
                  >
                    {ablyCrawling ? (
                      <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> 크롤링 중...</>
                    ) : `전체 ${ablyMarketProducts.length}개 크롤링`}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                  {ablyMarketProducts.map((url, i) => {
                    const sno = url.match(/goods\/(\d+)/)?.[1] ?? "";
                    return (
                      <span key={i} className="px-2 py-0.5 bg-white text-xs text-indigo-700 rounded border border-indigo-200 font-mono">
                        {sno}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 구분선 */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-xs text-gray-400">또는</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

          {/* 개별 상품 URL 입력 */}
          <div>
            <h2 className="text-base font-semibold text-dark mb-1">개별 상품 URL</h2>
            <p className="text-xs text-gray-500 mb-3">상품 URL을 직접 입력합니다. 줄바꿈으로 여러 개 입력 가능.</p>
            <textarea
              value={ablyUrls}
              onChange={(e) => setAblyUrls(e.target.value)}
              placeholder={"https://m.a-bly.com/goods/13562037\nhttps://m.a-bly.com/goods/12345678"}
              rows={4}
              className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 font-mono"
            />
            <div className="flex items-center gap-3 mt-3">
              <button
                onClick={handleAblyCrawl}
                disabled={ablyCrawling || !ablyUrls.trim()}
                className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50"
              >
                {ablyCrawling ? (
                  <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> 크롤링 중...</>
                ) : "크롤링 시작"}
              </button>
              {ablyCrawled.length > 0 && (
                <span className="text-sm text-green-600 font-medium">
                  {ablyCrawled.length}개 상품 파싱 완료
                </span>
              )}
            </div>
          </div>

          {/* 크롤링 진행 상황 */}
          {ablyCrawlProgress && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                  <span className="text-sm font-medium text-blue-800">
                    크롤링 중 {ablyCrawlProgress.current} / {ablyCrawlProgress.total}
                  </span>
                </div>
                <span className="text-xs text-blue-600">
                  {Math.round((ablyCrawlProgress.current / ablyCrawlProgress.total) * 100)}%
                </span>
              </div>
              <div className="h-2 bg-blue-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all duration-300 rounded-full"
                  style={{ width: `${(ablyCrawlProgress.current / ablyCrawlProgress.total) * 100}%` }}
                />
              </div>
              {ablyCrawlProgress.lastProduct && (
                <p className="text-xs text-blue-600 mt-1.5 truncate">
                  최근: {ablyCrawlProgress.lastProduct}...
                </p>
              )}
            </div>
          )}

          {/* 크롤링 결과 미리보기 */}
          {ablyCrawled.length > 0 && (
            <div className="mt-5 space-y-3">
              {ablyCrawled.map((p, i) => (
                <div key={i} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex gap-4">
                    {p.coverImages[0] && (
                      <img
                        src={p.coverImages[0]}
                        alt=""
                        className="w-20 h-25 object-cover rounded-lg flex-shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-dark truncate">{p.name}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{p.brand} · {p.category}</p>
                      <div className="flex gap-3 mt-1 text-sm">
                        <span className="font-bold text-dark">{p.price.toLocaleString("ko-KR")}원</span>
                        {p.consumerPrice > p.price && (
                          <span className="text-gray-400 line-through text-xs">{p.consumerPrice.toLocaleString("ko-KR")}원</span>
                        )}
                        {p.discountRate > 0 && (
                          <span className="text-red-500 text-xs font-medium">{p.discountRate}%</span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {p.options.map((opt, oi) => (
                          <div key={oi} className="text-xs">
                            <span className="text-gray-400">{opt.name}:</span>{" "}
                            <span className="text-gray-600">{opt.values.slice(0, 5).join(", ")}{opt.values.length > 5 ? ` 외 ${opt.values.length - 5}개` : ""}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-3 mt-1 text-xs text-gray-400">
                        <span>커버 {p.coverImages.length}장</span>
                        <span>상세 {p.detailImageUrls.length}장</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 업로드 영역 — 엑셀 모드 (사방넷/무센트) */}
      {mode !== "ably" && (
      <div className="bg-white rounded-xl shadow-md p-6 border border-gray-100 -mt-[1px]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-dark">
            {mode === "sabangnet" ? "엑셀 대량 업로드 (사방넷)" : "엑셀 대량 업로드 (무센트)"}
          </h2>
          {mode === "sabangnet" && (
            <a
              href="/templates/sabangnet-template.xlsx"
              className="text-sm text-primary hover:underline"
              download
            >
              템플릿 다운로드
            </a>
          )}
        </div>

        {/* 드래그 앤 드롭 영역 */}
        <label
          className="flex flex-col items-center justify-center w-full border-2 border-dashed border-gray-300 rounded-xl p-10 cursor-pointer hover:border-primary hover:bg-primary/5 transition-colors"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (!file) return;
            const input = fileInputRef.current;
            if (!input) return;
            const dt = new DataTransfer();
            dt.items.add(file);
            input.files = dt.files;
            input.dispatchEvent(new Event("change", { bubbles: true }));
          }}
        >
          <svg className="w-12 h-12 text-gray-400 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          <p className="text-sm font-medium text-gray-700 mb-1">
            파일을 드래그하거나 클릭하여 선택
          </p>
          <p className="text-xs text-gray-400 mb-4">
            {mode === "sabangnet" ? "사방넷 형식" : "무센트 형식"} .xlsx / .xls 지원
          </p>
          <span className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-700 transition-colors">
            파일 선택
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={handleFileChange}
          />
        </label>

        {fileName && (
          <p className="mt-3 text-sm text-gray-600 text-center">
            📄 {fileName}
            {rows.length > 0 && (
              <span className="ml-2 px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs">
                {rows.length}개 행 인식됨
              </span>
            )}
          </p>
        )}

        {/* 컬럼 매핑 안내 */}
        <div className="mt-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
          <p className="text-xs font-medium text-gray-600 mb-2">
            {mode === "sabangnet" ? "인식 가능한 주요 컬럼명" : "무센트 엑셀 컬럼 순서 (고정)"}
          </p>
          <div className="flex flex-wrap gap-1">
            {(mode === "sabangnet"
              ? [
                  "사방넷상품코드", "상품명", "판매가", "할인율",
                  "진열상태", "판매상태", "대표이미지", "추가이미지1~5",
                  "옵션명(1)", "옵션값(1)", "옵션명(2)", "옵션값(2)",
                  "기본재고", "상품상세", "제조사", "원산지", "A/S정보",
                ]
              : [
                  "자체상품코드", "상품명", "컬러", "사이즈",
                  "혼용율", "제조국", "판매가", "URL*공식사이트",
                ]
            ).map((col) => (
              <span key={col} className="px-2 py-0.5 bg-white border border-gray-200 text-xs text-gray-600 rounded">
                {col}
              </span>
            ))}
          </div>
          {mode === "sabangnet" && (
            <p className="text-xs text-orange-600 mt-2">
              ※ HTML 상세설명 내 이미지는 자동으로 Supabase에 재업로드됩니다.
            </p>
          )}
          {mode === "moocent" && (
            <p className="text-xs text-orange-600 mt-2">
              ※ URL*공식사이트 컬럼의 URL이 대표이미지로 사용됩니다.
            </p>
          )}
        </div>
      </div>
      )}

      {/* SKU 중복 체크 결과 (무센트 모드) */}
      {mode === "moocent" && rows.length > 0 && !results && (skuChecking || skuCheckResults.length > 0) && (() => {
        const allChecks = skuCheckResults;
        const bothExist = allChecks.filter((c) => c.krExists && c.vnExists);
        const krOnly = allChecks.filter((c) => c.krExists && !c.vnExists);
        const vnOnly = allChecks.filter((c) => !c.krExists && c.vnExists);
        const noneExist = allChecks.filter((c) => !c.krExists && !c.vnExists);

        return (
          <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200">
              <h2 className="text-base font-semibold text-dark">
                {skuChecking ? (
                  <span className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    SKU 중복 검사 중...
                  </span>
                ) : (
                  <>SKU 중복 검사 결과</>
                )}
              </h2>
              {!skuChecking && (
                <div className="flex gap-3 mt-2">
                  <span className="px-2.5 py-1 bg-green-50 text-green-700 text-xs font-medium rounded-full border border-green-200">
                    신규 {noneExist.length}개
                  </span>
                  <span className="px-2.5 py-1 bg-gray-100 text-gray-600 text-xs font-medium rounded-full border border-gray-200">
                    KR+VN 등록됨 {bothExist.length}개
                  </span>
                  {krOnly.length > 0 && (
                    <span className="px-2.5 py-1 bg-blue-50 text-blue-700 text-xs font-medium rounded-full border border-blue-200">
                      KR만 {krOnly.length}개
                    </span>
                  )}
                  {vnOnly.length > 0 && (
                    <span className="px-2.5 py-1 bg-purple-50 text-purple-700 text-xs font-medium rounded-full border border-purple-200">
                      VN만 {vnOnly.length}개
                    </span>
                  )}
                </div>
              )}
            </div>

            {!skuChecking && (
              <div className="max-h-[500px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                    <tr>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600">SKU</th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600">상품명</th>
                      <th className="px-4 py-2.5 text-center text-xs font-semibold text-gray-600">KR</th>
                      <th className="px-4 py-2.5 text-center text-xs font-semibold text-gray-600">VN</th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600">상태</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {/* 신규 (등록 안됨) */}
                    {noneExist.map((c) => {
                      const row = rows.find((r) => (r.sku || r.productCode) === c.sku);
                      return (
                        <tr key={c.sku} className="bg-green-50/30">
                          <td className="px-4 py-2 font-mono text-xs text-blue-700">{c.sku}</td>
                          <td className="px-4 py-2 text-sm truncate max-w-[200px]">{row?.displayName ?? "-"}</td>
                          <td className="px-4 py-2 text-center text-gray-300">-</td>
                          <td className="px-4 py-2 text-center text-gray-300">-</td>
                          <td className="px-4 py-2">
                            <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full font-medium">신규</span>
                          </td>
                        </tr>
                      );
                    })}
                    {/* KR만 등록됨 */}
                    {krOnly.map((c) => (
                      <tr key={c.sku} className="bg-blue-50/30">
                        <td className="px-4 py-2 font-mono text-xs text-blue-700">{c.sku}</td>
                        <td className="px-4 py-2 text-sm truncate max-w-[200px]">{c.krDisplayName ?? "-"}</td>
                        <td className="px-4 py-2 text-center text-green-600 font-bold">O</td>
                        <td className="px-4 py-2 text-center text-red-400 font-bold">X</td>
                        <td className="px-4 py-2">
                          <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full font-medium">KR만 등록</span>
                        </td>
                      </tr>
                    ))}
                    {/* VN만 등록됨 */}
                    {vnOnly.map((c) => (
                      <tr key={c.sku} className="bg-purple-50/30">
                        <td className="px-4 py-2 font-mono text-xs text-blue-700">{c.sku}</td>
                        <td className="px-4 py-2 text-sm truncate max-w-[200px]">{c.vnDisplayName ?? "-"}</td>
                        <td className="px-4 py-2 text-center text-red-400 font-bold">X</td>
                        <td className="px-4 py-2 text-center text-green-600 font-bold">O</td>
                        <td className="px-4 py-2">
                          <span className="px-2 py-0.5 bg-purple-100 text-purple-700 text-xs rounded-full font-medium">VN만 등록</span>
                        </td>
                      </tr>
                    ))}
                    {/* KR+VN 모두 등록됨 */}
                    {bothExist.map((c) => (
                      <tr key={c.sku} className="bg-gray-50/50">
                        <td className="px-4 py-2 font-mono text-xs text-gray-500">{c.sku}</td>
                        <td className="px-4 py-2 text-sm text-gray-500 truncate max-w-[200px]">{c.krDisplayName ?? "-"}</td>
                        <td className="px-4 py-2 text-center text-green-600 font-bold">O</td>
                        <td className="px-4 py-2 text-center text-green-600 font-bold">O</td>
                        <td className="px-4 py-2">
                          <span className="px-2 py-0.5 bg-gray-200 text-gray-600 text-xs rounded-full font-medium">등록 완료</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}

      {/* 매칭 미리보기 — 상품 그룹화 결과 */}
      {rows.length > 0 && !results && (() => {
        // SKU 기준 그룹화 (서버 로직과 동일)
        const grouped = new Map<string, SabangnetRow[]>();
        for (const row of rows) {
          const key = row.sku || row.productCode || `AUTO-${Math.random()}`;
          if (!grouped.has(key)) grouped.set(key, []);
          grouped.get(key)!.push(row);
        }
        const groups = Array.from(grouped.entries());

        return (
          <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200">
              <h2 className="text-base font-semibold text-dark">
                매칭 미리보기 — <span className="text-primary">{groups.length}개</span> 상품,{" "}
                <span className="text-gray-500">{rows.length}개</span> 행
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                같은 자체상품코드(SKU) 행은 하나의 상품으로 그룹화되며, 컬러/사이즈가 옵션으로 매핑됩니다.
              </p>
            </div>
            <div className="divide-y divide-gray-100 max-h-[500px] overflow-y-auto">
              {groups.map(([sku, gRows], gi) => {
                const first = gRows[0];
                // 옵션값 수집
                const colors = [...new Set(gRows.map((r) => r.option1Values).filter(Boolean))];
                const sizes = [...new Set(gRows.map((r) => r.option2Values).filter(Boolean))];
                return (
                  <div key={gi} className="px-5 py-3 hover:bg-gray-50">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-mono bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                            {sku}
                          </span>
                          <span className="text-sm font-medium text-dark truncate">{first.displayName}</span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                          <span>판매가 <b className="text-dark">{first.displayPrice.toLocaleString("ko-KR")}원</b></span>
                          {first.material && <span>소재: {first.material}</span>}
                          {first.manufacturingCountry && <span>제조국: {first.manufacturingCountry}</span>}
                          {first.crawlUrl && (
                            <a href={first.crawlUrl} target="_blank" rel="noreferrer" className="text-blue-500 hover:underline" onClick={(e) => e.stopPropagation()}>
                              공식 URL
                            </a>
                          )}
                        </div>
                      </div>
                      <span className="text-xs text-gray-400 whitespace-nowrap">{gRows.length}행</span>
                    </div>

                    {/* 옵션 조합 */}
                    {(colors.length > 0 || sizes.length > 0) && (
                      <div className="mt-2 flex flex-wrap gap-3">
                        {colors.length > 0 && (
                          <div className="flex items-center gap-1 text-xs">
                            <span className="text-gray-400">컬러:</span>
                            {colors.map((c) => (
                              <span key={c} className="px-1.5 py-0.5 bg-pink-50 text-pink-700 rounded">{c}</span>
                            ))}
                          </div>
                        )}
                        {sizes.length > 0 && (
                          <div className="flex items-center gap-1 text-xs">
                            <span className="text-gray-400">사이즈:</span>
                            {sizes.map((s) => (
                              <span key={s} className="px-1.5 py-0.5 bg-indigo-50 text-indigo-700 rounded">{s}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* 옵션 행별 상세 */}
                    {gRows.length > 1 && (
                      <div className="mt-2 grid grid-cols-[auto_auto_1fr] gap-x-3 gap-y-0.5 text-xs text-gray-500">
                        {gRows.map((r, ri) => (
                          <div key={ri} className="contents">
                            <span className="text-gray-300">{ri + 1}</span>
                            <span>{r.option1Values || "-"} / {r.option2Values || "-"}</span>
                            <span className="text-right">{r.displayPrice.toLocaleString("ko-KR")}원</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* VN 누락 검사 패널 — KR 마켓에서만 표시 */}
      {rows.length > 0 && !results && country === "KR" && (
        <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-dark flex items-center gap-2">
                <span>🔍</span> VN 누락 검사 &amp; 정리
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                엑셀의 SKU 중 KR 등록은 됐지만 VN 클론이 없는 상품을 찾아 자동으로 비활성화합니다.
              </p>
            </div>
            {!scanResult && (
              <button
                onClick={handleScan}
                disabled={scanning}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {scanning ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    검사 중...
                  </>
                ) : (
                  "검사 실행"
                )}
              </button>
            )}
          </div>

          {/* 검사 결과 */}
          {scanResult && (
            <div className="border-t border-gray-100">
              {scanResult.problematic.length === 0 ? (
                <div className="px-5 py-4 flex items-center gap-2 text-green-700">
                  <span className="text-lg">✅</span>
                  <span className="text-sm font-medium">모든 상품에 KR·VN이 정상 등록되어 있습니다.</span>
                </div>
              ) : (
                <>
                  <div className="px-5 py-3 bg-orange-50 border-b border-orange-100 flex items-center justify-between gap-4">
                    <p className="text-sm font-medium text-orange-800">
                      ⚠️ KR은 있지만 VN이 없는 상품 {scanResult.problematic.length}개 — DB에서 비활성화 완료
                    </p>
                    <button
                      onClick={() => handleReregister(new Set(scanResult.problematic.map((p) => p.sku)))}
                      disabled={uploading}
                      className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      {uploading ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          재등록 중...
                        </>
                      ) : (
                        `📤 ${scanResult.problematic.length}개 재등록 실행`
                      )}
                    </button>
                  </div>
                  <div className="divide-y divide-gray-100 max-h-56 overflow-y-auto">
                    {scanResult.problematic.map((p, i) => (
                      <div key={i} className="px-5 py-2.5 flex items-center gap-3">
                        <span className="font-mono text-xs bg-orange-100 text-orange-800 px-2 py-0.5 rounded">
                          {p.sku}
                        </span>
                        <span className="text-sm text-gray-700 truncate">{p.displayName}</span>
                        <span className="ml-auto text-xs text-gray-400 whitespace-nowrap">KR 비활성화됨</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              <div className="px-5 py-3 border-t border-gray-100">
                <button
                  onClick={() => setScanResult(null)}
                  className="text-xs text-gray-400 hover:text-gray-600"
                >
                  다시 검사하기
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 미리보기 + 업로드 버튼 */}
      {rows.length > 0 && !results && (
        <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-dark">
                미리보기&nbsp;
                <span className="text-primary font-bold">{rows.length}개</span> 행
                {selectedIndexes.size !== rows.length && (
                  <span className="ml-2 text-sm font-normal text-orange-600">
                    ({selectedIndexes.size}개 선택됨)
                  </span>
                )}
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                체크박스로 원하는 행만 선택 후 업로드하세요
              </p>
            </div>
            <div className="flex items-center gap-2">
              {selectedIndexes.size > 0 && selectedIndexes.size < rows.length && (
                <button
                  onClick={() => setSelectedIndexes(new Set())}
                  className="px-3 py-1.5 text-xs text-gray-500 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  선택 해제
                </button>
              )}
              <button
                onClick={handleUpload}
                disabled={uploading || selectedIndexes.size === 0}
                className="flex items-center gap-2 px-5 py-2.5 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
              >
                {uploading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    업로드 중
                    {uploadProgress && ` (${uploadProgress.current}/${uploadProgress.total})`}
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    {selectedIndexes.size === rows.length
                      ? `전체 ${rows.length}개 업로드`
                      : `선택 ${selectedIndexes.size}개 업로드`}
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 진행률 바 */}
          {uploading && uploadProgress && (
            <div className="h-1.5 bg-gray-100">
              <div
                className="h-full bg-green-500 transition-all duration-300"
                style={{ width: `${(uploadProgress.current / uploadProgress.total) * 100}%` }}
              />
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-3 py-2.5 w-8">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      ref={(el) => { if (el) el.indeterminate = someSelected; }}
                      onChange={toggleAll}
                      className="w-4 h-4 rounded border-gray-300 text-primary cursor-pointer"
                    />
                  </th>
                  {(mode === "sabangnet"
                    ? ["#", "자체상품코드(SKU)", "상품명", "판매가", "TAG가", "옵션명1", "옵션값1", "옵션명2", "옵션값2", "이미지", "상세이미지"]
                    : ["#", "자체상품코드", "상품명", "컬러", "사이즈", "혼용율", "제조국", "판매가", "URL"]
                  ).map(
                    (h) => (
                      <th key={h} className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600 whitespace-nowrap">
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.slice(0, 20).map((row, i) => (
                  <tr
                    key={i}
                    onClick={() => toggleRow(i)}
                    className={`cursor-pointer transition-colors ${
                      selectedIndexes.has(i) ? "bg-blue-50 hover:bg-blue-100" : "hover:bg-gray-50"
                    }`}
                  >
                    <td className="px-3 py-2 w-8" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIndexes.has(i)}
                        onChange={() => toggleRow(i)}
                        className="w-4 h-4 rounded border-gray-300 text-primary cursor-pointer"
                      />
                    </td>
                    <td className="px-3 py-2 text-gray-400 text-xs">{i + 1}</td>
                    <td className="px-3 py-2 font-mono text-xs text-dark whitespace-nowrap">
                      {row.sku ? (
                        <span className="text-blue-700">{row.sku}</span>
                      ) : row.productCode ? (
                        <span className="text-gray-600">{row.productCode}</span>
                      ) : (
                        <span className="text-red-400">없음</span>
                      )}
                    </td>
                    <td className="px-3 py-2 max-w-[180px] truncate text-sm">
                      {row.displayName || <span className="text-red-400">없음</span>}
                    </td>
                    {mode === "sabangnet" ? (
                      <>
                        <td className="px-3 py-2 text-right font-medium whitespace-nowrap">
                          {row.displayPrice.toLocaleString("ko-KR")}
                        </td>
                        <td className="px-3 py-2 text-right text-xs text-gray-400 whitespace-nowrap line-through">
                          {row.consumerPrice ? row.consumerPrice.toLocaleString("ko-KR") : "-"}
                        </td>
                        <td className="px-3 py-2 text-xs text-gray-600 whitespace-nowrap">
                          {row.option1Name || <span className="text-red-400">없음</span>}
                        </td>
                        <td className="px-3 py-2 max-w-[140px] truncate text-xs text-gray-500">
                          {row.option1Values || "-"}
                        </td>
                        <td className="px-3 py-2 text-xs text-gray-600 whitespace-nowrap">
                          {row.option2Name || <span className="text-gray-300">-</span>}
                        </td>
                        <td className="px-3 py-2 max-w-[120px] truncate text-xs text-gray-500">
                          {row.option2Values || "-"}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {(row.imageUrls?.length ?? 0) > 0 ? (
                            <span className="text-xs text-blue-600">
                              {row.imageUrls!.length}개
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {row.descriptionHtml ? (() => {
                            const cnt = (row.descriptionHtml.match(/src=["']?https?:/gi) ?? []).length;
                            return (
                              <span className="px-2 py-0.5 bg-orange-100 text-orange-700 text-xs rounded-full"
                                title={`${cnt}장 합성 → 1개 이미지로 업로드`}>
                                {cnt}장 → 합성
                              </span>
                            );
                          })() : (
                            <span className="text-xs text-gray-400">-</span>
                          )}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-3 py-2 text-xs text-gray-600">{row.option1Values || "-"}</td>
                        <td className="px-3 py-2 text-xs text-gray-600">{row.option2Values || "-"}</td>
                        <td className="px-3 py-2 text-xs text-gray-500 max-w-[100px] truncate">{row.material || "-"}</td>
                        <td className="px-3 py-2 text-xs text-gray-500">{row.manufacturingCountry || "-"}</td>
                        <td className="px-3 py-2 text-right font-medium whitespace-nowrap">
                          {row.displayPrice.toLocaleString("ko-KR")}
                        </td>
                        <td className="px-3 py-2 text-xs text-blue-500 max-w-[120px] truncate">
                          {row.crawlUrl ? (
                            <a href={row.crawlUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="hover:underline">
                              링크
                            </a>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > 20 && (
              <div className="p-3 text-center text-xs text-gray-500 border-t border-gray-100">
                표시: 20개 / 전체: {rows.length}개
                {selectedIndexes.size !== rows.length && (
                  <span className="ml-2 text-orange-600">
                    · 선택 {selectedIndexes.size}개 (미표시 선택 {Math.max(0, selectedIndexes.size - 20)}개 포함)
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 업로드 결과 */}
      {results && (() => {
        const dupeResults = results.results.filter((r) => !r.success && r.error?.includes("중복"));
        const errorResults = results.results.filter((r) => !r.success && !r.error?.includes("중복"));
        const dupeCount = dupeResults.length;
        const pureFailCount = errorResults.length;

        return (
        <div className="bg-white rounded-xl shadow-md p-6 border border-gray-100">
          <h2 className="text-lg font-semibold text-dark mb-4">업로드 결과</h2>

          {/* KR 결과 */}
          <div className="flex gap-3 mb-4">
            <div className="flex-1 px-4 py-4 bg-green-50 border border-green-200 rounded-xl text-center">
              <p className="text-3xl font-bold text-green-700">{results.successCount}</p>
              <p className="text-sm text-green-600 mt-1">등록 성공</p>
            </div>
            {dupeCount > 0 && (
              <div className="flex-1 px-4 py-4 bg-yellow-50 border border-yellow-200 rounded-xl text-center">
                <p className="text-3xl font-bold text-yellow-700">{dupeCount}</p>
                <p className="text-sm text-yellow-600 mt-1">KR+VN 이미 등록 (건너뜀)</p>
              </div>
            )}
            {pureFailCount > 0 && (
              <div className="flex-1 px-4 py-4 bg-red-50 border border-red-200 rounded-xl text-center">
                <p className="text-3xl font-bold text-red-700">{pureFailCount}</p>
                <p className="text-sm text-red-600 mt-1">등록 실패</p>
              </div>
            )}
          </div>

          {/* VN 클론 결과 (KR 마켓일 때만 표시) */}
          {country === "KR" && results.successCount > 0 && (() => {
            const vnSuccess = results.results.filter((r) => r.success && r.vnProductId).length;
            const vnFail = results.results.filter((r) => r.success && !r.vnProductId).length;
            return (
              <div className="flex gap-3 mb-5">
                <div className="flex-1 px-4 py-3 bg-purple-50 border border-purple-200 rounded-xl text-center">
                  <p className="text-2xl font-bold text-purple-700">{vnSuccess}</p>
                  <p className="text-sm text-purple-600 mt-0.5">VN 클론 성공</p>
                </div>
                <div className="flex-1 px-4 py-3 bg-orange-50 border border-orange-200 rounded-xl text-center">
                  <p className="text-2xl font-bold text-orange-700">{vnFail}</p>
                  <p className="text-sm text-orange-600 mt-0.5">VN 클론 미완료</p>
                </div>
              </div>
            );
          })()}

          {/* 중복 항목 */}
          {dupeCount > 0 && (
            <div className="mb-4">
              <p className="text-sm font-medium text-yellow-700 mb-2">KR+VN 이미 등록됨 — 건너뜀 ({dupeCount}개)</p>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {dupeResults.map((r, i) => (
                  <div key={i} className="text-xs bg-yellow-50 border border-yellow-100 px-3 py-2 rounded-lg">
                    <span className="font-medium font-mono text-yellow-800">{r.productCode}</span>
                    <span className="text-yellow-500 ml-2">KR·VN 모두 정상 등록됨</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 실패 항목 */}
          {pureFailCount > 0 && (
            <div className="mb-4">
              <p className="text-sm font-medium text-red-700 mb-2">등록 실패 항목 ({pureFailCount}개)</p>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {errorResults.map((r, i) => (
                  <div key={i} className="text-xs bg-red-50 border border-red-100 px-3 py-2 rounded-lg">
                    <span className="font-medium text-red-700">{r.productCode}</span>
                    <span className="text-red-500 ml-2">{r.error}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VN 클론 미완료 목록 */}
          {country === "KR" && results.results.filter((r) => r.success && !r.vnProductId).length > 0 && (
            <div className="mb-4">
              <p className="text-sm font-medium text-orange-700 mb-2">VN 클론 미완료 항목</p>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {results.results
                  .filter((r) => r.success && !r.vnProductId)
                  .map((r, i) => (
                    <div key={i} className="text-xs bg-orange-50 border border-orange-100 px-3 py-2 rounded-lg">
                      <span className="font-medium text-orange-700">{r.productCode}</span>
                      <span className="text-orange-500 ml-2">VN 자동 클론 실패 (수동 처리 필요)</span>
                    </div>
                  ))}
              </div>
            </div>
          )}

          <div className="flex gap-3">
            {results.successCount > 0 && (
              <Link
                href={`/admin/markets/${marketId}/products`}
                className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-primary-700 transition-colors"
              >
                상품 목록 보기
              </Link>
            )}
            <button
              onClick={() => {
                setResults(null);
                setRows([]);
                setFileName("");
              }}
              className="px-4 py-2 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200 transition-colors"
            >
              다시 업로드
            </button>
          </div>
        </div>
        );
      })()}
    </div>
  );
}
