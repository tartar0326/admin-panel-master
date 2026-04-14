"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { coupons, couponDownloadCodes } from "@drizzle/schemas";
import { Currency, Country } from "@drizzle/dto/common";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { generateSnowflakeId } from "@/lib/snowflake";

export type CreateCouponData = {
  code?: string; // 자동 생성됨
  name: string;
  description?: string;
  discount_type: string;
  discount_value: number;
  currency?: string;
  issued_by: string;
  issued_by_market_id?: string | null;
  issue_type?: string;
  max_discount_amount?: number | null;
  min_purchase_amount?: number;
  start_date: string;
  end_date: string;
  total_quantity?: number | null;
  unlimited?: boolean;
  expire_due?: number;
  target_country?: string | null;
  target_market_id?: number | null;
  target_product_ids?: number[] | null;
  target_category_ids?: number[] | null;
  downloadable_only_with_dl_code?: boolean;
};

/**
 * 랜덤 코드 생성 유틸리티
 */
function generateRandomCode(length: number = 8): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * 쿠폰 생성
 *
 * ## 쿠폰 등록 로직 설명
 *
 * ### 1. 무제한 쿠폰 (unlimited: true)
 * - `coupons` 테이블에 쿠폰 정보 1개만 등록
 * - 사용자가 쿠폰을 다운로드할 때마다 `coupons_downloads` 테이블에 기록
 * - 수량 제한 없이 누구나 다운로드 가능
 *
 * ### 2. 수량 제한 쿠폰 (total_quantity: N)
 * - `coupons` 테이블에 쿠폰 정보 1개 등록
 * - `coupon_download_codes` 테이블에 N개의 고유 코드 자동 생성
 * - 각 코드는 1회만 사용 가능 (선착순 방식)
 * - 사용자가 코드를 입력하면 해당 코드가 사용 처리됨
 *
 * ### 테이블 관계
 * ```
 * coupons (쿠폰 정보)
 *    ├── coupon_download_codes (수량 제한 시 개별 코드들)
 *    │      └── is_used: 코드 사용 여부
 *    └── coupons_downloads (다운로드/사용 기록)
 *           └── 누가, 언제 다운로드/사용했는지 기록
 * ```
 */
export async function createCoupon(data: CreateCouponData) {
  await requirePermission("coupons", "create");
  try {
    // 쿠폰 코드 자동 생성 (8자리 랜덤 영문+숫자)
    const autoCode = data.code || generateRandomCode(8);

    // 1단계: coupons 테이블에 쿠폰 정보 등록
    const [newCoupon] = await db
      .insert(coupons)
      .values({
        id: sql`generate_snowflake(now())`,
        code: autoCode,
        name: data.name,
        description: data.description || null,
        discountType: data.discount_type,
        discountValue: Number(data.discount_value),
        currency: (data.currency || "KRW") as Currency,
        issuedBy: data.issued_by,
        issuedByMarketId: data.issued_by_market_id || null,
        issueType: data.issue_type || null,
        maxDiscountAmount: data.max_discount_amount ? Number(data.max_discount_amount) : null,
        minPurchaseAmount: Number(data.min_purchase_amount || 0),
        startDate: data.start_date,
        endDate: data.end_date,
        totalQuantity: data.total_quantity || null,
        unlimited: data.unlimited || false,
        expireDue: data.expire_due || 30,
        targetCountry: (data.target_country as Country) || null,
        targetMarketId: data.target_market_id ? String(data.target_market_id) : null,
        targetProductIds: data.target_product_ids?.map(String) || null,
        targetCategoryIds: data.target_category_ids?.map(String) || null,
        downloadableOnlyWithDlCode: data.downloadable_only_with_dl_code || false,
      })
      .returning();

    // 2단계: 수량 제한 쿠폰인 경우, coupon_download_codes에 개별 코드 생성
    if (!data.unlimited && data.total_quantity && data.total_quantity > 0) {
      const couponId = String(newCoupon.id);
      const startDate = data.start_date;
      const endDate = data.end_date;

      // 고유 코드 생성을 위한 Set (중복 방지)
      const generatedCodes = new Set<string>();
      const insertPromises = [];

      for (let i = 0; i < data.total_quantity; i++) {
        // 고유한 코드 생성 (중복 시 재생성)
        let uniqueCode: string;
        do {
          uniqueCode = generateRandomCode(10); // 10자리 코드
        } while (generatedCodes.has(uniqueCode));
        generatedCodes.add(uniqueCode);

        insertPromises.push(
          db.insert(couponDownloadCodes).values({
            id: generateSnowflakeId(),
            couponId,
            code: uniqueCode,
            name: `${data.name} #${i + 1}`,
            description: null,
            startDate: startDate,
            endDate: endDate,
            isActive: true,
          })
        );
      }

      // 병렬로 코드 생성 (성능 최적화)
      await Promise.all(insertPromises);
    }

    revalidatePath("/admin/coupons");

    const message = data.unlimited
      ? "무제한 쿠폰이 생성되었습니다."
      : `쿠폰이 생성되었습니다. (${data.total_quantity}개 코드 발급)`;

    return { success: true, message, data: newCoupon };
  } catch (error: any) {
    console.error("쿠폰 생성 오류:", error);
    return { success: false, message: error.message || "쿠폰 생성에 실패했습니다." };
  }
}

/**
 * 쿠폰 수정
 */
export async function updateCoupon(couponId: string, data: Partial<CreateCouponData>) {
  await requirePermission("coupons", "update");
  try {
    const updateData: Record<string, any> = {
      updatedAt: new Date(),
    };

    if (data.code !== undefined) updateData.code = data.code;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.discount_type !== undefined) updateData.discountType = data.discount_type;
    if (data.discount_value !== undefined)
      updateData.discountValue = data.discount_value.toString();
    if (data.currency !== undefined) updateData.currency = data.currency;
    if (data.issue_type !== undefined) updateData.issueType = data.issue_type;
    if (data.max_discount_amount !== undefined)
      updateData.maxDiscountAmount = data.max_discount_amount?.toString() || null;
    if (data.min_purchase_amount !== undefined)
      updateData.minPurchaseAmount = data.min_purchase_amount.toString();
    if (data.start_date !== undefined) updateData.startDate = new Date(data.start_date);
    if (data.end_date !== undefined) updateData.endDate = new Date(data.end_date);
    if (data.total_quantity !== undefined) updateData.totalQuantity = data.total_quantity;
    if (data.unlimited !== undefined) updateData.unlimited = data.unlimited;
    if (data.expire_due !== undefined) updateData.expireDue = data.expire_due;
    if (data.target_country !== undefined) updateData.targetCountry = data.target_country;
    if (data.target_market_id !== undefined) updateData.targetMarketId = data.target_market_id;
    if (data.target_product_ids !== undefined)
      updateData.targetProductIds = data.target_product_ids;
    if (data.target_category_ids !== undefined)
      updateData.targetCategoryIds = data.target_category_ids;
    if (data.downloadable_only_with_dl_code !== undefined)
      updateData.downloadableOnlyWithDlCode = data.downloadable_only_with_dl_code;

    await db.update(coupons).set(updateData).where(eq(coupons.id, couponId));

    revalidatePath("/admin/coupons");
    return { success: true, message: "쿠폰이 수정되었습니다." };
  } catch (error: any) {
    console.error("쿠폰 수정 오류:", error);
    return { success: false, message: error.message || "쿠폰 수정에 실패했습니다." };
  }
}

/**
 * 쿠폰 활성화/비활성화 토글
 */
export async function toggleCouponStatus(couponId: string, isActive: boolean) {
  await requirePermission("coupons", "update");
  try {
    await db
      .update(coupons)
      .set({
        isActive,
      })
      .where(eq(coupons.id, couponId));

    revalidatePath("/admin/coupons");
    return {
      success: true,
      message: isActive ? "쿠폰이 활성화되었습니다." : "쿠폰이 비활성화되었습니다.",
    };
  } catch (error: any) {
    console.error("쿠폰 상태 변경 오류:", error);
    return { success: false, message: error.message || "상태 변경에 실패했습니다." };
  }
}

/**
 * 쿠폰 삭제
 */
export async function deleteCoupon(couponId: string) {
  await requirePermission("coupons", "delete");
  try {
    await db.delete(coupons).where(eq(coupons.id, couponId));

    revalidatePath("/admin/coupons");
    return { success: true, message: "쿠폰이 삭제되었습니다." };
  } catch (error: any) {
    console.error("쿠폰 삭제 오류:", error);
    return { success: false, message: error.message || "쿠폰 삭제에 실패했습니다." };
  }
}

// ===== 다운로드 코드 관련 액션 =====

export type CreateDownloadCodeData = {
  coupon_id: string;
  code: string;
  name?: string;
  description?: string;
  start_date: string;
  end_date: string;
};

/**
 * 다운로드 코드 생성
 */
export async function createDownloadCode(data: CreateDownloadCodeData) {
  await requirePermission("coupons", "create");
  try {
    const [newCode] = await db
      .insert(couponDownloadCodes)
      .values({
        id: generateSnowflakeId(),
        couponId: String(data.coupon_id),
        code: data.code,
        name: data.name || null,
        description: data.description || null,
        startDate: data.start_date,
        endDate: data.end_date,
        isActive: true,
      })
      .returning();

    revalidatePath("/admin/coupons");
    return { success: true, message: "다운로드 코드가 생성되었습니다.", data: newCode };
  } catch (error: any) {
    console.error("다운로드 코드 생성 오류:", error);
    return { success: false, message: error.message || "다운로드 코드 생성에 실패했습니다." };
  }
}

/**
 * 다운로드 코드 대량 생성
 */
export async function createBulkDownloadCodes(
  couponId: string,
  prefix: string,
  count: number,
  startDate: string,
  endDate: string
) {
  await requirePermission("coupons", "create");
  try {
    // 대량 생성 시 개별 insert로 snowflake ID 생성
    const insertPromises = [];
    for (let i = 0; i < count; i++) {
      const randomStr = Math.random().toString(36).substring(2, 8).toUpperCase();
      insertPromises.push(
        db.insert(couponDownloadCodes).values({
          id: generateSnowflakeId(),
          couponId: String(couponId),
          code: `${prefix}${randomStr}`,
          name: null,
          description: null,
          startDate: startDate,
          endDate: endDate,
          isActive: true,
        })
      );
    }

    await Promise.all(insertPromises);

    revalidatePath("/admin/coupons");
    return { success: true, message: `${count}개의 다운로드 코드가 생성되었습니다.` };
  } catch (error: any) {
    console.error("다운로드 코드 대량 생성 오류:", error);
    return { success: false, message: error.message || "다운로드 코드 생성에 실패했습니다." };
  }
}

/**
 * 다운로드 코드 활성화/비활성화 토글
 */
export async function toggleDownloadCodeStatus(codeId: string, isActive: boolean) {
  await requirePermission("coupons", "update");
  try {
    await db
      .update(couponDownloadCodes)
      .set({
        isActive,
      })
      .where(eq(couponDownloadCodes.id, codeId));

    revalidatePath("/admin/coupons");
    return {
      success: true,
      message: isActive ? "코드가 활성화되었습니다." : "코드가 비활성화되었습니다.",
    };
  } catch (error: any) {
    console.error("다운로드 코드 상태 변경 오류:", error);
    return { success: false, message: error.message || "상태 변경에 실패했습니다." };
  }
}

/**
 * 다운로드 코드 삭제
 */
export async function deleteDownloadCode(codeId: string) {
  await requirePermission("coupons", "delete");
  try {
    await db.delete(couponDownloadCodes).where(eq(couponDownloadCodes.id, codeId));

    revalidatePath("/admin/coupons");
    return { success: true, message: "다운로드 코드가 삭제되었습니다." };
  } catch (error: any) {
    console.error("다운로드 코드 삭제 오류:", error);
    return { success: false, message: error.message || "삭제에 실패했습니다." };
  }
}
