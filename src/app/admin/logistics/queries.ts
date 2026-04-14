import { db } from "@/lib/db";
import { orders, orderProducts, markets, marketBusinessInfo } from "@drizzle/schemas";
import { and, eq, gte, lte, asc } from "drizzle-orm";
import { buildVnLogisticsRows, VnLogisticsRow } from "@/lib/logistics/vn-order-export";
import { requirePermission } from "@/lib/auth";

/** YYYY-MM-DD 를 한국시(KST) 당일 00:00~23:59:59.999 로 해석해 ISO 구간 반환 */
function kstDayBoundsIso(dateStr: string): { start: string; end: string } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const start = new Date(`${dateStr}T00:00:00+09:00`);
  const end = new Date(`${dateStr}T23:59:59.999+09:00`);
  if (Number.isNaN(start.getTime())) return null;
  return { start: start.toISOString(), end: end.toISOString() };
}

/**
 * 베트남 판매 건: order_products.buyer_country = VN, 주문일이 지정일(KST) 범위
 */
export async function getVnSalesLogisticsForDate(dateStr: string): Promise<VnLogisticsRow[]> {
  await requirePermission("international_logistics", "read");
  const bounds = kstDayBoundsIso(dateStr);
  if (!bounds) return [];

  const rows = await db
    .select({
      orderId: orders.id,
      orderNumber: orders.orderNumber,
      orderCreatedAt: orders.createdAt,
      addressSnapshot: orders.addressSnapshot,
      shippingInfo: orders.shippingInfo,
      marketTag: markets.tag,
      senderCompanyName: marketBusinessInfo.businessName,
      senderAddress: marketBusinessInfo.address,
      senderDetailedAddress: marketBusinessInfo.detailedAddress,
      senderPhone: marketBusinessInfo.phone,
      senderEmail: marketBusinessInfo.email,
      quantity: orderProducts.quantity,
      unitPrice: orderProducts.price,
      currency: orderProducts.currency,
      productSnapshot: orderProducts.productSnapshot,
      optionSnapshot: orderProducts.optionSnapshot,
      buyerCountry: orderProducts.buyerCountry,
    })
    .from(orderProducts)
    .innerJoin(orders, eq(orderProducts.orderId, orders.id))
    .leftJoin(markets, eq(orders.marketId, markets.id))
    .leftJoin(marketBusinessInfo, eq(markets.id, marketBusinessInfo.id))
    .where(
      and(
        eq(orderProducts.buyerCountry, "VN"),
        gte(orders.createdAt, bounds.start),
        lte(orders.createdAt, bounds.end)
      )
    )
    .orderBy(asc(orders.createdAt), asc(orderProducts.id));

  return buildVnLogisticsRows(
    rows.map((r) => ({
      orderId: String(r.orderId),
      orderNumber: r.orderNumber,
      orderCreatedAt: String(r.orderCreatedAt),
      addressSnapshot: r.addressSnapshot,
      shippingInfo: r.shippingInfo,
      marketTag: r.marketTag,
      senderCompanyName: r.senderCompanyName,
      senderAddress: r.senderAddress,
      senderDetailedAddress: r.senderDetailedAddress,
      senderPhone: r.senderPhone,
      senderEmail: r.senderEmail,
      quantity: r.quantity,
      unitPrice: Number(r.unitPrice),
      currency: r.currency,
      productSnapshot: r.productSnapshot,
      optionSnapshot: r.optionSnapshot,
      buyerCountry: r.buyerCountry,
    }))
  );
}
