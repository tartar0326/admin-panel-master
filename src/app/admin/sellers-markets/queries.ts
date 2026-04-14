"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { marketVerificationRequests, sellers, markets, marketSellers } from "@drizzle/schemas";
import { desc, eq, isNull, and, notInArray, sql, or } from "drizzle-orm";
import type { MarketVerificationRequest } from "@/types/admin.types";

/**
 * 할당되지 않은 신청서 목록 조회 (market_id가 null인 신청서)
 */
export async function getUnassignedApplications(): Promise<MarketVerificationRequest[]> {
  await requirePermission("sellers_markets", "read");
  try {
    // business_phone 컬럼이 실제 DB에 없으므로 필요한 컬럼만 선택
    const data = await db
      .select({
        id: marketVerificationRequests.id,
        status: marketVerificationRequests.status,
        requestedBy: marketVerificationRequests.requestedBy,
        country: marketVerificationRequests.country,
        sellerRealname: marketVerificationRequests.sellerRealname,
        sellerEmail: marketVerificationRequests.sellerEmail,
        sellerPhone: marketVerificationRequests.sellerPhone,
        businessType: marketVerificationRequests.businessType,
        businessName: marketVerificationRequests.businessName,
        businessRepresentativeName: marketVerificationRequests.businessRepresentativeName,
        businessTaxCode: marketVerificationRequests.businessTaxCode,
        businessTaxType: marketVerificationRequests.businessTaxType,
        businessEcommerceCode: marketVerificationRequests.businessEcommerceCode,
        businessAddress: marketVerificationRequests.businessAddress,
        businessEmail: marketVerificationRequests.businessEmail,
        marketName: marketVerificationRequests.marketName,
        marketTag: marketVerificationRequests.marketTag,
        marketStyles: marketVerificationRequests.marketStyles,
        marketTargetAge: marketVerificationRequests.marketTargetAge,
        marketInquiryEmail: marketVerificationRequests.marketInquiryEmail,
        marketInquiryPhone: marketVerificationRequests.marketInquiryPhone,
        sns: marketVerificationRequests.sns,
        settlementBank: marketVerificationRequests.settlementBank,
        settlementBankAccountHolder: marketVerificationRequests.settlementBankAccountHolder,
        settlementBankAccountNumber: marketVerificationRequests.settlementBankAccountNumber,
        shippingCompanyId: marketVerificationRequests.shippingCompanyId,
        shippingFee: marketVerificationRequests.shippingFee,
        shippingReturnFee: marketVerificationRequests.shippingReturnFee,
        files: marketVerificationRequests.files,
        marketId: marketVerificationRequests.marketId,
        reviewedBy: marketVerificationRequests.reviewedBy,
        rejectReason: marketVerificationRequests.rejectReason,
        createdAt: marketVerificationRequests.createdAt,
        updatedAt: marketVerificationRequests.updatedAt,
      })
      .from(marketVerificationRequests)
      .where(isNull(marketVerificationRequests.marketId))
      .orderBy(desc(marketVerificationRequests.createdAt));

    const toNum = (v: number | null | undefined): number | undefined => {
      if (v == null) return undefined;
      return v;
    };
    return data.map((item) => ({
      ...item,
      businessPhone: item.sellerPhone || "", // businessPhone이 없으므로 sellerPhone 사용
      settlementBank: item.settlementBank != null ? String(item.settlementBank) : "",
      shippingCompanyId:
        item.shippingCompanyId != null ? String(item.shippingCompanyId) : undefined,
      shippingFee: toNum(item.shippingFee),
      shippingReturnFee: toNum(item.shippingReturnFee),
      createdAt: String(item.createdAt),
      updatedAt: String(item.updatedAt),
      requestedBy: item.requestedBy,
    })) as MarketVerificationRequest[];
  } catch (error) {
    console.error("할당되지 않은 신청서 조회 오류:", error);
    return [];
  }
}

/**
 * 모든 셀러 목록 조회
 */
export async function getAllSellers() {
  await requirePermission("sellers_markets", "read");
  try {
    const data = await db.select().from(sellers).orderBy(desc(sellers.createdAt));

    return data.map((seller) => ({
      ...seller,
      createdAt: String(seller.createdAt),
      updatedAt: String(seller.updatedAt),
    }));
  } catch (error) {
    console.error("셀러 목록 조회 오류:", error);
    return [];
  }
}

/**
 * 특정 마켓에 할당된 셀러 목록 조회
 */
export async function getSellersByMarketId(marketId: string) {
  await requirePermission("sellers_markets", "read");
  try {
    const data = await db
      .select({
        id: marketSellers.id,
        marketId: marketSellers.marketId,
        sellerId: marketSellers.sellerId,
        assignedBy: marketSellers.assignedBy,
        createdAt: marketSellers.createdAt,
        seller: sellers,
      })
      .from(marketSellers)
      .leftJoin(sellers, eq(marketSellers.sellerId, sellers.id))
      .where(eq(marketSellers.marketId, marketId));

    return data.map((item) => ({
      ...item,
      createdAt: String(item.createdAt),
      seller: item.seller
        ? {
            ...item.seller,
            createdAt: String(item.seller.createdAt),
            updatedAt: String(item.seller.updatedAt),
          }
        : null,
    }));
  } catch (error) {
    console.error("마켓별 셀러 조회 오류:", error);
    return [];
  }
}

/**
 * 특정 셀러가 할당된 마켓 목록 조회
 */
export async function getMarketsBySellerId(sellerId: string) {
  await requirePermission("sellers_markets", "read");
  try {
    const data = await db
      .select({
        id: marketSellers.id,
        marketId: marketSellers.marketId,
        sellerId: marketSellers.sellerId,
        assignedBy: marketSellers.assignedBy,
        createdAt: marketSellers.createdAt,
        market: markets,
      })
      .from(marketSellers)
      .leftJoin(markets, eq(marketSellers.marketId, markets.id))
      .where(eq(marketSellers.sellerId, sellerId));

    return data.map((item) => ({
      ...item,
      createdAt: String(item.createdAt),
      market: item.market
        ? {
            ...item.market,
            createdAt: String(item.market.createdAt),
            updatedAt: String(item.market.updatedAt),
          }
        : null,
    }));
  } catch (error) {
    console.error("셀러별 마켓 조회 오류:", error);
    return [];
  }
}

/**
 * 모든 마켓 목록 조회
 */
export async function getAllMarkets() {
  await requirePermission("sellers_markets", "read");
  try {
    const data = await db.select().from(markets).orderBy(desc(markets.createdAt));

    return data.map((market) => ({
      ...market,
      createdAt: String(market.createdAt),
      updatedAt: String(market.updatedAt),
    }));
  } catch (error) {
    console.error("마켓 목록 조회 오류:", error);
    return [];
  }
}

/**
 * 마켓에 할당되지 않은 셀러 목록 조회 (회원가입만 한 셀러)
 */
export async function getUnassignedSellers() {
  await requirePermission("sellers_markets", "read");
  try {
    // market_sellers에 연결된 모든 seller_id 조회
    const assignedSellerIds = await db
      .select({ seller_id: marketSellers.sellerId })
      .from(marketSellers);

    const assignedIds = assignedSellerIds
      .map((item) => item.seller_id)
      .filter((id): id is string => Boolean(id));

    // 할당되지 않은 셀러 조회
    const allSellers = await db.select().from(sellers).orderBy(desc(sellers.createdAt));

    // 할당되지 않은 셀러만 필터링
    const data =
      assignedIds.length > 0
        ? allSellers.filter((seller) => !assignedIds.includes(seller.id))
        : allSellers;

    return data.map((seller) => ({
      ...seller,
      createdAt: String(seller.createdAt),
      updatedAt: String(seller.updatedAt),
    }));
  } catch (error) {
    console.error("할당되지 않은 셀러 조회 오류:", error);
    return [];
  }
}

/**
 * 셀러가 할당되지 않은 마켓 목록 조회
 */
export async function getUnassignedMarkets() {
  await requirePermission("sellers_markets", "read");
  try {
    // market_sellers에 연결된 모든 market_id 조회
    const assignedMarketIds = await db
      .select({ market_id: marketSellers.marketId })
      .from(marketSellers);

    const assignedIds = assignedMarketIds
      .map((item) => item.market_id)
      .filter((id): id is string => Boolean(id));

    // 모든 마켓 조회
    const allMarkets = await db.select().from(markets).orderBy(desc(markets.createdAt));

    // 할당되지 않은 마켓만 필터링
    const data =
      assignedIds.length > 0
        ? allMarkets.filter((market) => !assignedIds.includes(market.id))
        : allMarkets;

    return data.map((market) => ({
      ...market,
      createdAt: String(market.createdAt),
      updatedAt: String(market.updatedAt),
    }));
  } catch (error) {
    console.error("할당되지 않은 마켓 조회 오류:", error);
    return [];
  }
}

/**
 * 셀러가 할당되지 않은 신청서 목록 조회 (requested_by가 null이거나 다른 셀러로 변경 가능한 신청서)
 */
export async function getApplicationsWithoutSeller(): Promise<MarketVerificationRequest[]> {
  await requirePermission("sellers_markets", "read");
  try {
    // business_phone 컬럼이 실제 DB에 없으므로 필요한 컬럼만 선택
    const data = await db
      .select({
        id: marketVerificationRequests.id,
        status: marketVerificationRequests.status,
        requestedBy: marketVerificationRequests.requestedBy,
        country: marketVerificationRequests.country,
        sellerRealname: marketVerificationRequests.sellerRealname,
        sellerEmail: marketVerificationRequests.sellerEmail,
        sellerPhone: marketVerificationRequests.sellerPhone,
        businessType: marketVerificationRequests.businessType,
        businessName: marketVerificationRequests.businessName,
        businessRepresentativeName: marketVerificationRequests.businessRepresentativeName,
        businessTaxCode: marketVerificationRequests.businessTaxCode,
        businessTaxType: marketVerificationRequests.businessTaxType,
        businessEcommerceCode: marketVerificationRequests.businessEcommerceCode,
        businessAddress: marketVerificationRequests.businessAddress,
        businessEmail: marketVerificationRequests.businessEmail,
        marketName: marketVerificationRequests.marketName,
        marketTag: marketVerificationRequests.marketTag,
        marketStyles: marketVerificationRequests.marketStyles,
        marketTargetAge: marketVerificationRequests.marketTargetAge,
        marketInquiryEmail: marketVerificationRequests.marketInquiryEmail,
        marketInquiryPhone: marketVerificationRequests.marketInquiryPhone,
        sns: marketVerificationRequests.sns,
        settlementBank: marketVerificationRequests.settlementBank,
        settlementBankAccountHolder: marketVerificationRequests.settlementBankAccountHolder,
        settlementBankAccountNumber: marketVerificationRequests.settlementBankAccountNumber,
        shippingCompanyId: marketVerificationRequests.shippingCompanyId,
        shippingFee: marketVerificationRequests.shippingFee,
        shippingReturnFee: marketVerificationRequests.shippingReturnFee,
        files: marketVerificationRequests.files,
        marketId: marketVerificationRequests.marketId,
        reviewedBy: marketVerificationRequests.reviewedBy,
        rejectReason: marketVerificationRequests.rejectReason,
        createdAt: marketVerificationRequests.createdAt,
        updatedAt: marketVerificationRequests.updatedAt,
      })
      .from(marketVerificationRequests)
      .orderBy(desc(marketVerificationRequests.createdAt));

    const toNum = (v: number | null | undefined): number | undefined => {
      if (v == null) return undefined;
      return v;
    };
    return data.map((item) => ({
      ...item,
      businessPhone: item.sellerPhone || "", // businessPhone이 없으므로 sellerPhone 사용
      settlementBank: item.settlementBank != null ? String(item.settlementBank) : "",
      shippingCompanyId:
        item.shippingCompanyId != null ? String(item.shippingCompanyId) : undefined,
      shippingFee: toNum(item.shippingFee),
      shippingReturnFee: toNum(item.shippingReturnFee),
      createdAt: String(item.createdAt),
      updatedAt: String(item.updatedAt),
    })) as MarketVerificationRequest[];
  } catch (error) {
    console.error("셀러 미할당 신청서 조회 오류:", error);
    return [];
  }
}

/**
 * 입점신청서가 없는 마켓 조회
 * (market_verification_requests에 해당 market_id가 없는 마켓)
 */
export async function getMarketsWithoutApplication() {
  await requirePermission("sellers_markets", "read");
  try {
    // 입점신청서가 있는 마켓 ID 목록
    const marketsWithApp = await db
      .select({ marketId: marketVerificationRequests.marketId })
      .from(marketVerificationRequests)
      .where(sql`${marketVerificationRequests.marketId} IS NOT NULL`);

    const marketIdsWithApp = marketsWithApp
      .map((m) => m.marketId)
      .filter((id): id is string => id !== null);

    // 입점신청서가 없는 마켓 조회
    let query = db
      .select({
        id: markets.id,
        tag: markets.tag,
        country: markets.country,
        status: markets.status,
        isActive: markets.isActive,
        createdAt: markets.createdAt,
      })
      .from(markets);

    if (marketIdsWithApp.length > 0) {
      query = query.where(notInArray(markets.id, marketIdsWithApp)) as typeof query;
    }

    const data = await query.orderBy(desc(markets.createdAt));

    return data.map((m) => ({
      ...m,
      createdAt: String(m.createdAt),
    }));
  } catch (error) {
    console.error("입점신청서 없는 마켓 조회 오류:", error);
    return [];
  }
}
