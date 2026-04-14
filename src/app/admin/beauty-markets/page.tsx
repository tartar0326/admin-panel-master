"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getBeautyMarkets, getMarketSellers, searchSellers,
  createBeautyMarket, updateBeautyMarket,
  assignSellerToBeautyMarket, unassignSellerFromBeautyMarket,
  createSellerAccount, getSellerDetail, fixSellerRole,
  type BeautyMarket, type MarketSeller, type SellerSearchResult,
  type CreateBeautyMarketInput, type UpdateBeautyMarketInput,
  type CreateSellerInput, type SellerDetail,
} from "./actions";
import FormField from "./_components/FormField";
import RoleBadge from "./_components/RoleBadge";

// ── 빈 폼 ──────────────────────────────────────────────────────────
const EMPTY_FORM: CreateBeautyMarketInput = {
  tag: "", enName: "", country: "KR",
  descriptions: { ko: "", en: "", vi: "" },
  logoUrl: "", bannerUrl: "",
};

const EMPTY_SELLER: CreateSellerInput = {
  email: "", password: "", realName: "", phoneNumber: "", country: "KR",
};

type ModalMode = null | "create" | "edit" | "sellers" | "create-seller" | "seller-detail";

export default function BeautyMarketsPage() {
  // ── 목록 상태 ──
  const [markets, setMarkets] = useState<BeautyMarket[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState<"all" | "KR" | "VN">("all");

  // ── 모달 상태 ──
  const [modal, setModal] = useState<ModalMode>(null);
  const [form, setForm] = useState<CreateBeautyMarketInput>(EMPTY_FORM);
  const [editId, setEditId] = useState<string | null>(null);
  const [editIsActive, setEditIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // ── 셀러 배정 상태 ──
  const [selectedMarket, setSelectedMarket] = useState<BeautyMarket | null>(null);
  const [marketSellers, setMarketSellers] = useState<MarketSeller[]>([]);
  const [sellerQuery, setSellerQuery] = useState("");
  const [sellerResults, setSellerResults] = useState<SellerSearchResult[]>([]);
  const [sellerSearching, setSellerSearching] = useState(false);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [unassigningId, setUnassigningId] = useState<string | null>(null);

  // ── 셀러 생성/상세 상태 ──
  const [sellerForm, setSellerForm] = useState<CreateSellerInput>(EMPTY_SELLER);
  const [sellerFormError, setSellerFormError] = useState("");
  const [sellerDetail, setSellerDetail] = useState<SellerDetail | null>(null);

  // ── 목록 로드 ──
  const loadMarkets = useCallback(async () => {
    setLoading(true);
    const data = await getBeautyMarkets();
    setMarkets(data);
    setLoading(false);
  }, []);

  useEffect(() => { loadMarkets(); }, [loadMarkets]);

  // ── 필터 ──
  const filtered = markets.filter((m) => {
    const name = (m.descriptions?.ko ?? m.tag ?? "").toLowerCase();
    const tag = m.tag.toLowerCase();
    const q = search.toLowerCase();
    const matchSearch = !q || name.includes(q) || tag.includes(q);
    const matchCountry = countryFilter === "all" || m.country === countryFilter;
    return matchSearch && matchCountry;
  });

  // ── 브랜드명 → 태그 자동 ──
  const handleKoChange = (v: string) => {
    setForm((p) => {
      const next = { ...p, descriptions: { ...p.descriptions, ko: v } };
      if (!p.tag || p.tag === toTag(p.descriptions.ko ?? "")) {
        next.tag = toTag(v);
        next.enName = toTag(v);
      }
      return next;
    });
  };

  // ── 생성 ──
  const handleCreate = async () => {
    if (!form.tag || !form.descriptions.ko) {
      setFormError("태그와 한국어 이름은 필수입니다."); return;
    }
    setSubmitting(true); setFormError("");
    const res = await createBeautyMarket(form);
    if (res.success) {
      setModal(null); setForm(EMPTY_FORM); await loadMarkets();
    } else {
      setFormError(res.error ?? "생성 실패");
    }
    setSubmitting(false);
  };

  // ── 수정 모달 열기 ──
  const openEdit = (m: BeautyMarket) => {
    setEditId(m.id);
    setEditIsActive(m.isActive);
    setForm({
      tag: m.tag, enName: m.enName ?? "",
      country: m.country as "KR" | "VN",
      descriptions: m.descriptions ?? { ko: "", en: "", vi: "" },
      logoUrl: m.logo?.url ?? "", bannerUrl: m.banner?.url ?? "",
    });
    setFormError("");
    setModal("edit");
  };

  // ── 수정 ──
  const handleUpdate = async () => {
    if (!editId || !form.tag) { setFormError("태그는 필수입니다."); return; }
    setSubmitting(true); setFormError("");
    const input: UpdateBeautyMarketInput = {
      marketId: editId, ...form, isActive: editIsActive,
    };
    const res = await updateBeautyMarket(input);
    if (res.success) {
      setModal(null); setEditId(null); await loadMarkets();
    } else {
      setFormError(res.error ?? "수정 실패");
    }
    setSubmitting(false);
  };

  // ── 셀러 관리 모달 열기 ──
  const openSellers = async (m: BeautyMarket) => {
    setSelectedMarket(m);
    setModal("sellers");
    setSellerQuery(""); setSellerResults([]);
    const data = await getMarketSellers(m.id);
    setMarketSellers(data);
  };

  // ── 셀러 검색 ──
  const handleSellerSearch = async () => {
    if (sellerQuery.length < 2) return;
    setSellerSearching(true);
    const data = await searchSellers(sellerQuery);
    setSellerResults(data);
    setSellerSearching(false);
  };

  // ── 셀러 배정 ──
  const handleAssign = async (sellerId: string) => {
    if (!selectedMarket) return;
    setAssigningId(sellerId);
    const res = await assignSellerToBeautyMarket(selectedMarket.id, sellerId);
    if (res.success) {
      const data = await getMarketSellers(selectedMarket.id);
      setMarketSellers(data);
      await loadMarkets();
    } else {
      alert(res.error);
    }
    setAssigningId(null);
  };

  // ── 셀러 배정 해제 ──
  const handleUnassign = async (msId: string) => {
    if (!confirm("정말 배정을 해제하시겠습니까?")) return;
    setUnassigningId(msId);
    const res = await unassignSellerFromBeautyMarket(msId);
    if (res.success && selectedMarket) {
      const data = await getMarketSellers(selectedMarket.id);
      setMarketSellers(data);
      await loadMarkets();
    }
    setUnassigningId(null);
  };

  // ── 셀러 계정 생성 ──
  const handleCreateSeller = async () => {
    if (!sellerForm.email || !sellerForm.password || !sellerForm.realName) {
      setSellerFormError("이메일, 비밀번호, 실명은 필수입니다."); return;
    }
    if (sellerForm.password.length < 6) {
      setSellerFormError("비밀번호는 6자 이상이어야 합니다."); return;
    }
    setSubmitting(true); setSellerFormError("");
    const res = await createSellerAccount(sellerForm);
    if (res.success) {
      setModal(null); setSellerForm(EMPTY_SELLER);
      alert(`셀러 계정 생성 완료 (ID: ${res.sellerId})`);
    } else {
      setSellerFormError(res.error ?? "생성 실패");
    }
    setSubmitting(false);
  };

  // ── 셀러 상세 보기 ──
  const openSellerDetail = async (sellerId: string) => {
    const detail = await getSellerDetail(sellerId);
    if (detail) {
      setSellerDetail(detail);
      setModal("seller-detail");
    }
  };

  // ── 로딩 ──
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── 헤더 ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-dark">뷰티 마켓 관리</h1>
          <p className="text-sm text-gray-500 mt-1">뷰티 브랜드 마켓을 생성하고 셀러를 배정합니다</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { setSellerForm(EMPTY_SELLER); setSellerFormError(""); setModal("create-seller"); }}
            className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-200 transition-colors"
          >
            + 셀러 계정 생성
          </button>
          <button
            onClick={() => { setForm(EMPTY_FORM); setFormError(""); setModal("create"); }}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white text-sm font-semibold rounded-lg hover:bg-primary-700 transition-colors"
          >
            + 마켓 생성
          </button>
        </div>
      </div>

      {/* ── 검색 + 필터 ── */}
      <div className="bg-white rounded-xl shadow-md p-4 border border-gray-100 flex flex-wrap items-center gap-3">
        <input
          type="text"
          placeholder="마켓명 / 태그 검색..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 min-w-[200px] px-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        <div className="flex gap-2">
          {(["all", "KR", "VN"] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCountryFilter(c)}
              className={`px-3 py-2 text-sm rounded-lg transition-colors ${
                countryFilter === c
                  ? c === "KR" ? "bg-blue-600 text-white" : c === "VN" ? "bg-purple-600 text-white" : "bg-primary text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {c === "all" ? "전체" : c}
            </button>
          ))}
        </div>
        <span className="text-sm text-gray-500 ml-auto">{filtered.length}개</span>
      </div>

      {/* ── 마켓 목록 테이블 ── */}
      <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {["마켓명", "태그", "국가", "상태", "활성", "셀러", "생성일", ""].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-600">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((m) => (
              <tr key={m.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {m.logo?.url ? (
                      <img src={m.logo.url} alt="" className="w-8 h-8 rounded object-cover" />
                    ) : (
                      <div className="w-8 h-8 rounded bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">
                        {(m.descriptions?.ko ?? m.tag)?.[0]?.toUpperCase() ?? "B"}
                      </div>
                    )}
                    <span className="font-medium text-dark">{m.descriptions?.ko ?? m.tag}</span>
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-gray-500">@{m.tag}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${m.country === "KR" ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-purple-700"}`}>
                    {m.country}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 text-xs rounded-full ${m.status === "verified" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>
                    {m.status === "verified" ? "승인" : "대기"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`w-2.5 h-2.5 rounded-full inline-block ${m.isActive ? "bg-green-500" : "bg-gray-300"}`} />
                </td>
                <td className="px-4 py-3 font-medium">{m.sellerCount}</td>
                <td className="px-4 py-3 text-xs text-gray-400">{new Date(m.createdAt).toLocaleDateString("ko-KR")}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(m)} className="px-2.5 py-1 text-xs text-gray-600 bg-gray-100 rounded hover:bg-gray-200">수정</button>
                    <button onClick={() => openSellers(m)} className="px-2.5 py-1 text-xs text-primary bg-primary/10 rounded hover:bg-primary/20">셀러</button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-12 text-center text-gray-400">뷰티 마켓이 없습니다.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ══════ 생성/수정 모달 ══════ */}
      {(modal === "create" || modal === "edit") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setModal(null)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-lg font-bold text-dark">
                {modal === "create" ? "뷰티 마켓 생성" : "뷰티 마켓 수정"}
              </h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600 text-xl">&#215;</button>
            </div>

            <div className="px-6 py-5 space-y-4">
              {/* 한국어 이름 */}
              <FormField label="마켓명 (한국어) *" value={form.descriptions.ko ?? ""} onChange={handleKoChange} />
              <div className="grid grid-cols-2 gap-4">
                <FormField label="영문 이름" value={form.descriptions.en ?? ""} onChange={(v) => setForm((p) => ({ ...p, descriptions: { ...p.descriptions, en: v } }))} />
                <FormField label="베트남어 이름" value={form.descriptions.vi ?? ""} onChange={(v) => setForm((p) => ({ ...p, descriptions: { ...p.descriptions, vi: v } }))} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField label="태그 *" value={form.tag} onChange={(v) => setForm((p) => ({ ...p, tag: v }))} hint="영문, 숫자, 하이픈" />
                <FormField label="영문 이름 (en_name)" value={form.enName} onChange={(v) => setForm((p) => ({ ...p, enName: v }))} />
              </div>

              {/* 국가 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">국가</label>
                <div className="flex gap-3">
                  {(["KR", "VN"] as const).map((c) => (
                    <button
                      key={c} type="button"
                      onClick={() => setForm((p) => ({ ...p, country: c }))}
                      className={`flex-1 py-2 text-sm font-medium rounded-lg border transition-colors ${
                        form.country === c
                          ? c === "KR" ? "bg-blue-600 text-white border-blue-600" : "bg-purple-600 text-white border-purple-600"
                          : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                      }`}
                    >{c}</button>
                  ))}
                </div>
              </div>

              {/* 이미지 URL */}
              <FormField label="로고 URL" value={form.logoUrl} onChange={(v) => setForm((p) => ({ ...p, logoUrl: v }))} placeholder="https://..." />
              <FormField label="배너 URL" value={form.bannerUrl} onChange={(v) => setForm((p) => ({ ...p, bannerUrl: v }))} placeholder="https://..." />

              {/* 수정 모드: 활성 토글 */}
              {modal === "edit" && (
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">활성 상태</span>
                  <button
                    type="button"
                    onClick={() => setEditIsActive(!editIsActive)}
                    className={`relative w-11 h-6 rounded-full transition-colors ${editIsActive ? "bg-green-500" : "bg-gray-300"}`}
                  >
                    <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${editIsActive ? "translate-x-5" : ""}`} />
                  </button>
                </div>
              )}

              {/* 에러 */}
              {formError && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{formError}</p>
              )}
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex gap-3 justify-end">
              <button onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">취소</button>
              <button
                onClick={modal === "create" ? handleCreate : handleUpdate}
                disabled={submitting}
                className="px-5 py-2 text-sm text-white bg-primary rounded-lg hover:bg-primary-700 disabled:opacity-50 flex items-center gap-2"
              >
                {submitting && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {modal === "create" ? "생성" : "저장"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════ 셀러 관리 모달 ══════ */}
      {modal === "sellers" && selectedMarket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setModal(null)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-xl mx-4 max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
              <div>
                <h2 className="text-lg font-bold text-dark">셀러 배정</h2>
                <p className="text-xs text-gray-500">{selectedMarket.descriptions?.ko ?? selectedMarket.tag}</p>
              </div>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600 text-xl">&#215;</button>
            </div>

            {/* 셀러 검색 */}
            <div className="px-6 py-4 border-b border-gray-100 flex-shrink-0">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="셀러 이메일 또는 이름 검색 (2자 이상)..."
                  value={sellerQuery}
                  onChange={(e) => setSellerQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSellerSearch()}
                  className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                <button
                  onClick={handleSellerSearch}
                  disabled={sellerSearching || sellerQuery.length < 2}
                  className="px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
                >
                  검색
                </button>
              </div>

              {/* 검색 결과 */}
              {sellerResults.length > 0 && (
                <div className="mt-3 border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-40 overflow-y-auto">
                  {sellerResults.map((s) => {
                    const alreadyAssigned = marketSellers.some((ms) => ms.sellerId === s.id);
                    return (
                      <div key={s.id} className="px-3 py-2 flex items-center justify-between">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-dark">{s.realName}</span>
                          <span className="text-xs text-gray-500">{s.email}</span>
                          <RoleBadge role={s.role} />
                          <span className={`px-1.5 py-0.5 text-[10px] rounded ${s.country === "KR" ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-purple-700"}`}>{s.country}</span>
                          {s.marketCount > 0 && (
                            <span className="text-[10px] text-gray-400">{s.marketCount}개 마켓</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={() => openSellerDetail(s.id)} className="px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 rounded">상세</button>
                          {alreadyAssigned ? (
                            <span className="text-xs text-gray-400 px-2">배정됨</span>
                          ) : (
                            <button
                              onClick={() => handleAssign(s.id)}
                              disabled={assigningId === s.id}
                              className="px-3 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
                            >
                              {assigningId === s.id ? "..." : "배정"}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 배정된 셀러 목록 */}
            <div className="flex-1 overflow-y-auto">
              <div className="px-6 py-3 bg-gray-50 border-b border-gray-100">
                <h3 className="text-sm font-semibold text-gray-600">배정된 셀러 ({marketSellers.length}명)</h3>
              </div>
              {marketSellers.length === 0 ? (
                <div className="px-6 py-8 text-center text-gray-400 text-sm">배정된 셀러가 없습니다.</div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {marketSellers.map((ms) => (
                    <div key={ms.marketSellerId} className="px-6 py-3 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-dark">{ms.realName}</span>
                          <RoleBadge role={ms.role} />
                          {ms.assignedMarketCount > 1 && (
                            <span className="text-[10px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">{ms.assignedMarketCount}개 마켓</span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500">{ms.email}</p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          배정일: {new Date(ms.createdAt).toLocaleDateString("ko-KR")}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => openSellerDetail(ms.sellerId)} className="px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 rounded">상세</button>
                        <button
                          onClick={() => handleUnassign(ms.marketSellerId)}
                          disabled={unassigningId === ms.marketSellerId}
                          className="px-3 py-1 text-xs text-red-600 bg-red-50 border border-red-200 rounded hover:bg-red-100 disabled:opacity-50"
                        >
                          {unassigningId === ms.marketSellerId ? "..." : "해제"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* ══════ 셀러 계정 생성 모달 ══════ */}
      {modal === "create-seller" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setModal(null)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-lg font-bold text-dark">셀러 계정 생성</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600 text-xl">&#215;</button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <FormField label="이메일 *" value={sellerForm.email} onChange={(v) => setSellerForm((p) => ({ ...p, email: v }))} placeholder="seller@example.com" />
              <FormField label="비밀번호 *" value={sellerForm.password} onChange={(v) => setSellerForm((p) => ({ ...p, password: v }))} placeholder="6자 이상" />
              <div className="grid grid-cols-2 gap-4">
                <FormField label="실명 *" value={sellerForm.realName} onChange={(v) => setSellerForm((p) => ({ ...p, realName: v }))} placeholder="홍길동" />
                <FormField label="전화번호" value={sellerForm.phoneNumber} onChange={(v) => setSellerForm((p) => ({ ...p, phoneNumber: v }))} placeholder="010-1234-5678" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">국가</label>
                <div className="flex gap-3">
                  {(["KR", "VN"] as const).map((c) => (
                    <button key={c} type="button"
                      onClick={() => setSellerForm((p) => ({ ...p, country: c }))}
                      className={`flex-1 py-2 text-sm font-medium rounded-lg border transition-colors ${
                        sellerForm.country === c
                          ? c === "KR" ? "bg-blue-600 text-white border-blue-600" : "bg-purple-600 text-white border-purple-600"
                          : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                      }`}
                    >{c}</button>
                  ))}
                </div>
              </div>
              {sellerFormError && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{sellerFormError}</p>
              )}
            </div>
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex gap-3 justify-end">
              <button onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">취소</button>
              <button onClick={handleCreateSeller} disabled={submitting}
                className="px-5 py-2 text-sm text-white bg-primary rounded-lg hover:bg-primary-700 disabled:opacity-50 flex items-center gap-2">
                {submitting && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                생성
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════ 셀러 상세 모달 ══════ */}
      {modal === "seller-detail" && sellerDetail && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40" onClick={() => setModal("sellers")}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-lg font-bold text-dark">셀러 상세</h2>
              <button onClick={() => setModal("sellers")} className="text-gray-400 hover:text-gray-600 text-xl">&#215;</button>
            </div>
            <div className="px-6 py-5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                  <span className="text-primary font-bold text-lg">{sellerDetail.realName[0]}</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-dark">{sellerDetail.realName}</span>
                    <RoleBadge role={sellerDetail.role} />
                  </div>
                  <p className="text-xs text-gray-500">{sellerDetail.email}</p>
                </div>
              </div>

              {sellerDetail.role !== "seller" && (
                <div className="flex items-center justify-between bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2">
                  <p className="text-sm text-yellow-800">
                    role이 <b>{sellerDetail.role}</b>입니다. seller로 보정이 필요합니다.
                  </p>
                  <button
                    onClick={async () => {
                      const res = await fixSellerRole(sellerDetail.email);
                      if (res.success) {
                        alert("seller로 보정 완료");
                        const updated = await getSellerDetail(sellerDetail.id);
                        if (updated) setSellerDetail(updated);
                      } else {
                        alert(`실패: ${res.error}`);
                      }
                    }}
                    className="px-3 py-1 text-xs bg-yellow-600 text-white rounded hover:bg-yellow-700"
                  >
                    seller로 보정
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-sm bg-gray-50 rounded-lg p-3">
                <div><span className="text-gray-400">DB role:</span> <span className="font-medium">{sellerDetail.role}</span></div>
                <div><span className="text-gray-400">상태:</span> <span className="font-medium">{sellerDetail.status}</span></div>
                <div><span className="text-gray-400">국가:</span> <span className="font-medium">{sellerDetail.country}</span></div>
                <div><span className="text-gray-400">전화번호:</span> <span className="font-medium">{sellerDetail.phoneNumber || "-"}</span></div>
                <div className="col-span-2"><span className="text-gray-400">셀러 ID:</span> <span className="font-mono text-xs">{sellerDetail.id}</span></div>
              </div>

              {/* Auth user_metadata */}
              {sellerDetail.authMetadata && (
                <div className="text-xs bg-gray-50 rounded-lg p-3 space-y-1">
                  <p className="font-semibold text-gray-600 mb-1">Auth user_metadata</p>
                  {Object.entries(sellerDetail.authMetadata).map(([k, v]) => (
                    <div key={k} className="flex gap-2">
                      <span className="text-gray-400 min-w-[100px]">{k}:</span>
                      <span className={`font-mono ${k === "role" && v !== "seller" ? "text-red-600 font-bold" : "text-gray-700"}`}>
                        {typeof v === "object" ? JSON.stringify(v) : String(v)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* 배정된 마켓 목록 */}
              <div>
                <h3 className="text-sm font-semibold text-gray-600 mb-2">배정된 마켓 ({sellerDetail.markets.length}개)</h3>
                {sellerDetail.markets.length === 0 ? (
                  <p className="text-xs text-gray-400">배정된 마켓 없음</p>
                ) : (
                  <div className="space-y-1">
                    {sellerDetail.markets.map((m) => (
                      <div key={m.marketId} className="flex items-center justify-between text-sm bg-white border border-gray-200 rounded-lg px-3 py-2">
                        <div>
                          <span className="font-medium text-dark">{m.name}</span>
                          <span className="text-xs text-gray-400 ml-2">@{m.tag}</span>
                        </div>
                        <span className={`px-1.5 py-0.5 text-[10px] rounded-full ${
                          m.type === "beauty_brand" ? "bg-pink-100 text-pink-700" : "bg-gray-100 text-gray-600"
                        }`}>
                          {m.type === "beauty_brand" ? "뷰티" : m.type === "fashion_brand" ? "패션(브랜드)" : "패션(개인)"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end">
              <button onClick={() => setModal("sellers")} className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">닫기</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function toTag(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
}
