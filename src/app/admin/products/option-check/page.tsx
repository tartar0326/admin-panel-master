"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  getMarketsForInspect,
  getProductIdsByMarkets,
  inspectOptionTranslations,
  inspectKrOptionTranslations,
  type MarketForInspect,
  type OptionInspectResult,
  type OptionInspectIssue,
} from "@/app/feature/products/actions/inspect-option-translations";
import {
  retranslateProductOptions,
  type RetranslateOptionResult,
} from "@/app/feature/products/actions/retranslate-product-options";
import {
  restoreKrProductOptions,
  type RestoreKrResult,
} from "@/app/feature/products/actions/restore-kr-product-options";

type FilterStatus = "all" | "ok" | "warning" | "error";

export default function OptionCheckPage() {
  const [markets, setMarkets] = useState<MarketForInspect[]>([]);
  const [selectedMarketIds, setSelectedMarketIds] = useState<Set<string>>(new Set());
  const [marketsLoading, setMarketsLoading] = useState(true);

  const [isChecking, setIsChecking] = useState(false);
  const [results, setResults] = useState<OptionInspectResult[] | null>(null);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("all");
  const [selectedIssueCode, setSelectedIssueCode] = useState<string>("all");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const [isRetranslating, setIsRetranslating] = useState(false);
  const [retranslateResult, setRetranslateResult] = useState<RetranslateOptionResult[] | null>(null);

  const [isCheckingKr, setIsCheckingKr] = useState(false);
  const [krResults, setKrResults] = useState<OptionInspectResult[] | null>(null);

  const [isRestoringKr, setIsRestoringKr] = useState(false);
  const [krRestoreResult, setKrRestoreResult] = useState<RestoreKrResult[] | null>(null);

  useEffect(() => {
    getMarketsForInspect()
      .then((data) => {
        setMarkets(data);
        setSelectedMarketIds(new Set(data.map((m) => m.id)));
      })
      .catch(() => alert("마켓 목록을 불러오지 못했습니다."))
      .finally(() => setMarketsLoading(false));
  }, []);

  const toggleMarket = (id: string) => {
    setSelectedMarketIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedMarketIds.size === markets.length) {
      setSelectedMarketIds(new Set());
    } else {
      setSelectedMarketIds(new Set(markets.map((m) => m.id)));
    }
  };

  const handleCheck = useCallback(async () => {
    if (selectedMarketIds.size === 0) {
      alert("마켓을 하나 이상 선택하세요.");
      return;
    }
    setIsChecking(true);
    setResults(null);
    setSelectedIssueCode("all");
    try {
      const productIds = await getProductIdsByMarkets([...selectedMarketIds]);
      if (productIds.length === 0) {
        alert("선택한 마켓에 상품이 없습니다.");
        return;
      }
      const data = await inspectOptionTranslations(productIds);
      setResults(data);
      setExpandedIds(new Set());
    } catch (e: unknown) {
      alert("체크 중 오류: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setIsChecking(false);
    }
  }, [selectedMarketIds]);

  const handleRetranslate = useCallback(async () => {
    if (!results) return;
    const problemIds = results.filter((r) => r.status !== "ok").map((r) => r.productId);
    if (problemIds.length === 0) return;

    setIsRetranslating(true);
    setRetranslateResult(null);
    try {
      const data = await retranslateProductOptions(problemIds);
      setRetranslateResult(data);
    } catch (e: unknown) {
      alert("재번역 중 오류: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setIsRetranslating(false);
    }
  }, [results]);

  const handleCheckKr = useCallback(async () => {
    if (selectedMarketIds.size === 0) {
      alert("마켓을 하나 이상 선택하세요.");
      return;
    }
    setIsCheckingKr(true);
    setKrResults(null);
    try {
      const productIds = await getProductIdsByMarkets([...selectedMarketIds]);
      if (productIds.length === 0) {
        alert("선택한 마켓에 상품이 없습니다.");
        return;
      }
      const data = await inspectKrOptionTranslations(productIds);
      setKrResults(data.filter((r) => r.status !== "ok"));
    } catch (e: unknown) {
      alert("KR 체크 중 오류: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setIsCheckingKr(false);
    }
  }, [selectedMarketIds]);

  const handleRestoreKr = useCallback(async () => {
    if (selectedMarketIds.size === 0) {
      alert("마켓을 하나 이상 선택하세요.");
      return;
    }
    setIsRestoringKr(true);
    setKrRestoreResult(null);
    try {
      const data = await restoreKrProductOptions([...selectedMarketIds]);
      setKrRestoreResult(data);
    } catch (e: unknown) {
      alert("KR 복원 중 오류: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setIsRestoringKr(false);
    }
  }, [selectedMarketIds]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const availableIssues = useMemo(() => {
    if (!results) return [];
    const issueMap = new Map<string, string>();
    results.forEach((r) => {
      r.issues.forEach((i) => {
        if (!issueMap.has(i.code)) issueMap.set(i.code, i.code);
      });
    });
    return Array.from(issueMap.entries()).map(([code]) => ({ code }));
  }, [results]);

  const filteredResults = useMemo(() => {
    if (!results) return null;
    let filtered = results;
    if (filterStatus !== "all") filtered = filtered.filter((r) => r.status === filterStatus);
    if (selectedIssueCode !== "all") {
      filtered = filtered.filter((r) => r.issues.some((i) => i.code === selectedIssueCode));
    }
    return filtered;
  }, [results, filterStatus, selectedIssueCode]);

  const grouped = useMemo(() => {
    if (!filteredResults) return {};
    return filteredResults.reduce<Record<string, { marketName: string; items: OptionInspectResult[] }>>(
      (acc, r) => {
        const key = r.marketId || "unknown";
        if (!acc[key]) acc[key] = { marketName: r.marketName, items: [] };
        acc[key].items.push(r);
        return acc;
      },
      {}
    );
  }, [filteredResults]);

  const totalOk = results?.filter((r) => r.status === "ok").length ?? 0;
  const totalWarning = results?.filter((r) => r.status === "warning").length ?? 0;
  const totalError = results?.filter((r) => r.status === "error").length ?? 0;

  return (
    <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
      {/* 헤더 */}
      <div className="flex items-center gap-3">
        <Link href="/admin/products" className="text-gray-400 hover:text-gray-600 text-sm">
          ← 상품 관리
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">🌐 옵션 번역 체크</h1>
      </div>
      <p className="text-sm text-gray-500 -mt-4">
        상품 옵션명/옵션값에 한글이 남아있는지 베트남어 번역 상태를 검사합니다.
      </p>

      {/* 마켓 선택 */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-gray-800">검사 범위 선택</h2>
          {!marketsLoading && (
            <button onClick={toggleAll} className="text-sm text-blue-600 hover:underline">
              {selectedMarketIds.size === markets.length ? "전체 해제" : "전체 선택"}
            </button>
          )}
        </div>

        {marketsLoading ? (
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-violet-500" />
            마켓 목록 불러오는 중...
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {markets.map((m) => (
              <label
                key={m.id}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border cursor-pointer text-sm transition-colors ${
                  selectedMarketIds.has(m.id)
                    ? "bg-violet-50 border-violet-400 text-violet-700 font-medium"
                    : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                }`}
              >
                <input
                  type="checkbox"
                  className="w-3.5 h-3.5 rounded border-gray-300 text-violet-600 focus:ring-violet-500"
                  checked={selectedMarketIds.has(m.id)}
                  onChange={() => toggleMarket(m.id)}
                />
                {m.enName}
              </label>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={handleCheck}
            disabled={isChecking || marketsLoading || selectedMarketIds.size === 0}
            className="px-5 py-2.5 bg-violet-500 text-white rounded-lg hover:bg-violet-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2 text-sm font-bold shadow-sm transition-all active:scale-95"
          >
            {isChecking ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                체크 중...
              </>
            ) : (
              "🌐 VN 옵션 체크"
            )}
          </button>
          <button
            onClick={handleCheckKr}
            disabled={isCheckingKr || marketsLoading || selectedMarketIds.size === 0}
            className="px-5 py-2.5 bg-rose-500 text-white rounded-lg hover:bg-rose-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2 text-sm font-bold shadow-sm transition-all active:scale-95"
          >
            {isCheckingKr ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                체크 중...
              </>
            ) : (
              "🇰🇷 KR 옵션 이상 체크"
            )}
          </button>
        </div>
      </div>

      {/* 결과 */}
      {results && (
        <div className="space-y-4 animate-in fade-in slide-in-from-top-4 duration-500">
          {/* 재번역 버튼 영역 */}
          {results.some((r) => r.status !== "ok") && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-amber-800">
                  번역 문제 상품 {results.filter((r) => r.status !== "ok").length}개 발견
                </p>
                <p className="text-xs text-amber-600 mt-0.5">
                  정적 매핑 → AI 번역 순으로 자동 재번역합니다. 옵션명/값/variant meta 모두 업데이트됩니다.
                </p>
              </div>
              <button
                onClick={handleRetranslate}
                disabled={isRetranslating}
                className="shrink-0 px-5 py-2.5 bg-amber-500 text-white rounded-lg hover:bg-amber-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2 text-sm font-bold shadow-sm transition-all active:scale-95"
              >
                {isRetranslating ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                    재번역 중...
                  </>
                ) : (
                  "🔄 문제 상품 재번역"
                )}
              </button>
            </div>
          )}

          {/* 재번역 결과 요약 */}
          {retranslateResult && (
            <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm space-y-2">
              <h3 className="text-sm font-bold text-gray-800">재번역 결과</h3>
              <div className="flex flex-wrap gap-3 text-xs">
                <span className="text-green-700 font-medium">
                  ✅ 성공 {retranslateResult.filter((r) => r.success).length}개
                </span>
                {retranslateResult.filter((r) => !r.success).length > 0 && (
                  <span className="text-red-600 font-medium">
                    ❌ 실패 {retranslateResult.filter((r) => !r.success).length}개
                  </span>
                )}
                <span className="text-gray-500">
                  옵션명 {retranslateResult.reduce((s, r) => s + r.updatedOptionNames, 0)}건 /
                  옵션값 {retranslateResult.reduce((s, r) => s + r.updatedOptionValues, 0)}건 /
                  variant {retranslateResult.reduce((s, r) => s + r.updatedVariants, 0)}건 수정
                </span>
              </div>
              <button
                onClick={handleCheck}
                disabled={isChecking}
                className="text-xs text-violet-600 hover:underline font-medium"
              >
                재번역 후 다시 체크하기 →
              </button>
            </div>
          )}

          {/* 요약 및 필터 */}
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <h2 className="font-bold text-gray-900 flex items-center gap-2">
                📊 체크 요약
                <span className="text-sm font-normal text-gray-500">(총 {results.length}개 상품)</span>
              </h2>
              <div className="flex items-center gap-1.5 p-1 bg-gray-100 rounded-lg self-start">
                {(["all", "ok", "warning", "error"] as FilterStatus[]).map((status) => (
                  <button
                    key={status}
                    onClick={() => setFilterStatus(status)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                      filterStatus === status
                        ? "bg-white text-gray-900 shadow-sm"
                        : "text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    {status === "all" && `전체 ${results.length}`}
                    {status === "ok" && `✅ 정상 ${totalOk}`}
                    {status === "warning" && `⚠️ 경고 ${totalWarning}`}
                    {status === "error" && `❌ 문제 ${totalError}`}
                  </button>
                ))}
              </div>
            </div>

            {availableIssues.length > 0 && (
              <div className="flex items-center gap-3 pt-3 border-t border-gray-100">
                <span className="text-xs font-bold text-gray-500 shrink-0">이슈 종류 필터:</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setSelectedIssueCode("all")}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-full border transition-all ${
                      selectedIssueCode === "all"
                        ? "bg-gray-800 border-gray-800 text-white"
                        : "bg-white border-gray-300 text-gray-600 hover:border-gray-400"
                    }`}
                  >
                    전체 이슈
                  </button>
                  {availableIssues.map((issue) => (
                    <button
                      key={issue.code}
                      onClick={() => setSelectedIssueCode(issue.code)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-full border transition-all ${
                        selectedIssueCode === issue.code
                          ? "bg-violet-600 border-violet-600 text-white shadow-sm"
                          : "bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      {issue.code} ({results.filter((r) => r.issues.some((i) => i.code === issue.code)).length})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 마켓별 테이블 */}
          <div className="space-y-6">
            {Object.entries(grouped).length === 0 ? (
              <div className="text-center py-16 bg-white rounded-xl border border-dashed border-gray-300 text-gray-400">
                <div className="text-4xl mb-3">🌐</div>
                <div className="text-sm font-medium">필터 조건에 맞는 상품이 없습니다.</div>
                <button
                  onClick={() => { setFilterStatus("all"); setSelectedIssueCode("all"); }}
                  className="mt-4 text-xs text-blue-600 hover:underline"
                >
                  필터 초기화
                </button>
              </div>
            ) : (
              Object.entries(grouped).map(([marketId, { marketName, items }]) => {
                const okCount = items.filter((r) => r.status === "ok").length;
                const warnCount = items.filter((r) => r.status === "warning").length;
                const errCount = items.filter((r) => r.status === "error").length;

                return (
                  <div key={marketId} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                    <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-gray-900">{marketName}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] px-1.5 py-0.5 bg-green-50 text-green-600 rounded border border-green-100 font-bold">
                            정상 {okCount}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 bg-yellow-50 text-yellow-600 rounded border border-yellow-100 font-bold">
                            경고 {warnCount}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 bg-red-50 text-red-600 rounded border border-red-100 font-bold">
                            문제 {errCount}
                          </span>
                        </div>
                      </div>
                      <span className="text-xs text-gray-400 font-medium">총 {items.length}개 상품</span>
                    </div>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-100 text-gray-500 text-[11px] uppercase tracking-wider bg-gray-50/50">
                          <th className="px-4 py-2.5 text-left font-bold">상품 ID</th>
                          <th className="px-4 py-2.5 text-left font-bold">상품명</th>
                          <th className="px-4 py-2.5 text-center font-bold">상태</th>
                          <th className="px-4 py-2.5 text-left font-bold">이슈 정보</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((r) => (
                          <React.Fragment key={r.productId}>
                            <tr
                              className={`border-b border-gray-50 hover:bg-gray-50 transition-colors ${
                                r.status === "error"
                                  ? "bg-red-50/20"
                                  : r.status === "warning"
                                  ? "bg-yellow-50/20"
                                  : ""
                              }`}
                            >
                              <td className="px-4 py-3.5 font-mono text-[11px] text-gray-700 select-all">
                                {r.productId}
                              </td>
                              <td className="px-4 py-3.5 text-xs text-gray-800 max-w-[200px] truncate" title={r.productName}>
                                {r.productName || "-"}
                              </td>
                              <td className="px-4 py-3.5 text-center">
                                {r.status === "ok" ? (
                                  <span className="text-green-600 drop-shadow-sm">✅</span>
                                ) : r.status === "warning" ? (
                                  <span className="text-yellow-600 drop-shadow-sm">⚠️</span>
                                ) : (
                                  <span className="text-red-600 drop-shadow-sm">❌</span>
                                )}
                              </td>
                              <td className="px-4 py-3.5">
                                {r.status !== "ok" && (
                                  <button
                                    onClick={() => toggleExpand(r.productId)}
                                    className="text-[11px] text-violet-600 hover:text-violet-800 hover:underline font-bold transition-colors"
                                  >
                                    {expandedIds.has(r.productId)
                                      ? "접기 ▲"
                                      : `상세 이슈 (${r.issues.length}) ▼`}
                                  </button>
                                )}
                              </td>
                            </tr>
                            {r.status !== "ok" && expandedIds.has(r.productId) && (
                              <tr
                                className={`border-b border-gray-100 ${
                                  r.status === "error" ? "bg-red-50/40" : "bg-yellow-50/40"
                                }`}
                              >
                                <td colSpan={4} className="px-6 py-5">
                                  <ul className="space-y-2.5">
                                    {r.issues.map((issue: OptionInspectIssue, i) => (
                                      <li
                                        key={i}
                                        className={`text-[12px] flex items-start gap-2.5 ${
                                          issue.severity === "error" ? "text-red-700" : "text-yellow-900"
                                        } ${selectedIssueCode === issue.code ? "font-bold ring-2 ring-violet-400 ring-offset-2 rounded px-1 bg-white/50" : ""}`}
                                      >
                                        <span
                                          className={`font-mono px-2 py-0.5 rounded shrink-0 text-[10px] font-black border shadow-sm ${
                                            issue.severity === "error"
                                              ? "bg-red-100 border-red-200"
                                              : "bg-yellow-100 border-yellow-200"
                                          }`}
                                        >
                                          {issue.code}
                                        </span>
                                        <span className="leading-relaxed">{issue.message}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* KR 옵션 이상 체크 결과 */}
      {krResults !== null && (
        <div className="space-y-4 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-rose-800 flex items-center gap-2">
                🇰🇷 KR 상품 옵션 이상 체크 결과
                <span className="text-sm font-normal text-gray-500">
                  (문제 {krResults.length}개 상품)
                </span>
              </h2>
              {krResults.length > 0 && (
                <button
                  onClick={handleRestoreKr}
                  disabled={isRestoringKr}
                  className="px-4 py-2 bg-rose-600 text-white rounded-lg hover:bg-rose-700 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2 text-sm font-bold shadow-sm transition-all active:scale-95"
                >
                  {isRestoringKr ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                      복원 중...
                    </>
                  ) : (
                    "🔧 KR 옵션 복원"
                  )}
                </button>
              )}
            </div>

            {krRestoreResult && (
              <div className="mb-3 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs space-y-1">
                <p className="font-bold text-rose-800">복원 결과</p>
                <div className="flex flex-wrap gap-3 text-rose-700">
                  <span>✅ 성공 {krRestoreResult.filter((r) => r.success).length}개</span>
                  {krRestoreResult.filter((r) => !r.success).length > 0 && (
                    <span className="text-red-600">❌ 실패 {krRestoreResult.filter((r) => !r.success).length}개</span>
                  )}
                  <span>
                    옵션명 {krRestoreResult.reduce((s, r) => s + r.restoredOptionNames, 0)}건 /
                    옵션값 {krRestoreResult.reduce((s, r) => s + r.restoredOptionValues, 0)}건 /
                    variant {krRestoreResult.reduce((s, r) => s + r.restoredVariants, 0)}건 복원
                  </span>
                </div>
                <button
                  onClick={handleCheckKr}
                  disabled={isCheckingKr}
                  className="text-xs text-rose-600 hover:underline font-medium"
                >
                  복원 후 다시 체크하기 →
                </button>
              </div>
            )}

            {krResults.length === 0 ? (
              <p className="text-sm text-green-700 font-medium">✅ 이상 없음 — 모든 KR 상품 옵션이 정상입니다.</p>
            ) : (
              <div className="space-y-3">
                {krResults.map((r) => (
                  <div key={r.productId} className="border border-rose-100 rounded-lg overflow-hidden">
                    <div className="px-4 py-2 bg-rose-50 flex items-center gap-3">
                      <span className="font-mono text-[11px] text-gray-500 select-all">{r.productId}</span>
                      <span className="text-sm font-medium text-gray-800 truncate">{r.productName || "-"}</span>
                      <span className="text-xs text-gray-400 ml-auto">{r.marketName}</span>
                    </div>
                    <ul className="px-4 py-3 space-y-1.5">
                      {r.issues.map((issue, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-red-700">
                          <span className="font-mono bg-red-100 border border-red-200 px-1.5 py-0.5 rounded text-[10px] font-black shrink-0">
                            {issue.code}
                          </span>
                          <span>{issue.message}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
