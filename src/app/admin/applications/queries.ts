"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { marketVerificationRequests, sellers, markets } from "@drizzle/schemas";
import { desc, eq, sql, and } from "drizzle-orm";
import type { MarketVerificationRequest } from "@/types/admin.types";
import { supabaseAdmin } from "@/lib/supabaseClient";

/**
 * 모든 입점 신청 목록 가져오기
 */
export async function getAllApplications(): Promise<MarketVerificationRequest[]> {
  await requirePermission("applications", "read");
  try {
    // business_phone 컬럼이 실제 DB에 없으므로 필요한 컬럼만 명시적으로 선택
    const data = await db
      .select({
        id: marketVerificationRequests.id,
        status: marketVerificationRequests.status,
        requested_by: marketVerificationRequests.requestedBy,
        country: marketVerificationRequests.country,
        seller_realname: marketVerificationRequests.sellerRealname,
        seller_email: marketVerificationRequests.sellerEmail,
        seller_phone: marketVerificationRequests.sellerPhone,
        business_type: marketVerificationRequests.businessType,
        business_name: marketVerificationRequests.businessName,
        business_representative_name: marketVerificationRequests.businessRepresentativeName,
        business_tax_code: marketVerificationRequests.businessTaxCode,
        business_tax_type: marketVerificationRequests.businessTaxType,
        business_ecommerce_code: marketVerificationRequests.businessEcommerceCode,
        business_address: marketVerificationRequests.businessAddress,
        business_email: marketVerificationRequests.businessEmail,
        market_name: marketVerificationRequests.marketName,
        market_tag: marketVerificationRequests.marketTag,
        market_styles: marketVerificationRequests.marketStyles,
        market_target_age: marketVerificationRequests.marketTargetAge,
        market_inquiry_email: marketVerificationRequests.marketInquiryEmail,
        market_inquiry_phone: marketVerificationRequests.marketInquiryPhone,
        sns: marketVerificationRequests.sns,
        settlement_bank: marketVerificationRequests.settlementBank,
        settlement_bank_account_holder: marketVerificationRequests.settlementBankAccountHolder,
        settlement_bank_account_number: marketVerificationRequests.settlementBankAccountNumber,
        shipping_company_id: marketVerificationRequests.shippingCompanyId,
        shipping_fee: marketVerificationRequests.shippingFee,
        shipping_return_fee: marketVerificationRequests.shippingReturnFee,
        files: marketVerificationRequests.files,
        market_id: marketVerificationRequests.marketId,
        reviewed_by: marketVerificationRequests.reviewedBy,
        reject_reason: marketVerificationRequests.rejectReason,
        created_at: marketVerificationRequests.createdAt,
        updated_at: marketVerificationRequests.updatedAt,
      })
      .from(marketVerificationRequests)
      .orderBy(desc(marketVerificationRequests.createdAt));

    // Date를 string으로 변환, business_phone 매핑, 스키마 타입 → 앱 타입 변환
    const toNum = (v: number | null | undefined): number | undefined => {
      if (v == null) return undefined;
      return v;
    };
    return data.map((item) => ({
      id: item.id,
      status: item.status as "pending" | "approved" | "rejected",
      requestedBy: item.requested_by,
      country: item.country,
      sellerRealname: item.seller_realname || "",
      sellerEmail: item.seller_email || "",
      sellerPhone: item.seller_phone || "",
      businessType: (item.business_type as "individual" | "corporate") || "individual",
      businessName: item.business_name || "",
      businessRepresentativeName: item.business_representative_name || "",
      businessTaxCode: item.business_tax_code || "",
      businessTaxType: item.business_tax_type || "",
      businessEcommerceCode: item.business_ecommerce_code || "",
      businessAddress: item.business_address || "",
      businessEmail: item.business_email || "",
      businessPhone: item.seller_phone || "",
      marketName: item.market_name || "",
      marketTag: item.market_tag || "",
      marketStyles: item.market_styles || [],
      marketTargetAge: item.market_target_age || [],
      marketInquiryEmail: item.market_inquiry_email || "",
      marketInquiryPhone: item.market_inquiry_phone || "",
      sns: item.sns || {},
      settlementBank: item.settlement_bank != null ? String(item.settlement_bank) : "",
      settlementBankAccountHolder: item.settlement_bank_account_holder || "",
      settlementBankAccountNumber: item.settlement_bank_account_number || "",
      shippingCompanyId: item.shipping_company_id != null ? String(item.shipping_company_id) : undefined,
      shippingFee: toNum(item.shipping_fee),
      shippingReturnFee: toNum(item.shipping_return_fee),
      files: item.files,
      rejectReason: item.reject_reason || undefined,
      reviewedBy: item.reviewed_by || undefined,
      marketId: item.market_id || undefined,
      createdAt: String(item.created_at),
      updatedAt: String(item.updated_at),
    })) as MarketVerificationRequest[];
  } catch (error) {
    console.error("신청 목록 조회 오류:", error);
    throw error;
  }
}

/**
 * 특정 입점 신청 상세 정보 가져오기
 */
export async function getApplicationById(id: string): Promise<MarketVerificationRequest | null> {
  await requirePermission("applications", "read");
  try {
    // business_phone 컬럼이 실제 DB에 없으므로 필요한 컬럼만 명시적으로 선택
    const [data] = await db
      .select({
        id: marketVerificationRequests.id,
        status: marketVerificationRequests.status,
        requested_by: marketVerificationRequests.requestedBy,
        country: marketVerificationRequests.country,
        seller_realname: marketVerificationRequests.sellerRealname,
        seller_email: marketVerificationRequests.sellerEmail,
        seller_phone: marketVerificationRequests.sellerPhone,
        business_type: marketVerificationRequests.businessType,
        business_name: marketVerificationRequests.businessName,
        business_representative_name: marketVerificationRequests.businessRepresentativeName,
        business_tax_code: marketVerificationRequests.businessTaxCode,
        business_tax_type: marketVerificationRequests.businessTaxType,
        business_ecommerce_code: marketVerificationRequests.businessEcommerceCode,
        business_address: marketVerificationRequests.businessAddress,
        business_email: marketVerificationRequests.businessEmail,
        market_name: marketVerificationRequests.marketName,
        market_tag: marketVerificationRequests.marketTag,
        market_styles: marketVerificationRequests.marketStyles,
        market_target_age: marketVerificationRequests.marketTargetAge,
        market_inquiry_email: marketVerificationRequests.marketInquiryEmail,
        market_inquiry_phone: marketVerificationRequests.marketInquiryPhone,
        sns: marketVerificationRequests.sns,
        settlement_bank: marketVerificationRequests.settlementBank,
        settlement_bank_account_holder: marketVerificationRequests.settlementBankAccountHolder,
        settlement_bank_account_number: marketVerificationRequests.settlementBankAccountNumber,
        shipping_company_id: marketVerificationRequests.shippingCompanyId,
        shipping_fee: marketVerificationRequests.shippingFee,
        shipping_return_fee: marketVerificationRequests.shippingReturnFee,
        files: marketVerificationRequests.files,
        market_id: marketVerificationRequests.marketId,
        reviewed_by: marketVerificationRequests.reviewedBy,
        reject_reason: marketVerificationRequests.rejectReason,
        created_at: marketVerificationRequests.createdAt,
        updated_at: marketVerificationRequests.updatedAt,
      })
      .from(marketVerificationRequests)
      .where(eq(marketVerificationRequests.id, id))
      .limit(1);

    if (!data) return null;

    // Date를 string으로 변환, business_phone 매핑, 스키마 타입 → 앱 타입 변환
    const toNum = (v: number | null | undefined): number | undefined => {
      if (v == null) return undefined;
      return v;
    };
    return {
      id: data.id,
      status: data.status as "pending" | "approved" | "rejected",
      requestedBy: data.requested_by,
      country: data.country,
      sellerRealname: data.seller_realname || "",
      sellerEmail: data.seller_email || "",
      sellerPhone: data.seller_phone || "",
      businessType: (data.business_type as "individual" | "corporate") || "individual",
      businessName: data.business_name || "",
      businessRepresentativeName: data.business_representative_name || "",
      businessTaxCode: data.business_tax_code || "",
      businessTaxType: data.business_tax_type || "",
      businessEcommerceCode: data.business_ecommerce_code || "",
      businessAddress: data.business_address || "",
      businessEmail: data.business_email || "",
      businessPhone: data.seller_phone || "",
      marketName: data.market_name || "",
      marketTag: data.market_tag || "",
      marketStyles: data.market_styles || [],
      marketTargetAge: data.market_target_age || [],
      marketInquiryEmail: data.market_inquiry_email || "",
      marketInquiryPhone: data.market_inquiry_phone || "",
      sns: data.sns || {},
      settlementBank: data.settlement_bank != null ? String(data.settlement_bank) : "",
      settlementBankAccountHolder: data.settlement_bank_account_holder || "",
      settlementBankAccountNumber: data.settlement_bank_account_number || "",
      shippingCompanyId: data.shipping_company_id != null ? String(data.shipping_company_id) : undefined,
      shippingFee: toNum(data.shipping_fee),
      shippingReturnFee: toNum(data.shipping_return_fee),
      files: data.files,
      rejectReason: data.reject_reason || undefined,
      reviewedBy: data.reviewed_by || undefined,
      marketId: data.market_id || undefined,
      createdAt: String(data.created_at),
      updatedAt: String(data.updated_at),
    } as MarketVerificationRequest;
  } catch (error) {
    console.error("신청서 조회 오류:", error);
    return null;
  }
}

/**
 * 대시보드 통계 데이터 가져오기
 */
export async function getDashboardStats() {
  await requirePermission("dashboard", "read");
  try {
    // 1. 전체 통계 가져오기
    const allApplications = await db
      .select({
        id: marketVerificationRequests.id,
        status: marketVerificationRequests.status,
        created_at: marketVerificationRequests.createdAt,
        updated_at: marketVerificationRequests.updatedAt,
      })
      .from(marketVerificationRequests);

    // 2. 상태별 카운트
    const total = allApplications.length;
    const pending = allApplications.filter((app) => app.status === "pending").length;
    const approved = allApplications.filter((app) => app.status === "approved").length;
    const rejected = allApplications.filter((app) => app.status === "rejected").length;

    // 3. 오늘 신청 카운트
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayApplications = allApplications.filter((app) => {
      const createdAt = new Date(app.created_at);
      return createdAt >= today;
    }).length;

    // 4. 평균 처리 시간 계산 (승인/반려된 건들)
    const processedApplications = allApplications.filter(
      (app) => app.status !== "pending" && app.updated_at
    );
    let avgProcessingDays = 0;
    if (processedApplications.length > 0) {
      const totalDays = processedApplications.reduce((sum, app) => {
        const created = new Date(app.created_at);
        const updated = new Date(app.updated_at);
        const diffDays = (updated.getTime() - created.getTime()) / (1000 * 60 * 60 * 24);
        return sum + diffDays;
      }, 0);
      avgProcessingDays = Number((totalDays / processedApplications.length).toFixed(1));
    }

    return {
      pending,
      todayApplications,
      avgProcessingDays,
      approved,
      rejected,
      total,
    };
  } catch (error) {
    console.error("대시보드 통계 조회 오류:", error);
    throw error;
  }
}

/**
 * 최근 신청 목록 가져오기
 */
export async function getRecentApplications(limit: number = 5) {
  await requirePermission("applications", "read");
  try {
    const data = await db
      .select({
        id: marketVerificationRequests.id,
        seller_realname: marketVerificationRequests.sellerRealname,
        seller_email: marketVerificationRequests.sellerEmail,
        country: marketVerificationRequests.country,
        created_at: marketVerificationRequests.createdAt,
        status: marketVerificationRequests.status,
      })
      .from(marketVerificationRequests)
      .orderBy(desc(marketVerificationRequests.createdAt))
      .limit(limit);

    // Date를 string으로 변환하고 null 처리
    return data.map((item) => ({
      id: item.id,
      seller_realname: item.seller_realname || "",
      seller_email: item.seller_email || "",
      country: item.country,
      created_at: String(item.created_at),
      status: item.status as "pending" | "approved" | "rejected",
    }));
  } catch (error) {
    console.error("최근 신청 조회 오류:", error);
    throw error;
  }
}

/**
 * 대시보드용 종합 통계 가져오기
 */
export async function getComprehensiveStats() {
  await requirePermission("dashboard", "read");
  try {
    // 1. 셀러 통계
    const allSellers = await db.select().from(sellers);
    const totalSellers = allSellers.length;
    const activeSellers = allSellers.filter((s) => s.status === "active").length;
    const pendingSellers = allSellers.filter(
      (s) => s.verificationStatus === "pending" || s.verificationStatus === "unverified"
    ).length;
    const verifiedSellers = allSellers.filter((s) => s.verificationStatus === "verified").length;
    const krSellers = allSellers.filter((s) => s.country === "KR").length;
    const vnSellers = allSellers.filter((s) => s.country === "VN").length;

    // 2. 마켓 통계
    const allMarkets = await db.select().from(markets);
    const totalMarkets = allMarkets.length;
    const activeMarkets = allMarkets.filter((m) => m.isActive).length;
    const verifiedMarkets = allMarkets.filter((m) => m.status === "verified").length;
    const pendingMarkets = allMarkets.filter((m) => m.status === "pending_verification").length;
    const krMarkets = allMarkets.filter((m) => m.country === "KR").length;
    const vnMarkets = allMarkets.filter((m) => m.country === "VN").length;

    // 3. 바이어 통계 (Supabase Auth에서 가져오기)
    let totalBuyers = 0;
    let krBuyers = 0;
    let vnBuyers = 0;
    let activeBuyers = 0;

    try {
      // 셀러 이메일 목록
      const sellerEmails = new Set(allSellers.map((s) => s.email.toLowerCase()));

      // Supabase Auth에서 모든 사용자 가져오기 (페이지네이션)
      const allAuthUsers: any[] = [];
      let page = 1;
      const perPage = 1000;

      while (true) {
        const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
        if (error || !data?.users || data.users.length === 0) break;
        allAuthUsers.push(...data.users);
        if (data.users.length < perPage) break;
        page++;
      }

      // 바이어 필터링 (셀러가 아닌 사용자, @dummy.com 제외)
      const buyers = allAuthUsers.filter((user) => {
        const email = (user.email || "").toLowerCase();
        return !sellerEmails.has(email) && !email.endsWith("@dummy.com");
      });

      totalBuyers = buyers.length;
      activeBuyers = buyers.filter(
        (b) => !b.banned_until && (b.email_confirmed_at || b.phone_confirmed_at)
      ).length;

      // 국가별 바이어 (user_metadata.country 또는 app_metadata에서)
      buyers.forEach((user) => {
        const country = user.user_metadata?.country || user.app_metadata?.country;
        if (country === "KR") krBuyers++;
        else if (country === "VN") vnBuyers++;
      });
    } catch (authError) {
      console.error("바이어 통계 조회 오류:", authError);
    }

    return {
      sellers: {
        total: totalSellers,
        active: activeSellers,
        pending: pendingSellers,
        verified: verifiedSellers,
        kr: krSellers,
        vn: vnSellers,
      },
      markets: {
        total: totalMarkets,
        active: activeMarkets,
        verified: verifiedMarkets,
        pending: pendingMarkets,
        kr: krMarkets,
        vn: vnMarkets,
      },
      buyers: {
        total: totalBuyers,
        active: activeBuyers,
        kr: krBuyers,
        vn: vnBuyers,
      },
    };
  } catch (error) {
    console.error("종합 통계 조회 오류:", error);
    return {
      sellers: { total: 0, active: 0, pending: 0, verified: 0, kr: 0, vn: 0 },
      markets: { total: 0, active: 0, verified: 0, pending: 0, kr: 0, vn: 0 },
      buyers: { total: 0, active: 0, kr: 0, vn: 0 },
    };
  }
}
