"use client";

import { useEffect, useState, useCallback } from "react";
import { useResourcePermissions } from "@/lib/auth";
import {
  getCoupons,
  searchCoupons,
  getCouponDownloadCodes,
  getCouponStats,
  getCouponDownloads,
  getCouponDownloadStats,
  type CouponType,
  type CountryFilter,
} from "./queries";
import {
  toggleCouponStatus,
  deleteCoupon,
  createCoupon,
  updateCoupon,
  createBulkDownloadCodes,
  toggleDownloadCodeStatus,
  deleteDownloadCode,
  type CreateCouponData,
} from "./actions";
import { showError, showSuccess } from "@/lib/notify";

// 쿠폰 데이터 타입
type Coupon = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  discountType: string;
  discountValue: number;
  currency: string;
  issuedBy: string;
  issuedByMarketId: string | null;
  isActive: boolean;
  issueType: string | null;
  maxDiscountAmount: number | null;
  minPurchaseAmount: number;
  startDate: string | null;
  endDate: string | null;
  totalQuantity: number | null;
  unlimited: boolean;
  usedQuantity: number;
  downloadedQuantity: number;
  expireDue: number;
  targetCountry: string | null;
  targetMarketId: string | null;
  targetProductIds: number[] | null;
  targetCategoryIds: number[] | null;
  downloadableOnlyWithDlCode: boolean;
  createdAt: string | null;
  updatedAt: string | null;
};

type DownloadCode = {
  id: string;
  couponId: string;
  code: string;
  name: string | null;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  usedBy: string | null;
  isUsed: boolean;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
};

type CouponDownload = {
  id: string;
  couponId: string;
  customerId: string;
  dlCodeId: string | null;
  downloadedAt: string | null;
  usedAt: string | null;
  startDate: string | null;
  endDate: string | null;
};

type DownloadStats = {
  total: number;
  used: number;
  expired: number;
  unused: number;
};

type DetailTab = "info" | "downloads" | "codes";

export default function CouponsPage() {
  const { canCreate, canUpdate, canDelete } = useResourcePermissions("coupons");
  const [activeTab, setActiveTab] = useState<CouponType>("teenz");
  const [countryFilter, setCountryFilter] = useState<CountryFilter>("all");
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCoupon, setSelectedCoupon] = useState<Coupon | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>("info");
  const [downloadCodes, setDownloadCodes] = useState<DownloadCode[]>([]);
  const [couponDownloads, setCouponDownloads] = useState<CouponDownload[]>([]);
  const [downloadStats, setDownloadStats] = useState<DownloadStats>({
    total: 0,
    used: 0,
    expired: 0,
    unused: 0,
  });
  const [couponStats, setCouponStats] = useState<Record<string, number>>({});

  // 쿠폰 생성/수정 폼 상태
  const [couponForm, setCouponForm] = useState<Partial<CreateCouponData>>({
    code: "",
    name: "",
    description: "",
    discount_type: "percentage",
    discount_value: 0,
    currency: "KRW",
    issued_by: "platform",
    issue_type: "download",
    max_discount_amount: null,
    min_purchase_amount: 0,
    start_date: new Date().toISOString().split("T")[0],
    end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    total_quantity: null,
    unlimited: true,
    expire_due: 30,
    target_country: null,
    downloadable_only_with_dl_code: false,
  });
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // 다운로드 코드 생성 상태
  const [showCreateCodeModal, setShowCreateCodeModal] = useState(false);
  const [codeForm, setCodeForm] = useState({
    prefix: "",
    count: 10,
    start_date: new Date().toISOString().split("T")[0],
    end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
  });

  const fetchCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const data = searchQuery
        ? await searchCoupons(searchQuery, activeTab, countryFilter)
        : await getCoupons(activeTab, countryFilter);
      setCoupons(data as Coupon[]);
    } catch (error) {
      console.error("쿠폰 조회 오류:", error);
    } finally {
      setLoading(false);
    }
  }, [activeTab, searchQuery, countryFilter]);

  useEffect(() => {
    fetchCoupons();
  }, [fetchCoupons]);

  const fetchCouponDetails = async (couponId: string) => {
    try {
      // 다운로드 코드 조회
      const codes = await getCouponDownloadCodes(couponId);
      setDownloadCodes(codes as DownloadCode[]);

      // 분석 통계 조회
      const stats = await getCouponStats(couponId);
      setCouponStats(stats);

      // 발급 기록 조회
      const downloads = await getCouponDownloads(couponId);
      setCouponDownloads(downloads as CouponDownload[]);

      // 발급 통계 조회
      const dlStats = await getCouponDownloadStats(couponId);
      setDownloadStats(dlStats);
    } catch (error) {
      console.error("쿠폰 상세 정보 조회 오류:", error);
    }
  };

  const handleToggleStatus = async (coupon: Coupon) => {
    const newStatus = !coupon.isActive;
    const message = newStatus ? "쿠폰을 활성화하시겠습니까?" : "쿠폰을 비활성화하시겠습니까?";
    if (!confirm(message)) return;

    const result = await toggleCouponStatus(coupon.id, newStatus);
    if (result.success) {
      showSuccess(result.message);
      fetchCoupons();
    } else {
      showError(result.message);
    }
  };

  const handleDelete = async (coupon: Coupon) => {
    if (!confirm(`"${coupon.name}" 쿠폰을 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`))
      return;

    const result = await deleteCoupon(coupon.id);
    if (result.success) {
      showSuccess(result.message);
      fetchCoupons();
      setShowDetail(false);
    } else {
      showError(result.message);
    }
  };

  const handleSaveCoupon = async () => {
    if (!couponForm.name || !couponForm.start_date || !couponForm.end_date) {
      showError("필수 항목을 모두 입력해주세요.");
      return;
    }

    setSaving(true);
    try {
      const formData: CreateCouponData = {
        // code는 서버에서 자동 생성됨
        name: couponForm.name!,
        description: couponForm.description,
        discount_type: couponForm.discount_type!,
        discount_value: couponForm.discount_value!,
        currency: couponForm.currency,
        issued_by: activeTab === "teenz" ? "platform" : "market",
        issued_by_market_id: activeTab === "market" ? couponForm.issued_by_market_id : null,
        issue_type: couponForm.issue_type,
        max_discount_amount: couponForm.max_discount_amount,
        min_purchase_amount: couponForm.min_purchase_amount,
        start_date: couponForm.start_date!,
        end_date: couponForm.end_date!,
        total_quantity: couponForm.unlimited ? null : couponForm.total_quantity,
        unlimited: couponForm.unlimited,
        expire_due: couponForm.expire_due,
        target_country: couponForm.target_country,
        downloadable_only_with_dl_code: couponForm.downloadable_only_with_dl_code,
      };

      let result;
      if (isEditing && selectedCoupon) {
        result = await updateCoupon(selectedCoupon.id, formData);
      } else {
        result = await createCoupon(formData);
      }

      if (result.success) {
        showSuccess(result.message);
        setShowCreateModal(false);
        resetForm();
        fetchCoupons();
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("저장 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setCouponForm({
      code: "",
      name: "",
      description: "",
      discount_type: "percentage",
      discount_value: 0,
      currency: "KRW",
      issued_by: "platform",
      issue_type: "download",
      max_discount_amount: null,
      min_purchase_amount: 0,
      start_date: new Date().toISOString().split("T")[0],
      end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      total_quantity: null,
      unlimited: true,
      expire_due: 30,
      target_country: null,
      downloadable_only_with_dl_code: false,
    });
    setIsEditing(false);
  };

  const handleEditCoupon = (coupon: Coupon) => {
    setCouponForm({
      code: coupon.code,
      name: coupon.name,
      description: coupon.description || "",
      discount_type: coupon.discountType,
      discount_value: coupon.discountValue,
      currency: coupon.currency,
      issued_by: coupon.issuedBy,
      issued_by_market_id: coupon.issuedByMarketId,
      issue_type: coupon.issueType || "download",
      max_discount_amount: coupon.maxDiscountAmount,
      min_purchase_amount: coupon.minPurchaseAmount,
      start_date: coupon.startDate?.split("T")[0] || "",
      end_date: coupon.endDate?.split("T")[0] || "",
      total_quantity: coupon.totalQuantity,
      unlimited: coupon.unlimited,
      expire_due: coupon.expireDue,
      target_country: coupon.targetCountry,
      downloadable_only_with_dl_code: coupon.downloadableOnlyWithDlCode,
    });
    setSelectedCoupon(coupon);
    setIsEditing(true);
    setShowDetail(false);
    setShowCreateModal(true);
  };

  const handleCreateBulkCodes = async () => {
    if (!selectedCoupon) return;
    if (!codeForm.prefix || codeForm.count < 1) {
      showError("접두사와 생성 개수를 입력해주세요.");
      return;
    }

    setSaving(true);
    try {
      const result = await createBulkDownloadCodes(
        selectedCoupon.id,
        codeForm.prefix,
        codeForm.count,
        codeForm.start_date,
        codeForm.end_date
      );

      if (result.success) {
        showSuccess(result.message);
        setShowCreateCodeModal(false);
        fetchCouponDetails(selectedCoupon.id);
      } else {
        showError(result.message);
      }
    } catch (error) {
      showError("생성 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCodeStatus = async (code: DownloadCode) => {
    const result = await toggleDownloadCodeStatus(code.id, !code.isActive);
    if (result.success) {
      if (selectedCoupon) {
        fetchCouponDetails(selectedCoupon.id);
      }
    } else {
      showError(result.message);
    }
  };

  const handleDeleteCode = async (code: DownloadCode) => {
    if (!confirm("이 다운로드 코드를 삭제하시겠습니까?")) return;

    const result = await deleteDownloadCode(code.id);
    if (result.success) {
      if (selectedCoupon) {
        fetchCouponDetails(selectedCoupon.id);
      }
    } else {
      showError(result.message);
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  };

  const formatDiscount = (coupon: Coupon) => {
    if (coupon.discountType === "percentage") {
      return `${coupon.discountValue}%`;
    }
    return `${coupon.discountValue.toLocaleString()} ${coupon.currency}`;
  };

  const getCouponStatus = (coupon: Coupon) => {
    const now = new Date();
    const startDate = coupon.startDate ? new Date(coupon.startDate) : null;
    const endDate = coupon.endDate ? new Date(coupon.endDate) : null;

    if (!coupon.isActive) {
      return { label: "비활성", color: "bg-gray-100 text-gray-600" };
    }
    if (startDate && now < startDate) {
      return { label: "예정", color: "bg-blue-100 text-blue-700" };
    }
    if (endDate && now > endDate) {
      return { label: "만료", color: "bg-red-100 text-red-700" };
    }
    return { label: "진행중", color: "bg-green-100 text-green-700" };
  };

  const getUsageRatio = (coupon: Coupon) => {
    if (coupon.unlimited) return "무제한";
    if (!coupon.totalQuantity) return "-";
    const ratio = ((coupon.usedQuantity / coupon.totalQuantity) * 100).toFixed(1);
    return `${coupon.usedQuantity}/${coupon.totalQuantity} (${ratio}%)`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-amber-50 p-6 min-w-0 max-w-full">
      {/* 헤더 */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-12 h-12 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center shadow-lg">
            <span className="text-2xl">🎟️</span>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">쿠폰 관리</h1>
            <p className="text-sm text-gray-500">틴즈 쿠폰과 마켓 쿠폰을 관리합니다</p>
          </div>
        </div>
      </div>

      {/* 탭 네비게이션 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6">
        <div className="flex">
          <button
            onClick={() => setActiveTab("teenz")}
            className={`flex-1 py-4 px-6 text-center font-medium transition-all duration-200 rounded-tl-2xl ${
              activeTab === "teenz"
                ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md"
                : "text-gray-600 hover:bg-gray-50"
            }`}
          >
            <span className="mr-2">🏷️</span>
            틴즈 쿠폰
            <span
              className={`ml-2 px-2 py-0.5 rounded-full text-xs ${
                activeTab === "teenz" ? "bg-white/20" : "bg-gray-200"
              }`}
            >
              {activeTab === "teenz" ? coupons.length : "-"}
            </span>
          </button>
          <button
            onClick={() => setActiveTab("market")}
            className={`flex-1 py-4 px-6 text-center font-medium transition-all duration-200 rounded-tr-2xl ${
              activeTab === "market"
                ? "bg-gradient-to-r from-violet-500 to-purple-500 text-white shadow-md"
                : "text-gray-600 hover:bg-gray-50"
            }`}
          >
            <span className="mr-2">🏪</span>
            마켓 쿠폰
            <span
              className={`ml-2 px-2 py-0.5 rounded-full text-xs ${
                activeTab === "market" ? "bg-white/20" : "bg-gray-200"
              }`}
            >
              {activeTab === "market" ? coupons.length : "-"}
            </span>
          </button>
        </div>
      </div>

      {/* 검색 및 필터 영역 */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <input
                type="text"
                placeholder="쿠폰 코드 또는 이름으로 검색..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all"
              />
              <svg
                className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
          </div>
          {/* 국가 필터 */}
          <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setCountryFilter("all")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                countryFilter === "all"
                  ? "bg-white text-gray-800 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              🌐 전체
            </button>
            <button
              onClick={() => setCountryFilter("KR")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                countryFilter === "KR"
                  ? "bg-white text-gray-800 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              🇰🇷 한국
            </button>
            <button
              onClick={() => setCountryFilter("VN")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                countryFilter === "VN"
                  ? "bg-white text-gray-800 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              🇻🇳 베트남
            </button>
          </div>
          {canCreate && (
            <button
              onClick={() => {
                resetForm();
                setShowCreateModal(true);
              }}
              className={`px-6 py-3 rounded-lg font-medium transition-all flex items-center gap-2 ${
                activeTab === "teenz"
                  ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:shadow-lg"
                  : "bg-gradient-to-r from-violet-500 to-purple-500 text-white hover:shadow-lg"
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4v16m8-8H4"
                />
              </svg>
              쿠폰 추가
            </button>
          )}
        </div>
      </div>

      {/* 쿠폰 목록 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden min-w-0">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : coupons.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">🎫</div>
            <p className="text-gray-500">등록된 쿠폰이 없습니다.</p>
            <p className="text-sm text-gray-400 mt-1">
              {activeTab === "teenz" ? "틴즈 쿠폰을" : "마켓 쿠폰을"} 추가해보세요.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    상태
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    쿠폰명
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    코드
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    할인
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    기간
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    사용률
                  </th>
                  <th className="px-6 py-4 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    관리
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {coupons.map((coupon) => {
                  const status = getCouponStatus(coupon);
                  return (
                    <tr
                      key={coupon.id}
                      className="hover:bg-gray-50 transition-colors cursor-pointer"
                      onClick={() => {
                        setSelectedCoupon(coupon);
                        setDetailTab("info");
                        fetchCouponDetails(coupon.id);
                        setShowDetail(true);
                      }}
                    >
                      <td className="px-6 py-4">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-medium ${status.color}`}
                        >
                          {status.label}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-medium text-gray-800">{coupon.name}</p>
                          {coupon.description && (
                            <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                              {coupon.description}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <code className="px-2 py-1 bg-gray-100 rounded text-sm font-mono text-gray-700">
                          {coupon.code}
                        </code>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`font-semibold ${
                            activeTab === "teenz" ? "text-amber-600" : "text-violet-600"
                          }`}
                        >
                          {formatDiscount(coupon)}
                        </span>
                        {coupon.maxDiscountAmount && coupon.discountType === "percentage" && (
                          <p className="text-xs text-gray-500">
                            최대 {coupon.maxDiscountAmount.toLocaleString()} {coupon.currency}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm">
                          <p className="text-gray-700">{formatDate(coupon.startDate)}</p>
                          <p className="text-gray-400">~ {formatDate(coupon.endDate)}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm">
                          <p className="text-gray-700">{getUsageRatio(coupon)}</p>
                          {!coupon.unlimited && coupon.totalQuantity && (
                            <div className="w-20 h-1.5 bg-gray-200 rounded-full mt-1">
                              <div
                                className={`h-full rounded-full ${activeTab === "teenz" ? "bg-amber-500" : "bg-violet-500"}`}
                                style={{
                                  width: `${Math.min((coupon.usedQuantity / coupon.totalQuantity) * 100, 100)}%`,
                                }}
                              ></div>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-2">
                          {canUpdate && (
                            <>
                              <button
                                onClick={() => handleEditCoupon(coupon)}
                                className="p-2 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-600 transition-colors"
                                title="수정"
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
                                    d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                                  />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleToggleStatus(coupon)}
                                className={`p-2 rounded-lg transition-colors ${
                                  coupon.isActive
                                    ? "bg-gray-100 hover:bg-gray-200 text-gray-600"
                                    : "bg-green-100 hover:bg-green-200 text-green-600"
                                }`}
                                title={coupon.isActive ? "비활성화" : "활성화"}
                              >
                                {coupon.isActive ? (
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
                                      d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                                    />
                                  </svg>
                                ) : (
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
                                      d="M5 13l4 4L19 7"
                                    />
                                  </svg>
                                )}
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => handleDelete(coupon)}
                              className="p-2 rounded-lg bg-red-100 hover:bg-red-200 text-red-600 transition-colors"
                              title="삭제"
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
                                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                />
                              </svg>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 쿠폰 생성/수정 모달 */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div
              className={`p-6 border-b ${
                activeTab === "teenz"
                  ? "bg-gradient-to-r from-amber-500 to-orange-500"
                  : "bg-gradient-to-r from-violet-500 to-purple-500"
              }`}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-white">
                  {isEditing ? "쿠폰 수정" : "새 쿠폰 등록"}
                </h2>
                <button
                  onClick={() => {
                    setShowCreateModal(false);
                    resetForm();
                  }}
                  className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
            </div>
            <div className="p-6 space-y-6">
              {/* 기본 정보 */}
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <span className="w-6 h-6 bg-gray-100 rounded-full flex items-center justify-center text-xs">
                    1
                  </span>
                  기본 정보
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">쿠폰명 *</label>
                    <input
                      type="text"
                      value={couponForm.name || ""}
                      onChange={(e) => setCouponForm({ ...couponForm, name: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                      placeholder="신규 가입 환영 쿠폰"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">설명</label>
                  <textarea
                    value={couponForm.description || ""}
                    onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })}
                    rows={2}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                    placeholder="쿠폰 설명을 입력하세요"
                  />
                </div>
              </div>

              {/* 할인 정보 */}
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <span className="w-6 h-6 bg-gray-100 rounded-full flex items-center justify-center text-xs">
                    2
                  </span>
                  할인 정보
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      할인 유형
                    </label>
                    <select
                      value={couponForm.discount_type || "percentage"}
                      onChange={(e) =>
                        setCouponForm({ ...couponForm, discount_type: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                    >
                      <option value="percentage">정률 할인 (%)</option>
                      <option value="fixed">정액 할인</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      할인 {couponForm.discount_type === "percentage" ? "비율" : "금액"} *
                    </label>
                    <input
                      type="number"
                      value={couponForm.discount_value || 0}
                      onChange={(e) =>
                        setCouponForm({ ...couponForm, discount_value: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">통화</label>
                    <select
                      value={couponForm.currency || "KRW"}
                      onChange={(e) => setCouponForm({ ...couponForm, currency: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                    >
                      <option value="KRW">KRW (원)</option>
                      <option value="VND">VND (동)</option>
                      <option value="USD">USD (달러)</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      최대 할인 금액
                    </label>
                    <input
                      type="number"
                      value={couponForm.max_discount_amount || ""}
                      onChange={(e) =>
                        setCouponForm({
                          ...couponForm,
                          max_discount_amount: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                      placeholder="정률 할인 시 최대 금액"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      최소 구매 금액
                    </label>
                    <input
                      type="number"
                      value={couponForm.min_purchase_amount || 0}
                      onChange={(e) =>
                        setCouponForm({
                          ...couponForm,
                          min_purchase_amount: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* 기간 및 수량 */}
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <span className="w-6 h-6 bg-gray-100 rounded-full flex items-center justify-center text-xs">
                    3
                  </span>
                  기간 및 수량
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">시작일 *</label>
                    <input
                      type="date"
                      value={couponForm.start_date || ""}
                      onChange={(e) => setCouponForm({ ...couponForm, start_date: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">종료일 *</label>
                    <input
                      type="date"
                      value={couponForm.end_date || ""}
                      onChange={(e) => setCouponForm({ ...couponForm, end_date: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={couponForm.unlimited || false}
                      onChange={(e) =>
                        setCouponForm({ ...couponForm, unlimited: e.target.checked })
                      }
                      className="w-4 h-4 text-amber-600 border-gray-300 rounded focus:ring-amber-500"
                    />
                    <label className="text-sm text-gray-600">수량 무제한</label>
                  </div>
                  {!couponForm.unlimited && (
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        총 수량
                      </label>
                      <input
                        type="number"
                        value={couponForm.total_quantity || ""}
                        onChange={(e) =>
                          setCouponForm({
                            ...couponForm,
                            total_quantity: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      다운로드 후 만료일
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={couponForm.expire_due || 30}
                        onChange={(e) =>
                          setCouponForm({ ...couponForm, expire_due: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                      />
                      <span className="text-sm text-gray-500">일</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 발행 설정 */}
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <span className="w-6 h-6 bg-gray-100 rounded-full flex items-center justify-center text-xs">
                    4
                  </span>
                  발행 설정
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      발행 유형
                    </label>
                    <select
                      value={couponForm.issue_type || "download"}
                      onChange={(e) => setCouponForm({ ...couponForm, issue_type: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                    >
                      <option value="download">다운로드</option>
                      <option value="auto">자동 지급</option>
                      <option value="manual">수동 지급</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      대상 국가
                    </label>
                    <select
                      value={couponForm.target_country || ""}
                      onChange={(e) =>
                        setCouponForm({ ...couponForm, target_country: e.target.value || null })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                    >
                      <option value="">전체</option>
                      <option value="KR">한국</option>
                      <option value="VN">베트남</option>
                    </select>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={couponForm.downloadable_only_with_dl_code || false}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        downloadable_only_with_dl_code: e.target.checked,
                      })
                    }
                    className="w-4 h-4 text-amber-600 border-gray-300 rounded focus:ring-amber-500"
                  />
                  <label className="text-sm text-gray-600">다운로드 코드로만 다운로드 가능</label>
                </div>
                {activeTab === "market" && (
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      발행 마켓 ID
                    </label>
                    <input
                      type="number"
                      value={couponForm.issued_by_market_id || ""}
                      onChange={(e) =>
                        setCouponForm({
                          ...couponForm,
                          issued_by_market_id: e.target.value ?e.target.value : null,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                      placeholder="마켓 ID를 입력하세요"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* 하단 버튼 */}
            <div className="p-6 border-t bg-gray-50 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  resetForm();
                }}
                className="px-6 py-2 rounded-lg font-medium bg-gray-200 hover:bg-gray-300 text-gray-700 transition-colors"
              >
                취소
              </button>
              <button
                onClick={handleSaveCoupon}
                disabled={saving}
                className={`px-6 py-2 rounded-lg font-medium text-white transition-colors disabled:opacity-50 flex items-center gap-2 ${
                  activeTab === "teenz"
                    ? "bg-gradient-to-r from-amber-500 to-orange-500 hover:shadow-lg"
                    : "bg-gradient-to-r from-violet-500 to-purple-500 hover:shadow-lg"
                }`}
              >
                {saving && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                )}
                {isEditing ? "수정" : "등록"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 쿠폰 상세 모달 */}
      {showDetail && selectedCoupon && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div
              className={`p-6 border-b ${
                activeTab === "teenz"
                  ? "bg-gradient-to-r from-amber-500 to-orange-500"
                  : "bg-gradient-to-r from-violet-500 to-purple-500"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="text-white">
                  <h2 className="text-xl font-bold">{selectedCoupon.name}</h2>
                  <p className="text-white/80 text-sm mt-1">
                    <code className="bg-white/20 px-2 py-0.5 rounded">{selectedCoupon.code}</code>
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowDetail(false);
                    setDetailTab("info");
                  }}
                  className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
            </div>

            {/* 탭 네비게이션 */}
            <div className="border-b">
              <div className="flex">
                <button
                  onClick={() => setDetailTab("info")}
                  className={`flex-1 py-3 text-center font-medium transition-colors ${
                    detailTab === "info"
                      ? "border-b-2 border-amber-500 text-amber-600"
                      : "text-gray-500 hover:text-gray-700"
                  }`}
                >
                  📊 쿠폰 정보
                </button>
                <button
                  onClick={() => setDetailTab("downloads")}
                  className={`flex-1 py-3 text-center font-medium transition-colors ${
                    detailTab === "downloads"
                      ? "border-b-2 border-amber-500 text-amber-600"
                      : "text-gray-500 hover:text-gray-700"
                  }`}
                >
                  📥 발급 기록 ({downloadStats.total})
                </button>
                <button
                  onClick={() => setDetailTab("codes")}
                  className={`flex-1 py-3 text-center font-medium transition-colors ${
                    detailTab === "codes"
                      ? "border-b-2 border-amber-500 text-amber-600"
                      : "text-gray-500 hover:text-gray-700"
                  }`}
                >
                  🔑 다운로드 코드 ({downloadCodes.length})
                </button>
              </div>
            </div>

            <div className="p-6">
              {detailTab === "info" && (
                <div className="space-y-6">
                  {/* 상태 정보 */}
                  <div className="flex items-center gap-4">
                    <span
                      className={`px-4 py-2 rounded-full text-sm font-medium ${getCouponStatus(selectedCoupon).color}`}
                    >
                      {getCouponStatus(selectedCoupon).label}
                    </span>
                    {selectedCoupon.isActive ? (
                      <span className="text-green-600 text-sm flex items-center gap-1">
                        <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                        활성화됨
                      </span>
                    ) : (
                      <span className="text-gray-500 text-sm flex items-center gap-1">
                        <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
                        비활성화됨
                      </span>
                    )}
                  </div>

                  {/* 통계 */}
                  {Object.keys(couponStats).length > 0 && (
                    <div className="grid grid-cols-4 gap-4">
                      <div className="bg-blue-50 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-blue-600">{couponStats.view || 0}</p>
                        <p className="text-xs text-blue-600">조회수</p>
                      </div>
                      <div className="bg-green-50 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-green-600">
                          {couponStats.download || 0}
                        </p>
                        <p className="text-xs text-green-600">다운로드</p>
                      </div>
                      <div className="bg-amber-50 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-amber-600">{couponStats.use || 0}</p>
                        <p className="text-xs text-amber-600">사용</p>
                      </div>
                      <div className="bg-red-50 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-red-600">{couponStats.expire || 0}</p>
                        <p className="text-xs text-red-600">만료</p>
                      </div>
                    </div>
                  )}

                  {/* 할인 정보 */}
                  <div className="bg-gray-50 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-gray-500 mb-3">할인 정보</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div>
                        <p className="text-xs text-gray-500">할인 유형</p>
                        <p className="font-medium">
                          {selectedCoupon.discountType === "percentage"
                            ? "정률 할인"
                            : "정액 할인"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">할인 금액</p>
                        <p
                          className={`font-bold text-lg ${activeTab === "teenz" ? "text-amber-600" : "text-violet-600"}`}
                        >
                          {formatDiscount(selectedCoupon)}
                        </p>
                      </div>
                      {selectedCoupon.maxDiscountAmount && (
                        <div>
                          <p className="text-xs text-gray-500">최대 할인 금액</p>
                          <p className="font-medium">
                            {selectedCoupon.maxDiscountAmount.toLocaleString()}{" "}
                            {selectedCoupon.currency}
                          </p>
                        </div>
                      )}
                      <div>
                        <p className="text-xs text-gray-500">최소 구매 금액</p>
                        <p className="font-medium">
                          {selectedCoupon.minPurchaseAmount.toLocaleString()}{" "}
                          {selectedCoupon.currency}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 사용 기간 */}
                  <div className="bg-gray-50 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-gray-500 mb-3">사용 기간</h3>
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <p className="text-xs text-gray-500">시작일</p>
                        <p className="font-medium">{formatDate(selectedCoupon.startDate)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">종료일</p>
                        <p className="font-medium">{formatDate(selectedCoupon.endDate)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">다운로드 후 만료</p>
                        <p className="font-medium">{selectedCoupon.expireDue}일</p>
                      </div>
                    </div>
                  </div>

                  {/* 수량 정보 */}
                  <div className="bg-gray-50 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-gray-500 mb-3">수량 및 사용 현황</h3>
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <p className="text-xs text-gray-500">총 수량</p>
                        <p className="font-medium">
                          {selectedCoupon.unlimited
                            ? "무제한"
                            : selectedCoupon.totalQuantity?.toLocaleString() || "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">다운로드 수</p>
                        <p className="font-medium">
                          {selectedCoupon.downloadedQuantity.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">사용 수</p>
                        <p className="font-medium">
                          {selectedCoupon.usedQuantity.toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 발급 기록 탭 */}
              {detailTab === "downloads" && (
                <div className="space-y-4">
                  {/* 발급 통계 */}
                  <div className="grid grid-cols-4 gap-4">
                    <div className="bg-blue-50 rounded-xl p-4 text-center">
                      <p className="text-2xl font-bold text-blue-600">{downloadStats.total}</p>
                      <p className="text-xs text-blue-600">전체 발급</p>
                    </div>
                    <div className="bg-green-50 rounded-xl p-4 text-center">
                      <p className="text-2xl font-bold text-green-600">{downloadStats.used}</p>
                      <p className="text-xs text-green-600">사용됨</p>
                    </div>
                    <div className="bg-amber-50 rounded-xl p-4 text-center">
                      <p className="text-2xl font-bold text-amber-600">{downloadStats.unused}</p>
                      <p className="text-xs text-amber-600">미사용</p>
                    </div>
                    <div className="bg-red-50 rounded-xl p-4 text-center">
                      <p className="text-2xl font-bold text-red-600">{downloadStats.expired}</p>
                      <p className="text-xs text-red-600">만료됨</p>
                    </div>
                  </div>

                  {/* 발급 기록 목록 */}
                  {couponDownloads.length === 0 ? (
                    <div className="text-center py-10">
                      <p className="text-gray-500">발급된 쿠폰이 없습니다.</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                              고객 ID
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                              발급일
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                              만료일
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                              사용일
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                              상태
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {couponDownloads.map((download) => {
                            const isExpired =
                              download.endDate && new Date(download.endDate) < new Date();
                            const isUsed = !!download.usedAt;
                            let status = { label: "미사용", color: "bg-amber-100 text-amber-700" };
                            if (isUsed) {
                              status = { label: "사용됨", color: "bg-green-100 text-green-700" };
                            } else if (isExpired) {
                              status = { label: "만료됨", color: "bg-red-100 text-red-700" };
                            }

                            return (
                              <tr key={download.id} className="hover:bg-gray-50">
                                <td className="px-4 py-3">
                                  <code className="bg-gray-100 px-2 py-1 rounded font-mono text-xs">
                                    {download.customerId.substring(0, 8)}...
                                  </code>
                                </td>
                                <td className="px-4 py-3 text-gray-600">
                                  {download.downloadedAt
                                    ? formatDate(download.downloadedAt)
                                    : "-"}
                                </td>
                                <td className="px-4 py-3 text-gray-600">
                                  {download.endDate ? formatDate(download.endDate) : "-"}
                                </td>
                                <td className="px-4 py-3 text-gray-600">
                                  {download.usedAt ? formatDate(download.usedAt) : "-"}
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`px-2 py-1 rounded-full text-xs font-medium ${status.color}`}
                                  >
                                    {status.label}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* 다운로드 코드 탭 */}
              {detailTab === "codes" && (
                <div className="space-y-4">
                  {/* 다운로드 코드 추가 버튼 */}
                  {canCreate && (
                    <div className="flex justify-end">
                      <button
                        onClick={() => setShowCreateCodeModal(true)}
                        className={`px-4 py-2 rounded-lg font-medium text-white transition-colors flex items-center gap-2 ${
                          activeTab === "teenz"
                            ? "bg-gradient-to-r from-amber-500 to-orange-500"
                            : "bg-gradient-to-r from-violet-500 to-purple-500"
                        }`}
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
                            d="M12 4v16m8-8H4"
                          />
                        </svg>
                        코드 대량 생성
                      </button>
                    </div>
                  )}

                  {/* 다운로드 코드 목록 */}
                  {downloadCodes.length === 0 ? (
                    <div className="text-center py-10">
                      <p className="text-gray-500">등록된 다운로드 코드가 없습니다.</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                              코드
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                              상태
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                              기간
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                              사용 여부
                            </th>
                            <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600">
                              관리
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {downloadCodes.map((code) => (
                            <tr key={code.id} className="hover:bg-gray-50">
                              <td className="px-4 py-3">
                                <code className="bg-gray-100 px-2 py-1 rounded font-mono text-xs">
                                  {code.code}
                                </code>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`px-2 py-1 rounded-full text-xs font-medium ${
                                    code.isActive
                                      ? "bg-green-100 text-green-700"
                                      : "bg-gray-100 text-gray-600"
                                  }`}
                                >
                                  {code.isActive ? "활성" : "비활성"}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-gray-600">
                                {formatDate(code.startDate)} ~ {formatDate(code.endDate)}
                              </td>
                              <td className="px-4 py-3">
                                {code.isUsed ? (
                                  <span className="text-red-600">사용됨</span>
                                ) : (
                                  <span className="text-green-600">미사용</span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center justify-center gap-2">
                                  {canUpdate && (
                                    <button
                                      onClick={() => handleToggleCodeStatus(code)}
                                      className={`p-1.5 rounded-lg transition-colors ${
                                        code.isActive
                                          ? "bg-gray-100 hover:bg-gray-200 text-gray-600"
                                          : "bg-green-100 hover:bg-green-200 text-green-600"
                                      }`}
                                    >
                                    {code.isActive ? (
                                      <svg
                                        className="w-3.5 h-3.5"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={2}
                                          d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                                        />
                                      </svg>
                                    ) : (
                                      <svg
                                        className="w-3.5 h-3.5"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={2}
                                          d="M5 13l4 4L19 7"
                                        />
                                      </svg>
                                    )}
                                  </button>
                                  )}
                                  {canDelete && (
                                    <button
                                      onClick={() => handleDeleteCode(code)}
                                      className="p-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-600 transition-colors"
                                    >
                                      <svg
                                        className="w-3.5 h-3.5"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={2}
                                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                        />
                                      </svg>
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 하단 버튼 */}
            <div className="p-6 border-t bg-gray-50 flex gap-3">
              {canUpdate && (
                <button
                  onClick={() => handleEditCoupon(selectedCoupon)}
                  className="flex-1 py-3 rounded-lg font-medium bg-blue-500 hover:bg-blue-600 text-white transition-colors"
                >
                  수정
                </button>
              )}
              {canUpdate && (
                <button
                  onClick={() => handleToggleStatus(selectedCoupon)}
                  className={`flex-1 py-3 rounded-lg font-medium transition-colors ${
                    selectedCoupon.isActive
                      ? "bg-gray-200 hover:bg-gray-300 text-gray-700"
                      : "bg-green-500 hover:bg-green-600 text-white"
                  }`}
                >
                  {selectedCoupon.isActive ? "비활성화" : "활성화"}
                </button>
              )}
              {canDelete && (
                <button
                  onClick={() => handleDelete(selectedCoupon)}
                  className="px-6 py-3 rounded-lg font-medium bg-red-500 hover:bg-red-600 text-white transition-colors"
                >
                  삭제
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 다운로드 코드 대량 생성 모달 */}
      {showCreateCodeModal && selectedCoupon && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6 border-b">
              <h3 className="text-lg font-bold text-gray-800">다운로드 코드 대량 생성</h3>
              <p className="text-sm text-gray-500 mt-1">
                &quot;{selectedCoupon.name}&quot; 쿠폰의 다운로드 코드를 생성합니다.
              </p>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">코드 접두사</label>
                <input
                  type="text"
                  value={codeForm.prefix}
                  onChange={(e) =>
                    setCodeForm({ ...codeForm, prefix: e.target.value.toUpperCase() })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm font-mono"
                  placeholder="예: WELCOME"
                />
                <p className="text-xs text-gray-400 mt-1">
                  예시: WELCOME + 랜덤6자리 = WELCOMEAB1234
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">생성 개수</label>
                <input
                  type="number"
                  value={codeForm.count}
                  onChange={(e) => setCodeForm({ ...codeForm, count: Number(e.target.value) })}
                  min={1}
                  max={1000}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">시작일</label>
                  <input
                    type="date"
                    value={codeForm.start_date}
                    onChange={(e) => setCodeForm({ ...codeForm, start_date: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">종료일</label>
                  <input
                    type="date"
                    value={codeForm.end_date}
                    onChange={(e) => setCodeForm({ ...codeForm, end_date: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-sm"
                  />
                </div>
              </div>
            </div>
            <div className="p-6 border-t bg-gray-50 flex justify-end gap-3">
              <button
                onClick={() => setShowCreateCodeModal(false)}
                className="px-4 py-2 rounded-lg font-medium bg-gray-200 hover:bg-gray-300 text-gray-700 transition-colors"
              >
                취소
              </button>
              {canCreate && (
                <button
                  onClick={handleCreateBulkCodes}
                  disabled={saving}
                  className={`px-4 py-2 rounded-lg font-medium text-white transition-colors disabled:opacity-50 flex items-center gap-2 ${
                    activeTab === "teenz"
                      ? "bg-gradient-to-r from-amber-500 to-orange-500"
                      : "bg-gradient-to-r from-violet-500 to-purple-500"
                  }`}
                >
                {saving && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                )}
                생성
              </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
