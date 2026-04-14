"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { VnLogisticsRow } from "@/lib/logistics/vn-order-export";

function todayYmdLocal(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function InternationalLogisticsVnPage() {
  const [date, setDate] = useState(todayYmdLocal);
  const [rows, setRows] = useState<VnLogisticsRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (d: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/logistics/vn?date=${encodeURIComponent(d)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "불러오기 실패");
        setRows([]);
        return;
      }
      setRows(data.rows || []);
    } catch {
      setError("네트워크 오류");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(date);
  }, [date, load]);

  const exportUrl = useMemo(() => `/api/admin/logistics/vn/export?date=${encodeURIComponent(date)}`, [date]);
  const templateUrl = "/api/admin/logistics/vn/template";

  const [downloadBusy, setDownloadBusy] = useState<null | "data" | "template">(null);

  const downloadBlob = async (url: string, filename: string) => {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error((err as { error?: string }).error || "다운로드 실패");
    }
    const blob = await res.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(href);
  };

  return (
    <div className="space-y-6">
      <div>
        <nav className="text-sm text-gray-500 mb-2">
          <Link href="/admin" className="hover:text-dark">
            관리
          </Link>
          <span className="mx-2">/</span>
          <span className="text-dark font-medium">국제 물류 관리 (베트남)</span>
        </nav>
        <h1 className="text-2xl font-bold text-dark">국제 물류 관리</h1>
        <p className="text-gray-600 mt-1">
          <strong>베트남 구매자(buyer_country = VN)</strong> 주문 라인만 표시합니다. 날짜는{" "}
          <strong>한국시(KST) 기준 당일</strong> 주문 생성 시각으로 필터됩니다.
        </p>
      </div>

      <div className="bg-white rounded-lg shadow-md border border-gray-100 p-4 flex flex-col md:flex-row md:items-end gap-4 flex-wrap">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">조회 일자</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-dark focus:border-dark"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={downloadBusy !== null}
            onClick={async () => {
              setDownloadBusy("data");
              try {
                await downloadBlob(exportUrl, `국제물류_VN판매_${date}.xlsx`);
              } catch (e) {
                setError(e instanceof Error ? e.message : "다운로드 실패");
              } finally {
                setDownloadBusy(null);
              }
            }}
            className="px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
          >
            {downloadBusy === "data" ? "다운로드 중…" : "당일 데이터 엑셀 다운로드"}
          </button>
          <button
            type="button"
            disabled={downloadBusy !== null}
            onClick={async () => {
              setDownloadBusy("template");
              try {
                await downloadBlob(templateUrl, "국제물류_VN_엑셀양식.xlsx");
              } catch (e) {
                setError(e instanceof Error ? e.message : "다운로드 실패");
              } finally {
                setDownloadBusy(null);
              }
            }}
            className="px-4 py-2 bg-gray-100 text-dark text-sm font-medium rounded-lg border border-gray-200 hover:bg-gray-200 transition-colors disabled:opacity-50"
          >
            {downloadBusy === "template" ? "다운로드 중…" : "엑셀 양식만 다운로드"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-sm">{error}</div>
      )}

      <div className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 flex justify-between items-center">
          <span className="font-semibold text-dark">
            {date} · 총 <span className="text-primary-600">{rows.length}</span>건 (주문 라인)
          </span>
          {loading && <span className="text-sm text-gray-500">불러오는 중…</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="py-3 px-3 font-semibold text-dark whitespace-nowrap">주문번호</th>
                <th className="py-3 px-3 font-semibold text-dark whitespace-nowrap">주문일시</th>
                <th className="py-3 px-3 font-semibold text-dark whitespace-nowrap">마켓</th>
                <th className="py-3 px-3 font-semibold text-dark whitespace-nowrap">발송인 회사명</th>
                <th className="py-3 px-3 font-semibold text-dark min-w-[160px]">발송인 주소</th>
                <th className="py-3 px-3 font-semibold text-dark whitespace-nowrap">발송인 연락처</th>
                <th className="py-3 px-3 font-semibold text-dark whitespace-nowrap">수취인</th>
                <th className="py-3 px-3 font-semibold text-dark whitespace-nowrap">연락처</th>
                <th className="py-3 px-3 font-semibold text-dark min-w-[200px]">주소</th>
                <th className="py-3 px-3 font-semibold text-dark min-w-[160px]">상세주소</th>
                <th className="py-3 px-3 font-semibold text-dark min-w-[180px]">상품명</th>
                <th className="py-3 px-3 font-semibold text-dark min-w-[140px]">옵션</th>
                <th className="py-3 px-3 font-semibold text-dark whitespace-nowrap">수량</th>
                <th className="py-3 px-3 font-semibold text-dark whitespace-nowrap">단가</th>
                <th className="py-3 px-3 font-semibold text-dark whitespace-nowrap">통화</th>
                <th className="py-3 px-3 font-semibold text-dark whitespace-nowrap">라인금액</th>
              </tr>
            </thead>
            <tbody>
              {!loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={16} className="py-12 text-center text-gray-500">
                    해당 일자에 베트남 구매 주문 라인이 없습니다.
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={`${r.orderId}-${r.orderNumber}-${i}`} className="border-t border-gray-100 hover:bg-gray-50">
                    <td className="py-2 px-3 font-mono text-xs">{r.orderNumber}</td>
                    <td className="py-2 px-3 text-gray-600 whitespace-nowrap">
                      {new Date(r.orderCreatedAt).toLocaleString("ko-KR")}
                    </td>
                    <td className="py-2 px-3">{r.marketTag || "-"}</td>
                    <td className="py-2 px-3 font-medium">{r.senderCompanyName || "-"}</td>
                    <td className="py-2 px-3 text-gray-700">{r.senderAddress || "-"}</td>
                    <td className="py-2 px-3">{r.senderPhone || "-"}</td>
                    <td className="py-2 px-3 font-medium">{r.recipientName || "-"}</td>
                    <td className="py-2 px-3">{r.phone || "-"}</td>
                    <td className="py-2 px-3 text-gray-700">{r.address || "-"}</td>
                    <td className="py-2 px-3 text-gray-600">{r.detailAddress || "-"}</td>
                    <td className="py-2 px-3">{r.productName || "-"}</td>
                    <td className="py-2 px-3 text-gray-600 text-xs max-w-[220px]">{r.optionsText || "-"}</td>
                    <td className="py-2 px-3 text-right">{r.quantity}</td>
                    <td className="py-2 px-3 text-right">{r.unitPrice.toLocaleString()}</td>
                    <td className="py-2 px-3">{r.currency}</td>
                    <td className="py-2 px-3 text-right font-medium">{r.lineTotal.toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
