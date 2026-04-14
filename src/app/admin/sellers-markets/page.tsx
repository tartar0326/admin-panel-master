"use client";

import { useState, useEffect } from "react";
import { useResourcePermissions } from "@/lib/auth";
import {
  getUnassignedApplications,
  getAllSellers,
  getAllMarkets,
  getSellersByMarketId,
  getUnassignedSellers,
  getUnassignedMarkets,
  getApplicationsWithoutSeller,
  getMarketsWithoutApplication,
} from "./queries";
import {
  assignSellerToApplication,
  assignSellerToMarket,
  unassignSellerFromMarket,
  assignSellerToVerificationRequest,
  linkSellerMarketApplication,
  getMarketsWithoutCategories,
  mapCategoryToMarket,
  mapAllCategories,
  getAllCategories,
  createAdminApplication,
  getShippingCompanies,
  checkMarketTagExists,
  uploadAdminApplicationFile,
  linkSellerAndCreateApplication,
  type AdminApplicationData,
} from "./actions";
import { showError, showSuccess } from "@/lib/notify";
import { getCountryFlag, formatDate } from "@/lib/utils";
import type { MarketVerificationRequest } from "@/types/admin.types";

// 마켓 스타일 한국어 라벨 매핑
const STYLE_LABELS: Record<string, string> = {
  formal: "포멀",
  casual: "캐주얼",
  sporty: "스포티",
  vintage: "빈티지",
  minimal: "미니멀",
  street: "스트릿",
  romantic: "로맨틱",
  bohemian: "보헤미안",
};

// 타겟 연령 옵션
const TARGET_AGE_OPTIONS = [
  { value: "10s", label: "10대" },
  { value: "20s", label: "20대" },
  { value: "30s", label: "30대" },
  { value: "40s", label: "40대" },
  { value: "50s", label: "50대" },
  { value: "60s+", label: "60대 이상" },
];

interface Seller {
  id: string;
  email: string;
  realName: string;
  phoneNumber: string;
  country: "KR" | "VN";
  status: string;
  verificationStatus: string;
  createdAt: string;
  updatedAt: string;
}

interface Market {
  id: string;
  tag: string;
  country: "KR" | "VN";
  status: string;
  enName: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface MarketSeller {
  id: string;
  marketId: string;
  sellerId: string;
  assignedBy: string | null;
  createdAt: string;
  seller: Seller | null;
}

export default function SellersMarketsPage() {
  const { canCreate, canUpdate } = useResourcePermissions("sellers_markets");
  const [unassignedApplications, setUnassignedApplications] = useState<MarketVerificationRequest[]>(
    []
  );
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [markets, setMarkets] = useState<Market[]>([]);
  const [selectedMarket, setSelectedMarket] = useState<string | null>(null);
  const [marketSellers, setMarketSellers] = useState<MarketSeller[]>([]);
  const [unassignedSellers, setUnassignedSellers] = useState<Seller[]>([]);
  const [unassignedMarkets, setUnassignedMarkets] = useState<Market[]>([]);
  const [applicationsWithoutSeller, setApplicationsWithoutSeller] = useState<
    MarketVerificationRequest[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<
    | "applications"
    | "markets"
    | "mapping"
    | "application-seller"
    | "integrated"
    | "category-mapping"
    | "create-application"
    | "no-application-markets"
  >("integrated");
  const [assigning, setAssigning] = useState<string | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignTarget, setAssignTarget] = useState<{
    type: "application" | "market" | "seller" | "verification-request";
    id: string;
  } | null>(null);
  const [mappingMode, setMappingMode] = useState<"seller-to-market" | "market-to-seller">(
    "seller-to-market"
  );

  // 통합 연동 상태
  const [integratedSeller, setIntegratedSeller] = useState<string>("");
  const [integratedMarket, setIntegratedMarket] = useState<string>("");
  const [integratedApplication, setIntegratedApplication] = useState<string>("");
  const [integrating, setIntegrating] = useState(false);

  // 카테고리 매핑 상태
  const [marketsWithoutCategories, setMarketsWithoutCategories] = useState<
    {
      id: string;
      tag: string;
      enName: string | null;
      country: string;
      categories: string[] | null;
      applicationId: string | null;
      marketStyles: string[] | null;
      marketTargetAge: string[] | null;
    }[]
  >([]);
  const [allCategoriesList, setAllCategoriesList] = useState<{ id: string; tag: string }[]>([]);
  const [mappingCategory, setMappingCategory] = useState<string | null>(null);
  const [bulkMappingResult, setBulkMappingResult] = useState<{
    total: number;
    mapped: number;
    failed: number;
    errors: string[];
  } | null>(null);

  // 입점신청서 미생성 마켓 상태
  const [marketsWithoutApp, setMarketsWithoutApp] = useState<
    { id: string; tag: string; country: string; status: string; isActive: boolean; createdAt: string }[]
  >([]);
  const [selectedMarketForLink, setSelectedMarketForLink] = useState<string | null>(null);
  const [selectedSellerForLink, setSelectedSellerForLink] = useState<string | null>(null);
  const [linkingSellerToMarket, setLinkingSellerToMarket] = useState(false);

  // 입점 신청서 생성 상태
  const [shippingCompaniesList, setShippingCompaniesList] = useState<
    { id: number; name: string; enName: string; country: string }[]
  >([]);
  const [creatingApplication, setCreatingApplication] = useState(false);
  const [tagValidation, setTagValidation] = useState<{
    checking: boolean;
    exists: boolean;
    message: string;
  }>({ checking: false, exists: false, message: "" });
  const [uploadingFile, setUploadingFile] = useState<string | null>(null);
  const [uploadedFiles, setUploadedFiles] = useState<{
    logo?: { url: string; name: string };
    banner?: { url: string; name: string };
    business_license?: { url: string; name: string };
    ecommerce_license?: { url: string; name: string };
    bank_account?: { url: string; name: string };
  }>({});
  const [newApplicationForm, setNewApplicationForm] = useState<AdminApplicationData>({
    country: "VN",
    sellerRealname: "",
    sellerEmail: "",
    sellerPhone: "",
    marketType: "fashion_individual",
    businessType: "individual",
    businessName: "",
    businessRepresentativeName: "",
    businessTaxCode: "",
    businessTaxType: "",
    businessEcommerceCode: "",
    businessAddress: "",
    businessDetailedAddress: "",
    businessEmail: "",
    marketName: "",
    marketTag: "",
    marketStyles: [],
    marketTargetAge: [],
    marketInquiryEmail: "",
    marketInquiryPhone: "",
    sns: {},
    settlementBank: "",
    settlementBankAccountHolder: "",
    settlementBankAccountNumber: "",
    shippingCompanyId: undefined,
    shippingFee: undefined,
    shippingReturnFee: undefined,
    files: [],
    sellerId: "",
  });

  useEffect(() => {
    fetchData();
  }, [selectedMarket]);

  useEffect(() => {
    // 배송사 목록 로드
    async function loadShippingCompanies() {
      const companies = await getShippingCompanies(newApplicationForm.country);
      setShippingCompaniesList(companies);
    }
    loadShippingCompanies();
  }, [newApplicationForm.country]);

  // 마켓 태그 중복 확인 (디바운스 적용)
  useEffect(() => {
    const tag = newApplicationForm.marketTag?.trim();
    if (!tag) {
      setTagValidation({ checking: false, exists: false, message: "" });
      return;
    }

    setTagValidation({ checking: true, exists: false, message: "확인 중..." });

    const timeoutId = setTimeout(async () => {
      const result = await checkMarketTagExists(tag);
      if (result.exists) {
        setTagValidation({
          checking: false,
          exists: true,
          message: `"${tag}" 태그가 이미 사용 중입니다.`,
        });
      } else {
        setTagValidation({
          checking: false,
          exists: false,
          message: `"${tag}" 태그를 사용할 수 있습니다.`,
        });
      }
    }, 500); // 500ms 디바운스

    return () => clearTimeout(timeoutId);
  }, [newApplicationForm.marketTag]);

  async function fetchData() {
    try {
      setLoading(true);
      const [
        apps,
        sellersData,
        marketsData,
        unassignedSellersData,
        unassignedMarketsData,
        appsWithoutSellerData,
        marketsWithoutCatData,
        categoriesData,
        marketsWithoutAppData,
      ] = await Promise.all([
        getUnassignedApplications(),
        getAllSellers(),
        getAllMarkets(),
        getUnassignedSellers(),
        getUnassignedMarkets(),
        getApplicationsWithoutSeller(),
        getMarketsWithoutCategories(),
        getAllCategories(),
        getMarketsWithoutApplication(),
      ]);

      setUnassignedApplications(apps);
      setSellers(sellersData as Seller[]);
      setMarkets(marketsData as Market[]);
      setUnassignedSellers(unassignedSellersData as Seller[]);
      setUnassignedMarkets(unassignedMarketsData as Market[]);
      setApplicationsWithoutSeller(appsWithoutSellerData);
      setMarketsWithoutCategories(marketsWithoutCatData);
      setAllCategoriesList(categoriesData);
      setMarketsWithoutApp(marketsWithoutAppData);

      if (selectedMarket) {
        const sellersData = await getSellersByMarketId(selectedMarket);
        setMarketSellers(sellersData as MarketSeller[]);
      }
    } catch (error) {
      console.error("데이터 로딩 오류:", error);
      showError("데이터를 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAssignSeller(sellerId: string) {
    if (!assignTarget) return;

    setAssigning(sellerId);
    try {
      let result;
      if (assignTarget.type === "application") {
        // adminUserId는 optional이므로 null 전달
        result = await assignSellerToApplication(assignTarget.id, sellerId, null);
      } else if (assignTarget.type === "seller") {
        // 셀러 → 마켓 매핑: sellerId는 assignTarget.id, marketId는 sellerId (선택한 마켓)
        result = await assignSellerToMarket(sellerId, assignTarget.id, null);
      } else {
        // 마켓 → 셀러 매핑 또는 기존 마켓에 셀러 추가
        result = await assignSellerToMarket(assignTarget.id, sellerId, null);
      }

      if (result.success) {
        showSuccess("셀러가 성공적으로 할당되었습니다.");
        setShowAssignModal(false);
        setAssignTarget(null);
        fetchData();
      } else {
        showError(result.error || "셀러 할당에 실패했습니다.");
      }
    } catch (error) {
      console.error("셀러 할당 오류:", error);
      showError("셀러 할당 중 오류가 발생했습니다.");
    } finally {
      setAssigning(null);
    }
  }

  async function handleAssignMarket(marketId: string) {
    if (!assignTarget || assignTarget.type !== "seller") return;

    setAssigning(marketId);
    try {
      // 셀러 → 마켓 매핑: sellerId는 assignTarget.id, marketId는 선택한 마켓
      const result = await assignSellerToMarket(marketId, assignTarget.id, null);

      if (result.success) {
        showSuccess("마켓이 성공적으로 할당되었습니다.");
        setShowAssignModal(false);
        setAssignTarget(null);
        fetchData();
      } else {
        showError(result.error || "마켓 할당에 실패했습니다.");
      }
    } catch (error) {
      console.error("마켓 할당 오류:", error);
      showError("마켓 할당 중 오류가 발생했습니다.");
    } finally {
      setAssigning(null);
    }
  }

  async function handleAssignSellerToRequest(sellerId: string) {
    if (!assignTarget || assignTarget.type !== "verification-request") return;

    setAssigning(sellerId);
    try {
      const result = await assignSellerToVerificationRequest(assignTarget.id, sellerId);

      if (result.success) {
        showSuccess("셀러가 성공적으로 할당되었습니다.");
        setShowAssignModal(false);
        setAssignTarget(null);
        fetchData();
      } else {
        showError(result.error || "셀러 할당에 실패했습니다.");
      }
    } catch (error) {
      console.error("신청서 셀러 할당 오류:", error);
      showError("셀러 할당 중 오류가 발생했습니다.");
    } finally {
      setAssigning(null);
    }
  }

  async function handleUnassignSeller(marketSellerId: string) {
    if (!confirm("정말로 셀러 할당을 해제하시겠습니까?")) return;

    try {
      const result = await unassignSellerFromMarket(marketSellerId);
      if (result.success) {
        showSuccess("셀러 할당이 해제되었습니다.");
        fetchData();
      } else {
        showError(result.error || "셀러 할당 해제에 실패했습니다.");
      }
    } catch (error) {
      console.error("셀러 할당 해제 오류:", error);
      showError("셀러 할당 해제 중 오류가 발생했습니다.");
    }
  }

  function openAssignModal(type: "application" | "market", id: string) {
    setAssignTarget({ type, id });
    setShowAssignModal(true);
  }

  return (
    <div className="p-6 space-y-6 min-w-0 max-w-full">
      {/* 헤더 */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-dark">셀러-마켓 관리</h1>
          <p className="text-sm text-gray-500 mt-1">
            할당되지 않은 신청서와 셀러를 연결하고, 마켓에 셀러를 할당합니다.
          </p>
        </div>
      </div>

      {/* 탭 */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab("integrated")}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === "integrated"
                ? "border-primary-500 text-primary-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            🔗 통합 연동
          </button>
          <button
            onClick={() => setActiveTab("mapping")}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === "mapping"
                ? "border-primary-500 text-primary-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            셀러-마켓 매핑 ({unassignedSellers.length} / {unassignedMarkets.length})
          </button>
          <button
            onClick={() => setActiveTab("applications")}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === "applications"
                ? "border-primary-500 text-primary-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            할당되지 않은 신청서 ({unassignedApplications.length})
          </button>
          <button
            onClick={() => setActiveTab("markets")}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === "markets"
                ? "border-primary-500 text-primary-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            마켓별 셀러 관리
          </button>
          <button
            onClick={() => setActiveTab("application-seller")}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === "application-seller"
                ? "border-primary-500 text-primary-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            입점 신청서-셀러 매핑 ({applicationsWithoutSeller.length})
          </button>
          <button
            onClick={() => setActiveTab("category-mapping")}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === "category-mapping"
                ? "border-purple-500 text-purple-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            🏷️ 카테고리 매핑 ({marketsWithoutCategories.length})
          </button>
          <button
            onClick={() => setActiveTab("create-application")}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === "create-application"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            ➕ 입점 신청 생성
          </button>
          <button
            onClick={() => setActiveTab("no-application-markets")}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === "no-application-markets"
                ? "border-orange-500 text-orange-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            📋 입점신청서 미생성 ({marketsWithoutApp.length})
          </button>
        </nav>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
          <p className="mt-2 text-gray-500">로딩 중...</p>
        </div>
      ) : (
        <>
          {/* 통합 연동 탭 */}
          {activeTab === "integrated" && (
            <div className="bg-white rounded-lg shadow p-6">
              <div className="mb-6">
                <h2 className="text-lg font-semibold text-dark">
                  셀러 · 마켓 · 입점신청서 통합 연동
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                  셀러 계정, 마켓, 입점신청서 3가지를 한 번에 연동합니다.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* 셀러 선택 */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700">
                    1. 셀러 선택 <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={integratedSeller}
                    onChange={(e) => setIntegratedSeller(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                  >
                    <option value="">셀러를 선택하세요</option>
                    <optgroup label="할당되지 않은 셀러">
                      {unassignedSellers.map((seller) => (
                        <option key={seller.id} value={seller.id}>
                          {seller.realName} ({seller.email}) {getCountryFlag(seller.country)}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="모든 셀러">
                      {sellers
                        .filter((s) => !unassignedSellers.find((us) => us.id === s.id))
                        .map((seller) => (
                          <option key={seller.id} value={seller.id}>
                            {seller.realName} ({seller.email}) {getCountryFlag(seller.country)}{" "}
                            [할당됨]
                          </option>
                        ))}
                    </optgroup>
                  </select>
                  {integratedSeller && (
                    <div className="text-xs text-green-600 mt-1">✓ 셀러 선택됨</div>
                  )}
                </div>

                {/* 마켓 선택 */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700">
                    2. 마켓 선택 <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={integratedMarket}
                    onChange={(e) => setIntegratedMarket(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                  >
                    <option value="">마켓을 선택하세요</option>
                    <optgroup label="할당되지 않은 마켓">
                      {unassignedMarkets.map((market) => (
                        <option key={market.id} value={market.id}>
                          {market.enName} ({market.tag}) {getCountryFlag(market.country)}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="모든 마켓">
                      {markets
                        .filter((m) => !unassignedMarkets.find((um) => um.id === m.id))
                        .map((market) => (
                          <option key={market.id} value={market.id}>
                            {market.enName} ({market.tag}) {getCountryFlag(market.country)}{" "}
                            [할당됨]
                          </option>
                        ))}
                    </optgroup>
                  </select>
                  {integratedMarket && (
                    <div className="text-xs text-green-600 mt-1">✓ 마켓 선택됨</div>
                  )}
                </div>

                {/* 입점신청서 선택 */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700">
                    3. 입점신청서 선택 <span className="text-gray-400">(선택사항)</span>
                  </label>
                  <select
                    value={integratedApplication}
                    onChange={(e) => setIntegratedApplication(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                  >
                    <option value="">신청서 없음 (선택 안함)</option>
                    <optgroup label="마켓 미할당 신청서">
                      {unassignedApplications.map((app) => (
                        <option key={app.id} value={app.id}>
                          {app.marketName || "이름 없음"} -{" "}
                          {app.sellerRealname || app.sellerEmail || "정보 없음"}{" "}
                          {getCountryFlag(app.country)}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="모든 신청서">
                      {applicationsWithoutSeller
                        .filter((a) => !unassignedApplications.find((ua) => ua.id === a.id))
                        .map((app) => (
                          <option key={app.id} value={app.id}>
                            {app.marketName || "이름 없음"} -{" "}
                            {app.sellerRealname || app.sellerEmail || "정보 없음"}{" "}
                            {getCountryFlag(app.country)}
                          </option>
                        ))}
                    </optgroup>
                  </select>
                  {integratedApplication && (
                    <div className="text-xs text-green-600 mt-1">✓ 신청서 선택됨</div>
                  )}
                </div>
              </div>

              {/* 연동 미리보기 */}
              {(integratedSeller || integratedMarket || integratedApplication) && (
                <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                  <h3 className="text-sm font-medium text-gray-700 mb-3">연동 미리보기</h3>
                  <div className="flex items-center justify-center gap-4 text-sm">
                    <div
                      className={`px-3 py-2 rounded-md ${integratedSeller ? "bg-blue-100 text-blue-800" : "bg-gray-200 text-gray-500"}`}
                    >
                      {integratedSeller
                        ? sellers.find((s) => s.id === integratedSeller)?.realName || "셀러"
                        : "셀러 미선택"}
                    </div>
                    <span className="text-gray-400">↔</span>
                    <div
                      className={`px-3 py-2 rounded-md ${integratedMarket ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-500"}`}
                    >
                      {integratedMarket
                        ? markets.find((m) => m.id === integratedMarket)?.enName || "마켓"
                        : "마켓 미선택"}
                    </div>
                    {integratedApplication && (
                      <>
                        <span className="text-gray-400">↔</span>
                        <div className="px-3 py-2 rounded-md bg-purple-100 text-purple-800">
                          {applicationsWithoutSeller.find((a) => a.id === integratedApplication)
                            ?.marketName || "신청서"}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* 연동 버튼 */}
              <div className="mt-6 flex justify-end gap-4">
                <button
                  onClick={() => {
                    setIntegratedSeller("");
                    setIntegratedMarket("");
                    setIntegratedApplication("");
                  }}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 text-sm font-medium"
                >
                  초기화
                </button>
                {canUpdate && (
                  <button
                    onClick={async () => {
                      if (!integratedSeller || !integratedMarket) {
                        showError("셀러와 마켓은 필수 선택 항목입니다.");
                        return;
                      }

                      setIntegrating(true);
                      try {
                        const result = await linkSellerMarketApplication(
                          integratedSeller,
                          integratedMarket,
                          integratedApplication || null,
                          null
                        );

                        if (result.success) {
                          showSuccess("연동이 완료되었습니다.");
                          setIntegratedSeller("");
                          setIntegratedMarket("");
                          setIntegratedApplication("");
                          fetchData();
                        } else {
                          showError(result.error || "연동에 실패했습니다.");
                        }
                      } catch (error) {
                        console.error("연동 오류:", error);
                        showError("연동 중 오류가 발생했습니다.");
                      } finally {
                        setIntegrating(false);
                      }
                    }}
                    disabled={!integratedSeller || !integratedMarket || integrating}
                    className="px-6 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {integrating ? "연동 중..." : "연동하기"}
                  </button>
                )}
              </div>

              {/* 도움말 */}
              <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                <h3 className="text-sm font-medium text-blue-800 mb-2">💡 사용 방법</h3>
                <ul className="text-xs text-blue-700 space-y-1">
                  <li>
                    • <strong>셀러</strong>와 <strong>마켓</strong>은 필수 선택 항목입니다.
                  </li>
                  <li>
                    • <strong>입점신청서</strong>는 선택 사항입니다. 선택하면 신청서에도 셀러와
                    마켓이 연동됩니다.
                  </li>
                  <li>
                    • 이미 할당된 셀러나 마켓도 선택 가능하며, 중복 연동은 자동으로 방지됩니다.
                  </li>
                  <li>• 연동 후 각 페이지에서 상세 정보를 확인하세요.</li>
                </ul>
              </div>
            </div>
          )}

          {/* 셀러-마켓 매핑 탭 */}
          {activeTab === "mapping" && (
            <div className="space-y-6">
              {/* 모드 선택 */}
              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium text-gray-700">매핑 모드:</span>
                  <button
                    onClick={() => setMappingMode("seller-to-market")}
                    className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                      mappingMode === "seller-to-market"
                        ? "bg-primary-600 text-white"
                        : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                    }`}
                  >
                    셀러 → 마켓 ({unassignedSellers.length})
                  </button>
                  <button
                    onClick={() => setMappingMode("market-to-seller")}
                    className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                      mappingMode === "market-to-seller"
                        ? "bg-primary-600 text-white"
                        : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                    }`}
                  >
                    마켓 → 셀러 ({unassignedMarkets.length})
                  </button>
                </div>
              </div>

              {/* 셀러 → 마켓 매핑 */}
              {mappingMode === "seller-to-market" && (
                <div className="bg-white rounded-lg shadow min-w-0">
                  <div className="px-6 py-4 border-b border-gray-200">
                    <h2 className="text-lg font-semibold text-dark">할당되지 않은 셀러</h2>
                    <p className="text-sm text-gray-500 mt-1">
                      회원가입만 하고 아직 마켓에 할당되지 않은 셀러입니다.
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            셀러 정보
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            상태
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            가입일
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            작업
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {unassignedSellers.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                              할당되지 않은 셀러가 없습니다.
                            </td>
                          </tr>
                        ) : (
                          unassignedSellers.map((seller) => (
                            <tr key={seller.id} className="hover:bg-gray-50">
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="flex items-center">
                                  <span className="text-sm font-medium text-gray-900">
                                    {seller.realName}
                                  </span>
                                  <span className="ml-2 text-xs text-gray-500">
                                    {getCountryFlag(seller.country)}
                                  </span>
                                </div>
                                <div className="text-xs text-gray-500 mt-1">
                                  {seller.email} | {seller.phoneNumber}
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                    seller.status === "active"
                                      ? "bg-green-100 text-green-800"
                                      : "bg-yellow-100 text-yellow-800"
                                  }`}
                                >
                                  {seller.status === "active" ? "활성" : seller.status}
                                </span>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                {formatDate(seller.createdAt)}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                {canUpdate && (
                                  <button
                                    onClick={() => {
                                      setAssignTarget({ type: "seller", id: seller.id });
                                      setShowAssignModal(true);
                                    }}
                                    className="text-primary-600 hover:text-primary-900"
                                  >
                                    마켓 할당
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 마켓 → 셀러 매핑 */}
              {mappingMode === "market-to-seller" && (
                <div className="bg-white rounded-lg shadow min-w-0">
                  <div className="px-6 py-4 border-b border-gray-200">
                    <h2 className="text-lg font-semibold text-dark">할당되지 않은 마켓</h2>
                    <p className="text-sm text-gray-500 mt-1">
                      등록되었지만 아직 셀러가 할당되지 않은 마켓입니다.
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            마켓 정보
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            상태
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            등록일
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            작업
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {unassignedMarkets.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                              할당되지 않은 마켓이 없습니다.
                            </td>
                          </tr>
                        ) : (
                          unassignedMarkets.map((market) => (
                            <tr key={market.id} className="hover:bg-gray-50">
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="flex items-center">
                                  <span className="text-sm font-medium text-gray-900">
                                    {market.enName}
                                  </span>
                                  <span className="ml-2 text-xs text-gray-500">
                                    {getCountryFlag(market.country)}
                                  </span>
                                </div>
                                <div className="text-xs text-gray-500 mt-1">{market.tag}</div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="flex flex-col gap-1">
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                      market.status === "verified"
                                        ? "bg-green-100 text-green-800"
                                        : "bg-yellow-100 text-yellow-800"
                                    }`}
                                  >
                                    {market.status === "verified" ? "인증됨" : market.status}
                                  </span>
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                      market.isActive
                                        ? "bg-blue-100 text-blue-800"
                                        : "bg-gray-100 text-gray-800"
                                    }`}
                                  >
                                    {market.isActive ? "활성" : "비활성"}
                                  </span>
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                {formatDate(market.createdAt)}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                {canUpdate && (
                                  <button
                                    onClick={() => {
                                      setAssignTarget({ type: "market", id: market.id });
                                      setShowAssignModal(true);
                                    }}
                                    className="text-primary-600 hover:text-primary-900"
                                  >
                                    셀러 할당
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 할당되지 않은 신청서 탭 */}
          {activeTab === "applications" && (
            <div className="bg-white rounded-lg shadow min-w-0">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-dark">할당되지 않은 신청서</h2>
                <p className="text-sm text-gray-500 mt-1">
                  승인되었지만 아직 마켓에 할당되지 않은 신청서입니다.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        신청서 정보
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        셀러 정보
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        마켓 정보
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        신청일
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        작업
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {unassignedApplications.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                          할당되지 않은 신청서가 없습니다.
                        </td>
                      </tr>
                    ) : (
                      unassignedApplications.map((app) => (
                        <tr key={app.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <span className="text-sm font-medium text-gray-900">
                                {app.marketName || "이름 없음"}
                              </span>
                              <span className="ml-2 text-xs text-gray-500">
                                {getCountryFlag(app.country)}
                              </span>
                            </div>
                            <div className="text-xs text-gray-500 mt-1">
                              ID: {app.id.substring(0, 8)}...
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm text-gray-900">
                              {app.sellerRealname || "-"}
                            </div>
                            <div className="text-xs text-gray-500">{app.sellerEmail || "-"}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm text-gray-900">{app.marketTag || "-"}</div>
                            <div className="text-xs text-gray-500">
                              {app.marketInquiryEmail || "-"}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {formatDate(app.createdAt)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                            <button
                              onClick={() => openAssignModal("application", app.id)}
                              className="text-primary-600 hover:text-primary-900"
                            >
                              셀러 연결
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 마켓별 셀러 관리 탭 */}
          {activeTab === "markets" && (
            <div className="space-y-6">
              {/* 마켓 선택 */}
              <div className="bg-white rounded-lg shadow p-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">마켓 선택</label>
                <select
                  value={selectedMarket || ""}
                  onChange={(e) => {
                    setSelectedMarket(e.target.value || null);
                    if (e.target.value) {
                      getSellersByMarketId(e.target.value).then((data) => {
                        setMarketSellers(data as MarketSeller[]);
                      });
                    } else {
                      setMarketSellers([]);
                    }
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                >
                  <option value="">마켓을 선택하세요</option>
                  {markets.map((market) => (
                    <option key={market.id} value={market.id}>
                      {market.enName} ({getCountryFlag(market.country)}) - {market.tag}
                    </option>
                  ))}
                </select>
              </div>

              {/* 할당된 셀러 목록 */}
              {selectedMarket && (
                <div className="bg-white rounded-lg shadow min-w-0">
                  <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                    <div>
                      <h2 className="text-lg font-semibold text-dark">할당된 셀러</h2>
                      <p className="text-sm text-gray-500 mt-1">
                        이 마켓에 할당된 셀러 목록입니다.
                      </p>
                    </div>
                    <button
                      onClick={() => openAssignModal("market", selectedMarket)}
                      className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm font-medium"
                    >
                      셀러 추가
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            셀러 정보
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            상태
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            할당일
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            작업
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {marketSellers.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                              할당된 셀러가 없습니다.
                            </td>
                          </tr>
                        ) : (
                          marketSellers.map((ms) => (
                            <tr key={ms.id} className="hover:bg-gray-50">
                              <td className="px-6 py-4 whitespace-nowrap">
                                {ms.seller ? (
                                  <>
                                    <div className="text-sm font-medium text-gray-900">
                                      {ms.seller.realName}
                                    </div>
                                    <div className="text-xs text-gray-500">{ms.seller.email}</div>
                                  </>
                                ) : (
                                  <span className="text-sm text-gray-500">셀러 정보 없음</span>
                                )}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                {ms.seller && (
                                  <>
                                    <span
                                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                        ms.seller.status === "active"
                                          ? "bg-green-100 text-green-800"
                                          : "bg-yellow-100 text-yellow-800"
                                      }`}
                                    >
                                      {ms.seller.status === "active" ? "활성" : ms.seller.status}
                                    </span>
                                  </>
                                )}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                {formatDate(ms.createdAt)}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                {canUpdate && (
                                  <button
                                    onClick={() => handleUnassignSeller(ms.id)}
                                    className="text-red-600 hover:text-red-900"
                                  >
                                    할당 해제
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 입점 신청서-셀러 매핑 탭 */}
          {activeTab === "application-seller" && (
            <div className="bg-white rounded-lg shadow min-w-0">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-dark">입점 신청서-셀러 매핑</h2>
                <p className="text-sm text-gray-500 mt-1">
                  입점 신청서에 셀러를 할당합니다. 신청서의 requested_by 필드가 업데이트됩니다.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        신청서 정보
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        신청자 정보
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        상태
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        현재 할당된 셀러
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        신청일
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        작업
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {applicationsWithoutSeller.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                          입점 신청서가 없습니다.
                        </td>
                      </tr>
                    ) : (
                      applicationsWithoutSeller.map((app) => {
                        // 현재 할당된 셀러 찾기
                        const assignedSeller = app.requestedBy
                          ? sellers.find((s) => s.id === app.requestedBy)
                          : null;

                        return (
                          <tr key={app.id} className="hover:bg-gray-50">
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <span className="text-sm font-medium text-gray-900">
                                  {app.marketName || "이름 없음"}
                                </span>
                                <span className="ml-2 text-xs text-gray-500">
                                  {getCountryFlag(app.country)}
                                </span>
                              </div>
                              <div className="text-xs text-gray-500 mt-1">
                                ID: {app.id.substring(0, 8)}...
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm text-gray-900">
                                {app.sellerRealname || "-"}
                              </div>
                              <div className="text-xs text-gray-500">{app.sellerEmail || "-"}</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  app.status === "approved"
                                    ? "bg-green-100 text-green-800"
                                    : app.status === "pending"
                                      ? "bg-yellow-100 text-yellow-800"
                                      : "bg-red-100 text-red-800"
                                }`}
                              >
                                {app.status === "approved"
                                  ? "승인"
                                  : app.status === "pending"
                                    ? "대기"
                                    : "반려"}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              {assignedSeller ? (
                                <div>
                                  <div className="text-sm font-medium text-gray-900">
                                    {assignedSeller.realName}
                                  </div>
                                  <div className="text-xs text-gray-500">
                                    {assignedSeller.email}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-sm text-gray-400">할당되지 않음</span>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {formatDate(app.createdAt)}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                              {canUpdate && (
                                <button
                                  onClick={() => {
                                    setAssignTarget({ type: "verification-request", id: app.id });
                                    setShowAssignModal(true);
                                  }}
                                  className="text-primary-600 hover:text-primary-900"
                                >
                                  {assignedSeller ? "셀러 변경" : "셀러 할당"}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 카테고리 매핑 탭 */}
          {activeTab === "category-mapping" && (
            <div className="space-y-6">
              {/* 설명 및 일괄 매핑 버튼 */}
              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex justify-between items-start">
                  <div>
                    <h2 className="text-lg font-semibold text-dark">🏷️ 카테고리 매핑</h2>
                    <p className="text-sm text-gray-500 mt-1">
                      마켓의 categories가 비어있는 경우, 연결된 신청서의 스타일/타겟연령 정보를
                      market_categories에서 찾아 ID로 매핑합니다.
                    </p>
                  </div>
                  {canUpdate && (
                    <button
                      onClick={async () => {
                        if (
                          !confirm(
                            `${marketsWithoutCategories.length}개 마켓에 대해 카테고리 일괄 매핑을 진행하시겠습니까?`
                          )
                        )
                          return;

                        setMappingCategory("bulk");
                        try {
                          const result = await mapAllCategories();
                          setBulkMappingResult(result);
                          fetchData();
                        } catch (error) {
                          console.error("일괄 매핑 오류:", error);
                          showError("일괄 매핑 중 오류가 발생했습니다.");
                        } finally {
                          setMappingCategory(null);
                        }
                      }}
                      disabled={mappingCategory !== null || marketsWithoutCategories.length === 0}
                      className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 text-sm font-medium disabled:opacity-50"
                    >
                      전체 일괄 매핑
                    </button>
                  )}
                </div>

                {/* 일괄 매핑 결과 */}
                {bulkMappingResult && (
                  <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                    <h3 className="text-sm font-medium text-gray-700 mb-2">일괄 매핑 결과</h3>
                    <div className="grid grid-cols-3 gap-4 text-sm">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-gray-900">
                          {bulkMappingResult.total}
                        </div>
                        <div className="text-xs text-gray-500">전체 대상</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-green-600">
                          {bulkMappingResult.mapped}
                        </div>
                        <div className="text-xs text-gray-500">성공</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-red-600">
                          {bulkMappingResult.failed}
                        </div>
                        <div className="text-xs text-gray-500">실패</div>
                      </div>
                    </div>
                    {bulkMappingResult.errors.length > 0 && (
                      <div className="mt-3 text-xs text-red-600 max-h-32 overflow-y-auto">
                        <div className="font-medium mb-1">오류 내역:</div>
                        {bulkMappingResult.errors.map((err, idx) => (
                          <div key={idx}>• {err}</div>
                        ))}
                      </div>
                    )}
                    <button
                      onClick={() => setBulkMappingResult(null)}
                      className="mt-3 text-xs text-gray-500 hover:text-gray-700"
                    >
                      결과 닫기
                    </button>
                  </div>
                )}

                {/* 등록된 카테고리 목록 */}
                <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                  <h3 className="text-sm font-medium text-blue-800 mb-2">
                    📋 등록된 카테고리 목록 ({allCategoriesList.length}개)
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {allCategoriesList.map((cat) => (
                      <span
                        key={cat.id}
                        className="inline-flex items-center px-2 py-1 rounded text-xs bg-blue-100 text-blue-800"
                      >
                        {STYLE_LABELS[cat.tag] || cat.tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* 카테고리 없는 마켓 목록 */}
              <div className="bg-white rounded-lg shadow min-w-0">
                <div className="px-6 py-4 border-b border-gray-200">
                  <h2 className="text-lg font-semibold text-dark">
                    카테고리 미설정 마켓 ({marketsWithoutCategories.length})
                  </h2>
                  <p className="text-sm text-gray-500 mt-1">
                    categories가 비어있는 마켓 목록입니다. 신청서 정보를 기반으로 카테고리를
                    매핑합니다.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          마켓 정보
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          신청서 스타일
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          신청서 타겟연령
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          작업
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {marketsWithoutCategories.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                            카테고리가 미설정된 마켓이 없습니다. 🎉
                          </td>
                        </tr>
                      ) : (
                        marketsWithoutCategories.map((market) => (
                          <tr key={market.id} className="hover:bg-gray-50">
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <span className="text-sm font-medium text-gray-900">
                                  {market.enName || market.tag}
                                </span>
                                <span className="ml-2 text-xs text-gray-500">
                                  {getCountryFlag(market.country as "KR" | "VN")}
                                </span>
                              </div>
                              <div className="text-xs text-gray-500 mt-1">{market.tag}</div>
                            </td>
                            <td className="px-6 py-4">
                              {market.marketStyles && market.marketStyles.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {market.marketStyles.map((style, idx) => {
                                    const isInCatalog = allCategoriesList.some(
                                      (c) => c.tag === style
                                    );
                                    return (
                                      <span
                                        key={idx}
                                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs ${
                                          isInCatalog
                                            ? "bg-green-100 text-green-800"
                                            : "bg-red-100 text-red-800"
                                        }`}
                                      >
                                        {STYLE_LABELS[style] || style}
                                        {!isInCatalog && " ⚠️"}
                                      </span>
                                    );
                                  })}
                                </div>
                              ) : (
                                <span className="text-xs text-gray-400">없음</span>
                              )}
                            </td>
                            <td className="px-6 py-4">
                              {market.marketTargetAge && market.marketTargetAge.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {market.marketTargetAge.map((age, idx) => {
                                    const isInCatalog = allCategoriesList.some(
                                      (c) => c.tag === age
                                    );
                                    return (
                                      <span
                                        key={idx}
                                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs ${
                                          isInCatalog
                                            ? "bg-green-100 text-green-800"
                                            : "bg-red-100 text-red-800"
                                        }`}
                                      >
                                        {TARGET_AGE_OPTIONS.find((o) => o.value === age)?.label ||
                                          age}
                                        {!isInCatalog && " ⚠️"}
                                      </span>
                                    );
                                  })}
                                </div>
                              ) : (
                                <span className="text-xs text-gray-400">없음</span>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                              {market.applicationId ? (
                                canUpdate && (
                                  <button
                                    onClick={async () => {
                                      setMappingCategory(market.id);
                                      try {
                                        const result = await mapCategoryToMarket(market.id);
                                        if (result.success) {
                                          showSuccess(`카테고리 ${result.mapped}개가 매핑되었습니다.`);
                                          fetchData();
                                        } else {
                                          showError(`매핑 실패: ${result.error}`);
                                        }
                                      } catch (error) {
                                        console.error("카테고리 매핑 오류:", error);
                                        showError("카테고리 매핑 중 오류가 발생했습니다.");
                                      } finally {
                                        setMappingCategory(null);
                                      }
                                    }}
                                    disabled={mappingCategory === market.id}
                                    className="text-purple-600 hover:text-purple-900 disabled:opacity-50"
                                  >
                                    {mappingCategory === market.id ? "매핑 중..." : "카테고리 매핑"}
                                  </button>
                                )
                              ) : (
                                <span className="text-xs text-gray-400">신청서 없음</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 입점 신청 생성 탭 */}
          {activeTab === "create-application" && (
            <div className="space-y-6">
              <div className="bg-white rounded-lg shadow p-6">
                <div className="mb-6">
                  <h2 className="text-lg font-semibold text-dark">➕ 마켓 생성</h2>
                  <p className="text-sm text-gray-500 mt-1">
                    어드민이 직접 마켓 정보를 입력하여 즉시 마켓을 생성합니다. 셀러는 나중에
                    셀러-마켓 매핑 탭에서 연결할 수 있습니다.
                  </p>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (creatingApplication) return;

                    // 필수 필드 검증 (셀러 정보는 선택사항)
                    if (
                      !newApplicationForm.marketName ||
                      !newApplicationForm.businessName ||
                      !newApplicationForm.businessRepresentativeName ||
                      !newApplicationForm.settlementBank ||
                      !newApplicationForm.settlementBankAccountHolder ||
                      !newApplicationForm.settlementBankAccountNumber
                    ) {
                      showError("필수 항목을 모두 입력해주세요.");
                      return;
                    }

                    // 마켓 태그 중복 검증
                    if (tagValidation.exists) {
                      showError(
                        `마켓 태그 "${newApplicationForm.marketTag}"가 이미 사용 중입니다. 다른 태그를 입력해주세요.`
                      );
                      return;
                    }

                    if (tagValidation.checking) {
                      showError("마켓 태그 중복 확인 중입니다. 잠시 후 다시 시도해주세요.");
                      return;
                    }

                    setCreatingApplication(true);
                    try {
                      const result = await createAdminApplication(newApplicationForm, "admin");

                      if (result.success) {
                        showSuccess(
                          `마켓이 생성되었습니다! (마켓 태그: ${newApplicationForm.marketTag || "자동 생성"})`
                        );

                        // 폼 초기화
                        setNewApplicationForm({
                          country: "VN",
                          sellerRealname: "",
                          sellerEmail: "",
                          sellerPhone: "",
                          marketType: "fashion_individual",
                          businessType: "individual",
                          businessName: "",
                          businessRepresentativeName: "",
                          businessTaxCode: "",
                          businessTaxType: "",
                          businessEcommerceCode: "",
                          businessAddress: "",
                          businessDetailedAddress: "",
                          businessEmail: "",
                          marketName: "",
                          marketTag: "",
                          marketStyles: [],
                          marketTargetAge: [],
                          marketInquiryEmail: "",
                          marketInquiryPhone: "",
                          sns: {},
                          settlementBank: "",
                          settlementBankAccountHolder: "",
                          settlementBankAccountNumber: "",
                          shippingCompanyId: undefined,
                          shippingFee: undefined,
                          shippingReturnFee: undefined,
                          files: [],
                          sellerId: "",
                        });
                        setUploadedFiles({});
                        fetchData();
                      } else {
                        showError(result.error || "마켓 생성에 실패했습니다.");
                      }
                    } catch (error) {
                      console.error("마켓 생성 오류:", error);
                      showError("마켓 생성 중 오류가 발생했습니다.");
                    } finally {
                      setCreatingApplication(false);
                    }
                  }}
                  className="space-y-8"
                >
                  {/* 국가 선택 */}
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h3 className="text-sm font-semibold text-gray-700 mb-3">국가 선택</h3>
                    <div className="flex gap-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="country"
                          value="VN"
                          checked={newApplicationForm.country === "VN"}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              country: e.target.value as "KR" | "VN",
                              settlementBank: "",
                              shippingCompanyId: undefined,
                            })
                          }
                          className="w-4 h-4 text-primary-600"
                        />
                        <span className="text-sm">🇻🇳 베트남</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="country"
                          value="KR"
                          checked={newApplicationForm.country === "KR"}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              country: e.target.value as "KR" | "VN",
                              settlementBank: "",
                              shippingCompanyId: undefined,
                            })
                          }
                          className="w-4 h-4 text-primary-600"
                        />
                        <span className="text-sm">🇰🇷 한국</span>
                      </label>
                    </div>
                  </div>

                  {/* 셀러 연결 (선택사항) */}
                  <div className="bg-blue-50 p-4 rounded-lg">
                    <h3 className="text-sm font-semibold text-blue-800 mb-3">
                      셀러 연결{" "}
                      <span className="text-xs font-normal text-gray-500">
                        (선택 - 나중에 셀러-마켓 매핑 탭에서 연결 가능)
                      </span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          기존 가입 셀러 선택
                        </label>
                        <select
                          value={newApplicationForm.sellerId || ""}
                          onChange={(e) => {
                            const selectedSellerId = e.target.value;
                            if (selectedSellerId) {
                              const selectedSeller = sellers.find((s) => s.id === selectedSellerId);
                              if (selectedSeller) {
                                setNewApplicationForm({
                                  ...newApplicationForm,
                                  sellerId: selectedSellerId,
                                  sellerRealname: selectedSeller.realName,
                                  sellerEmail: selectedSeller.email,
                                  sellerPhone: selectedSeller.phoneNumber,
                                });
                              }
                            } else {
                              setNewApplicationForm({
                                ...newApplicationForm,
                                sellerId: "",
                                sellerRealname: "",
                                sellerEmail: "",
                                sellerPhone: "",
                              });
                            }
                          }}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                        >
                          <option value="">연결 안함 (나중에 매핑)</option>
                          {sellers
                            .filter((s) => s.country === newApplicationForm.country)
                            .map((seller) => (
                              <option key={seller.id} value={seller.id}>
                                {seller.realName} ({seller.email})
                              </option>
                            ))}
                        </select>
                      </div>
                      {newApplicationForm.sellerId && (
                        <div className="flex items-center">
                          <div className="text-sm text-gray-600">
                            <span className="font-medium">선택된 셀러:</span>{" "}
                            {newApplicationForm.sellerRealname} ({newApplicationForm.sellerEmail})
                          </div>
                        </div>
                      )}
                    </div>
                    <p className="mt-2 text-xs text-gray-500">
                      💡 셀러를 선택하지 않으면 신청서만 생성됩니다. 셀러-마켓 매핑 탭에서 가입한
                      셀러와 마켓을 연결할 수 있습니다.
                    </p>
                  </div>

                  {/* 마켓 타입 */}
                  <div className="bg-purple-50 p-4 rounded-lg">
                    <h3 className="text-sm font-semibold text-purple-800 mb-3">
                      마켓 타입 <span className="text-red-500">*</span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          마켓 타입 <span className="text-red-500">*</span>
                        </label>
                        <select
                          value={newApplicationForm.marketType || "fashion_individual"}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              marketType: e.target.value as
                                | "fashion_individual"
                                | "fashion_brand"
                                | "beauty_brand",
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                        >
                          <option value="fashion_individual">패션 개인</option>
                          <option value="fashion_brand">패션 브랜드</option>
                          <option value="beauty_brand">뷰티 브랜드</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* 사업자 정보 */}
                  <div className="bg-yellow-50 p-4 rounded-lg">
                    <h3 className="text-sm font-semibold text-yellow-800 mb-3">
                      사업자 정보 <span className="text-red-500">*</span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          사업자 유형 <span className="text-red-500">*</span>
                        </label>
                        <select
                          value={newApplicationForm.businessType}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              businessType: e.target.value as "individual" | "corporate",
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                        >
                          <option value="individual">개인 사업자</option>
                          <option value="corporate">법인 사업자</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          상호명 <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={newApplicationForm.businessName}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              businessName: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          placeholder="회사명"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          대표자명 <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={newApplicationForm.businessRepresentativeName}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              businessRepresentativeName: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          placeholder="대표자명"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          사업자등록번호 / 세금코드
                        </label>
                        <input
                          type="text"
                          value={newApplicationForm.businessTaxCode}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              businessTaxCode: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          placeholder="123-45-67890"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          사업자 주소
                        </label>
                        <input
                          type="text"
                          value={newApplicationForm.businessAddress}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              businessAddress: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          placeholder="사업장 주소"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          사업자 이메일
                        </label>
                        <input
                          type="email"
                          value={newApplicationForm.businessEmail}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              businessEmail: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          placeholder="business@example.com"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 마켓 정보 */}
                  <div className="bg-green-50 p-4 rounded-lg">
                    <h3 className="text-sm font-semibold text-green-800 mb-3">
                      마켓 정보 <span className="text-red-500">*</span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          마켓 이름 <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={newApplicationForm.marketName}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              marketName: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          placeholder="마켓 이름"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          마켓 태그 (영문, 선택)
                        </label>
                        <input
                          type="text"
                          value={newApplicationForm.marketTag || ""}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              marketTag: e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, ""),
                            })
                          }
                          className={`w-full px-3 py-2 border rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500 ${
                            tagValidation.exists
                              ? "border-red-500 bg-red-50"
                              : newApplicationForm.marketTag &&
                                  !tagValidation.checking &&
                                  !tagValidation.exists
                                ? "border-green-500 bg-green-50"
                                : "border-gray-300"
                          }`}
                          placeholder="market-tag"
                        />
                        {newApplicationForm.marketTag && (
                          <p
                            className={`text-xs mt-1 ${
                              tagValidation.checking
                                ? "text-gray-500"
                                : tagValidation.exists
                                  ? "text-red-600"
                                  : "text-green-600"
                            }`}
                          >
                            {tagValidation.message}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          문의 이메일
                        </label>
                        <input
                          type="email"
                          value={newApplicationForm.marketInquiryEmail}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              marketInquiryEmail: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          placeholder="inquiry@market.com"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          문의 전화번호
                        </label>
                        <input
                          type="tel"
                          value={newApplicationForm.marketInquiryPhone}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              marketInquiryPhone: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          placeholder="010-1234-5678"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          마켓 스타일 (카테고리 선택)
                        </label>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {allCategoriesList.map((cat) => (
                            <label
                              key={cat.id}
                              className={`inline-flex items-center px-3 py-1 rounded-full text-xs cursor-pointer transition-colors ${
                                newApplicationForm.marketStyles?.includes(cat.tag)
                                  ? "bg-green-500 text-white"
                                  : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="hidden"
                                checked={
                                  newApplicationForm.marketStyles?.includes(cat.tag) || false
                                }
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setNewApplicationForm({
                                      ...newApplicationForm,
                                      marketStyles: [
                                        ...(newApplicationForm.marketStyles || []),
                                        cat.tag,
                                      ],
                                    });
                                  } else {
                                    setNewApplicationForm({
                                      ...newApplicationForm,
                                      marketStyles: (newApplicationForm.marketStyles || []).filter(
                                        (s) => s !== cat.tag
                                      ),
                                    });
                                  }
                                }}
                              />
                              {STYLE_LABELS[cat.tag] || cat.tag}
                            </label>
                          ))}
                        </div>
                      </div>
                      {/* 타겟 연령 */}
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          타겟 연령대
                        </label>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {TARGET_AGE_OPTIONS.map((age) => (
                            <label
                              key={age.value}
                              className={`inline-flex items-center px-3 py-1 rounded-full text-xs cursor-pointer transition-colors ${
                                newApplicationForm.marketTargetAge?.includes(age.value)
                                  ? "bg-blue-500 text-white"
                                  : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="hidden"
                                checked={
                                  newApplicationForm.marketTargetAge?.includes(age.value) || false
                                }
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setNewApplicationForm({
                                      ...newApplicationForm,
                                      marketTargetAge: [
                                        ...(newApplicationForm.marketTargetAge || []),
                                        age.value,
                                      ],
                                    });
                                  } else {
                                    setNewApplicationForm({
                                      ...newApplicationForm,
                                      marketTargetAge: (
                                        newApplicationForm.marketTargetAge || []
                                      ).filter((a) => a !== age.value),
                                    });
                                  }
                                }}
                              />
                              {age.label}
                            </label>
                          ))}
                        </div>
                      </div>
                      {/* SNS 정보 */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Instagram
                        </label>
                        <input
                          type="text"
                          value={newApplicationForm.sns?.instagram || ""}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              sns: { ...newApplicationForm.sns, instagram: e.target.value },
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          placeholder="@instagram_id"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Facebook
                        </label>
                        <input
                          type="text"
                          value={newApplicationForm.sns?.facebook || ""}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              sns: { ...newApplicationForm.sns, facebook: e.target.value },
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          placeholder="facebook.com/..."
                        />
                      </div>
                    </div>
                  </div>

                  {/* 정산 정보 */}
                  <div className="bg-purple-50 p-4 rounded-lg">
                    <h3 className="text-sm font-semibold text-purple-800 mb-3">
                      정산 정보 <span className="text-red-500">*</span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          은행 <span className="text-red-500">*</span>
                        </label>
                        <select
                          value={newApplicationForm.settlementBank}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              settlementBank: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          required
                        >
                          <option value="">은행 선택</option>
                          {newApplicationForm.country === "KR" ? (
                            <>
                              <option value="004">KB국민은행</option>
                              <option value="003">IBK기업은행</option>
                              <option value="011">NH농협은행</option>
                              <option value="020">우리은행</option>
                              <option value="088">신한은행</option>
                              <option value="081">하나은행</option>
                              <option value="023">SC제일은행</option>
                              <option value="027">한국씨티은행</option>
                              <option value="090">카카오뱅크</option>
                              <option value="092">토스뱅크</option>
                            </>
                          ) : (
                            <>
                              <option value="VCB">Vietcombank</option>
                              <option value="BIDV">BIDV</option>
                              <option value="VTB">Vietinbank</option>
                              <option value="ACB">ACB</option>
                              <option value="TCB">Techcombank</option>
                              <option value="MB">MB Bank</option>
                              <option value="VPB">VPBank</option>
                              <option value="TPB">TPBank</option>
                              <option value="STB">Sacombank</option>
                              <option value="SHB">SHB</option>
                            </>
                          )}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          예금주 <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={newApplicationForm.settlementBankAccountHolder}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              settlementBankAccountHolder: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          placeholder="예금주명"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          계좌번호 <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={newApplicationForm.settlementBankAccountNumber}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              settlementBankAccountNumber: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          placeholder="계좌번호"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {/* 배송 정보 */}
                  <div className="bg-orange-50 p-4 rounded-lg">
                    <h3 className="text-sm font-semibold text-orange-800 mb-3">배송 정보 (선택)</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          배송사
                        </label>
                        <select
                          value={newApplicationForm.shippingCompanyId || ""}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              shippingCompanyId: e.target.value
                                ? parseInt(e.target.value)
                                : undefined,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                        >
                          <option value="">배송사 선택 (선택)</option>
                          {shippingCompaniesList.map((company) => (
                            <option key={company.id} value={company.id}>
                              {company.name} ({company.enName})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          배송비 ({newApplicationForm.country === "KR" ? "원" : "VND"})
                        </label>
                        <input
                          type="number"
                          value={newApplicationForm.shippingFee || ""}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              shippingFee: e.target.value ? parseInt(e.target.value) : undefined,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          placeholder="0"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          반품 배송비 ({newApplicationForm.country === "KR" ? "원" : "VND"})
                        </label>
                        <input
                          type="number"
                          value={newApplicationForm.shippingReturnFee || ""}
                          onChange={(e) =>
                            setNewApplicationForm({
                              ...newApplicationForm,
                              shippingReturnFee: e.target.value
                                ? parseInt(e.target.value)
                                : undefined,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                          placeholder="0"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 첨부파일 */}
                  <div className="bg-pink-50 p-4 rounded-lg">
                    <h3 className="text-sm font-semibold text-pink-800 mb-3">첨부파일 (선택)</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* 로고 이미지 */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          마켓 로고 이미지
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setUploadingFile("logo");
                              const formData = new FormData();
                              formData.append("file", file);
                              formData.append("fileType", "logo");
                              const result = await uploadAdminApplicationFile(formData);
                              if (result.success && result.url) {
                                setUploadedFiles((prev) => ({
                                  ...prev,
                                  logo: { url: result.url!, name: result.name || file.name },
                                }));
                                setNewApplicationForm((prev) => ({
                                  ...prev,
                                  files: [
                                    ...(prev.files || []).filter((f: any) => f.type !== "logo"),
                                    {
                                      type: "logo",
                                      url: result.url,
                                      name: result.name || file.name,
                                    },
                                  ],
                                }));
                              } else {
                                showError(result.error || "로고 업로드에 실패했습니다.");
                              }
                              setUploadingFile(null);
                            }}
                            className="flex-1 text-xs"
                            disabled={uploadingFile === "logo"}
                          />
                          {uploadingFile === "logo" && (
                            <span className="text-xs text-gray-500">업로드 중...</span>
                          )}
                        </div>
                        {uploadedFiles.logo && (
                          <div className="mt-2 flex items-center gap-2">
                            <img
                              src={uploadedFiles.logo.url}
                              alt="로고 미리보기"
                              className="w-12 h-12 object-cover rounded border"
                            />
                            <span className="text-xs text-green-600">
                              {uploadedFiles.logo.name}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* 배너 이미지 */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          마켓 배너 이미지
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setUploadingFile("banner");
                              const formData = new FormData();
                              formData.append("file", file);
                              formData.append("fileType", "banner");
                              const result = await uploadAdminApplicationFile(formData);
                              if (result.success && result.url) {
                                setUploadedFiles((prev) => ({
                                  ...prev,
                                  banner: { url: result.url!, name: result.name || file.name },
                                }));
                                setNewApplicationForm((prev) => ({
                                  ...prev,
                                  files: [
                                    ...(prev.files || []).filter((f: any) => f.type !== "banner"),
                                    {
                                      type: "banner",
                                      url: result.url,
                                      name: result.name || file.name,
                                    },
                                  ],
                                }));
                              } else {
                                showError(result.error || "배너 업로드에 실패했습니다.");
                              }
                              setUploadingFile(null);
                            }}
                            className="flex-1 text-xs"
                            disabled={uploadingFile === "banner"}
                          />
                          {uploadingFile === "banner" && (
                            <span className="text-xs text-gray-500">업로드 중...</span>
                          )}
                        </div>
                        {uploadedFiles.banner && (
                          <div className="mt-2 flex items-center gap-2">
                            <img
                              src={uploadedFiles.banner.url}
                              alt="배너 미리보기"
                              className="w-20 h-12 object-cover rounded border"
                            />
                            <span className="text-xs text-green-600">
                              {uploadedFiles.banner.name}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* 사업자등록증 */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          사업자등록증
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setUploadingFile("business_license");
                              const formData = new FormData();
                              formData.append("file", file);
                              formData.append("fileType", "business_license");
                              const result = await uploadAdminApplicationFile(formData);
                              if (result.success && result.url) {
                                setUploadedFiles((prev) => ({
                                  ...prev,
                                  business_license: {
                                    url: result.url!,
                                    name: result.name || file.name,
                                  },
                                }));
                                setNewApplicationForm((prev) => ({
                                  ...prev,
                                  files: [
                                    ...(prev.files || []).filter(
                                      (f: any) => f.type !== "business_license"
                                    ),
                                    {
                                      type: "business_license",
                                      url: result.url,
                                      name: result.name || file.name,
                                    },
                                  ],
                                }));
                              } else {
                                showError(result.error || "사업자등록증 업로드에 실패했습니다.");
                              }
                              setUploadingFile(null);
                            }}
                            className="flex-1 text-xs"
                            disabled={uploadingFile === "business_license"}
                          />
                          {uploadingFile === "business_license" && (
                            <span className="text-xs text-gray-500">업로드 중...</span>
                          )}
                        </div>
                        {uploadedFiles.business_license && (
                          <div className="mt-2 flex items-center gap-2">
                            <span className="text-xs text-green-600">
                              {uploadedFiles.business_license.name}
                            </span>
                            <a
                              href={uploadedFiles.business_license.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-blue-600 hover:underline"
                            >
                              보기
                            </a>
                          </div>
                        )}
                      </div>

                      {/* 통신판매업 신고증 */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          통신판매업 신고증
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setUploadingFile("ecommerce_license");
                              const formData = new FormData();
                              formData.append("file", file);
                              formData.append("fileType", "ecommerce_license");
                              const result = await uploadAdminApplicationFile(formData);
                              if (result.success && result.url) {
                                setUploadedFiles((prev) => ({
                                  ...prev,
                                  ecommerce_license: {
                                    url: result.url!,
                                    name: result.name || file.name,
                                  },
                                }));
                                setNewApplicationForm((prev) => ({
                                  ...prev,
                                  files: [
                                    ...(prev.files || []).filter(
                                      (f: any) => f.type !== "ecommerce_license"
                                    ),
                                    {
                                      type: "ecommerce_license",
                                      url: result.url,
                                      name: result.name || file.name,
                                    },
                                  ],
                                }));
                              } else {
                                showError(result.error || "통신판매업 신고증 업로드에 실패했습니다.");
                              }
                              setUploadingFile(null);
                            }}
                            className="flex-1 text-xs"
                            disabled={uploadingFile === "ecommerce_license"}
                          />
                          {uploadingFile === "ecommerce_license" && (
                            <span className="text-xs text-gray-500">업로드 중...</span>
                          )}
                        </div>
                        {uploadedFiles.ecommerce_license && (
                          <div className="mt-2 flex items-center gap-2">
                            <span className="text-xs text-green-600">
                              {uploadedFiles.ecommerce_license.name}
                            </span>
                            <a
                              href={uploadedFiles.ecommerce_license.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-blue-600 hover:underline"
                            >
                              보기
                            </a>
                          </div>
                        )}
                      </div>

                      {/* 통장사본 */}
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          통장사본
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setUploadingFile("bank_account");
                              const formData = new FormData();
                              formData.append("file", file);
                              formData.append("fileType", "bank_account");
                              const result = await uploadAdminApplicationFile(formData);
                              if (result.success && result.url) {
                                setUploadedFiles((prev) => ({
                                  ...prev,
                                  bank_account: {
                                    url: result.url!,
                                    name: result.name || file.name,
                                  },
                                }));
                                setNewApplicationForm((prev) => ({
                                  ...prev,
                                  files: [
                                    ...(prev.files || []).filter(
                                      (f: any) => f.type !== "bank_account"
                                    ),
                                    {
                                      type: "bank_account",
                                      url: result.url,
                                      name: result.name || file.name,
                                    },
                                  ],
                                }));
                              } else {
                                showError(result.error || "통장사본 업로드에 실패했습니다.");
                              }
                              setUploadingFile(null);
                            }}
                            className="flex-1 text-xs"
                            disabled={uploadingFile === "bank_account"}
                          />
                          {uploadingFile === "bank_account" && (
                            <span className="text-xs text-gray-500">업로드 중...</span>
                          )}
                        </div>
                        {uploadedFiles.bank_account && (
                          <div className="mt-2 flex items-center gap-2">
                            <span className="text-xs text-green-600">
                              {uploadedFiles.bank_account.name}
                            </span>
                            <a
                              href={uploadedFiles.bank_account.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-blue-600 hover:underline"
                            >
                              보기
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-gray-500 mt-3">
                      * 지원 형식: 이미지(JPG, PNG), 문서(PDF) / 최대 10MB
                    </p>
                  </div>

                  {/* 제출 버튼 */}
                  {canCreate && (
                    <div className="flex items-center justify-end pt-4 border-t border-gray-200">
                      <button
                        type="submit"
                        disabled={
                          creatingApplication || tagValidation.exists || tagValidation.checking
                        }
                        className="px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {creatingApplication
                          ? "마켓 생성 중..."
                          : tagValidation.checking
                            ? "태그 확인 중..."
                            : "🏪 마켓 생성"}
                      </button>
                    </div>
                  )}
                </form>
              </div>
            </div>
          )}

          {/* 입점신청서 미생성 마켓 탭 */}
          {activeTab === "no-application-markets" && (
            <div className="space-y-6">
              <div className="bg-white rounded-lg shadow p-6 min-w-0">
                <div className="mb-6">
                  <h2 className="text-lg font-semibold text-dark">
                    📋 입점신청서 미생성 마켓
                  </h2>
                  <p className="text-sm text-gray-500 mt-1">
                    셀러 없이 생성된 마켓입니다. 셀러를 연동하고 입점신청서를 생성할 수 있습니다.
                  </p>
                </div>

                {marketsWithoutApp.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">
                    입점신청서가 없는 마켓이 없습니다.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            마켓 태그
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            국가
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            상태
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            생성일
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            셀러 연동
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {marketsWithoutApp.map((market) => (
                          <tr key={market.id} className="hover:bg-gray-50">
                            <td className="px-4 py-3 text-sm font-medium text-gray-900">
                              {market.tag}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-500">
                              {getCountryFlag(market.country as "KR" | "VN")} {market.country}
                            </td>
                            <td className="px-4 py-3 text-sm">
                              <span
                                className={`px-2 py-1 rounded-full text-xs ${
                                  market.isActive
                                    ? "bg-green-100 text-green-800"
                                    : "bg-gray-100 text-gray-800"
                                }`}
                              >
                                {market.isActive ? "활성" : "비활성"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-500">
                              {formatDate(market.createdAt)}
                            </td>
                            <td className="px-4 py-3">
                              {selectedMarketForLink === market.id ? (
                                <div className="flex items-center gap-2">
                                  <select
                                    value={selectedSellerForLink || ""}
                                    onChange={(e) => setSelectedSellerForLink(e.target.value || null)}
                                    className="text-xs border border-gray-300 rounded px-2 py-1 min-w-[150px]"
                                  >
                                    <option value="">셀러 선택...</option>
                                    {sellers.map((seller) => (
                                      <option key={seller.id} value={seller.id}>
                                        {seller.realName || seller.email || seller.id}
                                      </option>
                                    ))}
                                  </select>
                                  {canCreate && (
                                    <button
                                      onClick={async () => {
                                        if (!selectedSellerForLink) {
                                          showError("셀러를 선택해주세요.");
                                          return;
                                        }
                                        setLinkingSellerToMarket(true);
                                        try {
                                          const result = await linkSellerAndCreateApplication(
                                            market.id,
                                            selectedSellerForLink,
                                            "admin"
                                          );
                                          if (result.success) {
                                            showSuccess("셀러 연동 및 입점신청서 생성 완료!");
                                            setSelectedMarketForLink(null);
                                            setSelectedSellerForLink(null);
                                            const updatedData = await getMarketsWithoutApplication();
                                            setMarketsWithoutApp(updatedData);
                                          } else {
                                            showError(result.error || "처리에 실패했습니다.");
                                          }
                                        } catch (error) {
                                          console.error("셀러 연동 오류:", error);
                                          showError("처리 중 오류가 발생했습니다.");
                                        } finally {
                                          setLinkingSellerToMarket(false);
                                        }
                                      }}
                                      disabled={linkingSellerToMarket || !selectedSellerForLink}
                                      className="px-2 py-1 bg-orange-600 text-white rounded text-xs hover:bg-orange-700 disabled:opacity-50"
                                    >
                                      {linkingSellerToMarket ? "처리중..." : "연동"}
                                    </button>
                                  )}
                                  <button
                                    onClick={() => {
                                      setSelectedMarketForLink(null);
                                      setSelectedSellerForLink(null);
                                    }}
                                    className="px-2 py-1 bg-gray-300 text-gray-700 rounded text-xs hover:bg-gray-400"
                                  >
                                    취소
                                  </button>
                                </div>
                              ) : (
                                canCreate && (
                                  <button
                                    onClick={() => setSelectedMarketForLink(market.id)}
                                    className="px-3 py-1 bg-orange-100 text-orange-700 rounded text-xs hover:bg-orange-200"
                                  >
                                    셀러 연동 + 신청서 생성
                                  </button>
                                )
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* 할당 모달 */}
      {showAssignModal && assignTarget && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-dark">
                {assignTarget.type === "seller"
                  ? "마켓 할당"
                  : assignTarget.type === "verification-request"
                    ? "셀러 할당"
                    : "셀러 할당"}
              </h3>
              <p className="text-sm text-gray-500 mt-1">
                {assignTarget.type === "application"
                  ? "신청서에 셀러를 연결합니다."
                  : assignTarget.type === "seller"
                    ? "셀러에 마켓을 할당합니다."
                    : assignTarget.type === "verification-request"
                      ? "입점 신청서에 셀러를 할당합니다."
                      : "마켓에 셀러를 할당합니다."}
              </p>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                {/* 셀러 → 마켓 매핑: 할당되지 않은 마켓 목록 표시 */}
                {assignTarget.type === "seller" ? (
                  unassignedMarkets.length === 0 ? (
                    <p className="text-center text-gray-500 py-8">할당 가능한 마켓이 없습니다.</p>
                  ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {unassignedMarkets.map((market) => (
                        <div
                          key={market.id}
                          className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-gray-900">
                                {market.enName}
                              </span>
                              <span className="ml-2 text-xs text-gray-500">
                                {getCountryFlag(market.country)}
                              </span>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                                  market.status === "verified"
                                    ? "bg-green-100 text-green-800"
                                    : "bg-yellow-100 text-yellow-800"
                                }`}
                              >
                                {market.status === "verified" ? "인증됨" : market.status}
                              </span>
                            </div>
                            <div className="text-xs text-gray-500 mt-1">{market.tag}</div>
                          </div>
                          {canUpdate && (
                            <button
                              onClick={() => handleAssignMarket(market.id)}
                              disabled={assigning === market.id}
                              className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {assigning === market.id ? "할당 중..." : "할당"}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )
                ) : assignTarget.type === "verification-request" ? (
                  /* 입점 신청서 → 셀러 매핑: 모든 셀러 목록 표시 */
                  sellers.length === 0 ? (
                    <p className="text-center text-gray-500 py-8">등록된 셀러가 없습니다.</p>
                  ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {sellers.map((seller) => (
                        <div
                          key={seller.id}
                          className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-gray-900">
                                {seller.realName}
                              </span>
                              <span className="ml-2 text-xs text-gray-500">
                                {getCountryFlag(seller.country)}
                              </span>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                                  seller.status === "active"
                                    ? "bg-green-100 text-green-800"
                                    : "bg-yellow-100 text-yellow-800"
                                }`}
                              >
                                {seller.status === "active" ? "활성" : seller.status}
                              </span>
                            </div>
                            <div className="text-xs text-gray-500 mt-1">
                              {seller.email} | {seller.phoneNumber}
                            </div>
                          </div>
                          {canUpdate && (
                            <button
                              onClick={() => handleAssignSellerToRequest(seller.id)}
                              disabled={assigning === seller.id}
                              className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {assigning === seller.id ? "할당 중..." : "할당"}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )
                ) : /* 마켓 → 셀러 매핑 또는 기존 할당: 할당되지 않은 셀러 목록 표시 */
                unassignedSellers.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">할당 가능한 셀러가 없습니다.</p>
                ) : (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {unassignedSellers.map((seller) => (
                      <div
                        key={seller.id}
                        className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50"
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-gray-900">
                              {seller.realName}
                            </span>
                            <span className="ml-2 text-xs text-gray-500">
                              {getCountryFlag(seller.country)}
                            </span>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                                seller.status === "active"
                                  ? "bg-green-100 text-green-800"
                                  : "bg-yellow-100 text-yellow-800"
                              }`}
                            >
                              {seller.status === "active" ? "활성" : seller.status}
                            </span>
                          </div>
                          <div className="text-xs text-gray-500 mt-1">
                            {seller.email} | {seller.phoneNumber}
                          </div>
                        </div>
                        {canUpdate && (
                          <button
                            onClick={() => handleAssignSeller(seller.id)}
                            disabled={assigning === seller.id}
                            className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {assigning === seller.id ? "할당 중..." : "할당"}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-200 flex justify-end">
              <button
                onClick={() => {
                  setShowAssignModal(false);
                  setAssignTarget(null);
                }}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 text-sm font-medium"
              >
                취소
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
