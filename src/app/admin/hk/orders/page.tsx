"use client";

import { useEffect, useState } from "react";

interface OrderRow {
  id: string;
  orderNumber: string | null;
  status: string;
  totalAmount: number;
  refundedAmount: number;
  currency: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  marketId: string;
  marketTag: string | null;
  marketCountry: string | null;
}

interface OrderStats {
  total: number;
  pending: number;
  confirmed: number;
  ended: number;
  totalRevenue: Record<string, number>;
}

export default function HongKongOrdersPage() {
  const [ordersData, setOrdersData] = useState<OrderRow[]>([]);
  const [orderStats, setOrderStats] = useState<OrderStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [orderFilter, setOrderFilter] = useState<string>("all");

  useEffect(() => {
    async function fetchOrders() {
      setLoading(true);
      try {
        const res = await fetch("/api/orders");
        const data = await res.json();
        if (data.orders) setOrdersData(data.orders);
        if (data.stats) setOrderStats(data.stats);
      } catch (e) {
        console.error("訂單載入錯誤:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchOrders();
  }, []);

  const filteredOrders =
    orderFilter === "all"
      ? ordersData
      : ordersData.filter((o) => o.status === orderFilter);

  const statusLabel: Record<string, string> = {
    pending: "待處理",
    confirmed: "已確認",
    ended: "已完成",
  };

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-gray-200 bg-amber-50/50 px-4 py-3 text-amber-900">
        <p className="font-medium">香港法人 TEENZ GLOBAL LIMITED</p>
      </div>
      <div>
        <h1 className="text-2xl font-bold text-dark mb-2">訂單管理畫面</h1>
        <p className="text-gray-600">管理平台訂單，可查詢、篩選及檢視訂單狀態。</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <>
          {orderStats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
                <p className="text-sm text-gray-500">總訂單</p>
                <p className="text-2xl font-bold text-dark">{orderStats.total}</p>
              </div>
              <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
                <p className="text-sm text-gray-500">待處理</p>
                <p className="text-2xl font-bold text-yellow-600">{orderStats.pending}</p>
              </div>
              <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
                <p className="text-sm text-gray-500">已確認</p>
                <p className="text-2xl font-bold text-blue-600">{orderStats.confirmed}</p>
              </div>
              <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
                <p className="text-sm text-gray-500">已完成</p>
                <p className="text-2xl font-bold text-green-600">{orderStats.ended}</p>
              </div>
            </div>
          )}

          {orderStats?.totalRevenue && Object.keys(orderStats.totalRevenue).length > 0 && (
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg shadow-md p-6 border border-green-100">
              <h3 className="text-lg font-bold text-dark mb-3">總銷售額</h3>
              <div className="flex flex-wrap gap-6">
                {Object.entries(orderStats.totalRevenue).map(([currency, amount]) => (
                  <div key={currency}>
                    <p className="text-sm text-gray-500">{currency}</p>
                    <p className="text-2xl font-bold text-green-700">
                      {(amount as number).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-lg shadow-md p-4 border border-gray-100">
            <select
              value={orderFilter}
              onChange={(e) => setOrderFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-dark focus:border-dark"
            >
              <option value="all">全部狀態</option>
              <option value="pending">待處理</option>
              <option value="confirmed">已確認</option>
              <option value="ended">已完成</option>
            </select>
          </div>

          <div className="bg-white rounded-lg shadow-md overflow-hidden border border-gray-100">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left py-3 px-4 font-semibold text-dark text-sm">訂單編號</th>
                    <th className="text-left py-3 px-4 font-semibold text-dark text-sm">賣場</th>
                    <th className="text-left py-3 px-4 font-semibold text-dark text-sm">狀態</th>
                    <th className="text-left py-3 px-4 font-semibold text-dark text-sm">訂單金額</th>
                    <th className="text-left py-3 px-4 font-semibold text-dark text-sm">退款金額</th>
                    <th className="text-left py-3 px-4 font-semibold text-dark text-sm">備註</th>
                    <th className="text-left py-3 px-4 font-semibold text-dark text-sm">訂單日期</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-gray-500">
                        暫無訂單。
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((order) => (
                      <tr key={order.id} className="border-t border-gray-200 hover:bg-gray-50 transition-colors">
                        <td className="py-3 px-4 font-medium text-dark text-sm">
                          {order.orderNumber || order.id}
                        </td>
                        <td className="py-3 px-4 text-sm text-gray-600">
                          {order.marketTag || "-"} {order.marketCountry ? `(${order.marketCountry})` : ""}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-1 text-xs rounded-full font-medium ${
                              order.status === "pending"
                                ? "bg-yellow-100 text-yellow-700"
                                : order.status === "confirmed"
                                  ? "bg-blue-100 text-blue-700"
                                  : order.status === "ended"
                                    ? "bg-green-100 text-green-700"
                                    : "bg-gray-100 text-gray-700"
                            }`}
                          >
                            {statusLabel[order.status] ?? order.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-sm font-medium text-dark">
                          {order.totalAmount?.toLocaleString()} {order.currency}
                        </td>
                        <td className="py-3 px-4 text-sm">
                          {order.refundedAmount > 0 ? (
                            <span className="text-red-600 font-medium">
                              {order.refundedAmount?.toLocaleString()} {order.currency}
                            </span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-sm text-gray-600">{order.notes || "-"}</td>
                        <td className="py-3 px-4 text-sm text-gray-600">
                          {new Date(order.createdAt).toLocaleDateString("zh-HK")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="border-t border-gray-200 px-6 py-3 text-sm text-gray-600">
              共 <span className="font-semibold">{ordersData.length}</span> 筆訂單
            </div>
          </div>
        </>
      )}
    </div>
  );
}
