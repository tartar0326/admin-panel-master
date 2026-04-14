"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSellerAccounts } from "@/app/admin/accounts/queries";
import type { UserAccount } from "@/app/admin/accounts/queries";

export default function HongKongSellersPage() {
  const [sellers, setSellers] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    async function fetchSellers() {
      setLoading(true);
      try {
        const data = await getSellerAccounts();
        setSellers(data);
      } catch (e) {
        console.error("賣家列表載入錯誤:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchSellers();
  }, []);

  const filtered = searchQuery.trim()
    ? sellers.filter(
        (s) =>
          s.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.seller_info?.realName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.user_metadata?.name?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : sellers;

  const statusLabel: Record<string, string> = {
    active: "活躍",
    inactive: "非活躍",
    rejected: "已拒絕",
  };
  const verificationLabel: Record<string, string> = {
    verified: "已認證",
    pending: "待審核",
    unverified: "未認證",
    rejected: "已拒絕",
  };

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-gray-200 bg-amber-50/50 px-4 py-3 text-amber-900">
        <p className="font-medium">香港法人 TEENZ GLOBAL LIMITED</p>
      </div>
      <div>
        <h1 className="text-2xl font-bold text-dark mb-2">賣家管理畫面</h1>
        <p className="text-gray-600">管理平台賣家帳戶，可查詢賣家狀態與所屬賣場。</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-lg shadow p-4">
              <div className="text-sm text-gray-500">全部賣家</div>
              <div className="text-2xl font-bold text-blue-600 mt-1">{sellers.length}</div>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <div className="text-sm text-gray-500">已連接賣場</div>
              <div className="text-2xl font-bold text-green-600 mt-1">
                {sellers.filter((s) => s.seller_info?.markets?.length).length}
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <div className="text-sm text-gray-500">活躍帳戶</div>
              <div className="text-2xl font-bold text-gray-900 mt-1">
                {sellers.filter((s) => s.is_active).length}
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <div className="text-sm text-gray-500">已認證</div>
              <div className="text-2xl font-bold text-green-600 mt-1">
                {sellers.filter((s) => s.seller_info?.verificationStatus === "verified").length}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-4">
            <input
              type="text"
              placeholder="以電郵、姓名搜尋…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>

          <div className="bg-white rounded-lg shadow overflow-hidden border border-gray-100">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      賣家資訊
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      國家 / 狀態
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      連接賣場
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      操作
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                        暫無賣家資料。
                      </td>
                    </tr>
                  ) : (
                    filtered.map((seller) => (
                      <tr key={seller.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-medium text-dark">
                            {seller.seller_info?.realName || seller.user_metadata?.name || "-"}
                          </div>
                          <div className="text-sm text-gray-500">{seller.email}</div>
                          {seller.seller_info?.phoneNumber && (
                            <div className="text-sm text-gray-500">{seller.seller_info.phoneNumber}</div>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-sm text-gray-600">
                            {seller.seller_info?.country === "KR" ? "🇰🇷 韓國" : seller.seller_info?.country === "VN" ? "🇻🇳 越南" : seller.seller_info?.country || "-"}
                          </span>
                          <div className="mt-1">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                                seller.seller_info?.status === "active"
                                  ? "bg-green-100 text-green-800"
                                  : seller.seller_info?.status === "rejected"
                                    ? "bg-red-100 text-red-800"
                                    : "bg-gray-100 text-gray-800"
                              }`}
                            >
                              {seller.seller_info?.status ? statusLabel[seller.seller_info.status] ?? seller.seller_info.status : "-"}
                            </span>
                            <span
                              className={`ml-1 inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                                seller.seller_info?.verificationStatus === "verified"
                                  ? "bg-blue-100 text-blue-800"
                                  : seller.seller_info?.verificationStatus === "pending"
                                    ? "bg-yellow-100 text-yellow-800"
                                    : "bg-gray-100 text-gray-800"
                              }`}
                            >
                              {seller.seller_info?.verificationStatus
                                ? verificationLabel[seller.seller_info.verificationStatus] ?? seller.seller_info.verificationStatus
                                : "-"}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          {seller.seller_info?.markets?.length ? (
                            <div className="flex flex-wrap gap-1">
                              {seller.seller_info.markets.slice(0, 3).map((m) => (
                                <span
                                  key={m.id}
                                  className="inline-flex px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-700"
                                >
                                  {m.tag} ({m.country})
                                </span>
                              ))}
                              {seller.seller_info.markets.length > 3 && (
                                <span className="text-xs text-gray-500">
                                  +{seller.seller_info.markets.length - 3}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-sm text-gray-400">未連接</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <Link
                            href="/admin/accounts"
                            className="text-primary-600 hover:underline text-sm font-medium"
                          >
                            查看帳戶 →
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="border-t border-gray-200 px-6 py-3 text-sm text-gray-600">
              共 <span className="font-semibold">{filtered.length}</span> 位賣家
            </div>
          </div>
        </>
      )}
    </div>
  );
}
