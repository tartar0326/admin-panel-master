"use client";

import { useEffect, useState, useCallback } from "react";
import { useResourcePermissions } from "@/lib/auth";
import {
  getBuyers,
  getBuyerCount,
  getMarkets,
  getProducts,
  getBuyerFollows,
  getBuyerReviews,
  getBuyerWishlist,
} from "./queries";
import {
  createBuyer,
  createBulkBuyers,
  deleteBuyer,
  addMarketFollow,
  removeMarketFollow,
  addReview,
  deleteReview,
  addWishlist,
  removeWishlist,
  bulkAddFollows,
  bulkAddWishlist,
} from "./actions";
import { showError, showSuccess } from "@/lib/notify";

interface Buyer {
  id: string;
  email: string;
  role: string;
  country: string;
  language: string;
  currency: string;
  created_at: string;
  name?: string;
  follow_count: number;
  review_count: number;
  wishlist_count: number;
}

interface Market {
  id: string;
  tag: string;
  name_ko: string;
  country: string;
  follower_count: number;
}

interface Product {
  id: string;
  market_id: string;
  market_name: string;
  name_ko: string;
  name_en: string;
  wishlist_count: number;
  review_count: number;
}

type TabType = "buyers" | "follows" | "reviews" | "wishlist";

// 한국 이름 목록 (성 + 이름)
const KOREAN_SURNAMES = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임", "한", "오", "서", "신", "권", "황", "안", "송", "전", "홍"];
const KOREAN_FIRST_NAMES = ["민준", "서준", "도윤", "예준", "시우", "하준", "지호", "주원", "지후", "준서", "서연", "서윤", "지우", "서현", "민서", "하윤", "지민", "윤서", "채원", "수아", "지영", "현수", "영희", "철수", "미영", "성호", "은지", "준혁", "수진", "태영"];

// 베트남 이름 목록 (성 + 중간 이름 + 이름)
const VIETNAMESE_SURNAMES = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương"];
const VIETNAMESE_MIDDLE_NAMES = ["Văn", "Thị", "Hữu", "Đức", "Minh", "Ngọc", "Thanh", "Quốc", "Anh", "Hoàng"];
const VIETNAMESE_FIRST_NAMES = ["An", "Bình", "Cường", "Dũng", "Hà", "Hải", "Hạnh", "Hiền", "Hoa", "Hùng", "Hương", "Lan", "Linh", "Long", "Mai", "Minh", "Nam", "Ngọc", "Phong", "Phương", "Quân", "Sơn", "Thảo", "Thành", "Thủy", "Tiến", "Trung", "Tú", "Tuấn", "Việt"];

// 랜덤 이름 생성 함수
const generateRandomName = (country: "KR" | "VN"): string => {
  if (country === "KR") {
    const surname = KOREAN_SURNAMES[Math.floor(Math.random() * KOREAN_SURNAMES.length)];
    const firstName = KOREAN_FIRST_NAMES[Math.floor(Math.random() * KOREAN_FIRST_NAMES.length)];
    return `${surname}${firstName}`;
  } else {
    const surname = VIETNAMESE_SURNAMES[Math.floor(Math.random() * VIETNAMESE_SURNAMES.length)];
    const middleName = VIETNAMESE_MIDDLE_NAMES[Math.floor(Math.random() * VIETNAMESE_MIDDLE_NAMES.length)];
    const firstName = VIETNAMESE_FIRST_NAMES[Math.floor(Math.random() * VIETNAMESE_FIRST_NAMES.length)];
    return `${surname} ${middleName} ${firstName}`;
  }
};

export default function AppManagementPage() {
  const { canCreate, canDelete } = useResourcePermissions("app_management");
  const [activeTab, setActiveTab] = useState<TabType>("buyers");
  const [buyers, setBuyers] = useState<Buyer[]>([]);
  const [markets, setMarkets] = useState<Market[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [buyerCount, setBuyerCount] = useState(0);
  const [countryFilter, setCountryFilter] = useState<"ALL" | "KR" | "VN">("ALL");

  // 선택된 바이어
  const [selectedBuyer, setSelectedBuyer] = useState<Buyer | null>(null);
  const [selectedBuyerIds, setSelectedBuyerIds] = useState<string[]>([]);

  // 바이어 상세 데이터
  const [buyerFollows, setBuyerFollows] = useState<any[]>([]);
  const [buyerReviews, setBuyerReviews] = useState<any[]>([]);
  const [buyerWishlist, setBuyerWishlist] = useState<any[]>([]);

  // 모달 상태
  const [showCreateBuyerModal, setShowCreateBuyerModal] = useState(false);
  const [showBulkCreateBuyerModal, setShowBulkCreateBuyerModal] = useState(false);
  const [showAddFollowModal, setShowAddFollowModal] = useState(false);
  const [showAddReviewModal, setShowAddReviewModal] = useState(false);
  const [showAddWishlistModal, setShowAddWishlistModal] = useState(false);
  const [showBulkActionModal, setShowBulkActionModal] = useState(false);
  const [bulkActionType, setBulkActionType] = useState<"follow" | "wishlist">("follow");

  // 대량 생성 폼
  const [bulkBuyerForm, setBulkBuyerForm] = useState({
    buyers: [{ name: "", country: "KR" as "KR" | "VN" }],
    defaultCountry: "KR" as "KR" | "VN",
  });

  // 폼 상태
  const [createBuyerForm, setCreateBuyerForm] = useState({
    email: "",
    password: "",
    country: "KR" as "KR" | "VN",
    // 팔로우할 마켓들
    followMarketIds: [] as string[],
    // 찜할 상품들
    wishlistProductIds: [] as string[],
    // 리뷰 작성
    reviews: [] as { productId: string; rating: number; content: string }[],
  });
  const [selectedMarketId, setSelectedMarketId] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [createStep, setCreateStep] = useState<1 | 2 | 3 | 4>(1); // 1: 계정정보, 2: 팔로우, 3: 찜, 4: 리뷰
  const [tempReview, setTempReview] = useState({ productId: "", rating: 5, content: "" });
  const [reviewForm, setReviewForm] = useState({
    rating: 5,
    content: "",
  });

  const [saving, setSaving] = useState(false);

  // 데이터 로드
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const country = countryFilter === "ALL" ? undefined : countryFilter;
      const [buyersData, count, marketsData] = await Promise.all([
        getBuyers(country),
        getBuyerCount(country),
        getMarkets(),
      ]);
      setBuyers(buyersData as Buyer[]);
      setBuyerCount(count);
      setMarkets(marketsData as Market[]);
    } catch (error) {
      console.error("데이터 로드 오류:", error);
    } finally {
      setLoading(false);
    }
  }, [countryFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // 바이어 선택 시 상세 데이터 로드
  const handleSelectBuyer = async (buyer: Buyer) => {
    setSelectedBuyer(buyer);
    setLoading(true);
    try {
      const [follows, reviews, wishlist] = await Promise.all([
        getBuyerFollows(buyer.id),
        getBuyerReviews(buyer.id),
        getBuyerWishlist(buyer.id),
      ]);
      setBuyerFollows(follows as any[]);
      setBuyerReviews(reviews as any[]);
      setBuyerWishlist(wishlist as any[]);
    } catch (error) {
      console.error("바이어 상세 로드 오류:", error);
    } finally {
      setLoading(false);
    }
  };

  // 상품 로드
  const loadProducts = async (marketId?: string) => {
    const productsData = await getProducts(marketId);
    setProducts(productsData as Product[]);
  };

  // 바이어 생성 (풀 프로세스)
  const handleCreateBuyerFull = async () => {
    setSaving(true);
    try {
      // 1. 바이어 생성
      const result = await createBuyer({
        email: createBuyerForm.email,
        password: createBuyerForm.password,
        country: createBuyerForm.country,
      });

      if (!result.success || !result.userId) {
        showError(`바이어 생성 실패: ${result.error}`);
        setSaving(false);
        return;
      }

      const userId = result.userId;
      const successLog = ["✅ 바이어 생성 완료"];

      // 2. 팔로우 추가
      for (const marketId of createBuyerForm.followMarketIds) {
        try {
          await addMarketFollow(userId, marketId);
          successLog.push(`✅ 마켓 팔로우 추가`);
        } catch (e) {
          console.error("팔로우 추가 실패:", e);
        }
      }

      // 3. 찜 추가
      for (const productId of createBuyerForm.wishlistProductIds) {
        try {
          await addWishlist(userId, productId);
          successLog.push(`✅ 상품 찜 추가`);
        } catch (e) {
          console.error("찜 추가 실패:", e);
        }
      }

      // 4. 리뷰 추가
      for (const review of createBuyerForm.reviews) {
        try {
          await addReview({
            buyerId: userId,
            productId: review.productId,
            rating: review.rating,
            content: review.content,
          });
          successLog.push(`✅ 리뷰 작성 완료`);
        } catch (e) {
          console.error("리뷰 추가 실패:", e);
        }
      }

      showSuccess(successLog.join("\n"));
      resetCreateBuyerForm();
      setShowCreateBuyerModal(false);
      fetchData();
    } catch (error: any) {
      showError(`오류: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setSaving(false);
    }
  };

  // 폼 초기화
  const resetCreateBuyerForm = () => {
    setCreateBuyerForm({
      email: "",
      password: "",
      country: "KR",
      followMarketIds: [],
      wishlistProductIds: [],
      reviews: [],
    });
    setCreateStep(1);
    setTempReview({ productId: "", rating: 5, content: "" });
  };

  // 기존 바이어 생성 (단순)
  const handleCreateBuyer = async (e: React.FormEvent) => {
    e.preventDefault();
    // 다음 단계로 이동
    if (createStep < 4) {
      if (createStep === 1) {
        // 마켓과 상품 데이터 로드
        await loadProducts();
      }
      setCreateStep((createStep + 1) as 1 | 2 | 3 | 4);
    } else {
      // 최종 생성
      handleCreateBuyerFull();
    }
  };

  // 대량 바이어 생성
  const handleBulkCreateBuyers = async () => {
    const validBuyers = bulkBuyerForm.buyers.filter((b) => b.name.trim() !== "");
    if (validBuyers.length === 0) {
      showError("최소 1명의 바이어 이름을 입력해주세요.");
      return;
    }

    setSaving(true);
    try {
      const result = await createBulkBuyers(validBuyers);
      if (result.success) {
        const message = `완료!\n성공: ${result.successCount}명\n실패: ${result.failCount}명`;
        showSuccess(message);
        setShowBulkCreateBuyerModal(false);
        setBulkBuyerForm({
          buyers: [{ name: "", country: "KR" }],
          defaultCountry: "KR",
        });
        fetchData();
      } else {
        showError(`생성 실패: ${result.error}`);
      }
    } catch (error: any) {
      showError(`오류: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setSaving(false);
    }
  };

  // 바이어 삭제
  const handleDeleteBuyer = async (buyer: Buyer) => {
    if (!confirm(`정말로 ${buyer.email} 계정을 삭제하시겠습니까?`)) return;

    const result = await deleteBuyer(buyer.id);
    if (result.success) {
      showSuccess("삭제되었습니다.");
      setSelectedBuyer(null);
      fetchData();
    } else {
      showError(`삭제 실패: ${result.error}`);
    }
  };

  // 팔로우 추가
  const handleAddFollow = async () => {
    if (!selectedBuyer || !selectedMarketId) return;
    setSaving(true);
    try {
      const result = await addMarketFollow(selectedBuyer.id, selectedMarketId);
      if (result.success) {
        showSuccess("팔로우가 추가되었습니다.");
        setShowAddFollowModal(false);
        setSelectedMarketId("");
        handleSelectBuyer(selectedBuyer);
        fetchData();
      } else {
        showError(`추가 실패: ${result.error}`);
      }
    } finally {
      setSaving(false);
    }
  };

  // 팔로우 삭제
  const handleRemoveFollow = async (followId: string) => {
    if (!confirm("팔로우를 삭제하시겠습니까?")) return;
    const result = await removeMarketFollow(followId);
    if (result.success && selectedBuyer) {
      handleSelectBuyer(selectedBuyer);
      fetchData();
    } else {
      showError(`삭제 실패: ${result.error}`);
    }
  };

  // 리뷰 추가
  const handleAddReview = async () => {
    if (!selectedBuyer || !selectedProductId || !reviewForm.content) return;
    setSaving(true);
    try {
      const result = await addReview({
        buyerId: selectedBuyer.id,
        productId: selectedProductId,
        rating: reviewForm.rating,
        content: reviewForm.content,
      });
      if (result.success) {
        showSuccess("리뷰가 추가되었습니다.");
        setShowAddReviewModal(false);
        setSelectedProductId("");
        setReviewForm({ rating: 5, content: "" });
        handleSelectBuyer(selectedBuyer);
        fetchData();
      } else {
        showError(`추가 실패: ${result.error}`);
      }
    } finally {
      setSaving(false);
    }
  };

  // 리뷰 삭제
  const handleDeleteReview = async (reviewId: string) => {
    if (!confirm("리뷰를 삭제하시겠습니까?")) return;
    const result = await deleteReview(reviewId);
    if (result.success && selectedBuyer) {
      handleSelectBuyer(selectedBuyer);
      fetchData();
    } else {
      showError(`삭제 실패: ${result.error}`);
    }
  };

  // 찜 추가
  const handleAddWishlist = async () => {
    if (!selectedBuyer || !selectedProductId) return;
    setSaving(true);
    try {
      const result = await addWishlist(selectedBuyer.id, selectedProductId);
      if (result.success) {
        showSuccess("찜이 추가되었습니다.");
        setShowAddWishlistModal(false);
        setSelectedProductId("");
        handleSelectBuyer(selectedBuyer);
        fetchData();
      } else {
        showError(`추가 실패: ${result.error}`);
      }
    } finally {
      setSaving(false);
    }
  };

  // 찜 삭제
  const handleRemoveWishlist = async (wishlistId: string) => {
    if (!confirm("찜을 삭제하시겠습니까?")) return;
    const result = await removeWishlist(wishlistId);
    if (result.success && selectedBuyer) {
      handleSelectBuyer(selectedBuyer);
      fetchData();
    } else {
      showError(`삭제 실패: ${result.error}`);
    }
  };

  // 대량 작업
  const handleBulkAction = async () => {
    if (selectedBuyerIds.length === 0) {
      showError("바이어를 선택해주세요.");
      return;
    }

    const targetId = bulkActionType === "follow" ? selectedMarketId : selectedProductId;
    if (!targetId) {
      showError(bulkActionType === "follow" ? "마켓을 선택해주세요." : "상품을 선택해주세요.");
      return;
    }

    setSaving(true);
    try {
      const result =
        bulkActionType === "follow"
          ? await bulkAddFollows(selectedBuyerIds, targetId)
          : await bulkAddWishlist(selectedBuyerIds, targetId);

      if (result.success) {
        showSuccess(`완료! 성공: ${result.successCount}건, 건너뜀: ${result.skipCount}건`);
        setShowBulkActionModal(false);
        setSelectedBuyerIds([]);
        fetchData();
      } else {
        showError(`실패: ${result.error}`);
      }
    } finally {
      setSaving(false);
    }
  };

  // 바이어 체크박스 토글
  const toggleBuyerSelection = (buyerId: string) => {
    setSelectedBuyerIds((prev) =>
      prev.includes(buyerId) ? prev.filter((id) => id !== buyerId) : [...prev, buyerId]
    );
  };

  // 전체 선택/해제
  const toggleSelectAll = () => {
    if (selectedBuyerIds.length === buyers.length) {
      setSelectedBuyerIds([]);
    } else {
      setSelectedBuyerIds(buyers.map((b) => b.id));
    }
  };

  if (loading && buyers.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">로딩 중...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* 헤더 */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-dark flex items-center gap-2">
            🎮 앱 사용 직접 관리
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            마켓 활성화를 위한 바이어 계정, 팔로우, 리뷰, 찜 관리
          </p>
        </div>
        <div className="flex gap-2">
          {canCreate && (
            <button
              onClick={() => setShowCreateBuyerModal(true)}
              className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
            >
              <span>👤</span>
              바이어 생성
            </button>
          )}
          {canCreate && (
            <button
              onClick={() => setShowBulkCreateBuyerModal(true)}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
            >
              <span>👥</span>
              대량 생성
            </button>
          )}
          {canCreate && (
            <button
              onClick={() => {
                setBulkActionType("follow");
                setShowBulkActionModal(true);
              }}
              disabled={selectedBuyerIds.length === 0}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              <span>❤️</span>
              대량 팔로우
            </button>
          )}
          {canCreate && (
            <button
              onClick={() => {
                setBulkActionType("wishlist");
                loadProducts();
                setShowBulkActionModal(true);
              }}
              disabled={selectedBuyerIds.length === 0}
              className="px-4 py-2 bg-pink-600 text-white rounded-lg hover:bg-pink-700 transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              <span>⭐</span>
              대량 찜
            </button>
          )}
        </div>
      </div>

      {/* 통계 카드 */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow p-4 border-l-4 border-blue-500">
          <div className="text-2xl font-bold text-dark">{buyerCount}</div>
          <div className="text-sm text-gray-500">총 바이어</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border-l-4 border-green-500">
          <div className="text-2xl font-bold text-dark">{markets.length}</div>
          <div className="text-sm text-gray-500">활성 마켓</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border-l-4 border-purple-500">
          <div className="text-2xl font-bold text-dark">{selectedBuyerIds.length}</div>
          <div className="text-sm text-gray-500">선택된 바이어</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border-l-4 border-orange-500">
          <div className="text-2xl font-bold text-dark">
            {buyers.reduce((sum, b) => sum + Number(b.follow_count || 0), 0)}
          </div>
          <div className="text-sm text-gray-500">총 팔로우</div>
        </div>
      </div>

      {/* 국가 필터 */}
      <div className="flex gap-2 bg-white rounded-lg p-2 shadow-sm border border-gray-200">
        <button
          onClick={() => setCountryFilter("ALL")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            countryFilter === "ALL"
              ? "bg-primary text-white"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          🌍 전체
        </button>
        <button
          onClick={() => setCountryFilter("KR")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            countryFilter === "KR"
              ? "bg-blue-600 text-white"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          🇰🇷 한국
        </button>
        <button
          onClick={() => setCountryFilter("VN")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            countryFilter === "VN"
              ? "bg-red-600 text-white"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          🇻🇳 베트남
        </button>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* 바이어 목록 */}
        <div className="col-span-1 bg-white rounded-lg shadow">
          <div className="p-4 border-b flex justify-between items-center">
            <h2 className="font-semibold text-dark">바이어 목록</h2>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selectedBuyerIds.length === buyers.length && buyers.length > 0}
                onChange={toggleSelectAll}
                className="rounded"
              />
              전체 선택
            </label>
          </div>
          <div className="max-h-[600px] overflow-y-auto">
            {buyers.map((buyer) => (
              <div
                key={buyer.id}
                className={`p-3 border-b cursor-pointer hover:bg-gray-50 flex items-center gap-3 ${
                  selectedBuyer?.id === buyer.id ? "bg-blue-50" : ""
                }`}
              >
                <input
                  type="checkbox"
                  checked={selectedBuyerIds.includes(buyer.id)}
                  onChange={() => toggleBuyerSelection(buyer.id)}
                  onClick={(e) => e.stopPropagation()}
                  className="rounded"
                />
                <div className="flex-1" onClick={() => handleSelectBuyer(buyer)}>
                  <div className="font-medium text-sm">
                    {buyer.name || buyer.email.replace("@dummy.com", "")}
                  </div>
                  <div className="text-xs text-gray-500 flex gap-2">
                    <span>{buyer.country === "KR" ? "🇰🇷" : "🇻🇳"}</span>
                    <span>팔로우: {buyer.follow_count}</span>
                    <span>리뷰: {buyer.review_count}</span>
                    <span>찜: {buyer.wishlist_count}</span>
                  </div>
                </div>
                {canDelete && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteBuyer(buyer);
                    }}
                    className="text-red-500 hover:text-red-700 text-sm"
                  >
                    삭제
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 바이어 상세 */}
        <div className="col-span-2 bg-white rounded-lg shadow">
          {selectedBuyer ? (
            <>
              {/* 바이어 정보 헤더 */}
              <div className="p-4 border-b bg-gradient-to-r from-blue-50 to-white">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="font-bold text-lg text-dark">
                      {selectedBuyer.name || selectedBuyer.email.replace("@dummy.com", "")}
                    </h2>
                    <div className="text-sm text-gray-500">
                      {selectedBuyer.country === "KR" ? "🇰🇷 한국" : "🇻🇳 베트남"} • 가입일:{" "}
                      {new Date(selectedBuyer.created_at).toLocaleDateString()}
                    </div>
                  </div>
                  {canCreate && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => setShowAddFollowModal(true)}
                        className="px-3 py-1.5 bg-blue-500 text-white text-sm rounded hover:bg-blue-600"
                      >
                        + 팔로우
                      </button>
                      <button
                        onClick={() => {
                          loadProducts();
                          setShowAddReviewModal(true);
                        }}
                        className="px-3 py-1.5 bg-green-500 text-white text-sm rounded hover:bg-green-600"
                      >
                        + 리뷰
                      </button>
                      <button
                        onClick={() => {
                          loadProducts();
                          setShowAddWishlistModal(true);
                        }}
                        className="px-3 py-1.5 bg-pink-500 text-white text-sm rounded hover:bg-pink-600"
                      >
                        + 찜
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* 탭 */}
              <div className="border-b flex">
                {(["follows", "reviews", "wishlist"] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-4 py-3 text-sm font-medium ${
                      activeTab === tab
                        ? "border-b-2 border-primary text-primary"
                        : "text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    {tab === "follows" && `❤️ 팔로우 (${buyerFollows.length})`}
                    {tab === "reviews" && `⭐ 리뷰 (${buyerReviews.length})`}
                    {tab === "wishlist" && `💝 찜 (${buyerWishlist.length})`}
                  </button>
                ))}
              </div>

              {/* 탭 컨텐츠 */}
              <div className="p-4 max-h-[400px] overflow-y-auto">
                {activeTab === "follows" && (
                  <div>
                    {buyerFollows.length === 0 ? (
                      <div className="text-gray-500 text-center py-8">
                        팔로우한 마켓이 없습니다.
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-3">
                        {buyerFollows.map((follow: any) => (
                          <div
                            key={follow.id}
                            className="relative p-4 bg-gradient-to-br from-blue-50 to-white rounded-lg border-2 border-blue-200 hover:shadow-md transition-all"
                          >
                            {canDelete && (
                              <button
                                onClick={() => handleRemoveFollow(String(follow.id))}
                                className="absolute top-2 right-2 text-red-500 hover:text-red-700 text-sm"
                              >
                                ✕
                              </button>
                            )}
                            <div className="pr-6">
                              <div className="font-semibold text-dark mb-2">
                                {follow.market_name || follow.market_tag}
                              </div>
                              <div className="text-xs text-gray-500">
                                {new Date(follow.created_at).toLocaleDateString()}
                              </div>
                              <div className="mt-2 text-xs text-blue-600 font-medium">
                                ❤️ 팔로우 중
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === "reviews" && (
                  <div>
                    {buyerReviews.length === 0 ? (
                      <div className="text-gray-500 text-center py-8">작성한 리뷰가 없습니다.</div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        {buyerReviews.map((review: any) => (
                          <div
                            key={review.id}
                            className="relative p-4 bg-gradient-to-br from-yellow-50 to-white rounded-lg border-2 border-yellow-200 hover:shadow-md transition-all"
                          >
                            {canDelete && (
                              <button
                                onClick={() => handleDeleteReview(String(review.id))}
                                className="absolute top-2 right-2 text-red-500 hover:text-red-700 text-sm"
                              >
                                ✕
                              </button>
                            )}
                            <div className="pr-6">
                              <div className="font-semibold text-dark mb-2">
                                {review.product_name}
                              </div>
                              <div className="text-yellow-500 text-lg mb-2">
                                {"★".repeat(Number(review.rating))}
                                {"☆".repeat(5 - Number(review.rating))}
                              </div>
                              <div className="text-sm text-gray-600 mb-2 line-clamp-2">
                                {review.content}
                              </div>
                              <div className="text-xs text-gray-500">
                                {new Date(review.created_at).toLocaleDateString()}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === "wishlist" && (
                  <div>
                    {buyerWishlist.length === 0 ? (
                      <div className="text-gray-500 text-center py-8">찜한 상품이 없습니다.</div>
                    ) : (
                      <div className="grid grid-cols-3 gap-3">
                        {buyerWishlist.map((item: any) => (
                          <div
                            key={item.id}
                            className="relative p-4 bg-gradient-to-br from-pink-50 to-white rounded-lg border-2 border-pink-200 hover:shadow-md transition-all"
                          >
                            {canDelete && (
                              <button
                                onClick={() => handleRemoveWishlist(String(item.id))}
                                className="absolute top-2 right-2 text-red-500 hover:text-red-700 text-sm"
                              >
                                ✕
                              </button>
                            )}
                            <div className="pr-6">
                              <div className="text-lg mb-1">⭐</div>
                              <div className="font-semibold text-dark mb-2 line-clamp-2">
                                {item.product_name}
                              </div>
                              <div className="text-xs text-gray-500 mb-2">{item.market_name}</div>
                              <div className="text-xs text-gray-400">
                                {new Date(item.created_at).toLocaleDateString()}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-64 text-gray-500">
              왼쪽에서 바이어를 선택하세요
            </div>
          )}
        </div>
      </div>

      {/* 바이어 생성 모달 (단계별) */}
      {showCreateBuyerModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* 헤더 */}
            <div className="p-4 border-b bg-gradient-to-r from-primary/10 to-white">
              <h3 className="text-lg font-bold">👤 바이어 생성 + 활동 설정</h3>
              {/* 단계 표시 */}
              <div className="flex gap-2 mt-3">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`flex-1 h-2 rounded-full ${
                      step <= createStep ? "bg-primary" : "bg-gray-200"
                    }`}
                  />
                ))}
              </div>
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span className={createStep >= 1 ? "text-primary font-medium" : ""}>1. 계정</span>
                <span className={createStep >= 2 ? "text-primary font-medium" : ""}>2. 팔로우</span>
                <span className={createStep >= 3 ? "text-primary font-medium" : ""}>3. 찜</span>
                <span className={createStep >= 4 ? "text-primary font-medium" : ""}>4. 리뷰</span>
              </div>
            </div>

            {/* 본문 */}
            <div className="flex-1 overflow-y-auto p-6">
              {/* Step 1: 계정 정보 */}
              {createStep === 1 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">이메일 *</label>
                    <input
                      type="email"
                      value={createBuyerForm.email}
                      onChange={(e) =>
                        setCreateBuyerForm({ ...createBuyerForm, email: e.target.value })
                      }
                      className="w-full px-3 py-2 border rounded-lg"
                      placeholder="test@example.com"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">비밀번호 *</label>
                    <input
                      type="password"
                      value={createBuyerForm.password}
                      onChange={(e) =>
                        setCreateBuyerForm({ ...createBuyerForm, password: e.target.value })
                      }
                      minLength={6}
                      className="w-full px-3 py-2 border rounded-lg"
                      placeholder="최소 6자"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">국가</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setCreateBuyerForm({ ...createBuyerForm, country: "KR" })}
                        className={`flex-1 py-2 rounded-lg border-2 ${
                          createBuyerForm.country === "KR"
                            ? "border-blue-500 bg-blue-50"
                            : "border-gray-200"
                        }`}
                      >
                        🇰🇷 한국
                      </button>
                      <button
                        type="button"
                        onClick={() => setCreateBuyerForm({ ...createBuyerForm, country: "VN" })}
                        className={`flex-1 py-2 rounded-lg border-2 ${
                          createBuyerForm.country === "VN"
                            ? "border-red-500 bg-red-50"
                            : "border-gray-200"
                        }`}
                      >
                        🇻🇳 베트남
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: 팔로우할 마켓 선택 */}
              {createStep === 2 && (
                <div className="space-y-4">
                  <p className="text-sm text-gray-500">팔로우할 마켓을 선택하세요 (선택사항)</p>
                  <div className="grid grid-cols-3 gap-3 max-h-[400px] overflow-y-auto">
                    {markets.map((market) => (
                      <button
                        key={market.id}
                        type="button"
                        onClick={() => {
                          const ids = createBuyerForm.followMarketIds;
                          if (ids.includes(market.id)) {
                            setCreateBuyerForm({
                              ...createBuyerForm,
                              followMarketIds: ids.filter((id) => id !== market.id),
                            });
                          } else {
                            setCreateBuyerForm({
                              ...createBuyerForm,
                              followMarketIds: [...ids, market.id],
                            });
                          }
                        }}
                        className={`p-4 rounded-lg border-2 text-left transition-all hover:shadow-md ${
                          createBuyerForm.followMarketIds.includes(market.id)
                            ? "border-blue-500 bg-blue-50 shadow-md"
                            : "border-gray-200 hover:border-blue-300 bg-white"
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <div
                            className={`w-3 h-3 rounded-full ${
                              createBuyerForm.followMarketIds.includes(market.id)
                                ? "bg-blue-500"
                                : "bg-gray-300"
                            }`}
                          />
                          <div className="font-medium text-sm">{market.name_ko || market.tag}</div>
                        </div>
                        <div className="text-xs text-gray-500 flex items-center gap-2">
                          <span>{market.country === "KR" ? "🇰🇷" : "🇻🇳"}</span>
                          <span>팔로워: {market.follower_count}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="text-sm text-blue-600 font-medium">
                    ✅ 선택됨: {createBuyerForm.followMarketIds.length}개 마켓
                  </div>
                </div>
              )}

              {/* Step 3: 찜할 상품 선택 */}
              {createStep === 3 && (
                <div className="space-y-4">
                  <p className="text-sm text-gray-500">찜할 상품을 선택하세요 (선택사항)</p>
                  <div className="grid grid-cols-3 gap-3 max-h-[400px] overflow-y-auto">
                    {products.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => {
                          const ids = createBuyerForm.wishlistProductIds;
                          if (ids.includes(product.id)) {
                            setCreateBuyerForm({
                              ...createBuyerForm,
                              wishlistProductIds: ids.filter((id) => id !== product.id),
                            });
                          } else {
                            setCreateBuyerForm({
                              ...createBuyerForm,
                              wishlistProductIds: [...ids, product.id],
                            });
                          }
                        }}
                        className={`p-4 rounded-lg border-2 text-left transition-all hover:shadow-md ${
                          createBuyerForm.wishlistProductIds.includes(product.id)
                            ? "border-pink-500 bg-pink-50 shadow-md"
                            : "border-gray-200 hover:border-pink-300 bg-white"
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-lg">⭐</span>
                          <div className="font-medium text-sm truncate flex-1">
                            {product.name_ko || product.name_en}
                          </div>
                        </div>
                        <div className="text-xs text-gray-500 space-y-1">
                          <div className="truncate">{product.market_name}</div>
                          <div>
                            찜: {product.wishlist_count} • 리뷰: {product.review_count}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="text-sm text-pink-600 font-medium">
                    ✅ 선택됨: {createBuyerForm.wishlistProductIds.length}개 상품
                  </div>
                </div>
              )}

              {/* Step 4: 리뷰 작성 */}
              {createStep === 4 && (
                <div className="space-y-4">
                  <p className="text-sm text-gray-500">리뷰를 작성하세요 (선택사항)</p>

                  {/* 리뷰 추가 폼 */}
                  <div className="p-4 bg-gray-50 rounded-lg space-y-3">
                    <select
                      value={tempReview.productId}
                      onChange={(e) => setTempReview({ ...tempReview, productId: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                    >
                      <option value="">상품 선택...</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          [{product.market_name}] {product.name_ko || product.name_en}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setTempReview({ ...tempReview, rating: star })}
                          className="text-2xl"
                        >
                          {star <= tempReview.rating ? "★" : "☆"}
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={tempReview.content}
                      onChange={(e) => setTempReview({ ...tempReview, content: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      rows={3}
                      placeholder="리뷰 내용..."
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (tempReview.productId && tempReview.content) {
                          setCreateBuyerForm({
                            ...createBuyerForm,
                            reviews: [...createBuyerForm.reviews, { ...tempReview }],
                          });
                          setTempReview({ productId: "", rating: 5, content: "" });
                        }
                      }}
                      disabled={!tempReview.productId || !tempReview.content}
                      className="w-full py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 text-sm"
                    >
                      + 리뷰 추가
                    </button>
                  </div>

                  {/* 추가된 리뷰 목록 */}
                  {createBuyerForm.reviews.length > 0 && (
                    <div>
                      <div className="text-sm font-medium mb-3">
                        ✅ 추가된 리뷰 ({createBuyerForm.reviews.length}개)
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        {createBuyerForm.reviews.map((review, idx) => (
                          <div
                            key={idx}
                            className="relative p-4 bg-gradient-to-br from-green-50 to-white border-2 border-green-200 rounded-lg"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setCreateBuyerForm({
                                  ...createBuyerForm,
                                  reviews: createBuyerForm.reviews.filter((_, i) => i !== idx),
                                });
                              }}
                              className="absolute top-2 right-2 text-red-500 hover:text-red-700 text-sm"
                            >
                              ✕
                            </button>
                            <div className="pr-6">
                              <div className="text-sm font-semibold text-dark mb-2">
                                {products.find((p) => p.id === review.productId)?.name_ko || "상품"}
                              </div>
                              <div className="text-yellow-500 text-lg mb-2">
                                {"★".repeat(review.rating)}
                                {"☆".repeat(5 - review.rating)}
                              </div>
                              <div className="text-xs text-gray-600 line-clamp-2">
                                {review.content}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 푸터 */}
            <div className="p-4 border-t bg-gray-50 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (createStep > 1) {
                    setCreateStep((createStep - 1) as 1 | 2 | 3 | 4);
                  } else {
                    resetCreateBuyerForm();
                    setShowCreateBuyerModal(false);
                  }
                }}
                className="flex-1 py-2 border rounded-lg hover:bg-white"
              >
                {createStep === 1 ? "취소" : "이전"}
              </button>
              <button
                type="button"
                onClick={handleCreateBuyer}
                disabled={
                  saving ||
                  (createStep === 1 && (!createBuyerForm.email || !createBuyerForm.password))
                }
                className="flex-1 py-2 bg-primary text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
              >
                {saving ? "처리 중..." : createStep === 4 ? "완료" : "다음"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 팔로우 추가 모달 */}
      {showAddFollowModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b bg-gradient-to-r from-blue-50 to-white">
              <h3 className="text-lg font-bold">❤️ 팔로우할 마켓 선택</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <div className="grid grid-cols-4 gap-3">
                {markets.map((market) => (
                  <button
                    key={market.id}
                    type="button"
                    onClick={() => setSelectedMarketId(market.id)}
                    className={`p-4 rounded-lg border-2 text-left transition-all hover:shadow-md ${
                      selectedMarketId === market.id
                        ? "border-blue-500 bg-blue-50 shadow-md"
                        : "border-gray-200 hover:border-blue-300 bg-white"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div
                        className={`w-3 h-3 rounded-full ${
                          selectedMarketId === market.id ? "bg-blue-500" : "bg-gray-300"
                        }`}
                      />
                      <div className="font-medium text-sm">{market.name_ko || market.tag}</div>
                    </div>
                    <div className="text-xs text-gray-500 flex items-center gap-2">
                      <span>{market.country === "KR" ? "🇰🇷" : "🇻🇳"}</span>
                      <span>팔로워: {market.follower_count}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            <div className="p-6 border-t bg-gray-50 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddFollowModal(false);
                  setSelectedMarketId("");
                }}
                className="flex-1 py-2 border rounded-lg hover:bg-white"
              >
                취소
              </button>
              <button
                onClick={handleAddFollow}
                disabled={saving || !selectedMarketId}
                className="flex-1 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
              >
                {saving ? "추가 중..." : "추가"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 리뷰 추가 모달 */}
      {showAddReviewModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b bg-gradient-to-r from-green-50 to-white">
              <h3 className="text-lg font-bold">⭐ 리뷰 작성</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <div className="space-y-6">
                {/* 상품 선택 (카드 형식) */}
                <div>
                  <label className="block text-sm font-medium mb-3">상품 선택</label>
                  <div className="grid grid-cols-4 gap-3 max-h-[200px] overflow-y-auto">
                    {products.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => setSelectedProductId(product.id)}
                        className={`p-3 rounded-lg border-2 text-left transition-all hover:shadow-md ${
                          selectedProductId === product.id
                            ? "border-green-500 bg-green-50 shadow-md"
                            : "border-gray-200 hover:border-green-300 bg-white"
                        }`}
                      >
                        <div className="font-medium text-xs truncate mb-1">
                          {product.name_ko || product.name_en}
                        </div>
                        <div className="text-xs text-gray-500 truncate">{product.market_name}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 별점 및 내용 */}
                {selectedProductId && (
                  <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
                    <div>
                      <label className="block text-sm font-medium mb-2">별점</label>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setReviewForm({ ...reviewForm, rating: star })}
                            className="text-3xl"
                          >
                            {star <= reviewForm.rating ? "★" : "☆"}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">리뷰 내용</label>
                      <textarea
                        value={reviewForm.content}
                        onChange={(e) => setReviewForm({ ...reviewForm, content: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                        rows={4}
                        placeholder="리뷰 내용을 입력하세요"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="p-6 border-t bg-gray-50 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddReviewModal(false);
                  setSelectedProductId("");
                  setReviewForm({ rating: 5, content: "" });
                }}
                className="flex-1 py-2 border rounded-lg hover:bg-white"
              >
                취소
              </button>
              <button
                onClick={handleAddReview}
                disabled={saving || !selectedProductId || !reviewForm.content}
                className="flex-1 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50"
              >
                {saving ? "추가 중..." : "추가"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 찜 추가 모달 */}
      {showAddWishlistModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b bg-gradient-to-r from-pink-50 to-white">
              <h3 className="text-lg font-bold">💝 찜할 상품 선택</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <div className="grid grid-cols-4 gap-3">
                {products.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => setSelectedProductId(product.id)}
                    className={`p-4 rounded-lg border-2 text-left transition-all hover:shadow-md ${
                      selectedProductId === product.id
                        ? "border-pink-500 bg-pink-50 shadow-md"
                        : "border-gray-200 hover:border-pink-300 bg-white"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-lg">⭐</span>
                      <div className="font-medium text-sm truncate flex-1">
                        {product.name_ko || product.name_en}
                      </div>
                    </div>
                    <div className="text-xs text-gray-500 space-y-1">
                      <div className="truncate">{product.market_name}</div>
                      <div>
                        찜: {product.wishlist_count} • 리뷰: {product.review_count}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            <div className="p-6 border-t bg-gray-50 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddWishlistModal(false);
                  setSelectedProductId("");
                }}
                className="flex-1 py-2 border rounded-lg hover:bg-white"
              >
                취소
              </button>
              <button
                onClick={handleAddWishlist}
                disabled={saving || !selectedProductId}
                className="flex-1 py-2 bg-pink-500 text-white rounded-lg hover:bg-pink-600 disabled:opacity-50"
              >
                {saving ? "추가 중..." : "추가"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 대량 바이어 생성 모달 */}
      {showBulkCreateBuyerModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b bg-gradient-to-r from-green-50 to-white">
              <h3 className="text-lg font-bold">👥 바이어 대량 생성</h3>
              <p className="text-sm text-gray-500 mt-1">
                Auth 없이 profiles 테이블에만 데이터를 추가합니다. 이름과 국가를 입력하세요.
              </p>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="space-y-4">
                {/* 기본 국가 설정 */}
                <div>
                  <label className="block text-sm font-medium mb-2">기본 국가</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setBulkBuyerForm({
                          ...bulkBuyerForm,
                          defaultCountry: "KR",
                          buyers: bulkBuyerForm.buyers.map((b) => ({ ...b, country: "KR" })),
                        });
                      }}
                      className={`flex-1 py-2 rounded-lg border-2 ${
                        bulkBuyerForm.defaultCountry === "KR"
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200"
                      }`}
                    >
                      🇰🇷 한국
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBulkBuyerForm({
                          ...bulkBuyerForm,
                          defaultCountry: "VN",
                          buyers: bulkBuyerForm.buyers.map((b) => ({ ...b, country: "VN" })),
                        });
                      }}
                      className={`flex-1 py-2 rounded-lg border-2 ${
                        bulkBuyerForm.defaultCountry === "VN"
                          ? "border-red-500 bg-red-50"
                          : "border-gray-200"
                      }`}
                    >
                      🇻🇳 베트남
                    </button>
                  </div>
                </div>

                {/* 바이어 목록 */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-sm font-medium">바이어 목록</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          // 전체 이름 자동 생성
                          const newBuyers = bulkBuyerForm.buyers.map((b) => ({
                            ...b,
                            name: generateRandomName(b.country),
                          }));
                          setBulkBuyerForm({ ...bulkBuyerForm, buyers: newBuyers });
                        }}
                        className="text-sm text-green-600 hover:text-green-700"
                      >
                        🎲 전체 자동 생성
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBulkBuyerForm({
                            ...bulkBuyerForm,
                            buyers: [
                              ...bulkBuyerForm.buyers,
                              { name: "", country: bulkBuyerForm.defaultCountry },
                            ],
                          });
                        }}
                        className="text-sm text-blue-600 hover:text-blue-700"
                      >
                        + 추가
                      </button>
                    </div>
                  </div>

                  {/* 빠른 추가 버튼 */}
                  <div className="flex gap-2 mb-3">
                    {[5, 10, 20, 50].map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => {
                          const newBuyers = Array.from({ length: count }, () => ({
                            name: generateRandomName(bulkBuyerForm.defaultCountry),
                            country: bulkBuyerForm.defaultCountry,
                          }));
                          setBulkBuyerForm({
                            ...bulkBuyerForm,
                            buyers: [...bulkBuyerForm.buyers, ...newBuyers],
                          });
                        }}
                        className="px-3 py-1 text-xs bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                      >
                        +{count}명 자동 추가
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2 max-h-[400px] overflow-y-auto">
                    {bulkBuyerForm.buyers.map((buyer, index) => (
                      <div key={index} className="flex gap-2 items-center">
                        <input
                          type="text"
                          value={buyer.name}
                          onChange={(e) => {
                            const newBuyers = [...bulkBuyerForm.buyers];
                            newBuyers[index].name = e.target.value;
                            setBulkBuyerForm({ ...bulkBuyerForm, buyers: newBuyers });
                          }}
                          className="flex-1 px-3 py-2 border rounded-lg"
                          placeholder={buyer.country === "KR" ? "이름 (예: 홍길동)" : "Tên (ví dụ: Nguyễn Văn An)"}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const newBuyers = [...bulkBuyerForm.buyers];
                            newBuyers[index].name = generateRandomName(buyer.country);
                            setBulkBuyerForm({ ...bulkBuyerForm, buyers: newBuyers });
                          }}
                          className="px-2 py-2 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded transition-colors"
                          title="이름 자동 생성"
                        >
                          🎲
                        </button>
                        <select
                          value={buyer.country}
                          onChange={(e) => {
                            const newBuyers = [...bulkBuyerForm.buyers];
                            newBuyers[index].country = e.target.value as "KR" | "VN";
                            // 국가 변경 시 이름도 자동으로 새로 생성
                            newBuyers[index].name = generateRandomName(e.target.value as "KR" | "VN");
                            setBulkBuyerForm({ ...bulkBuyerForm, buyers: newBuyers });
                          }}
                          className="px-3 py-2 border rounded-lg w-32"
                        >
                          <option value="KR">🇰🇷 한국</option>
                          <option value="VN">🇻🇳 베트남</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            const newBuyers = bulkBuyerForm.buyers.filter((_, i) => i !== index);
                            setBulkBuyerForm({ ...bulkBuyerForm, buyers: newBuyers });
                          }}
                          className="text-red-500 hover:text-red-700 px-2"
                        >
                          삭제
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between items-center mt-2">
                    <p className="text-xs text-gray-500">
                      총 {bulkBuyerForm.buyers.length}명 • 이메일은 자동으로
                      &quot;이름@dummy.com&quot; 형식으로 생성됩니다
                    </p>
                    {bulkBuyerForm.buyers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setBulkBuyerForm({ ...bulkBuyerForm, buyers: [] });
                        }}
                        className="text-xs text-red-500 hover:text-red-700"
                      >
                        전체 삭제
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 border-t bg-gray-50 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowBulkCreateBuyerModal(false);
                  setBulkBuyerForm({
                    buyers: [{ name: "", country: "KR" }],
                    defaultCountry: "KR",
                  });
                }}
                className="flex-1 py-2 border rounded-lg hover:bg-white"
              >
                취소
              </button>
              <button
                onClick={handleBulkCreateBuyers}
                disabled={saving || bulkBuyerForm.buyers.filter((b) => b.name.trim()).length === 0}
                className="flex-1 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                {saving
                  ? "생성 중..."
                  : `${bulkBuyerForm.buyers.filter((b) => b.name.trim()).length}명 생성`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 대량 작업 모달 */}
      {showBulkActionModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
            <div
              className={`p-6 border-b bg-gradient-to-r ${
                bulkActionType === "follow" ? "from-blue-50 to-white" : "from-pink-50 to-white"
              }`}
            >
              <h3 className="text-lg font-bold">
                {bulkActionType === "follow" ? "❤️ 대량 팔로우" : "⭐ 대량 찜"}
              </h3>
              <p className="text-sm text-gray-500 mt-1">
                선택된 {selectedBuyerIds.length}명의 바이어가{" "}
                {bulkActionType === "follow" ? "팔로우" : "찜"}합니다.
              </p>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              {bulkActionType === "follow" ? (
                <div className="grid grid-cols-4 gap-3">
                  {markets.map((market) => (
                    <button
                      key={market.id}
                      type="button"
                      onClick={() => setSelectedMarketId(market.id)}
                      className={`p-4 rounded-lg border-2 text-left transition-all hover:shadow-md ${
                        selectedMarketId === market.id
                          ? "border-blue-500 bg-blue-50 shadow-md"
                          : "border-gray-200 hover:border-blue-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <div
                          className={`w-3 h-3 rounded-full ${
                            selectedMarketId === market.id ? "bg-blue-500" : "bg-gray-300"
                          }`}
                        />
                        <div className="font-medium text-sm">{market.name_ko || market.tag}</div>
                      </div>
                      <div className="text-xs text-gray-500 flex items-center gap-2">
                        <span>{market.country === "KR" ? "🇰🇷" : "🇻🇳"}</span>
                        <span>팔로워: {market.follower_count}</span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-3">
                  {products.map((product) => (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => setSelectedProductId(product.id)}
                      className={`p-4 rounded-lg border-2 text-left transition-all hover:shadow-md ${
                        selectedProductId === product.id
                          ? "border-pink-500 bg-pink-50 shadow-md"
                          : "border-gray-200 hover:border-pink-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-lg">⭐</span>
                        <div className="font-medium text-sm truncate flex-1">
                          {product.name_ko || product.name_en}
                        </div>
                      </div>
                      <div className="text-xs text-gray-500 space-y-1">
                        <div className="truncate">{product.market_name}</div>
                        <div>
                          찜: {product.wishlist_count} • 리뷰: {product.review_count}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="p-6 border-t bg-gray-50 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowBulkActionModal(false);
                  setSelectedMarketId("");
                  setSelectedProductId("");
                }}
                className="flex-1 py-2 border rounded-lg hover:bg-white"
              >
                취소
              </button>
              <button
                onClick={handleBulkAction}
                disabled={saving}
                className={`flex-1 py-2 text-white rounded-lg disabled:opacity-50 ${
                  bulkActionType === "follow"
                    ? "bg-blue-500 hover:bg-blue-600"
                    : "bg-pink-500 hover:bg-pink-600"
                }`}
              >
                {saving ? "처리 중..." : `${selectedBuyerIds.length}명에게 적용`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
