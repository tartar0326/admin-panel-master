"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useResourcePermissions } from "@/lib/auth";
import { fetchJson } from "@/lib/fetch";
import { showError, showSuccess } from "@/lib/notify";
import { getCountryDisplay, getCountryLabel } from "@/lib/utils";
import {
  updateMarketBasicInfo,
  updateMarketNames,
  updateBusinessInfo,
  updateInquiryInfo,
  updateSettlementInfo,
  toggleMarketStatus,
  addBankAccount,
  deleteBankAccount,
  setPrimaryBankAccount,
  toggleBankAccountStatus,
  deleteMarket,
  syncMarketData,
  syncApplicationFromMarket,
  updateBankAccount,
  updateMarketCountry,
  updateShippingInfo,
  updateApplicationFiles,
  updateMarketImage,
  addMarketAddress,
  updateMarketAddress,
  deleteMarketAddress,
} from "@/app/admin/markets/actions";

/** /api/markets/[id] 응답 형태 */
interface MarketDetailResponse {
  descriptions?: { ko?: string; en?: string; vi?: string };
  is_active?: boolean;
  market_styles?: unknown[];
  market_target_age?: unknown[];
  shipping_company_id?: string;
  shipping_fee?: number;
  shipping_return_fee?: number;
  market_business_info?: unknown | unknown[];
  market_inquiry_info?: unknown | unknown[];
  market_settlements?: unknown | unknown[];
  market_shipping_info?: {
    companyId?: number;
    company_id?: number;
    cost?: string;
    return_cost?: string;
    returnCost?: string;
    suburb_extra_cost?: string;
    suburbExtraCost?: string;
    free_above?: string;
    freeAbove?: string;
    currency?: string;
    is_international?: boolean;
    isInternational?: boolean;
    return_policy?: string;
    returnPolicy?: string;
    shipping_days?: string;
    shippingDays?: string;
  };
  market_bank_accounts?: unknown[];
  market_names?: Array<{ language?: string; name?: string }>;
  [key: string]: unknown;
}

export default function MarketEditPage() {
  const params = useParams();
  const router = useRouter();
  const marketId = params.id as string;
  const { canUpdate, canDelete } = useResourcePermissions("markets");

  const [market, setMarket] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [uploadingFile, setUploadingFile] = useState<string | null>(null);
  const [marketAddresses, setMarketAddresses] = useState<any[]>([]);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);

  // Server Action body 제한(1MB)을 우회하기 위해 API Route로 파일 업로드
  const uploadMarketFile = async (
    formData: FormData
  ): Promise<{ success: boolean; url?: string; name?: string; error?: string }> => {
    const res = await fetch("/api/markets/upload", { method: "POST", body: formData });
    return res.json();
  };
  const [newAddress, setNewAddress] = useState({
    display_name: "",
    address: "",
    detailed_address: "",
    zip_code: "",
  });
  const [editAddressForm, setEditAddressForm] = useState({
    display_name: "",
    address: "",
    detailed_address: "",
    zip_code: "",
  });

  // 수정 모드 상태
  const [editMode, setEditMode] = useState<{
    names: boolean;
    basic: boolean;
    business: boolean;
    inquiry: boolean;
    settlement: boolean;
    shipping: boolean;
  }>({
    names: false,
    basic: false,
    business: false,
    inquiry: false,
    settlement: false,
    shipping: false,
  });

  // 마켓 이름 상태 (market_names 테이블)
  const [marketNames, setMarketNames] = useState({
    ko: "",
    en: "",
    vi: "",
  });

  // 폼 상태
  const [basicInfo, setBasicInfo] = useState({
    ko: "",
    en: "",
    vi: "",
    is_active: true,
    styles: [] as string[],
    target_age: [] as string[],
    shipping_company_id: "",
    shipping_fee: 0,
    shipping_return_fee: 0,
  });

  const [businessInfo, setBusinessInfo] = useState({
    business_name: "",
    representative_name: "",
    email: "",
    phone: "",
    address: "",
    tax_code: "",
    business_type: "individual",
    tax_type: "general",
    ecommerce_code: "",
    files: {} as {
      business_license?: string;
      ecommerce_license?: string;
      [key: string]: string | undefined;
    },
  });

  const [inquiryInfo, setInquiryInfo] = useState({
    email: "",
    phone: "",
  });

  const [settlementInfo, setSettlementInfo] = useState({
    account_holder: "",
    account_number: "",
    bank_id: "",
  });

  const [shippingInfo, setShippingInfo] = useState({
    company_id: 0,
    cost: "0",
    return_cost: "0",
    suburb_extra_cost: "",
    free_above: "",
    currency: "KRW",
    is_international: false,
    return_policy: "",
    shipping_days: "",
  });

  const [newAccount, setNewAccount] = useState({
    country: "KR",
    currency: "KRW",
    bank_code: "",
    account_number: "",
    account_holder_name: "",
  });

  const fetchMarketData = useCallback(async () => {
    try {
      const data = await fetchJson<MarketDetailResponse>(`/api/markets/${marketId}`, {
        cache: "no-store",
        headers: {
          "Cache-Control": "no-cache",
        },
      });
      setMarket(data);

      // 폼 데이터 초기화
      setBasicInfo({
        ko: data.descriptions?.ko || "",
        en: data.descriptions?.en || "",
        vi: data.descriptions?.vi || "",
        is_active: data.is_active || false,
        styles: (data.market_styles || []) as string[],
        target_age: (data.market_target_age || []) as string[],
        shipping_company_id: data.shipping_company_id || "",
        shipping_fee: data.shipping_fee || 0,
        shipping_return_fee: data.shipping_return_fee || 0,
      });

      const businessInfoData = Array.isArray(data.market_business_info)
        ? data.market_business_info[0]
        : data.market_business_info;

      if (businessInfoData) {
        setBusinessInfo({
          business_name: businessInfoData.businessName || businessInfoData.business_name || "",
          representative_name: businessInfoData.representativeName || businessInfoData.representative_name || "",
          email: businessInfoData.email || "",
          phone: businessInfoData.phone || "",
          address: businessInfoData.address || "",
          tax_code: businessInfoData.taxCode || businessInfoData.tax_code || "",
          business_type: businessInfoData.businessType || businessInfoData.business_type || "individual",
          tax_type: businessInfoData.taxType || businessInfoData.tax_type || "general",
          ecommerce_code: businessInfoData.ecommerceCode || businessInfoData.ecommerce_code || "",
          files: businessInfoData.files || {},
        });
      }

      const inquiryInfoData = Array.isArray(data.market_inquiry_info)
        ? data.market_inquiry_info[0]
        : data.market_inquiry_info;

      if (inquiryInfoData) {
        setInquiryInfo({
          email: inquiryInfoData.email || "",
          phone: inquiryInfoData.phone || "",
        });
      }

      const settlementInfoData = Array.isArray(data.market_settlements)
        ? data.market_settlements[0]
        : data.market_settlements;

      if (settlementInfoData) {
        setSettlementInfo({
          account_holder: settlementInfoData.accountHolder || settlementInfoData.account_holder || "",
          account_number: settlementInfoData.accountNumber || settlementInfoData.account_number || "",
          bank_id: settlementInfoData.bankId || settlementInfoData.bank_id || "",
        });
      }

      // 배송 정보 초기화
      if (data.market_shipping_info) {
        const si = data.market_shipping_info;
        setShippingInfo({
          company_id: si.companyId || si.company_id || 0,
          cost: si.cost || "0",
          return_cost: si.returnCost || si.return_cost || "0",
          suburb_extra_cost: si.suburbExtraCost || si.suburb_extra_cost || "",
          free_above: si.freeAbove || si.free_above || "",
          currency: si.currency || "KRW",
          is_international: si.isInternational || si.is_international || false,
          return_policy: si.returnPolicy || si.return_policy || "",
          shipping_days: si.shippingDays || si.shipping_days || "",
        });
      }

      if (data.market_bank_accounts && Array.isArray(data.market_bank_accounts)) {
        setBankAccounts(data.market_bank_accounts);
      }
      if (data.market_addresses) {
        setMarketAddresses(Array.isArray(data.market_addresses) ? data.market_addresses : []);
      }

      // 마켓 이름 초기화 (market_names 테이블)
      if (data.market_names && Array.isArray(data.market_names)) {
        const names = { ko: "", en: "", vi: "" };
        for (const item of data.market_names) {
          if (item.language === "ko") names.ko = item.name || "";
          if (item.language === "en") names.en = item.name || "";
          if (item.language === "vi") names.vi = item.name || "";
        }
        setMarketNames(names);
      }
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("마켓 데이터 조회 실패:", error);
      }
      showError("마켓 정보를 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  }, [marketId]);

  useEffect(() => {
    fetchMarketData();
  }, [fetchMarketData]);

  const handleSaveMarketNames = async () => {
    setSaving(true);
    try {
      const result = await updateMarketNames(marketId, marketNames);

      if (result.success) {
        showSuccess(result.message);
        setEditMode({ ...editMode, names: false });
        await fetchMarketData();
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("업데이트 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBasicInfo = async () => {
    setSaving(true);
    try {
      const result = await updateMarketBasicInfo(marketId, {
        descriptions: {
          ko: basicInfo.ko,
          en: basicInfo.en,
          vi: basicInfo.vi,
        },
        is_active: basicInfo.is_active,
      });

      if (result.success) {
        showSuccess(result.message);
        setEditMode({ ...editMode, basic: false });
        await fetchMarketData();
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("업데이트 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBusinessInfo = async () => {
    setSaving(true);
    try {
      const result = await updateBusinessInfo(marketId, businessInfo);

      if (result.success) {
        showSuccess(result.message);
        setEditMode({ ...editMode, business: false });
        await fetchMarketData();
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("업데이트 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveInquiryInfo = async () => {
    setSaving(true);
    try {
      const result = await updateInquiryInfo(marketId, inquiryInfo);

      if (result.success) {
        showSuccess(result.message);
        setEditMode({ ...editMode, inquiry: false });
        await fetchMarketData();
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("업데이트 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettlementInfo = async () => {
    setSaving(true);
    try {
      const result = await updateSettlementInfo(marketId, settlementInfo);

      if (result.success) {
        showSuccess(result.message);
        setEditMode({ ...editMode, settlement: false });
        await fetchMarketData();
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("업데이트 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveShippingInfo = async () => {
    setSaving(true);
    try {
      const result = await updateShippingInfo(marketId, {
        company_id: shippingInfo.company_id,
        cost: shippingInfo.cost,
        return_cost: shippingInfo.return_cost,
        suburb_extra_cost: shippingInfo.suburb_extra_cost || null,
        free_above: shippingInfo.free_above || null,
        currency: shippingInfo.currency,
        is_international: shippingInfo.is_international,
        return_policy: shippingInfo.return_policy,
        shipping_days: shippingInfo.shipping_days,
      });

      if (result.success) {
        showSuccess(result.message);
        setEditMode({ ...editMode, shipping: false });
        await fetchMarketData();
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("업데이트 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!confirm(`마켓을 ${basicInfo.is_active ? "비활성화" : "활성화"}하시겠습니까?`)) {
      return;
    }

    setSaving(true);
    try {
      const newStatus = !basicInfo.is_active;
      const result = await toggleMarketStatus(marketId, newStatus);

      if (result.success) {
        showSuccess(result.message);
        setBasicInfo({ ...basicInfo, is_active: newStatus });
        await fetchMarketData();
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("상태 변경 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMarket = async () => {
    const marketName = market?.descriptions?.ko || market?.tag || "이 마켓";

    if (
      !confirm(
        `정말로 "${marketName}"을(를) 삭제하시겠습니까?\n\n⚠️ 이 작업은 되돌릴 수 없으며, 관련된 모든 데이터가 삭제됩니다.`
      )
    ) {
      return;
    }

    if (!confirm(`한 번 더 확인합니다. "${marketName}"을(를) 완전히 삭제하시겠습니까?`)) {
      return;
    }

    setSaving(true);
    try {
      const result = await deleteMarket(marketId);

      if (result.success) {
        showSuccess(result.message);
        router.push("/admin/markets");
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("마켓 삭제 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleSyncData = async (direction: "toMarket" | "toApplication") => {
    const confirmMessage =
      direction === "toMarket"
        ? "입점신청서 → 마켓: 입점신청서 데이터를 마켓에 동기화하시겠습니까?"
        : "마켓 → 입점신청서: 마켓 데이터를 입점신청서에 동기화하시겠습니까?";

    if (!confirm(confirmMessage)) {
      return;
    }

    setSaving(true);
    try {
      const result =
        direction === "toMarket"
          ? await syncMarketData(marketId)
          : await syncApplicationFromMarket(marketId);

      if (result.success) {
        showSuccess(result.message);
        await fetchMarketData();
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("데이터 동기화 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddBankAccount = async () => {
    if (!newAccount.bank_code || !newAccount.account_number || !newAccount.account_holder_name) {
      showError("모든 필드를 입력해주세요.");
      return;
    }

    setSaving(true);
    try {
      const result = await addBankAccount(marketId, newAccount);

      if (result.success) {
        showSuccess(result.message);
        setShowAddAccount(false);
        setNewAccount({
          country: "KR",
          currency: "KRW",
          bank_code: "",
          account_number: "",
          account_holder_name: "",
        });
        await fetchMarketData();
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("계좌 추가 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBankAccount = async (accountId: string) => {
    if (!confirm("이 계좌를 삭제하시겠습니까?")) {
      return;
    }

    setSaving(true);
    try {
      const result = await deleteBankAccount(accountId);

      if (result.success) {
        showSuccess(result.message);
        await fetchMarketData();
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("계좌 삭제 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleSetPrimaryAccount = async (accountId: string) => {
    setSaving(true);
    try {
      const result = await setPrimaryBankAccount(accountId, marketId);

      if (result.success) {
        showSuccess(result.message);
        await fetchMarketData();
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("주계좌 설정 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAccountStatus = async (accountId: string, currentStatus: boolean) => {
    setSaving(true);
    try {
      const result = await toggleBankAccountStatus(accountId, !currentStatus);

      if (result.success) {
        showSuccess(result.message);
        await fetchMarketData();
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("계좌 상태 변경 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddMarketAddress = async () => {
    if (!newAddress.display_name.trim() || !newAddress.address.trim() || !newAddress.detailed_address.trim()) {
      alert("출고지 이름, 주소, 상세주소를 입력해주세요.");
      return;
    }
    setSaving(true);
    try {
      const result = await addMarketAddress(marketId, {
        display_name: newAddress.display_name,
        address: newAddress.address,
        detailed_address: newAddress.detailed_address,
        zip_code: newAddress.zip_code || undefined,
      });
      if (result.success) {
        alert(result.message);
        setShowAddAddress(false);
        setNewAddress({ display_name: "", address: "", detailed_address: "", zip_code: "" });
        await fetchMarketData();
      } else {
        alert(result.message);
      }
    } catch (error) {
      alert("출고지 추가 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateMarketAddress = async (addressId: string) => {
    setSaving(true);
    try {
      const result = await updateMarketAddress(addressId, {
        display_name: editAddressForm.display_name,
        address: editAddressForm.address,
        detailed_address: editAddressForm.detailed_address,
        zip_code: editAddressForm.zip_code || undefined,
      });
      if (result.success) {
        alert(result.message);
        setEditingAddressId(null);
        await fetchMarketData();
      } else {
        alert(result.message);
      }
    } catch (error) {
      alert("출고지 수정 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMarketAddress = async (addressId: string) => {
    if (!confirm("이 출고지를 삭제하시겠습니까?")) return;
    setSaving(true);
    try {
      const result = await deleteMarketAddress(addressId);
      if (result.success) {
        alert(result.message);
        await fetchMarketData();
      } else {
        alert(result.message);
      }
    } catch (error) {
      alert("출고지 삭제 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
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

  return (
    <div className="space-y-6 max-w-5xl mx-auto min-w-0 max-w-full">
      {/* 헤더 */}
      <div className="flex items-center justify-between bg-white rounded-lg shadow-md p-4 border border-gray-100">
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
            <h1 className="text-xl font-bold text-dark flex items-center gap-2">
              {market.descriptions?.ko || market.tag}
              {basicInfo.is_active ? (
                <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full">
                  운영중
                </span>
              ) : (
                <span className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full">
                  중지됨
                </span>
              )}
            </h1>
            <p className="text-sm text-gray-500">마켓 정보 수정</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canUpdate && (
            <div className="flex items-center gap-1 bg-purple-50 rounded-lg p-1">
              <button
                onClick={() => handleSyncData("toMarket")}
                disabled={saving}
                className="px-3 py-1.5 bg-purple-600 text-white text-xs rounded-md hover:bg-purple-700 transition-colors disabled:opacity-50 flex items-center gap-1"
                title="입점신청서 데이터를 마켓으로 동기화"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 7l5 5m0 0l-5 5m5-5H6"
                  />
                </svg>
                신청서→마켓
              </button>
              <button
                onClick={() => handleSyncData("toApplication")}
                disabled={saving}
                className="px-3 py-1.5 bg-indigo-600 text-white text-xs rounded-md hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center gap-1"
                title="마켓 데이터를 입점신청서로 동기화"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M11 17l-5-5m0 0l5-5m-5 5h12"
                  />
                </svg>
                마켓→신청서
              </button>
            </div>
          )}
          {canUpdate && (
            <button
              onClick={handleToggleStatus}
              disabled={saving}
              className={`px-3 py-2 text-sm rounded-lg font-medium transition-colors ${
                basicInfo.is_active
                  ? "bg-yellow-100 text-yellow-700 hover:bg-yellow-200"
                  : "bg-green-100 text-green-700 hover:bg-green-200"
              } disabled:opacity-50`}
            >
              {basicInfo.is_active ? "비활성화" : "활성화"}
            </button>
          )}
          {canDelete && (
            <button
              onClick={handleDeleteMarket}
              disabled={saving}
              className="px-3 py-2 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
            >
              삭제
            </button>
          )}
        </div>
      </div>

      {/* 마켓 이미지 및 첨부파일 섹션 */}
      <div className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-pink-50 to-white border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-pink-100 rounded-full flex items-center justify-center">
              <span className="text-xl">🖼️</span>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-dark">마켓 이미지 및 첨부파일</h2>
              <p className="text-xs text-gray-500">로고, 배너, 사업자 서류 등을 확인합니다</p>
            </div>
          </div>
        </div>
        <div className="p-6 space-y-6">
          {/* 로고 및 배너 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 로고 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">로고</label>
              <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                {market?.logo?.url ? (
                  <div className="space-y-2">
                    <img
                      src={market.logo.url}
                      alt="마켓 로고"
                      className="max-w-[150px] max-h-[150px] object-contain rounded-lg border border-gray-200"
                    />
                    <p className="text-xs text-gray-500 truncate">{market.logo.name || "logo"}</p>
                    <a
                      href={market.logo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-600 hover:underline"
                    >
                      원본 보기
                    </a>
                  </div>
                ) : (
                  <p className="text-sm text-gray-400 text-center py-4">로고 없음</p>
                )}
                {canUpdate && (
                  <div className="mt-3 pt-3 border-t border-gray-200">
                    <label className="block text-xs text-gray-500 mb-1">새 로고 업로드</label>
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
                        formData.append("marketId", marketId);
                        const uploadResult = await uploadMarketFile(formData);
                        if (uploadResult.success && uploadResult.url) {
                          await updateMarketImage(marketId, "logo", uploadResult.url, uploadResult.name || file.name);
                          await updateApplicationFiles(marketId, "logo", uploadResult.url, uploadResult.name || file.name);
                          showSuccess("로고가 업데이트되었습니다.");
                          await fetchMarketData();
                        } else {
                          showError(uploadResult.error || "업로드 실패");
                        }
                        setUploadingFile(null);
                        e.target.value = "";
                      }}
                        className="text-xs flex-1"
                        disabled={uploadingFile === "logo"}
                      />
                      {uploadingFile === "logo" && <span className="text-xs text-gray-500">업로드 중...</span>}
                    </div>
                  </div>
                )}
              </div>
            </div>
            {/* 배너 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">배너</label>
              <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                {market?.banner?.url ? (
                  <div className="space-y-2">
                    <img
                      src={market.banner.url}
                      alt="마켓 배너"
                      className="max-w-full max-h-[150px] object-contain rounded-lg border border-gray-200"
                    />
                    <p className="text-xs text-gray-500 truncate">{market.banner.name || "banner"}</p>
                    <a
                      href={market.banner.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-600 hover:underline"
                    >
                      원본 보기
                    </a>
                  </div>
                ) : (
                  <p className="text-sm text-gray-400 text-center py-4">배너 없음</p>
                )}
                {canUpdate && (
                  <div className="mt-3 pt-3 border-t border-gray-200">
                    <label className="block text-xs text-gray-500 mb-1">새 배너 업로드</label>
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
                        formData.append("marketId", marketId);
                        const uploadResult = await uploadMarketFile(formData);
                        if (uploadResult.success && uploadResult.url) {
                          await updateMarketImage(marketId, "banner", uploadResult.url, uploadResult.name || file.name);
                          await updateApplicationFiles(marketId, "banner", uploadResult.url, uploadResult.name || file.name);
                          showSuccess("배너가 업데이트되었습니다.");
                          await fetchMarketData();
                        } else {
                          showError(uploadResult.error || "업로드 실패");
                        }
                        setUploadingFile(null);
                        e.target.value = "";
                      }}
                        className="text-xs flex-1"
                        disabled={uploadingFile === "banner"}
                      />
                      {uploadingFile === "banner" && <span className="text-xs text-gray-500">업로드 중...</span>}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 첨부파일 업로드 섹션 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">첨부파일 업로드</label>
            <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* 사업자등록증 */}
                <div className="p-3 bg-white rounded-lg border border-gray-100">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">📄</span>
                    <span className="text-sm font-medium text-gray-700">사업자등록증</span>
                  </div>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingFile("business_license");
                      const formData = new FormData();
                      formData.append("file", file);
                      formData.append("fileType", "business_license");
                      formData.append("marketId", marketId);
                      const uploadResult = await uploadMarketFile(formData);
                      if (uploadResult.success && uploadResult.url) {
                        await updateApplicationFiles(marketId, "business_license", uploadResult.url, uploadResult.name || file.name);
                        showSuccess("사업자등록증이 업로드되었습니다.");
                        await fetchMarketData();
                      } else {
                        showError(uploadResult.error || "업로드 실패");
                      }
                      setUploadingFile(null);
                      e.target.value = "";
                    }}
                    className="text-xs w-full"
                    disabled={uploadingFile === "business_license"}
                  />
                  {uploadingFile === "business_license" && <span className="text-xs text-gray-500">업로드 중...</span>}
                </div>
                {/* 통신판매업신고증 */}
                <div className="p-3 bg-white rounded-lg border border-gray-100">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">📋</span>
                    <span className="text-sm font-medium text-gray-700">통신판매업신고증</span>
                  </div>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingFile("ecommerce_license");
                      const formData = new FormData();
                      formData.append("file", file);
                      formData.append("fileType", "ecommerce_license");
                      formData.append("marketId", marketId);
                      const uploadResult = await uploadMarketFile(formData);
                      if (uploadResult.success && uploadResult.url) {
                        await updateApplicationFiles(marketId, "ecommerce_license", uploadResult.url, uploadResult.name || file.name);
                        showSuccess("통신판매업신고증이 업로드되었습니다.");
                        await fetchMarketData();
                      } else {
                        showError(uploadResult.error || "업로드 실패");
                      }
                      setUploadingFile(null);
                      e.target.value = "";
                    }}
                    className="text-xs w-full"
                    disabled={uploadingFile === "ecommerce_license"}
                  />
                  {uploadingFile === "ecommerce_license" && <span className="text-xs text-gray-500">업로드 중...</span>}
                </div>
                {/* 통장사본 */}
                <div className="p-3 bg-white rounded-lg border border-gray-100">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">🏦</span>
                    <span className="text-sm font-medium text-gray-700">통장사본</span>
                  </div>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingFile("bank_account");
                      const formData = new FormData();
                      formData.append("file", file);
                      formData.append("fileType", "bank_account");
                      formData.append("marketId", marketId);
                      const uploadResult = await uploadMarketFile(formData);
                      if (uploadResult.success && uploadResult.url) {
                        await updateApplicationFiles(marketId, "bank_account", uploadResult.url, uploadResult.name || file.name);
                        showSuccess("통장사본이 업로드되었습니다.");
                        await fetchMarketData();
                      } else {
                        showError(uploadResult.error || "업로드 실패");
                      }
                      setUploadingFile(null);
                      e.target.value = "";
                    }}
                    className="text-xs w-full"
                    disabled={uploadingFile === "bank_account"}
                  />
                  {uploadingFile === "bank_account" && <span className="text-xs text-gray-500">업로드 중...</span>}
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-3">* 지원 형식: 이미지(JPG, PNG), 문서(PDF) / 최대 10MB</p>
            </div>
          </div>

          {/* 입점신청서 첨부파일 (기존 파일 목록) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              등록된 첨부파일
              {market?.application_files && (
                <span className="ml-2 text-xs text-gray-400">
                  (총 {Array.isArray(market.application_files) ? market.application_files.length : 0}개)
                </span>
              )}
            </label>
            <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
              {market?.application_files && Array.isArray(market.application_files) && market.application_files.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {market.application_files.map((file: { type?: string; url?: string; name?: string }, index: number) => (
                    <div key={index} className="flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-100">
                      <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        {file.type === "logo" && <span className="text-lg">🖼️</span>}
                        {file.type === "banner" && <span className="text-lg">🎨</span>}
                        {file.type === "business_license" && <span className="text-lg">📄</span>}
                        {file.type === "ecommerce_license" && <span className="text-lg">📋</span>}
                        {file.type === "bank_account" && <span className="text-lg">🏦</span>}
                        {!["logo", "banner", "business_license", "ecommerce_license", "bank_account"].includes(file.type || "") && (
                          <span className="text-lg">📎</span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-700">
                          {file.type === "logo" && "로고"}
                          {file.type === "banner" && "배너"}
                          {file.type === "business_license" && "사업자등록증"}
                          {file.type === "ecommerce_license" && "통신판매업신고증"}
                          {file.type === "bank_account" && "통장사본"}
                          {!["logo", "banner", "business_license", "ecommerce_license", "bank_account"].includes(file.type || "") && (file.type || "기타")}
                        </p>
                        <p className="text-xs text-gray-500 truncate">{file.name || "파일"}</p>
                      </div>
                      {file.url && (
                        <a
                          href={file.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-shrink-0 px-2 py-1 bg-blue-50 text-blue-600 text-xs rounded hover:bg-blue-100"
                        >
                          보기
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-400 text-center py-4">등록된 첨부파일 없음</p>
              )}
            </div>
          </div>

          {/* 입점신청서 정보 요약 */}
          {market?.application_data && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">입점신청서 정보</label>
              <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-gray-500">신청서 ID:</span>
                    <p className="font-mono text-xs text-gray-700 truncate">{market.application_data.id}</p>
                  </div>
                  <div>
                    <span className="text-gray-500">상태:</span>
                    <p className={`font-medium ${market.application_data.status === "approved" ? "text-green-600" : "text-gray-600"}`}>
                      {market.application_data.status === "approved" ? "승인됨" : market.application_data.status}
                    </p>
                  </div>
                  <div>
                    <span className="text-gray-500">셀러 이름:</span>
                    <p className="text-gray-700">{market.application_data.sellerRealname || "-"}</p>
                  </div>
                  <div>
                    <span className="text-gray-500">셀러 이메일:</span>
                    <p className="text-gray-700 truncate">{market.application_data.sellerEmail || "-"}</p>
                  </div>
                  <div>
                    <span className="text-gray-500">셀러 연락처:</span>
                    <p className="text-gray-700">{market.application_data.sellerPhone || "-"}</p>
                  </div>
                  <div>
                    <span className="text-gray-500">마켓 스타일:</span>
                    <p className="text-gray-700">
                      {market.application_data.marketStyles?.join(", ") || "-"}
                    </p>
                  </div>
                  <div>
                    <span className="text-gray-500">타겟 연령:</span>
                    <p className="text-gray-700">
                      {Array.isArray(market.application_data.marketTargetAge)
                        ? market.application_data.marketTargetAge.join(", ")
                        : market.application_data.marketTargetAge || "-"}
                    </p>
                  </div>
                  <div>
                    <span className="text-gray-500">생성일:</span>
                    <p className="text-gray-700">
                      {market.application_data.createdAt
                        ? new Date(market.application_data.createdAt).toLocaleDateString("ko-KR")
                        : "-"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 마켓 이름 섹션 */}
      <div className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-purple-50 to-white border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
              <span className="text-xl">🏷️</span>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-dark">마켓 이름</h2>
              <p className="text-xs text-gray-500">언어별 마켓 이름을 관리합니다</p>
            </div>
          </div>
          {canUpdate &&
            (!editMode.names ? (
              <button
                onClick={() => setEditMode({ ...editMode, names: true })}
                className="px-4 py-2 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-1"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                  />
                </svg>
                수정
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={() => setEditMode({ ...editMode, names: false })}
                  className="px-4 py-2 border border-gray-300 text-gray-700 text-sm rounded-lg hover:bg-gray-50 transition-colors"
                  disabled={saving}
                >
                  취소
                </button>
                <button
                  onClick={handleSaveMarketNames}
                  className="px-4 py-2 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-1"
                  disabled={saving}
                >
                  {saving ? "저장 중..." : "저장"}
                </button>
              </div>
            ))}
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">🇰🇷 한국어</label>
              {editMode.names ? (
                <input
                  type="text"
                  value={marketNames.ko}
                  onChange={(e) => setMarketNames({ ...marketNames, ko: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  placeholder="한국어 마켓 이름"
                />
              ) : (
                <p className="px-3 py-2 bg-gray-50 rounded-lg text-gray-800">
                  {marketNames.ko || <span className="text-gray-400">미입력</span>}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">🇺🇸 English</label>
              {editMode.names ? (
                <input
                  type="text"
                  value={marketNames.en}
                  onChange={(e) => setMarketNames({ ...marketNames, en: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  placeholder="English market name"
                />
              ) : (
                <p className="px-3 py-2 bg-gray-50 rounded-lg text-gray-800">
                  {marketNames.en || <span className="text-gray-400">미입력</span>}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">🇻🇳 Tiếng Việt</label>
              {editMode.names ? (
                <input
                  type="text"
                  value={marketNames.vi}
                  onChange={(e) => setMarketNames({ ...marketNames, vi: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  placeholder="Tên chợ tiếng Việt"
                />
              ) : (
                <p className="px-3 py-2 bg-gray-50 rounded-lg text-gray-800">
                  {marketNames.vi || <span className="text-gray-400">미입력</span>}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 기본 정보 섹션 */}
      <div className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-blue-50 to-white border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <span className="text-xl">🏪</span>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-dark">기본 정보</h2>
              <p className="text-xs text-gray-500">마켓의 기본 정보를 관리합니다</p>
            </div>
          </div>
          {canUpdate &&
            (!editMode.basic ? (
              <button
                onClick={() => setEditMode({ ...editMode, basic: true })}
                className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                  />
                </svg>
                수정
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setEditMode({ ...editMode, basic: false });
                    fetchMarketData();
                  }}
                  className="px-4 py-2 bg-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-300 transition-colors"
                >
                  취소
                </button>
                <button
                  onClick={handleSaveBasicInfo}
                  disabled={saving}
                  className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center gap-1"
                >
                  {saving && (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  )}
                  저장
                </button>
              </div>
            ))}
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                마켓명 (한국어)
              </label>
              {editMode.basic ? (
                <input
                  type="text"
                  value={basicInfo.ko}
                  onChange={(e) => setBasicInfo({ ...basicInfo, ko: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                />
              ) : (
                <p className="text-dark font-medium">{basicInfo.ko || "-"}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">마켓명 (영어)</label>
              {editMode.basic ? (
                <input
                  type="text"
                  value={basicInfo.en}
                  onChange={(e) => setBasicInfo({ ...basicInfo, en: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                />
              ) : (
                <p className="text-dark font-medium">{basicInfo.en || "-"}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                마켓명 (베트남어)
              </label>
              {editMode.basic ? (
                <input
                  type="text"
                  value={basicInfo.vi}
                  onChange={(e) => setBasicInfo({ ...basicInfo, vi: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                />
              ) : (
                <p className="text-dark font-medium">{basicInfo.vi || "-"}</p>
              )}
            </div>
          </div>
          <div className="mt-4 flex items-center gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">태그</label>
              <p className="text-dark font-medium">{market.tag}</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">국가</label>
              <div className="flex items-center gap-2">
                <p className="text-dark font-medium">
                  {getCountryDisplay(market.country)}
                </p>
                <select
                  value={market.country}
                  onChange={async (e) => {
                    const newCountry = e.target.value as "KR" | "VN";
                    if (
                      confirm(
                        `마켓 국가를 ${getCountryLabel(newCountry)}으로 변경하시겠습니까?`
                      )
                    ) {
                      setSaving(true);
                      try {
                        const result = await updateMarketCountry(marketId, newCountry);
                        if (result.success) {
                          showSuccess(result.message);
                          await fetchMarketData();
                        } else {
                          showSuccess(result.message);
                        }
                      } finally {
                        setSaving(false);
                      }
                    }
                  }}
                  disabled={saving}
                  className="px-2 py-1 text-xs border border-gray-300 rounded hover:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
                >
                  <option value="KR">🇰🇷 한국</option>
                  <option value="VN">🇻🇳 베트남</option>
                </select>
              </div>
            </div>
            {editMode.basic && (
              <div className="flex items-center gap-2 ml-auto">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={basicInfo.is_active}
                  onChange={(e) => setBasicInfo({ ...basicInfo, is_active: e.target.checked })}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="is_active" className="text-sm text-gray-700">
                  마켓 활성화
                </label>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 사업자 정보 섹션 */}
      <div className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-purple-50 to-white border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
              <span className="text-xl">🏢</span>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-dark">사업자 정보</h2>
              <p className="text-xs text-gray-500">사업자 등록 정보를 관리합니다</p>
            </div>
          </div>
          {canUpdate &&
            (!editMode.business ? (
              <button
                onClick={() => setEditMode({ ...editMode, business: true })}
                className="px-4 py-2 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-1"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                  />
                </svg>
                수정
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setEditMode({ ...editMode, business: false });
                    fetchMarketData();
                  }}
                  className="px-4 py-2 bg-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-300 transition-colors"
                >
                  취소
                </button>
                <button
                  onClick={handleSaveBusinessInfo}
                  disabled={saving}
                  className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center gap-1"
                >
                  {saving && (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  )}
                  저장
                </button>
              </div>
            ))}
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">사업자 유형</label>
              {editMode.business ? (
                <select
                  value={businessInfo.business_type}
                  onChange={(e) =>
                    setBusinessInfo({ ...businessInfo, business_type: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                >
                  <option value="individual">개인사업자</option>
                  <option value="corporate">법인사업자</option>
                </select>
              ) : (
                <p className="text-dark font-medium">
                  {businessInfo.business_type === "corporate" ? "법인사업자" : "개인사업자"}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">과세 유형</label>
              {editMode.business ? (
                <select
                  value={businessInfo.tax_type}
                  onChange={(e) => setBusinessInfo({ ...businessInfo, tax_type: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                >
                  <option value="general">일반과세</option>
                  <option value="simplified">간이과세</option>
                  <option value="exempt">면세</option>
                </select>
              ) : (
                <p className="text-dark font-medium">
                  {businessInfo.tax_type === "simplified"
                    ? "간이과세"
                    : businessInfo.tax_type === "exempt"
                      ? "면세"
                      : "일반과세"}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">사업자명</label>
              {editMode.business ? (
                <input
                  type="text"
                  value={businessInfo.business_name}
                  onChange={(e) =>
                    setBusinessInfo({ ...businessInfo, business_name: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                />
              ) : (
                <p className="text-dark font-medium">{businessInfo.business_name || "-"}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">대표자명</label>
              {editMode.business ? (
                <input
                  type="text"
                  value={businessInfo.representative_name}
                  onChange={(e) =>
                    setBusinessInfo({ ...businessInfo, representative_name: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                />
              ) : (
                <p className="text-dark font-medium">{businessInfo.representative_name || "-"}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">이메일</label>
              {editMode.business ? (
                <input
                  type="email"
                  value={businessInfo.email}
                  onChange={(e) => setBusinessInfo({ ...businessInfo, email: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                />
              ) : (
                <p className="text-dark font-medium">{businessInfo.email || "-"}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">전화번호</label>
              {editMode.business ? (
                <input
                  type="tel"
                  value={businessInfo.phone}
                  onChange={(e) => setBusinessInfo({ ...businessInfo, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                />
              ) : (
                <p className="text-dark font-medium">{businessInfo.phone || "-"}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">사업자등록번호</label>
              {editMode.business ? (
                <input
                  type="text"
                  value={businessInfo.tax_code}
                  onChange={(e) => setBusinessInfo({ ...businessInfo, tax_code: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                />
              ) : (
                <p className="text-dark font-medium">{businessInfo.tax_code || "-"}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                통신판매업신고번호
              </label>
              {editMode.business ? (
                <input
                  type="text"
                  value={businessInfo.ecommerce_code}
                  onChange={(e) =>
                    setBusinessInfo({ ...businessInfo, ecommerce_code: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                  placeholder="예: 제2023-서울강남-0000호"
                />
              ) : (
                <p className="text-dark font-medium">{businessInfo.ecommerce_code || "-"}</p>
              )}
            </div>
          </div>
          <div className="mt-4">
            <label className="block text-xs font-medium text-gray-500 mb-1">주소</label>
            {editMode.business ? (
              <textarea
                value={businessInfo.address}
                onChange={(e) => setBusinessInfo({ ...businessInfo, address: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
              />
            ) : (
              <p className="text-dark font-medium">{businessInfo.address || "-"}</p>
            )}
          </div>

          {/* 첨부 파일 */}
          <div className="mt-4 pt-4 border-t border-gray-200">
            <label className="block text-xs font-medium text-gray-500 mb-2">첨부 파일</label>
            <div className="flex gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">사업자등록증:</span>
                {businessInfo.files?.business_license ? (
                  <a
                    href={businessInfo.files.business_license}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-600 hover:underline flex items-center gap-1"
                  >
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
                    보기
                  </a>
                ) : (
                  <span className="text-sm text-gray-400">없음</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">통신판매업신고증:</span>
                {businessInfo.files?.ecommerce_license ? (
                  <a
                    href={businessInfo.files.ecommerce_license}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-600 hover:underline flex items-center gap-1"
                  >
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
                    보기
                  </a>
                ) : (
                  <span className="text-sm text-gray-400">없음</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 문의 정보 섹션 */}
      <div className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-green-50 to-white border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
              <span className="text-xl">📞</span>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-dark">문의 정보</h2>
              <p className="text-xs text-gray-500">고객 문의 연락처를 관리합니다</p>
            </div>
          </div>
          {canUpdate &&
            (!editMode.inquiry ? (
              <button
                onClick={() => setEditMode({ ...editMode, inquiry: true })}
                className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors flex items-center gap-1"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                  />
                </svg>
                수정
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setEditMode({ ...editMode, inquiry: false });
                    fetchMarketData();
                  }}
                  className="px-4 py-2 bg-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-300 transition-colors"
                >
                  취소
                </button>
                <button
                  onClick={handleSaveInquiryInfo}
                  disabled={saving}
                  className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center gap-1"
                >
                  {saving && (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  )}
                  저장
                </button>
              </div>
            ))}
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">문의 이메일</label>
              {editMode.inquiry ? (
                <input
                  type="email"
                  value={inquiryInfo.email}
                  onChange={(e) => setInquiryInfo({ ...inquiryInfo, email: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm"
                />
              ) : (
                <p className="text-dark font-medium">{inquiryInfo.email || "-"}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">문의 전화번호</label>
              {editMode.inquiry ? (
                <input
                  type="tel"
                  value={inquiryInfo.phone}
                  onChange={(e) => setInquiryInfo({ ...inquiryInfo, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm"
                />
              ) : (
                <p className="text-dark font-medium">{inquiryInfo.phone || "-"}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 정산 정보 섹션 */}
      <div className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-amber-50 to-white border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center">
              <span className="text-xl">💰</span>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-dark">정산 정보</h2>
              <p className="text-xs text-gray-500">정산 계좌 정보를 관리합니다</p>
            </div>
          </div>
          {canUpdate &&
            (!editMode.settlement ? (
              <button
                onClick={() => setEditMode({ ...editMode, settlement: true })}
                className="px-4 py-2 bg-amber-600 text-white text-sm rounded-lg hover:bg-amber-700 transition-colors flex items-center gap-1"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                  />
                </svg>
                수정
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setEditMode({ ...editMode, settlement: false });
                    fetchMarketData();
                  }}
                  className="px-4 py-2 bg-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-300 transition-colors"
                >
                  취소
                </button>
                <button
                  onClick={handleSaveSettlementInfo}
                  disabled={saving}
                  className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center gap-1"
                >
                  {saving && (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  )}
                  저장
                </button>
              </div>
            ))}
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">예금주</label>
              {editMode.settlement ? (
                <input
                  type="text"
                  value={settlementInfo.account_holder}
                  onChange={(e) =>
                    setSettlementInfo({ ...settlementInfo, account_holder: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                />
              ) : (
                <p className="text-dark font-medium">{settlementInfo.account_holder || "-"}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">계좌번호</label>
              {editMode.settlement ? (
                <input
                  type="text"
                  value={settlementInfo.account_number}
                  onChange={(e) =>
                    setSettlementInfo({ ...settlementInfo, account_number: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                />
              ) : (
                <p className="text-dark font-medium">{settlementInfo.account_number || "-"}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">은행 코드</label>
              {editMode.settlement ? (
                <input
                  type="text"
                  value={settlementInfo.bank_id}
                  onChange={(e) =>
                    setSettlementInfo({ ...settlementInfo, bank_id: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                />
              ) : (
                <p className="text-dark font-medium">{settlementInfo.bank_id || "-"}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 배송 정보 섹션 */}
      <div className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-teal-50 to-white border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-teal-100 rounded-full flex items-center justify-center">
              <span className="text-xl">🚚</span>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-dark">배송 정보</h2>
              <p className="text-xs text-gray-500">배송비 및 배송 정책을 관리합니다</p>
            </div>
          </div>
          {canUpdate &&
            (!editMode.shipping ? (
              <button
                onClick={() => setEditMode({ ...editMode, shipping: true })}
                className="px-4 py-2 bg-teal-600 text-white text-sm rounded-lg hover:bg-teal-700 transition-colors flex items-center gap-1"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                  />
                </svg>
                수정
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setEditMode({ ...editMode, shipping: false });
                    fetchMarketData();
                  }}
                  className="px-4 py-2 bg-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-300 transition-colors"
                >
                  취소
                </button>
                <button
                  onClick={handleSaveShippingInfo}
                  disabled={saving}
                  className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center gap-1"
                >
                  {saving && (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  )}
                  저장
                </button>
              </div>
            ))}
        </div>
        <div className="p-6">
          {shippingInfo.company_id === 0 && !editMode.shipping ? (
            <div className="text-center py-6">
              <p className="text-gray-500 mb-2">배송 정보가 없습니다.</p>
              <p className="text-sm text-gray-400">수정 버튼을 눌러 배송 정보를 추가하세요.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">택배사 ID</label>
                {editMode.shipping ? (
                  <input
                    type="number"
                    value={shippingInfo.company_id}
                    onChange={(e) =>
                      setShippingInfo({
                        ...shippingInfo,
                        company_id: parseInt(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                  />
                ) : (
                  <p className="text-dark font-medium">{shippingInfo.company_id || "-"}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">배송비</label>
                {editMode.shipping ? (
                  <input
                    type="text"
                    value={shippingInfo.cost}
                    onChange={(e) => setShippingInfo({ ...shippingInfo, cost: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                  />
                ) : (
                  <p className="text-dark font-medium">
                    {shippingInfo.cost ? `${Number(shippingInfo.cost).toLocaleString()}원` : "-"}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">반품 배송비</label>
                {editMode.shipping ? (
                  <input
                    type="text"
                    value={shippingInfo.return_cost}
                    onChange={(e) =>
                      setShippingInfo({ ...shippingInfo, return_cost: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                  />
                ) : (
                  <p className="text-dark font-medium">
                    {shippingInfo.return_cost
                      ? `${Number(shippingInfo.return_cost).toLocaleString()}원`
                      : "-"}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  도서산간 추가비
                </label>
                {editMode.shipping ? (
                  <input
                    type="text"
                    value={shippingInfo.suburb_extra_cost}
                    onChange={(e) =>
                      setShippingInfo({ ...shippingInfo, suburb_extra_cost: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                    placeholder="선택사항"
                  />
                ) : (
                  <p className="text-dark font-medium">
                    {shippingInfo.suburb_extra_cost
                      ? `${Number(shippingInfo.suburb_extra_cost).toLocaleString()}원`
                      : "-"}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  무료배송 기준금액
                </label>
                {editMode.shipping ? (
                  <input
                    type="text"
                    value={shippingInfo.free_above}
                    onChange={(e) =>
                      setShippingInfo({ ...shippingInfo, free_above: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                    placeholder="선택사항"
                  />
                ) : (
                  <p className="text-dark font-medium">
                    {shippingInfo.free_above
                      ? `${Number(shippingInfo.free_above).toLocaleString()}원 이상`
                      : "-"}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">통화</label>
                {editMode.shipping ? (
                  <select
                    value={shippingInfo.currency}
                    onChange={(e) => setShippingInfo({ ...shippingInfo, currency: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                  >
                    <option value="KRW">KRW</option>
                    <option value="VND">VND</option>
                    <option value="USD">USD</option>
                  </select>
                ) : (
                  <p className="text-dark font-medium">{shippingInfo.currency || "-"}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">배송 소요일</label>
                {editMode.shipping ? (
                  <input
                    type="text"
                    value={shippingInfo.shipping_days}
                    onChange={(e) =>
                      setShippingInfo({ ...shippingInfo, shipping_days: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                    placeholder="예: 2-3일"
                  />
                ) : (
                  <p className="text-dark font-medium">{shippingInfo.shipping_days || "-"}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">해외배송</label>
                {editMode.shipping ? (
                  <div className="flex items-center gap-2 mt-2">
                    <input
                      type="checkbox"
                      checked={shippingInfo.is_international}
                      onChange={(e) =>
                        setShippingInfo({ ...shippingInfo, is_international: e.target.checked })
                      }
                      className="w-4 h-4 text-teal-600 border-gray-300 rounded focus:ring-teal-500"
                    />
                    <span className="text-sm text-gray-600">해외배송 가능</span>
                  </div>
                ) : (
                  <p className="text-dark font-medium">
                    {shippingInfo.is_international ? "가능" : "불가"}
                  </p>
                )}
              </div>
            </div>
          )}
          {editMode.shipping && (
            <div className="mt-4">
              <label className="block text-xs font-medium text-gray-500 mb-1">반품/교환 정책</label>
              <textarea
                value={shippingInfo.return_policy}
                onChange={(e) =>
                  setShippingInfo({ ...shippingInfo, return_policy: e.target.value })
                }
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                placeholder="반품/교환 정책을 입력하세요"
              />
            </div>
          )}
          {!editMode.shipping && shippingInfo.return_policy && (
            <div className="mt-4 pt-4 border-t border-gray-200">
              <label className="block text-xs font-medium text-gray-500 mb-1">반품/교환 정책</label>
              <p className="text-dark text-sm whitespace-pre-wrap">{shippingInfo.return_policy}</p>
            </div>
          )}
        </div>
      </div>

      {/* 출고지 정보 섹션 */}
      <div className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-slate-50 to-white border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center">
              <span className="text-xl">📍</span>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-dark">출고지 정보</h2>
              <p className="text-xs text-gray-500">마켓 출고지 주소를 관리합니다 (market_address)</p>
            </div>
          </div>
          <button
            onClick={() => setShowAddAddress(!showAddAddress)}
            className="px-4 py-2 bg-slate-600 text-white text-sm rounded-lg hover:bg-slate-700 transition-colors flex items-center gap-1"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            출고지 추가
          </button>
        </div>
        <div className="p-6">
          {showAddAddress && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-4">
              <h4 className="font-medium text-dark mb-3">새 출고지 추가</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">출고지 이름</label>
                  <input
                    type="text"
                    value={newAddress.display_name}
                    onChange={(e) => setNewAddress({ ...newAddress, display_name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    placeholder="예: 본사 창고"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">우편번호</label>
                  <input
                    type="text"
                    value={newAddress.zip_code}
                    onChange={(e) => setNewAddress({ ...newAddress, zip_code: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    placeholder="선택"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-gray-600 mb-1">주소</label>
                  <input
                    type="text"
                    value={newAddress.address}
                    onChange={(e) => setNewAddress({ ...newAddress, address: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    placeholder="시/도, 구/군 등"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-gray-600 mb-1">상세주소</label>
                  <input
                    type="text"
                    value={newAddress.detailed_address}
                    onChange={(e) => setNewAddress({ ...newAddress, detailed_address: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    placeholder="동, 호수, 상세 주소"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-3">
                <button
                  onClick={() => {
                    setShowAddAddress(false);
                    setNewAddress({ display_name: "", address: "", detailed_address: "", zip_code: "" });
                  }}
                  className="px-3 py-1.5 bg-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-300"
                >
                  취소
                </button>
                <button
                  onClick={handleAddMarketAddress}
                  disabled={saving}
                  className="px-3 py-1.5 bg-slate-600 text-white rounded-lg text-sm hover:bg-slate-700 disabled:opacity-50"
                >
                  추가
                </button>
              </div>
            </div>
          )}

          {marketAddresses.length === 0 ? (
            <div className="text-center py-8 text-gray-500">등록된 출고지가 없습니다. 출고지 추가 버튼으로 등록하세요.</div>
          ) : (
            <div className="space-y-3">
              {marketAddresses.map((addr: any) => (
                <div
                  key={addr.id}
                  className="p-4 bg-gray-50 rounded-lg border border-gray-200 hover:shadow-sm transition-shadow"
                >
                  {editingAddressId === addr.id ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-gray-600 mb-1">출고지 이름</label>
                          <input
                            type="text"
                            value={editAddressForm.display_name}
                            onChange={(e) => setEditAddressForm({ ...editAddressForm, display_name: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-gray-600 mb-1">우편번호</label>
                          <input
                            type="text"
                            value={editAddressForm.zip_code}
                            onChange={(e) => setEditAddressForm({ ...editAddressForm, zip_code: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-xs text-gray-600 mb-1">주소</label>
                          <input
                            type="text"
                            value={editAddressForm.address}
                            onChange={(e) => setEditAddressForm({ ...editAddressForm, address: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-xs text-gray-600 mb-1">상세주소</label>
                          <input
                            type="text"
                            value={editAddressForm.detailed_address}
                            onChange={(e) => setEditAddressForm({ ...editAddressForm, detailed_address: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setEditingAddressId(null)}
                          className="px-3 py-1.5 bg-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-300"
                        >
                          취소
                        </button>
                        <button
                          onClick={() => handleUpdateMarketAddress(addr.id)}
                          disabled={saving}
                          className="px-3 py-1.5 bg-slate-600 text-white rounded-lg text-sm hover:bg-slate-700 disabled:opacity-50"
                        >
                          저장
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-dark">{addr.displayName || addr.display_name || "-"}</span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setEditingAddressId(addr.id);
                              setEditAddressForm({
                                display_name: addr.displayName || addr.display_name || "",
                                address: addr.address || "",
                                detailed_address: addr.detailedAddress || addr.detailed_address || "",
                                zip_code: addr.zipCode || addr.zip_code || "",
                              });
                            }}
                            disabled={saving}
                            className="px-2 py-1 bg-slate-100 text-slate-700 text-xs rounded hover:bg-slate-200 disabled:opacity-50"
                          >
                            수정
                          </button>
                          <button
                            onClick={() => handleDeleteMarketAddress(addr.id)}
                            disabled={saving}
                            className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded hover:bg-red-200 disabled:opacity-50"
                          >
                            삭제
                          </button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-600">
                        {[addr.address, addr.detailedAddress || addr.detailed_address].filter(Boolean).join(" ")}
                        {addr.zipCode || addr.zip_code ? ` (${addr.zipCode || addr.zip_code})` : ""}
                      </p>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 은행 계좌 섹션 */}
      <div className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-indigo-50 to-white border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center">
              <span className="text-xl">🏦</span>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-dark">은행 계좌</h2>
              <p className="text-xs text-gray-500">등록된 은행 계좌 목록</p>
            </div>
          </div>
          {canUpdate && (
            <button
              onClick={() => setShowAddAccount(!showAddAccount)}
              className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors flex items-center gap-1"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4v16m8-8H4"
                />
              </svg>
              계좌 추가
            </button>
          )}
        </div>
        <div className="p-6">
          {/* 새 계좌 추가 폼 */}
          {showAddAccount && (
            <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4 mb-4">
              <h4 className="font-medium text-dark mb-3">새 계좌 추가</h4>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">국가</label>
                  <select
                    value={newAccount.country}
                    onChange={(e) => setNewAccount({ ...newAccount, country: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  >
                    <option value="KR">🇰🇷 한국</option>
                    <option value="VN">🇻🇳 베트남</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">통화</label>
                  <select
                    value={newAccount.currency}
                    onChange={(e) => setNewAccount({ ...newAccount, currency: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  >
                    <option value="KRW">KRW</option>
                    <option value="VND">VND</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">은행 코드</label>
                  <input
                    type="text"
                    value={newAccount.bank_code}
                    onChange={(e) => setNewAccount({ ...newAccount, bank_code: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    placeholder="예: 004"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">예금주</label>
                  <input
                    type="text"
                    value={newAccount.account_holder_name}
                    onChange={(e) =>
                      setNewAccount({ ...newAccount, account_holder_name: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">계좌번호</label>
                  <input
                    type="text"
                    value={newAccount.account_number}
                    onChange={(e) =>
                      setNewAccount({ ...newAccount, account_number: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-3">
                <button
                  onClick={() => {
                    setShowAddAccount(false);
                    setNewAccount({
                      country: "KR",
                      currency: "KRW",
                      bank_code: "",
                      account_number: "",
                      account_holder_name: "",
                    });
                  }}
                  className="px-3 py-1.5 bg-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-300"
                >
                  취소
                </button>
                <button
                  onClick={handleAddBankAccount}
                  disabled={saving}
                  className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 disabled:opacity-50"
                >
                  추가
                </button>
              </div>
            </div>
          )}

          {/* 계좌 목록 */}
          {bankAccounts.length === 0 ? (
            <div className="text-center py-8 text-gray-500">등록된 계좌가 없습니다.</div>
          ) : (
            <div className="space-y-3">
              {bankAccounts.map((account: any) => (
                <div
                  key={account.id}
                  className="p-4 bg-gray-50 rounded-lg border border-gray-200 hover:shadow-sm transition-shadow"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-dark">{account.account_holder_name}</span>
                      {account.is_primary && (
                        <span className="px-2 py-0.5 bg-indigo-600 text-white text-xs rounded-full">
                          주계좌
                        </span>
                      )}
                      {account.is_active ? (
                        <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">
                          활성
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full">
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
                    <div className="flex items-center gap-2">
                      {canUpdate && !account.is_primary && (
                        <button
                          onClick={() => handleSetPrimaryAccount(account.id)}
                          disabled={saving}
                          className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded hover:bg-blue-200 transition-colors disabled:opacity-50"
                        >
                          주계좌 설정
                        </button>
                      )}
                      {canUpdate && (
                        <button
                          onClick={() => handleToggleAccountStatus(account.id, account.is_active)}
                          disabled={saving}
                          className="px-2 py-1 bg-yellow-100 text-yellow-700 text-xs rounded hover:bg-yellow-200 transition-colors disabled:opacity-50"
                        >
                          {account.is_active ? "비활성화" : "활성화"}
                        </button>
                      )}
                      {canDelete && (
                        <button
                          onClick={() => handleDeleteBankAccount(account.id)}
                          disabled={saving}
                          className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded hover:bg-red-200 transition-colors disabled:opacity-50"
                        >
                          삭제
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">은행</label>
                      <span className="text-dark">{account.bank_name || account.bank_code}</span>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">계좌번호</label>
                      <span className="text-dark">{account.account_number}</span>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">국가</label>
                      <select
                        value={account.country}
                        onChange={async (e) => {
                          const newCountry = e.target.value;
                          if (
                            confirm(
                              `국가를 ${getCountryLabel(newCountry)}으로 변경하시겠습니까?`
                            )
                          ) {
                            setSaving(true);
                            try {
                              const result = await updateBankAccount(account.id, {
                                country: newCountry,
                              });
                              if (result.success) {
                                await fetchMarketData();
                              } else {
                                showSuccess(result.message);
                              }
                            } finally {
                              setSaving(false);
                            }
                          }
                        }}
                        disabled={saving}
                        className="px-2 py-1 text-xs border border-gray-300 rounded hover:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
                      >
                        <option value="KR">🇰🇷 한국</option>
                        <option value="VN">🇻🇳 베트남</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">통화</label>
                      <select
                        value={account.currency}
                        onChange={async (e) => {
                          const newCurrency = e.target.value;
                          setSaving(true);
                          try {
                            const result = await updateBankAccount(account.id, {
                              currency: newCurrency,
                            });
                            if (result.success) {
                              await fetchMarketData();
                            } else {
                              showSuccess(result.message);
                            }
                          } finally {
                            setSaving(false);
                          }
                        }}
                        disabled={saving}
                        className="px-2 py-1 text-xs border border-gray-300 rounded hover:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
                      >
                        <option value="KRW">KRW</option>
                        <option value="VND">VND</option>
                        <option value="USD">USD</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">상태</label>
                      <span
                        className={`text-xs ${account.is_active ? "text-green-600" : "text-gray-500"}`}
                      >
                        {account.is_active ? "활성" : "비활성"}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
