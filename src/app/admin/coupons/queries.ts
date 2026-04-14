"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { coupons, couponDownloadCodes, couponAnalytics, couponsDownloads } from "@drizzle/schemas";
import { desc, eq, isNull, isNotNull, and, or, ilike, sql } from "drizzle-orm";

export type CouponType = "teenz" | "market";
export type CountryFilter = "all" | "KR" | "VN";

/**
 * 쿠폰 목록 조회
 * @param type - 쿠폰 유형 (teenz: 틴즈 쿠폰, market: 마켓 쿠폰)
 * @param country - 국가 필터 (all: 전체, KR: 한국, VN: 베트남)
 */
export async function getCoupons(type: CouponType = "teenz", country: CountryFilter = "all") {
  await requirePermission("coupons", "read");
  try {
    const conditions = [];

    // 쿠폰 유형 조건
    if (type === "teenz") {
      conditions.push(isNull(coupons.issuedByMarketId));
    } else {
      conditions.push(isNotNull(coupons.issuedByMarketId));
    }

    // 국가 필터 조건
    if (country !== "all") {
      // target_country가 해당 국가이거나 null(전체 대상)인 경우
      conditions.push(or(eq(coupons.targetCountry, country), isNull(coupons.targetCountry)));
    }

    const data = await db
      .select()
      .from(coupons)
      .where(conditions.length > 1 ? and(...conditions) : conditions[0])
      .orderBy(desc(coupons.createdAt));

    return data.map((coupon) => ({
      ...coupon,
      discount_value: Number(coupon.discountValue),
      max_discount_amount: coupon.maxDiscountAmount ? Number(coupon.maxDiscountAmount) : null,
      min_purchase_amount: coupon.minPurchaseAmount ? Number(coupon.minPurchaseAmount) : 0,
      start_date: coupon.startDate || null,
      end_date: coupon.endDate || null,
      created_at: coupon.createdAt || null,
      updated_at: coupon.updatedAt || null,
    }));
  } catch (error) {
    console.error("쿠폰 목록 조회 오류:", error);
    return [];
  }
}

/**
 * 쿠폰 상세 조회
 */
export async function getCouponById(couponId: string) {
  await requirePermission("coupons", "read");
  try {
    const [coupon] = await db.select().from(coupons).where(eq(coupons.id, couponId)).limit(1);

    if (!coupon) return null;

    return {
      ...coupon,
      discount_value: Number(coupon.discountValue),
      max_discount_amount: coupon.maxDiscountAmount ? Number(coupon.maxDiscountAmount) : null,
      min_purchase_amount: coupon.minPurchaseAmount ? Number(coupon.minPurchaseAmount) : 0,
      start_date: coupon.startDate || null,
      end_date: coupon.endDate || null,
      created_at: coupon.createdAt || null,
      updated_at: coupon.updatedAt || null,
    };
  } catch (error) {
    console.error("쿠폰 상세 조회 오류:", error);
    return null;
  }
}

/**
 * 쿠폰 검색
 */
export async function searchCoupons(query: string, type?: CouponType, country?: CountryFilter) {
  await requirePermission("coupons", "read");
  try {
    const conditions = [];

    // 검색 조건
    const searchCondition = or(
      ilike(coupons.code, `%${query}%`),
      ilike(coupons.name, `%${query}%`)
    );
    if (searchCondition) conditions.push(searchCondition);

    // 쿠폰 유형 조건
    if (type === "teenz") {
      conditions.push(isNull(coupons.issuedByMarketId));
    } else if (type === "market") {
      conditions.push(isNotNull(coupons.issuedByMarketId));
    }

    // 국가 필터 조건
    if (country && country !== "all") {
      conditions.push(or(eq(coupons.targetCountry, country), isNull(coupons.targetCountry)));
    }

    const data = await db
      .select()
      .from(coupons)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(coupons.createdAt))
      .limit(50);

    return data.map((coupon) => ({
      ...coupon,
      discount_value: Number(coupon.discountValue),
      max_discount_amount: coupon.maxDiscountAmount ? Number(coupon.maxDiscountAmount) : null,
      min_purchase_amount: coupon.minPurchaseAmount ? Number(coupon.minPurchaseAmount) : 0,
      start_date: coupon.startDate || null,
      end_date: coupon.endDate || null,
      created_at: coupon.createdAt || null,
      updated_at: coupon.updatedAt || null,
    }));
  } catch (error) {
    console.error("쿠폰 검색 오류:", error);
    return [];
  }
}

/**
 * 쿠폰 다운로드 코드 목록 조회
 */
export async function getCouponDownloadCodes(couponId?: string) {
  await requirePermission("coupons", "read");
  try {
    const condition = couponId ? eq(couponDownloadCodes.couponId, couponId) : undefined;

    const data = await db
      .select()
      .from(couponDownloadCodes)
      .where(condition)
      .orderBy(desc(couponDownloadCodes.createdAt));

    return data.map((code) => ({
      ...code,
      start_date: code.startDate || null,
      end_date: code.endDate || null,
      created_at: code.createdAt || null,
      updated_at: code.updatedAt || null,
    }));
  } catch (error) {
    console.error("다운로드 코드 조회 오류:", error);
    return [];
  }
}

/**
 * 쿠폰 분석 데이터 조회
 */
export async function getCouponAnalytics(couponId?: string) {
  await requirePermission("coupons", "read");
  try {
    const condition = couponId ? eq(couponAnalytics.couponId, couponId) : undefined;

    const data = await db
      .select()
      .from(couponAnalytics)
      .where(condition)
      .orderBy(desc(couponAnalytics.timestamp))
      .limit(100);

    return data.map((item) => ({
      ...item,
      timestamp: item.timestamp || null,
    }));
  } catch (error) {
    console.error("쿠폰 분석 조회 오류:", error);
    return [];
  }
}

/**
 * 쿠폰별 분석 통계 조회
 */
export async function getCouponStats(couponId: string) {
  await requirePermission("coupons", "read");
  try {
    const data = await db
      .select({
        event: couponAnalytics.event,
        count: sql<number>`count(*)`,
      })
      .from(couponAnalytics)
      .where(eq(couponAnalytics.couponId, couponId))
      .groupBy(couponAnalytics.event);

    return data.reduce(
      (acc, item) => {
        acc[item.event] = Number(item.count);
        return acc;
      },
      {} as Record<string, number>
    );
  } catch (error) {
    console.error("쿠폰 통계 조회 오류:", error);
    return {};
  }
}

/**
 * 쿠폰 발급 기록 조회
 */
export async function getCouponDownloads(couponId: string) {
  await requirePermission("coupons", "read");
  try {
    const data = await db
      .select()
      .from(couponsDownloads)
      .where(eq(couponsDownloads.couponId, couponId))
      .orderBy(desc(couponsDownloads.downloadedAt))
      .limit(100);

    return data.map((item) => ({
      ...item,
      downloadedAt: item.downloadedAt || null,
      usedAt: item.usedAt || null,
      startDate: item.startDate || null,
      endDate: item.endDate || null,
    }));
  } catch (error) {
    console.error("쿠폰 발급 기록 조회 오류:", error);
    return [];
  }
}

/**
 * 쿠폰 발급 통계 조회
 */
export async function getCouponDownloadStats(couponId: string) {
  await requirePermission("coupons", "read");
  try {
    // 전체 발급 수
    const [totalResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(couponsDownloads)
      .where(eq(couponsDownloads.couponId, couponId));

    // 사용된 수
    const [usedResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(couponsDownloads)
      .where(and(eq(couponsDownloads.couponId, couponId), isNotNull(couponsDownloads.usedAt)));

    // 만료된 수 (end_date가 현재보다 과거이고 used_at이 null인 경우)
    const [expiredResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(couponsDownloads)
      .where(
        and(
          eq(couponsDownloads.couponId, couponId),
          isNull(couponsDownloads.usedAt),
          sql`${couponsDownloads.endDate} < now()`
        )
      );

    return {
      total: Number(totalResult?.count || 0),
      used: Number(usedResult?.count || 0),
      expired: Number(expiredResult?.count || 0),
      unused:
        Number(totalResult?.count || 0) -
        Number(usedResult?.count || 0) -
        Number(expiredResult?.count || 0),
    };
  } catch (error) {
    console.error("쿠폰 발급 통계 조회 오류:", error);
    return { total: 0, used: 0, expired: 0, unused: 0 };
  }
}
