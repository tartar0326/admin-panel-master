"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import {
  markets,
  marketInquiryInfo,
  marketSettlements,
  marketBusinessInfo,
  marketBankAccounts,
  marketSellers,
  sellers,
  marketVerificationRequests,
  marketShippingInfo,
  marketAddress,
  products,
  orders,
  orderProducts,
} from "@drizzle/schemas";
import { eq, desc, sql, and, count } from "drizzle-orm";

/**
 * 승인 완료된 마켓 목록 조회
 */
export async function getApprovedMarkets() {
  await requirePermission("markets", "read");
  
  try {
    // JOIN을 사용하여 N+1 쿼리 문제 해결
    const marketsWithDetails = await db
      .select({
        // Markets 정보
        id: markets.id,
        tag: markets.tag,
        descriptions: markets.descriptions,
        country: markets.country,
        status: markets.status,
        isActive: markets.isActive,
        createdAt: markets.createdAt,
        updatedAt: markets.updatedAt,
        logo: markets.logo,
        banner: markets.banner,
        // Inquiry Info
        inquiryEmail: marketInquiryInfo.email,
        inquiryPhone: marketInquiryInfo.phone,
        inquirySnsIds: marketInquiryInfo.snsIds,
        inquiryUpdatedAt: marketInquiryInfo.updatedAt,
        // Settlement 정보
        settlementId: marketSettlements.marketId,
        payoutSchedule: marketSettlements.payoutSchedule,
        minimumPayoutAmount: marketSettlements.minimumPayoutAmount,
        accountNumber: marketSettlements.accountNumber,
        accountHolder: marketSettlements.accountHolder,
        // Business Info
        businessType: marketBusinessInfo.businessType,
        businessName: marketBusinessInfo.businessName,
        representativeName: marketBusinessInfo.representativeName,
        businessEmail: marketBusinessInfo.email,
        businessPhone: marketBusinessInfo.phone,
        address: marketBusinessInfo.address,
        detailedAddress: marketBusinessInfo.detailedAddress,
        taxCode: marketBusinessInfo.taxCode,
        taxType: marketBusinessInfo.taxType,
        ecommerceCode: marketBusinessInfo.ecommerceCode,
        businessUpdatedAt: marketBusinessInfo.updatedAt,
        // Bank Account 정보
        bankAccountId: marketBankAccounts.id,
        bankName: marketBankAccounts.bankName,
        bankAccountNumber: marketBankAccounts.accountNumber,
        accountHolderName: marketBankAccounts.accountHolderName,
        bankVerificationStatus: marketBankAccounts.verificationStatus,
        isPrimary: marketBankAccounts.isPrimary,
        bankIsActive: marketBankAccounts.isActive,
        // Application 정보
        applicationId: marketVerificationRequests.id,
        applicationStatus: marketVerificationRequests.status,
        applicationCreatedAt: marketVerificationRequests.createdAt,
      })
      .from(markets)
      .leftJoin(marketInquiryInfo, eq(markets.id, marketInquiryInfo.id))
      .leftJoin(marketSettlements, eq(markets.id, marketSettlements.marketId))
      .leftJoin(marketBusinessInfo, eq(markets.id, marketBusinessInfo.id))
      .leftJoin(marketBankAccounts, eq(markets.id, marketBankAccounts.marketId))
      .leftJoin(marketVerificationRequests, eq(markets.id, marketVerificationRequests.marketId))
      .where(eq(markets.status, "verified"))
      .orderBy(desc(markets.createdAt));

    // 데이터 그룹핑 및 구조화
    const marketMap = new Map();
    
    for (const row of marketsWithDetails) {
      const marketId = row.id;
      
      if (!marketMap.has(marketId)) {
        marketMap.set(marketId, {
          id: row.id,
          tag: row.tag,
          descriptions: row.descriptions,
          country: row.country,
          status: row.status,
          isActive: row.isActive,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          logo: row.logo,
          banner: row.banner,
          market_inquiry_info: row.inquiryEmail ? [{
            id: row.id,
            email: row.inquiryEmail,
            phone: row.inquiryPhone,
            snsIds: row.inquirySnsIds,
            updatedAt: row.inquiryUpdatedAt,
          }] : [],
          market_settlements: [],
          market_business_info: row.businessType ? [{
            id: row.id,
            businessType: row.businessType,
            businessName: row.businessName,
            representativeName: row.representativeName,
            email: row.businessEmail,
            phone: row.businessPhone,
            address: row.address,
            detailedAddress: row.detailedAddress,
            taxCode: row.taxCode,
            taxType: row.taxType,
            ecommerceCode: row.ecommerceCode,
            updatedAt: row.businessUpdatedAt,
          }] : [],
          market_bank_accounts: [],
          application_data: null,
        });
      }
      
      const market = marketMap.get(marketId);
      
      // Settlement 정보 추가 (중복 제거)
      if (row.settlementId && !market.market_settlements.some((s: any) => s.marketId === row.settlementId)) {
        market.market_settlements.push({
          marketId: row.settlementId,
          payout_schedule: row.payoutSchedule,
          minimum_payout_amount: row.minimumPayoutAmount,
          account_number: row.accountNumber,
          account_holder: row.accountHolder,
        });
      }
      
      // Bank Account 정보 추가 (중복 제거)
      if (row.bankAccountId && !market.market_bank_accounts.some((acc: any) => acc.id === row.bankAccountId)) {
        market.market_bank_accounts.push({
          id: row.bankAccountId,
          bankName: row.bankName,
          accountNumber: row.bankAccountNumber,
          accountHolderName: row.accountHolderName,
          verificationStatus: row.bankVerificationStatus,
          isPrimary: row.isPrimary,
          isActive: row.bankIsActive,
        });
      }
      
      // Application 정보 (가장 최근 것만)
      if (row.applicationId && (!market.application_data || 
          new Date(row.applicationCreatedAt!) > new Date(market.application_data.createdAt))) {
        market.application_data = {
          id: row.applicationId,
          status: row.applicationStatus,
          createdAt: row.applicationCreatedAt,
        };
      }
    }

    const result = Array.from(marketMap.values());
    
    // 감사 로그 추가
    console.log(`[AUDIT] 승인된 마켓 목록 조회 - 조회된 마켓 수: ${result.length}, 시각: ${new Date().toISOString()}`);
    
    return result;
  } catch (error) {
    // 에러 로깅 강화
    console.error(`[ERROR] 승인된 마켓 목록 조회 실패:`, {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    });
    
    if (error instanceof Error) {
      throw new Error(`승인된 마켓 목록 조회 실패: ${error.message}`);
    }
    throw new Error('승인된 마켓 목록 조회 실패: 알 수 없는 오류');
  }
}

/**
 * 특정 마켓 상세 정보 조회
 */
export async function getMarketById(marketId: string) {
  await requirePermission("markets", "read");
  try {
    console.log("🔍 DB 쿼리: 마켓 조회 시작 - ID:", marketId);

    const [market] = await db.select().from(markets).where(eq(markets.id, marketId)).limit(1);

    if (!market) {
      console.error("❌ 마켓을 찾을 수 없습니다");
      return null;
    }

    // 관련 정보 조회
    const [inquiryInfo] = await db
      .select({
        id: marketInquiryInfo.id,
        email: marketInquiryInfo.email,
        phone: marketInquiryInfo.phone,
        snsIds: marketInquiryInfo.snsIds,
        updatedAt: marketInquiryInfo.updatedAt,
      })
      .from(marketInquiryInfo)
      .where(eq(marketInquiryInfo.id, marketId))
      .limit(1);

    const [settlement] = await db
      .select()
      .from(marketSettlements)
      .where(eq(marketSettlements.marketId, marketId))
      .limit(1);

    const [businessInfo] = await db
      .select({
        id: marketBusinessInfo.id,
        businessType: marketBusinessInfo.businessType,
        businessName: marketBusinessInfo.businessName,
        representativeName: marketBusinessInfo.representativeName,
        email: marketBusinessInfo.email,
        phone: marketBusinessInfo.phone,
        address: marketBusinessInfo.address,
        detailedAddress: marketBusinessInfo.detailedAddress,
        taxCode: marketBusinessInfo.taxCode,
        taxType: marketBusinessInfo.taxType,
        ecommerceCode: marketBusinessInfo.ecommerceCode,
        updatedAt: marketBusinessInfo.updatedAt,
      })
      .from(marketBusinessInfo)
      .where(eq(marketBusinessInfo.id, marketId))
      .limit(1);

    const bankAccounts = await db
      .select()
      .from(marketBankAccounts)
      .where(eq(marketBankAccounts.marketId, marketId));

    // 출고지(market_address) 목록 조회
    const marketAddresses = await db
      .select({
        id: marketAddress.id,
        marketId: marketAddress.marketId,
        displayName: marketAddress.displayName,
        address: marketAddress.address,
        detailedAddress: marketAddress.detailedAddress,
        zipCode: marketAddress.zipCode,
        createdAt: marketAddress.createdAt,
      })
      .from(marketAddress)
      .where(eq(marketAddress.marketId, marketId));

    // 배송 정보 조회
    const [shippingInfo] = await db
      .select()
      .from(marketShippingInfo)
      .where(eq(marketShippingInfo.marketId, marketId))
      .limit(1);

    // market_sellers와 sellers 조인
    const marketSellersData = await db
      .select({
        id: marketSellers.id,
        marketId: marketSellers.marketId,
        sellerId: marketSellers.sellerId,
        assignedBy: marketSellers.assignedBy,
        createdAt: marketSellers.createdAt,
        sellers: sellers,
      })
      .from(marketSellers)
      .leftJoin(sellers, eq(marketSellers.sellerId, sellers.id))
      .where(eq(marketSellers.marketId, marketId));

    // 원본 신청서 조회 (business_phone 컬럼이 실제 DB에 없으므로 필요한 컬럼만 선택)
    const [applicationData] = await db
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
      .where(eq(marketVerificationRequests.marketId, marketId))
      .orderBy(desc(marketVerificationRequests.createdAt))
      .limit(1);

    // Date를 string으로 변환하는 헬퍼 함수
    const convertDates = (obj: any): any => {
      if (!obj) return obj;
      const result = { ...obj };
      if (result.created_at instanceof Date) {
        result.created_at = result.created_at.toISOString();
      }
      if (result.updated_at instanceof Date) {
        result.updated_at = result.updated_at.toISOString();
      }
      return result;
    };

    const result: any = {
      ...convertDates(market),
      market_inquiry_info: inquiryInfo ? [convertDates(inquiryInfo)] : [],
      market_settlements: settlement ? [convertDates(settlement)] : [],
      market_business_info: businessInfo ? [convertDates(businessInfo)] : [],
      market_bank_accounts: bankAccounts.map(convertDates),
      market_addresses: marketAddresses.map(convertDates),
      market_shipping_info: shippingInfo ? convertDates(shippingInfo) : null,
      market_sellers: marketSellersData.map((ms) => ({
        ...convertDates(ms),
        sellers: ms.sellers ? convertDates(ms.sellers) : null,
      })),
    };

    // market_names 조회 (언어별 마켓 이름)
    // market.id를 사용하고 BigInt로 변환하여 전달
    const actualMarketId = BigInt(market.id);
    console.log(
      "🔍 market_names 조회 - marketId:",
      marketId,
      "actualMarketId:",
      actualMarketId.toString()
    );

    const marketNamesResult = await db.execute(sql`
      SELECT id, market_id, name, language, created_at, updated_at
      FROM market_names
      WHERE market_id = ${actualMarketId}
    `);
    const marketNamesRows = Array.isArray(marketNamesResult)
      ? marketNamesResult
      : (marketNamesResult as { rows?: unknown[] }).rows ?? [];
    console.log("📊 market_names 조회 결과:", marketNamesRows);

    const marketNames = marketNamesRows as Array<{
      id: string;
      market_id: string;
      name: string;
      language: string;
      created_at: string;
      updated_at: string;
    }>;
    result.market_names = marketNames;

    // 신청서 데이터가 있으면 추가
    if (applicationData) {
      result.application_files = applicationData.files;
      result.application_data = convertDates(applicationData);
      console.log("✅ 신청서 파일 데이터:", {
        has_files: !!applicationData.files,
        files_type: typeof applicationData.files,
        files_value: applicationData.files,
      });
    } else {
      console.warn("⚠️ 신청서 데이터를 찾을 수 없습니다. market_id:", marketId);
    }

    console.log("✅ DB 쿼리 성공:", {
      id: result?.id,
      tag: result?.tag,
      business_info: result?.market_business_info,
      business_info_length: result?.market_business_info?.length,
      inquiry_info: result?.market_inquiry_info,
      inquiry_info_length: result?.market_inquiry_info?.length,
      settlement_info: result?.market_settlements,
      settlement_info_length: result?.market_settlements?.length,
      bank_accounts_count: result?.market_bank_accounts?.length || 0,
      sellers_count: result?.market_sellers?.length || 0,
      has_application_files: !!result.application_files,
    });

    return result;
  } catch (error) {
    console.error("마켓 상세 조회 실패:", error);
    return null;
  }
}

/**
 * 마켓의 상품 목록 조회
 */
export async function getMarketProducts(marketId: string) {
  try {
    const data = await db
      .select({
        id: products.id,
        displayName: products.displayName,
        thumbnailImage: products.thumbnailImage,
        displayPrice: products.displayPrice,
        discount: products.discount,
        discountIsPercentage: products.discountIsPercentage,
        currency: products.currency,
        isActive: products.isActive,
        isPublished: products.isPublished,
        isDeleted: products.isDeleted,
        productCode: products.productCode,
        country: products.country,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .where(eq(products.marketId, marketId))
      .orderBy(desc(products.createdAt));

    return data;
  } catch (error) {
    console.error("마켓 상품 목록 조회 오류:", error);
    return [];
  }
}

/**
 * 마켓의 주문 목록 조회
 */
export async function getMarketOrders(marketId: string) {
  try {
    const data = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        totalAmount: orders.totalAmount,
        refundedAmount: orders.refundedAmount,
        currency: orders.currency,
        notes: orders.notes,
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
      })
      .from(orders)
      .where(eq(orders.marketId, marketId))
      .orderBy(desc(orders.createdAt));

    return data;
  } catch (error) {
    console.error("마켓 주문 목록 조회 오류:", error);
    return [];
  }
}

/**
 * 마켓의 주문 통계
 */
export async function getMarketOrderStats(marketId: string) {
  try {
    const allOrders = await db
      .select({
        status: orders.status,
        totalAmount: orders.totalAmount,
        currency: orders.currency,
      })
      .from(orders)
      .where(eq(orders.marketId, marketId));

    const total = allOrders.length;
    const pending = allOrders.filter((o) => o.status === "pending").length;
    const confirmed = allOrders.filter((o) => o.status === "confirmed").length;
    const ended = allOrders.filter((o) => o.status === "ended").length;

    // 통화별 매출 합계
    const totalRevenue: Record<string, number> = {};
    for (const order of allOrders) {
      const cur = order.currency || "KRW";
      totalRevenue[cur] = (totalRevenue[cur] || 0) + (order.totalAmount || 0);
    }

    return {
      total,
      pending,
      confirmed,
      ended,
      totalRevenue,
    };
  } catch (error) {
    console.error("마켓 주문 통계 조회 오류:", error);
    return { total: 0, pending: 0, confirmed: 0, ended: 0, totalRevenue: {} };
  }
}

/**
 * 전체 주문 목록 조회 (마켓 정보 포함)
 */
export async function getAllOrders() {
  try {
    const data = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        totalAmount: orders.totalAmount,
        refundedAmount: orders.refundedAmount,
        currency: orders.currency,
        notes: orders.notes,
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
        marketId: orders.marketId,
        marketTag: markets.tag,
        marketCountry: markets.country,
      })
      .from(orders)
      .leftJoin(markets, eq(orders.marketId, markets.id))
      .orderBy(desc(orders.createdAt));

    return data;
  } catch (error) {
    console.error("전체 주문 목록 조회 오류:", error);
    return [];
  }
}

/**
 * 전체 주문 통계
 */
export async function getAllOrdersStats() {
  try {
    const allOrders = await db
      .select({
        status: orders.status,
        totalAmount: orders.totalAmount,
        currency: orders.currency,
      })
      .from(orders);

    const total = allOrders.length;
    const pending = allOrders.filter((o) => o.status === "pending").length;
    const confirmed = allOrders.filter((o) => o.status === "confirmed").length;
    const ended = allOrders.filter((o) => o.status === "ended").length;

    const totalRevenue: Record<string, number> = {};
    for (const order of allOrders) {
      const cur = order.currency || "KRW";
      totalRevenue[cur] = (totalRevenue[cur] || 0) + (order.totalAmount || 0);
    }

    return {
      total,
      pending,
      confirmed,
      ended,
      totalRevenue,
    };
  } catch (error) {
    console.error("전체 주문 통계 조회 오류:", error);
    return { total: 0, pending: 0, confirmed: 0, ended: 0, totalRevenue: {} };
  }
}
