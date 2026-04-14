"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  getMarketsForInspect,
  getProductIdsByMarkets,
  inspectDetailImages,
  type MarketForInspect,
  type InspectResult,
  type InspectIssue,
} from "@/app/feature/products/actions/inspect-detail-images";

type FilterStatus = "all" | "ok" | "warning" | "error";

export default function InspectDetailImagesPage() {
  const [markets, setMarkets] = useState<MarketForInspect[]>([]);
  const [selectedMarketIds, setSelectedMarketIds] = useState<Set<string>>(new Set());
  const [marketsLoading, setMarketsLoading] = useState(true);

  const [isInspecting, setIsInspecting] = useState(false);
  const [results, setResults] = useState<InspectResult[] | null>(null);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("all");
  const [selectedIssueCode, setSelectedIssueCode] = useState<string>("all");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [expandedJsonIds, setExpandedJsonIds] = useState<Set<string>>(new Set());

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

  const handleInspect = useCallback(async () => {
    if (selectedMarketIds.size === 0) {
      alert("마켓을 하나 이상 선택하세요.");
      return;
    }
    setIsInspecting(true);
    setResults(null);
    setSelectedIssueCode("all"); // 검사 시작 시 이슈 필터 초기화
    try {
      const productIds = await getProductIdsByMarkets([...selectedMarketIds]);
      if (productIds.length === 0) {
        alert("선택한 마켓에 상품이 없습니다.");
        return;
      }
      const data = await inspectDetailImages(productIds);
      setResults(data);
      setExpandedIds(new Set());
    } catch (e: any) {
      alert("검사 중 오류: " + e.message);
    } finally {
      setIsInspecting(false);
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

  const toggleExpandJson = (id: string) => {
    setExpandedJsonIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // 결과에서 발생한 고유 이슈 종류 목록 추출
  const availableIssues = useMemo(() => {
    if (!results) return [];
    const issueMap = new Map<string, string>();
    results.forEach((r) => {
      r.issues.forEach((i) => {
        if (!issueMap.has(i.code)) {
          // 메시지에서 가변적인 부분(청크 번호 등)을 제외한 핵심 내용만 추출 시도
          const msgParts = i.message.split(":");
          const baseMsg = msgParts.length > 1 ? msgParts[msgParts.length - 1].trim() : i.message;
          issueMap.set(i.code, baseMsg);
        }
      });
    });
    return Array.from(issueMap.entries()).map(([code, msg]) => ({ code, msg }));
  }, [results]);

  // 필터링된 결과 및 마켓별 그룹핑
  const filteredResults = useMemo(() => {
    if (!results) return null;
    let filtered = results;

    if (filterStatus !== "all") {
      filtered = filtered.filter((r) => r.status === filterStatus);
    }

    if (selectedIssueCode !== "all") {
      filtered = filtered.filter((r) =>
        r.issues.some((issue) => issue.code === selectedIssueCode)
      );
    }

    return filtered;
  }, [results, filterStatus, selectedIssueCode]);

  const grouped = useMemo(() => {
    if (!filteredResults) return {};
    return filteredResults.reduce<Record<string, { marketName: string; items: InspectResult[] }>>(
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
        <h1 className="text-2xl font-bold text-gray-900">상세 이미지 검사</h1>
      </div>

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
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500" />
            마켓 목록 불러오는 중...
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {markets.map((m) => (
              <label
                key={m.id}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border cursor-pointer text-sm transition-colors ${
                  selectedMarketIds.has(m.id)
                    ? "bg-blue-50 border-blue-400 text-blue-700 font-medium"
                    : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                }`}
              >
                <input
                  type="checkbox"
                  className="w-3.5 h-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  checked={selectedMarketIds.has(m.id)}
                  onChange={() => toggleMarket(m.id)}
                />
                {m.enName}
              </label>
            ))}
          </div>
        )}

        <button
          onClick={handleInspect}
          disabled={isInspecting || marketsLoading || selectedMarketIds.size === 0}
          className="px-5 py-2.5 bg-sky-500 text-white rounded-lg hover:bg-sky-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2 text-sm font-bold shadow-sm transition-all active:scale-95"
        >
          {isInspecting ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
              검사 중...
            </>
          ) : (
            "🔍 검사 시작"
          )}
        </button>
      </div>

      {/* 결과 */}
      {results && (
        <div className="space-y-4 animate-in fade-in slide-in-from-top-4 duration-500">
          {/* 요약 및 필터 섹션 */}
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <h2 className="font-bold text-gray-900 flex items-center gap-2">
                📊 검사 요약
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

            {/* 이슈 종류 필터 (추가됨) */}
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
                          ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                          : "bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      {issue.msg} ({results.filter(r => r.issues.some(i => i.code === issue.code)).length})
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
                <div className="text-4xl mb-3">🔍</div>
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
                const warningCount = items.filter((r) => r.status === "warning").length;
                const errorCount = items.filter((r) => r.status === "error").length;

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
                            경고 {warningCount}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 bg-red-50 text-red-600 rounded border border-red-100 font-bold">
                            문제 {errorCount}
                          </span>
                        </div>
                      </div>
                      <span className="text-xs text-gray-400 font-medium">총 {items.length}개 상품</span>
                    </div>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-100 text-gray-500 text-[11px] uppercase tracking-wider bg-gray-50/50">
                          <th className="px-4 py-2.5 text-left font-bold">상품 ID</th>
                          <th className="px-4 py-2.5 text-center font-bold">청크</th>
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
                              <td className="px-4 py-3.5 text-center text-gray-600 font-medium">
                                {r.chunkCount}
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
                                    className="text-[11px] text-blue-600 hover:text-blue-800 hover:underline font-bold transition-colors"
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
                                <td colSpan={4} className="px-6 py-5 space-y-4">
                                  <ul className="space-y-2.5">
                                    {r.issues.map((issue: InspectIssue, i) => (
                                      <li
                                        key={i}
                                        className={`text-[12px] flex items-start gap-2.5 ${
                                          issue.severity === "error" ? "text-red-700" : "text-yellow-900"
                                        } ${selectedIssueCode === issue.code ? "font-bold ring-2 ring-blue-400 ring-offset-2 rounded px-1 bg-white/50" : ""}`}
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
                                  {r.rawDescriptionData != null && (
                                    <div className="pt-3 border-t border-black/5">
                                      <button
                                        onClick={() => toggleExpandJson(r.productId)}
                                        className="text-[10px] uppercase tracking-widest font-black text-gray-400 hover:text-gray-700 transition-colors flex items-center gap-1.5"
                                      >
                                        {expandedJsonIds.has(r.productId) ? "[-] Hide Raw JSON Data" : "[+] Show Raw JSON Data"}
                                      </button>
                                      {expandedJsonIds.has(r.productId) && (
                                        <pre className="mt-3 text-[11px] bg-gray-900 text-green-400 p-4 rounded-xl overflow-x-auto max-h-[400px] overflow-y-auto font-mono shadow-2xl border border-gray-800 scrollbar-thin scrollbar-thumb-gray-700">
                                          {JSON.stringify(r.rawDescriptionData as object, null, 2)}
                                        </pre>
                                      )}
                                    </div>
                                  )}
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
    </div>
  );
}
