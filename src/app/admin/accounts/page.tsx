"use client";

import { useEffect, useState } from "react";
import { useResourcePermissions } from "@/lib/auth";
import {
  getAllUsers,
  getSellerAccounts,
  getBuyerAccounts,
  getDummyAccounts,
  UserAccount,
  MarketInfo,
} from "./queries";
import { getCountryDisplay } from "@/lib/utils";
import { showError, showSuccess } from "@/lib/notify";
import { updateUserStatus, deleteUser, resetUserPassword } from "./actions";

// 소셜 로그인 프로바이더 이름 변환
const getProviderName = (provider: string | null): string => {
  if (!provider) return "이메일";

  const providerMap: { [key: string]: string } = {
    google: "Google",
    kakao: "Kakao",
    apple: "Apple",
    naver: "Naver",
    facebook: "Facebook",
    github: "GitHub",
    email: "이메일",
  };

  return providerMap[provider.toLowerCase()] || provider;
};

// 상태 배지 컴포넌트
const StatusBadge = ({
  status,
  type,
}: {
  status: string | null;
  type: "verification" | "market" | "seller";
}) => {
  const getStyle = () => {
    if (type === "verification") {
      switch (status) {
        case "verified":
          return "bg-green-100 text-green-800";
        case "pending":
          return "bg-yellow-100 text-yellow-800";
        case "rejected":
          return "bg-red-100 text-red-800";
        default:
          return "bg-gray-100 text-gray-800";
      }
    }
    if (type === "market") {
      switch (status) {
        case "verified":
          return "bg-green-100 text-green-800";
        case "pending_verification":
          return "bg-yellow-100 text-yellow-800";
        default:
          return "bg-gray-100 text-gray-800";
      }
    }
    if (type === "seller") {
      switch (status) {
        case "active":
          return "bg-green-100 text-green-800";
        case "inactive":
          return "bg-gray-100 text-gray-800";
        case "rejected":
          return "bg-red-100 text-red-800";
        default:
          return "bg-gray-100 text-gray-800";
      }
    }
    return "bg-gray-100 text-gray-800";
  };

  const getLabel = () => {
    if (type === "verification") {
      switch (status) {
        case "verified":
          return "인증됨";
        case "pending":
          return "대기중";
        case "rejected":
          return "반려됨";
        default:
          return status || "-";
      }
    }
    if (type === "market") {
      switch (status) {
        case "verified":
          return "승인됨";
        case "pending_verification":
          return "검토중";
        default:
          return status || "-";
      }
    }
    if (type === "seller") {
      switch (status) {
        case "active":
          return "활성";
        case "inactive":
          return "비활성";
        case "rejected":
          return "반려됨";
        default:
          return status || "-";
      }
    }
    return status || "-";
  };

  return (
    <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${getStyle()}`}>
      {getLabel()}
    </span>
  );
};

type TabType = "seller" | "buyer" | "dummy";

export default function AccountsPage() {
  const { canUpdate, canDelete } = useResourcePermissions("accounts");
  const [allAccounts, setAllAccounts] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>("seller");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAccount, setSelectedAccount] = useState<UserAccount | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [modalAction, setModalAction] = useState<"edit" | "delete" | "password" | null>(null);
  const [buyerCountryFilter, setBuyerCountryFilter] = useState<"ALL" | "KR" | "VN">("ALL");

  useEffect(() => {
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    setLoading(true);
    try {
      const data = await getAllUsers();
      setAllAccounts(data);
    } catch (error: any) {
      console.error("계정 목록 조회 실패:", error);
      showError("계정 목록을 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  // 탭에 따라 필터링된 계정
  const getFilteredAccounts = () => {
    let accounts: UserAccount[] = [];
    
    if (activeTab === "seller") {
      accounts = allAccounts.filter((a) => a.is_seller);
    } else if (activeTab === "buyer") {
      accounts = allAccounts.filter((a) => a.is_buyer);
      // 바이어 국가 필터 적용
      if (buyerCountryFilter !== "ALL") {
        accounts = accounts.filter((a) => {
          const country = a.user_metadata?.country || a.app_metadata?.country;
          return country === buyerCountryFilter;
        });
      }
    } else if (activeTab === "dummy") {
      accounts = allAccounts.filter((a) => a.is_dummy);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      accounts = accounts.filter(
        (account) =>
          account.email.toLowerCase().includes(query) ||
          account.user_metadata?.name?.toLowerCase().includes(query) ||
          account.id.toLowerCase().includes(query) ||
          account.seller_info?.realName?.toLowerCase().includes(query)
      );
    }

    return accounts;
  };

  const filteredAccounts = getFilteredAccounts();

  const handleToggleStatus = async (account: UserAccount) => {
    if (
      !confirm(
        `정말로 ${account.email} 계정을 ${account.is_active ? "비활성화" : "활성화"}하시겠습니까?`
      )
    ) {
      return;
    }

    const result = await updateUserStatus(account.id, !account.is_active);
    if (result.success) {
      showSuccess(`계정이 ${account.is_active ? "비활성화" : "활성화"}되었습니다.`);
      fetchAccounts();
    } else {
      showError(`상태 변경 실패: ${result.error}`);
    }
  };

  const handleDelete = async (account: UserAccount) => {
    if (
      !confirm(`정말로 ${account.email} 계정을 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`)
    ) {
      return;
    }

    const result = await deleteUser(account.id);
    if (result.success) {
      showSuccess("계정이 삭제되었습니다.");
      fetchAccounts();
    } else {
      showError(`삭제 실패: ${result.error}`);
    }
  };

  const handleOpenModal = (account: UserAccount, action: "edit" | "delete" | "password") => {
    setSelectedAccount(account);
    setModalAction(action);
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedAccount(null);
    setModalAction(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">로딩 중...</div>
      </div>
    );
  }

  // 바이어 국가별 필터링 헬퍼
  const getBuyerCountry = (account: UserAccount): string | undefined => {
    return account.user_metadata?.country || account.app_metadata?.country;
  };

  const stats = {
    sellers: allAccounts.filter((a) => a.is_seller).length,
    sellersWithMarket: allAccounts.filter(
      (a) => a.is_seller && a.seller_info?.markets && a.seller_info.markets.length > 0
    ).length,
    buyers: allAccounts.filter((a) => a.is_buyer).length,
    activeBuyers: allAccounts.filter((a) => a.is_buyer && a.is_active).length,
    buyersKR: allAccounts.filter((a) => a.is_buyer && getBuyerCountry(a) === "KR").length,
    buyersVN: allAccounts.filter((a) => a.is_buyer && getBuyerCountry(a) === "VN").length,
    buyersOther: allAccounts.filter((a) => {
      if (!a.is_buyer) return false;
      const country = getBuyerCountry(a);
      return !country || (country !== "KR" && country !== "VN");
    }).length,
    dummy: allAccounts.filter((a) => a.is_dummy).length,
  };

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* 헤더 */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-dark">계정 관리</h1>
          <p className="text-sm text-gray-500 mt-1">셀러와 바이어 계정을 관리합니다.</p>
        </div>
      </div>

      {/* 탭 네비게이션 */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab("seller")}
            className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === "seller"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            <span className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                />
              </svg>
              셀러 계정
              <span className="ml-2 py-0.5 px-2.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                {stats.sellers}
              </span>
            </span>
          </button>
          <button
            onClick={() => setActiveTab("buyer")}
            className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === "buyer"
                ? "border-green-500 text-green-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            <span className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                />
              </svg>
              바이어 계정
              <span className="ml-2 py-0.5 px-2.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                {stats.buyers}
              </span>
            </span>
          </button>
          <button
            onClick={() => setActiveTab("dummy")}
            className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === "dummy"
                ? "border-gray-500 text-gray-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            <span className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
              더미 계정
              <span className="ml-2 py-0.5 px-2.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                {stats.dummy}
              </span>
            </span>
          </button>
        </nav>
      </div>

      {/* 탭별 통계 카드 */}
      {activeTab === "seller" && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">전체 셀러</div>
            <div className="text-2xl font-bold text-blue-600 mt-1">{stats.sellers}</div>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">마켓 연결됨</div>
            <div className="text-2xl font-bold text-green-600 mt-1">{stats.sellersWithMarket}</div>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">마켓 미연결</div>
            <div className="text-2xl font-bold text-orange-600 mt-1">
              {stats.sellers - stats.sellersWithMarket}
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">활성 계정</div>
            <div className="text-2xl font-bold text-gray-900 mt-1">
              {allAccounts.filter((a) => a.is_seller && a.is_active).length}
            </div>
          </div>
        </div>
      )}
      {activeTab === "buyer" && (
        <div className="space-y-4">
          {/* 국가 필터 */}
          <div className="flex gap-2 bg-white rounded-lg p-3 shadow-sm border border-gray-200">
            <span className="text-sm text-gray-600 flex items-center mr-2">국가:</span>
            <button
              onClick={() => setBuyerCountryFilter("ALL")}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                buyerCountryFilter === "ALL"
                  ? "bg-green-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              전체 ({stats.buyers})
            </button>
            <button
              onClick={() => setBuyerCountryFilter("KR")}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                buyerCountryFilter === "KR"
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              🇰🇷 한국 ({stats.buyersKR})
            </button>
            <button
              onClick={() => setBuyerCountryFilter("VN")}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                buyerCountryFilter === "VN"
                  ? "bg-red-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              🇻🇳 베트남 ({stats.buyersVN})
            </button>
            {stats.buyersOther > 0 && (
              <span className="px-3 py-1.5 text-sm text-gray-500">
                기타: {stats.buyersOther}
              </span>
            )}
          </div>

          {/* 통계 카드 */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-lg shadow p-4">
              <div className="text-sm text-gray-500">
                {buyerCountryFilter === "ALL"
                  ? "전체 바이어"
                  : buyerCountryFilter === "KR"
                    ? "🇰🇷 한국 바이어"
                    : "🇻🇳 베트남 바이어"}
              </div>
              <div className="text-2xl font-bold text-green-600 mt-1">
                {buyerCountryFilter === "ALL"
                  ? stats.buyers
                  : buyerCountryFilter === "KR"
                    ? stats.buyersKR
                    : stats.buyersVN}
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <div className="text-sm text-gray-500">활성 계정</div>
              <div className="text-2xl font-bold text-green-600 mt-1">{stats.activeBuyers}</div>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <div className="text-sm text-gray-500">소셜 로그인</div>
              <div className="text-2xl font-bold text-purple-600 mt-1">
                {allAccounts.filter((a) => a.is_buyer && a.is_social_login).length}
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <div className="text-sm text-gray-500">이메일 인증됨</div>
              <div className="text-2xl font-bold text-blue-600 mt-1">
                {allAccounts.filter((a) => a.is_buyer && a.email_confirmed_at).length}
              </div>
            </div>
          </div>
        </div>
      )}
      {activeTab === "dummy" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">전체 더미 계정</div>
            <div className="text-2xl font-bold text-gray-600 mt-1">{stats.dummy}</div>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">활성 계정</div>
            <div className="text-2xl font-bold text-green-600 mt-1">
              {allAccounts.filter((a) => a.is_dummy && a.is_active).length}
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">비활성 계정</div>
            <div className="text-2xl font-bold text-red-600 mt-1">
              {allAccounts.filter((a) => a.is_dummy && !a.is_active).length}
            </div>
          </div>
        </div>
      )}

      {/* 검색 */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex-1">
          <input
            type="text"
            placeholder={
              activeTab === "seller"
                ? "이메일, 이름, 실명으로 검색..."
                : activeTab === "dummy"
                ? "이메일로 검색..."
                : "이메일, 이름으로 검색..."
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
          />
        </div>
      </div>

      {/* 계정 목록 - 셀러 탭 */}
      {activeTab === "seller" && (
        <div className="bg-white rounded-lg shadow overflow-hidden min-w-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    셀러 정보
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    국가 / 상태
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    연결된 마켓
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    계정 상태
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    가입일
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    액션
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                      {searchQuery ? "검색 결과가 없습니다." : "등록된 셀러가 없습니다."}
                    </td>
                  </tr>
                ) : (
                  filteredAccounts.map((account) => (
                    <tr key={account.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center">
                            <span className="text-blue-600 font-medium">
                              {(account.seller_info?.realName || account.email)
                                .charAt(0)
                                .toUpperCase()}
                            </span>
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {account.seller_info?.realName || "-"}
                            </div>
                            <div className="text-sm text-gray-500">{account.email}</div>
                            {account.seller_info?.phoneNumber && (
                              <div className="text-xs text-gray-400">
                                {account.seller_info.phoneNumber}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1">
                          <span className="text-sm">
                            {account.seller_info?.country
                              ? getCountryDisplay(account.seller_info.country)
                              : "-"}
                          </span>
                          <div className="flex gap-1">
                            <StatusBadge
                              status={account.seller_info?.status || null}
                              type="seller"
                            />
                            <StatusBadge
                              status={account.seller_info?.verificationStatus || null}
                              type="verification"
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {account.seller_info?.markets && account.seller_info.markets.length > 0 ? (
                          <div className="space-y-1">
                            {account.seller_info.markets.slice(0, 2).map((market) => (
                              <div
                                key={market.id}
                                className="flex items-center gap-2 text-sm bg-gray-50 px-2 py-1 rounded"
                              >
                                <span className="font-medium text-gray-900">{market.tag}</span>
                                <span className="text-xs text-gray-500">
                                  {getCountryDisplay(market.country)}
                                </span>
                                <StatusBadge status={market.status} type="market" />
                              </div>
                            ))}
                            {account.seller_info.markets.length > 2 && (
                              <span className="text-xs text-gray-500">
                                +{account.seller_info.markets.length - 2}개 더
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-orange-600 bg-orange-50 px-2 py-1 rounded">
                            마켓 미연결
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              account.is_active
                                ? "bg-green-100 text-green-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {account.is_active ? "활성" : "비활성"}
                          </span>
                          {account.email_confirmed_at && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-blue-100 text-blue-800">
                              이메일 인증됨
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {account.created_at
                          ? new Date(account.created_at).toLocaleDateString("ko-KR")
                          : "-"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end gap-2">
                          {canUpdate && (
                            <button
                              onClick={() => handleToggleStatus(account)}
                              className={`px-3 py-1 rounded text-xs transition-colors ${
                                account.is_active
                                  ? "bg-orange-50 text-orange-600 hover:bg-orange-100"
                                  : "bg-green-50 text-green-600 hover:bg-green-100"
                              }`}
                            >
                              {account.is_active ? "비활성화" : "활성화"}
                            </button>
                          )}
                          {canUpdate && (
                            <button
                              onClick={() => handleOpenModal(account, "password")}
                              className="px-3 py-1 rounded text-xs bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
                            >
                              비밀번호
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => handleDelete(account)}
                              className="px-3 py-1 rounded text-xs bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                            >
                              삭제
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 계정 목록 - 바이어 탭 */}
      {activeTab === "buyer" && (
        <div className="bg-white rounded-lg shadow overflow-hidden min-w-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    바이어 정보
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    로그인 방식
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    상태
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    가입일
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    마지막 로그인
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    액션
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                      {searchQuery ? "검색 결과가 없습니다." : "등록된 바이어가 없습니다."}
                    </td>
                  </tr>
                ) : (
                  filteredAccounts.map((account) => (
                    <tr key={account.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10 bg-green-100 rounded-full flex items-center justify-center">
                            {account.user_metadata?.avatar_url ? (
                              <img
                                src={account.user_metadata.avatar_url}
                                alt={account.email}
                                className="h-10 w-10 rounded-full"
                              />
                            ) : (
                              <span className="text-green-600 font-medium">
                                {account.email.charAt(0).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {account.user_metadata?.name || account.email}
                            </div>
                            <div className="text-sm text-gray-500">{account.email}</div>
                            {account.phone && (
                              <div className="text-xs text-gray-400">{account.phone}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          {account.is_social_login ? (
                            <>
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                                소셜 로그인
                              </span>
                              <div className="flex items-center gap-1 text-xs text-gray-500">
                                {account.auth_providers
                                  .filter((p) => p !== "email")
                                  .map((p) => getProviderName(p))
                                  .join(", ")}
                              </div>
                            </>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                              이메일 로그인
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              account.is_active
                                ? "bg-green-100 text-green-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {account.is_active ? "활성" : "비활성"}
                          </span>
                          {account.email_confirmed_at ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-blue-100 text-blue-800">
                              이메일 인증됨
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-800">
                              이메일 미인증
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {account.created_at
                          ? new Date(account.created_at).toLocaleDateString("ko-KR")
                          : "-"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {account.last_sign_in_at
                          ? new Date(account.last_sign_in_at).toLocaleDateString("ko-KR")
                          : "로그인 없음"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end gap-2">
                          {canUpdate && (
                            <button
                              onClick={() => handleToggleStatus(account)}
                              className={`px-3 py-1 rounded text-xs transition-colors ${
                                account.is_active
                                  ? "bg-orange-50 text-orange-600 hover:bg-orange-100"
                                  : "bg-green-50 text-green-600 hover:bg-green-100"
                              }`}
                            >
                              {account.is_active ? "비활성화" : "활성화"}
                            </button>
                          )}
                          {canUpdate && !account.is_social_login && (
                            <button
                              onClick={() => handleOpenModal(account, "password")}
                              className="px-3 py-1 rounded text-xs bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
                            >
                              비밀번호
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => handleDelete(account)}
                              className="px-3 py-1 rounded text-xs bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                            >
                              삭제
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 계정 목록 - 더미 탭 */}
      {activeTab === "dummy" && (
        <div className="bg-white rounded-lg shadow overflow-hidden min-w-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    더미 계정 정보
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    유형
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    상태
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    가입일
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    액션
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                      {searchQuery ? "검색 결과가 없습니다." : "등록된 더미 계정이 없습니다."}
                    </td>
                  </tr>
                ) : (
                  filteredAccounts.map((account) => (
                    <tr key={account.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10 bg-gray-200 rounded-full flex items-center justify-center">
                            <span className="text-gray-500 font-medium">
                              {account.email.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {account.user_metadata?.name || account.email}
                            </div>
                            <div className="text-sm text-gray-500">{account.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                            더미 계정
                          </span>
                          {account.seller_info && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              셀러 등록됨
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            account.is_active
                              ? "bg-green-100 text-green-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {account.is_active ? "활성" : "비활성"}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {account.created_at
                          ? new Date(account.created_at).toLocaleDateString("ko-KR")
                          : "-"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end gap-2">
                          {canUpdate && (
                            <button
                              onClick={() => handleToggleStatus(account)}
                              className={`px-3 py-1 rounded text-xs transition-colors ${
                                account.is_active
                                  ? "bg-orange-50 text-orange-600 hover:bg-orange-100"
                                  : "bg-green-50 text-green-600 hover:bg-green-100"
                              }`}
                            >
                              {account.is_active ? "비활성화" : "활성화"}
                            </button>
                          )}
                          {canUpdate && (
                            <button
                              onClick={() => handleOpenModal(account, "password")}
                              className="px-3 py-1 rounded text-xs bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
                            >
                              비밀번호
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => handleDelete(account)}
                              className="px-3 py-1 rounded text-xs bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                            >
                              삭제
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 비밀번호 재설정 모달 */}
      {showModal && modalAction === "password" && selectedAccount && (
        <PasswordResetModal
          account={selectedAccount}
          onClose={handleCloseModal}
          onSuccess={() => {
            handleCloseModal();
            showSuccess("비밀번호가 재설정되었습니다.");
          }}
        />
      )}
    </div>
  );
}

// 비밀번호 재설정 모달 컴포넌트
function PasswordResetModal({
  account,
  onClose,
  onSuccess,
}: {
  account: UserAccount;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      showError("비밀번호는 최소 8자 이상이어야 합니다.");
      return;
    }

    if (newPassword !== confirmPassword) {
      showError("비밀번호가 일치하지 않습니다.");
      return;
    }

    setLoading(true);
    try {
      const result = await resetUserPassword(account.id, newPassword);
      if (result.success) {
        onSuccess();
      } else {
        showError(`비밀번호 재설정 실패: ${result.error}`);
      }
    } catch (error: any) {
      showError(`오류 발생: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-md w-full p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-dark">비밀번호 재설정</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <div className="mb-4">
          <p className="text-sm text-gray-600 mb-2">
            <strong>{account.email}</strong> 계정의 비밀번호를 재설정합니다.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              새 비밀번호 <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              placeholder="최소 8자 이상"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              비밀번호 확인 <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={8}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              placeholder="비밀번호를 다시 입력하세요"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "처리 중..." : "재설정"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
