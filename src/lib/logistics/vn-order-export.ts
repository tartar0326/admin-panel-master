/**
 * 베트남 판매(구매자 국가 VN) 주문 엑셀용 수취인·상품 스냅샷 파싱
 */

export type VnLogisticsRow = {
  orderId: string;
  orderNumber: string;
  orderCreatedAt: string;
  marketTag: string;
  senderCompanyName: string;
  senderAddress: string;
  senderPhone: string;
  recipientName: string;
  phone: string;
  address: string;
  detailAddress: string;
  productName: string;
  optionsText: string;
  quantity: number;
  unitPrice: number;
  currency: string;
  lineTotal: number;
  buyerCountry: string;
};

function asRecord(v: unknown): Record<string, unknown> {
  if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
  return {};
}

function str(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  return "";
}

/** orders.address_snapshot / shipping_info 에서 수취인·주소 추출 (필드명 변형 대응) */
export function parseRecipientFromOrder(addressSnapshot: unknown, shippingInfo: unknown) {
  const snap = asRecord(addressSnapshot);
  const ship = asRecord(shippingInfo);
  const a = { ...ship, ...snap };

  const recipientName =
    str(a.recipient_name) ||
    str(a.recipientName) ||
    str(a.receiver_name) ||
    str(a.receiverName) ||
    str(a.name) ||
    str(a.full_name) ||
    str(a.fullName) ||
    str(a.display_name) ||
    str(a.displayName);

  const phone =
    str(a.phone) ||
    str(a.phone_number) ||
    str(a.phoneNumber) ||
    str(a.mobile) ||
    str(a.tel) ||
    str(a.contact);

  const address =
    str(a.address) ||
    str(a.street) ||
    str(a.line1) ||
    str(a.address_line1) ||
    str(a.addressLine1) ||
    str(a.base_address);

  const detailAddress =
    str(a.detailed_address) ||
    str(a.detailedAddress) ||
    str(a.detail_address) ||
    str(a.detailAddress) ||
    str(a.line2) ||
    str(a.address_line2) ||
    str(a.addressLine2) ||
    str(a.extra);

  const full =
    str(a.full_address) ||
    str(a.fullAddress) ||
    (address && detailAddress ? `${address} ${detailAddress}`.trim() : "");

  return {
    recipientName,
    phone,
    address: full || address || detailAddress,
    detailAddress: full ? "" : detailAddress,
  };
}

/** order_products.product_snapshot 에서 상품명 */
export function parseProductName(productSnapshot: unknown): string {
  const p = asRecord(productSnapshot);
  return (
    str(p.display_name) ||
    str(p.displayName) ||
    str(p.title) ||
    str(p.name) ||
    str(p.product_name) ||
    str(p.productName) ||
    ""
  );
}

/** order_products.option_snapshot 을 읽기 쉬운 문자열로 */
export function formatOptionSnapshot(optionSnapshot: unknown): string {
  if (optionSnapshot == null || optionSnapshot === "") return "";
  if (typeof optionSnapshot === "string") return optionSnapshot.trim();
  if (Array.isArray(optionSnapshot)) {
    return optionSnapshot
      .map((item) => {
        if (item && typeof item === "object") {
          const o = item as Record<string, unknown>;
          const label = str(o.label) || str(o.name) || str(o.key);
          const val = str(o.value) || str(o.option_value) || str(o.optionValue);
          if (label && val) return `${label}: ${val}`;
          return JSON.stringify(item);
        }
        return String(item);
      })
      .filter(Boolean)
      .join(" / ");
  }
  const o = asRecord(optionSnapshot);
  if (Object.keys(o).length === 0) return "";
  return Object.entries(o)
    .map(([k, v]) => `${k}: ${str(v)}`)
    .join(" / ");
}

function strOr(v: string | null | undefined): string {
  return v != null ? String(v).trim() : "";
}

export function buildVnLogisticsRows(
  raw: Array<{
    orderId: string;
    orderNumber: string | null;
    orderCreatedAt: string;
    addressSnapshot: unknown;
    shippingInfo: unknown;
    marketTag: string | null;
    senderCompanyName: string | null;
    senderAddress: string | null;
    senderDetailedAddress: string | null;
    senderPhone: string | null;
    senderEmail: string | null;
    quantity: number;
    unitPrice: number;
    currency: string;
    productSnapshot: unknown;
    optionSnapshot: unknown;
    buyerCountry: string;
  }>
): VnLogisticsRow[] {
  return raw.map((r) => {
    const { recipientName, phone, address, detailAddress } = parseRecipientFromOrder(
      r.addressSnapshot,
      r.shippingInfo
    );
    const productName = parseProductName(r.productSnapshot);
    const optionsText = formatOptionSnapshot(r.optionSnapshot);
    const lineTotal = r.quantity * r.unitPrice;
    const senderAddrFull = [strOr(r.senderAddress), strOr(r.senderDetailedAddress)].filter(Boolean).join(" ");
    return {
      orderId: r.orderId,
      orderNumber: r.orderNumber || r.orderId,
      orderCreatedAt: r.orderCreatedAt,
      marketTag: r.marketTag || "",
      senderCompanyName: strOr(r.senderCompanyName),
      senderAddress: senderAddrFull || strOr(r.senderAddress),
      senderPhone: strOr(r.senderPhone),
      recipientName,
      phone,
      address,
      detailAddress,
      productName,
      optionsText,
      quantity: r.quantity,
      unitPrice: r.unitPrice,
      currency: r.currency,
      lineTotal,
      buyerCountry: r.buyerCountry,
    };
  });
}

export const VN_LOGISTICS_EXCEL_HEADERS = [
  "주문번호",
  "주문일시",
  "마켓태그",
  "발송인 회사명",
  "발송인 주소",
  "발송인 연락처",
  "수취인 성함",
  "연락처",
  "주소",
  "상세주소",
  "상품명",
  "옵션",
  "수량",
  "단가",
  "통화",
  "라인금액(수량×단가)",
  "구매자국가",
] as const;

export function rowsToSheetObjects(rows: VnLogisticsRow[]) {
  return rows.map((r) => ({
    [VN_LOGISTICS_EXCEL_HEADERS[0]]: r.orderNumber,
    [VN_LOGISTICS_EXCEL_HEADERS[1]]: r.orderCreatedAt,
    [VN_LOGISTICS_EXCEL_HEADERS[2]]: r.marketTag,
    [VN_LOGISTICS_EXCEL_HEADERS[3]]: r.senderCompanyName,
    [VN_LOGISTICS_EXCEL_HEADERS[4]]: r.senderAddress,
    [VN_LOGISTICS_EXCEL_HEADERS[5]]: r.senderPhone,
    [VN_LOGISTICS_EXCEL_HEADERS[6]]: r.recipientName,
    [VN_LOGISTICS_EXCEL_HEADERS[7]]: r.phone,
    [VN_LOGISTICS_EXCEL_HEADERS[8]]: r.address,
    [VN_LOGISTICS_EXCEL_HEADERS[9]]: r.detailAddress,
    [VN_LOGISTICS_EXCEL_HEADERS[10]]: r.productName,
    [VN_LOGISTICS_EXCEL_HEADERS[11]]: r.optionsText,
    [VN_LOGISTICS_EXCEL_HEADERS[12]]: r.quantity,
    [VN_LOGISTICS_EXCEL_HEADERS[13]]: r.unitPrice,
    [VN_LOGISTICS_EXCEL_HEADERS[14]]: r.currency,
    [VN_LOGISTICS_EXCEL_HEADERS[15]]: r.lineTotal,
    [VN_LOGISTICS_EXCEL_HEADERS[16]]: r.buyerCountry,
  }));
}
