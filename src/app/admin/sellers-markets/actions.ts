"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import {
  marketSellers,
  marketVerificationRequests,
  markets,
  sellers,
  marketCategories,
  marketInquiryInfo,
  marketSettlements,
  marketBusinessInfo,
  marketBankAccounts,
  marketShippingInfo,
  settlementBanks,
} from "@drizzle/schemas";
import type { ImageDto } from "@drizzle/dto/image.dto";
import { eq, and, sql, inArray, isNull, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseClient";
import { prepareStorageBufferForUpload } from "@/lib/prepare-storage-file";
import { generateMarketTag, getBankName } from "@/lib/utils";

/**
 * 신청서와 셀러를 연결 (market_sellers 테이블에 매핑)
 * 신청서의 market_id가 이미 있는 경우에 사용
 */
export async function assignSellerToApplication(
  applicationId: string,
  sellerId: string,
  adminUserId?: string | null
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("sellers_markets", "update");
  try {
    // 1. 신청서 조회하여 market_id 확인
    const [application] = await db
      .select()
      .from(marketVerificationRequests)
      .where(eq(marketVerificationRequests.id, applicationId))
      .limit(1);

    if (!application) {
      return { success: false, error: "신청서를 찾을 수 없습니다." };
    }

    if (!application.marketId) {
      return {
        success: false,
        error: "신청서에 마켓이 할당되지 않았습니다. 먼저 마켓을 생성하거나 할당해주세요.",
      };
    }

    // 2. 이미 할당되어 있는지 확인
    const existing = await db
      .select()
      .from(marketSellers)
      .where(
        and(eq(marketSellers.marketId, application.marketId), eq(marketSellers.sellerId, sellerId))
      )
      .limit(1);

    if (existing.length > 0) {
      return { success: false, error: "이미 해당 마켓에 셀러가 할당되어 있습니다." };
    }

    // 3. market_sellers에 추가 (snowflake ID 사용)
    // assigned_by는 UUID 타입이므로 유효한 UUID인지 확인
    const isValidUUID =
      adminUserId &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(adminUserId);
    await db.insert(marketSellers).values({
      id: sql`generate_snowflake(now())`,
      marketId: application.marketId,
      sellerId: sellerId,
      assignedBy: isValidUUID ? adminUserId : null,
    });

    revalidatePath("/admin/sellers-markets");
    return { success: true };
  } catch (error: any) {
    console.error("셀러 할당 오류:", error);
    return { success: false, error: error.message || "셀러 할당에 실패했습니다." };
  }
}

/**
 * 기존 마켓에 셀러 추가
 */
export async function assignSellerToMarket(
  marketId: string | number,
  sellerId: string,
  adminUserId?: string | null
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("sellers_markets", "update");
  try {
    const strMarketId = String(marketId);

    // 1. 이미 할당되어 있는지 확인
    const existing = await db
      .select()
      .from(marketSellers)
      .where(and(eq(marketSellers.marketId, strMarketId), eq(marketSellers.sellerId, sellerId)))
      .limit(1);

    if (existing.length > 0) {
      return { success: false, error: "이미 해당 마켓에 셀러가 할당되어 있습니다." };
    }

    // 2. market_sellers에 추가 (snowflake ID 사용)
    // assigned_by는 UUID 타입이므로 유효한 UUID인지 확인
    const isValidUUID =
      adminUserId &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(adminUserId);
    await db.insert(marketSellers).values({
      id: sql`generate_snowflake(now())`,
      marketId: strMarketId,
      sellerId: sellerId,
      assignedBy: isValidUUID ? adminUserId : null,
    });

    revalidatePath("/admin/sellers-markets");
    return { success: true };
  } catch (error: any) {
    console.error("셀러 할당 오류:", error);
    return { success: false, error: error.message || "셀러 할당에 실패했습니다." };
  }
}

/**
 * 셀러 할당 해제
 */
export async function unassignSellerFromMarket(
  marketSellerId: string | number
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("sellers_markets", "update");
  try {
    const strId = String(marketSellerId);
    await db.delete(marketSellers).where(eq(marketSellers.id, strId));

    revalidatePath("/admin/sellers-markets");
    return { success: true };
  } catch (error: any) {
    console.error("셀러 할당 해제 오류:", error);
    return { success: false, error: error.message || "셀러 할당 해제에 실패했습니다." };
  }
}

/**
 * 입점 신청서에 셀러 할당 (requested_by 업데이트)
 */
export async function assignSellerToVerificationRequest(
  applicationId: string,
  sellerId: string
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("sellers_markets", "update");
  try {
    // 1. 신청서 조회
    const [application] = await db
      .select()
      .from(marketVerificationRequests)
      .where(eq(marketVerificationRequests.id, applicationId))
      .limit(1);

    if (!application) {
      return { success: false, error: "신청서를 찾을 수 없습니다." };
    }

    // 2. 셀러 존재 확인
    const [seller] = await db.select().from(sellers).where(eq(sellers.id, sellerId)).limit(1);

    if (!seller) {
      return { success: false, error: "셀러를 찾을 수 없습니다." };
    }

    // 3. 신청서의 requestedBy 업데이트
    await db
      .update(marketVerificationRequests)
      .set({
        requestedBy: sellerId,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(marketVerificationRequests.id, applicationId));

    revalidatePath("/admin/sellers-markets");
    return { success: true };
  } catch (error: any) {
    console.error("신청서 셀러 할당 오류:", error);
    return { success: false, error: error.message || "셀러 할당에 실패했습니다." };
  }
}

/**
 * 셀러, 마켓, 입점신청서 3가지 통합 연동
 */
export async function linkSellerMarketApplication(
  sellerId: string,
  marketId: string | number,
  applicationId: string | null,
  adminUserId?: string | null
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("sellers_markets", "update");
  try {
    const strMarketId = String(marketId);

    // 1. 셀러 존재 확인
    const [seller] = await db.select().from(sellers).where(eq(sellers.id, sellerId)).limit(1);

    if (!seller) {
      return { success: false, error: "셀러를 찾을 수 없습니다." };
    }

    // 2. 마켓 존재 확인
    const [market] = await db.select().from(markets).where(eq(markets.id, strMarketId)).limit(1);

    if (!market) {
      return { success: false, error: "마켓을 찾을 수 없습니다." };
    }

    // 3. 셀러-마켓 매핑 확인 및 추가
    const existing = await db
      .select()
      .from(marketSellers)
      .where(and(eq(marketSellers.marketId, strMarketId), eq(marketSellers.sellerId, sellerId)))
      .limit(1);

    if (existing.length === 0) {
      const isValidUUID =
        adminUserId &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(adminUserId);
      await db.insert(marketSellers).values({
        id: sql`generate_snowflake(now())`,
        marketId: strMarketId,
        sellerId: sellerId,
        assignedBy: isValidUUID ? adminUserId : null,
      });
    }

    // 4. 신청서가 있는 경우 연동
    if (applicationId) {
      const [application] = await db
        .select()
        .from(marketVerificationRequests)
        .where(eq(marketVerificationRequests.id, applicationId))
        .limit(1);

      if (!application) {
        return { success: false, error: "신청서를 찾을 수 없습니다." };
      }

      // 신청서에 셀러와 마켓 연동
      await db
        .update(marketVerificationRequests)
        .set({
          requestedBy: sellerId,
          marketId: strMarketId,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(marketVerificationRequests.id, applicationId));
    }

    revalidatePath("/admin/sellers-markets");
    revalidatePath("/admin/markets");
    revalidatePath("/admin/applications");
    return { success: true };
  } catch (error: any) {
    console.error("3자 연동 오류:", error);
    return { success: false, error: error.message || "연동에 실패했습니다." };
  }
}

/**
 * 카테고리가 비어있는 마켓 목록 조회
 */
export async function getMarketsWithoutCategories(): Promise<
  {
    id: string;
    tag: string;
    enName: string | null;
    country: string;
    categories: string[] | null;
    applicationId: string | null;
    marketStyles: string[] | null;
    marketTargetAge: string[] | null;
  }[]
> {
  try {
    // markets 테이블에서 categories가 비어있거나 null인 마켓 조회
    // categories가 NULL이거나 빈 배열({})이거나 길이가 0인 경우
    const marketsWithoutCat = await db
      .select({
        id: markets.id,
        tag: markets.tag,
        enName: markets.enName,
        country: markets.country,
        categories: markets.categories,
      })
      .from(markets)
      .where(
        or(isNull(markets.categories), sql`coalesce(cardinality(${markets.categories}), 0) = 0`)
      );

    // 각 마켓에 대해 신청서 정보 조회
    const result = await Promise.all(
      marketsWithoutCat.map(async (market) => {
        // 해당 마켓의 신청서 조회
        const [application] = await db
          .select({
            id: marketVerificationRequests.id,
            marketStyles: marketVerificationRequests.marketStyles,
            marketTargetAge: marketVerificationRequests.marketTargetAge,
          })
          .from(marketVerificationRequests)
          .where(eq(marketVerificationRequests.marketId, market.id))
          .limit(1);

        return {
          id: market.id,
          tag: market.tag,
          enName: market.enName,
          country: market.country,
          categories: market.categories,
          applicationId: application?.id || null,
          marketStyles: application?.marketStyles || null,
          marketTargetAge: application?.marketTargetAge || null,
        };
      })
    );

    return result;
  } catch (error: any) {
    console.error("카테고리 없는 마켓 조회 오류:", error);
    return [];
  }
}

/**
 * 단일 마켓 카테고리 매핑
 */
export async function mapCategoryToMarket(
  marketId: string
): Promise<{ success: boolean; error?: string; mapped?: number }> {
  await requirePermission("sellers_markets", "update");
  try {
    // 1. 마켓 조회
    const [market] = await db.select().from(markets).where(eq(markets.id, marketId)).limit(1);

    if (!market) {
      return { success: false, error: "마켓을 찾을 수 없습니다." };
    }

    // 2. 해당 마켓의 신청서 조회
    const [application] = await db
      .select({
        marketStyles: marketVerificationRequests.marketStyles,
        marketTargetAge: marketVerificationRequests.marketTargetAge,
      })
      .from(marketVerificationRequests)
      .where(eq(marketVerificationRequests.marketId, marketId))
      .limit(1);

    if (!application) {
      return { success: false, error: "연결된 신청서가 없습니다." };
    }

    // 3. 스타일과 타겟연령 태그 합침
    const styleTags = application.marketStyles || [];
    const ageTags = application.marketTargetAge || [];
    const allTags = [...styleTags, ...ageTags].filter((tag) => tag && tag.trim());

    if (allTags.length === 0) {
      return { success: false, error: "신청서에 스타일/타겟연령 정보가 없습니다." };
    }

    // 4. market_categories에서 해당 태그들의 ID 조회
    const categoryResults = await db
      .select({
        id: marketCategories.id,
        tag: marketCategories.tag,
      })
      .from(marketCategories)
      .where(inArray(marketCategories.tag, allTags));

    if (categoryResults.length === 0) {
      return {
        success: false,
        error: `매칭되는 카테고리가 없습니다. 태그: ${allTags.join(", ")}`,
      };
    }

    // 5. markets.categories 업데이트
    const categoryIds = categoryResults.map((c) => c.id);
    await db
      .update(markets)
      .set({
        categories: categoryIds,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(markets.id, marketId));

    revalidatePath("/admin/sellers-markets");
    revalidatePath("/admin/markets");

    return { success: true, mapped: categoryIds.length };
  } catch (error: any) {
    console.error("카테고리 매핑 오류:", error);
    return { success: false, error: error.message || "카테고리 매핑에 실패했습니다." };
  }
}

/**
 * 전체 마켓 카테고리 일괄 매핑
 */
export async function mapAllCategories(): Promise<{
  success: boolean;
  total: number;
  mapped: number;
  failed: number;
  errors: string[];
}> {
  await requirePermission("sellers_markets", "update");
  const errors: string[] = [];
  let mapped = 0;
  let failed = 0;

  try {
    // 1. 카테고리가 비어있는 마켓 조회
    const marketsWithoutCat = await getMarketsWithoutCategories();
    const total = marketsWithoutCat.length;

    // 2. 각 마켓에 대해 카테고리 매핑
    for (const market of marketsWithoutCat) {
      if (!market.applicationId) {
        errors.push(`${market.tag}: 연결된 신청서 없음`);
        failed++;
        continue;
      }

      const result = await mapCategoryToMarket(market.id);
      if (result.success) {
        mapped++;
      } else {
        errors.push(`${market.tag}: ${result.error}`);
        failed++;
      }
    }

    revalidatePath("/admin/sellers-markets");
    revalidatePath("/admin/markets");

    return { success: true, total, mapped, failed, errors };
  } catch (error: any) {
    console.error("일괄 카테고리 매핑 오류:", error);
    return { success: false, total: 0, mapped, failed, errors: [error.message] };
  }
}

/**
 * 모든 카테고리 목록 조회
 */
export async function getAllCategories(): Promise<{ id: string; tag: string }[]> {
  try {
    const categories = await db
      .select({
        id: marketCategories.id,
        tag: marketCategories.tag,
      })
      .from(marketCategories)
      .orderBy(marketCategories.tag);

    return categories;
  } catch (error: any) {
    console.error("카테고리 목록 조회 오류:", error);
    return [];
  }
}

/**
 * 어드민이 직접 입점 신청서 생성
 */
export interface AdminApplicationData {
  // 국가
  country: "KR" | "VN";
  // 셀러 정보 (선택 - 나중에 셀러-마켓 매핑에서 연결)
  sellerRealname?: string;
  sellerEmail?: string;
  sellerPhone?: string;
  // 마켓 타입
  marketType?: "fashion_individual" | "fashion_brand" | "beauty_brand";
  // 사업자 정보
  businessType: "individual" | "corporate";
  businessName: string;
  businessRepresentativeName: string;
  businessTaxCode: string;
  businessTaxType?: string;
  businessEcommerceCode?: string;
  businessAddress: string;
  businessDetailedAddress?: string;
  businessEmail: string;
  // 마켓 정보
  marketName: string;
  marketTag?: string;
  marketStyles?: string[];
  marketTargetAge?: string[];
  marketInquiryEmail: string;
  marketInquiryPhone: string;
  sns?: Record<string, string>;
  // 정산 정보
  settlementBank: string;
  settlementBankAccountHolder: string;
  settlementBankAccountNumber: string;
  // 배송 정보
  shippingCompanyId?: number;
  shippingFee?: number;
  shippingReturnFee?: number;
  // 파일 (로고, 배너 등)
  files?: any[];
  // 셀러 ID (기존 셀러 연결 시 - 선택)
  sellerId?: string;
}

/**
 * 마켓 태그 중복 확인
 */
export async function checkMarketTagExists(
  tag: string
): Promise<{ exists: boolean; marketId?: string }> {
  try {
    if (!tag || !tag.trim()) {
      return { exists: false };
    }

    const normalizedTag = tag.trim().toLowerCase();

    const [existingMarket] = await db
      .select({ id: markets.id, tag: markets.tag })
      .from(markets)
      .where(eq(markets.tag, normalizedTag))
      .limit(1);

    if (existingMarket) {
      return { exists: true, marketId: existingMarket.id };
    }

    // 신청서에서도 중복 확인 (아직 승인되지 않은 신청서)
    const [existingApplication] = await db
      .select({
        id: marketVerificationRequests.id,
        marketTag: marketVerificationRequests.marketTag,
      })
      .from(marketVerificationRequests)
      .where(eq(marketVerificationRequests.marketTag, normalizedTag))
      .limit(1);

    if (existingApplication) {
      return { exists: true };
    }

    return { exists: false };
  } catch (error: any) {
    console.error("마켓 태그 중복 확인 오류:", error);
    return { exists: false };
  }
}

export async function createAdminApplication(
  data: AdminApplicationData,
  adminUserId?: string
): Promise<{ success: boolean; error?: string; applicationId?: string; marketId?: string }> {
  await requirePermission("sellers_markets", "create");
  try {
    // 0. 마켓 태그 중복 확인 (필수)
    const marketTag = data.marketTag || generateMarketTag(data.marketName);
    const tagCheck = await checkMarketTagExists(marketTag);
    if (tagCheck.exists) {
      return {
        success: false,
        error: `마켓 태그 "${marketTag}"가 이미 사용 중입니다. 다른 태그를 입력해주세요.`,
      };
    }

    return await db.transaction(async (tx) => {
      // 1. 셀러 ID 확인 (기존 셀러 연결 시에만 사용)
      const sellerId = data.sellerId || null;

      // 2. 입점 신청서 생성
      const applicationIdResult = await tx.execute<{ id: string }>(
        sql`SELECT generate_snowflake(now())::text as id`
      );
      const applicationId = (applicationIdResult as unknown as { id: string }[])[0]?.id;
      if (!applicationId) {
        throw new Error("신청서 ID 생성 실패");
      }

      // 사업자 주소 객체 생성
      const businessAddressObj = {
        address: data.businessAddress || "",
        detailed_address: data.businessDetailedAddress || "",
      };

      // 3. 마켓 생성 (snowflake ID 사용)
      const marketIdResult = await tx.execute<{ id: string }>(
        sql`SELECT generate_snowflake(now())::text as id`
      );
      const marketId = (marketIdResult as unknown as { id: string }[])[0]?.id;
      if (!marketId) {
        throw new Error("마켓 ID 생성 실패");
      }

      // 파일에서 로고/배너 추출
      let logoData: ImageDto = { url: "" };
      let bannerData: ImageDto = { url: "" };
      const filesArray = data.files || [];
      const logoFile = filesArray.find((f: any) => f.type === "logo");
      if (logoFile && logoFile.url) {
        logoData = { url: logoFile.url, alt: logoFile.name || "logo" };
      }
      const bannerFile = filesArray.find((f: any) => f.type === "banner");
      if (bannerFile && bannerFile.url) {
        bannerData = { url: bannerFile.url, alt: bannerFile.name || "banner" };
      }

      // 마켓 테이블에 삽입
      const [market] = await tx
        .insert(markets)
        .values({
          id: marketId,
          tag: marketTag,
          country: data.country,
          status: "verified",
          type: data.marketType || "fashion_individual",
          logo: logoData,
          banner: bannerData,
          descriptions: {
            ko: data.marketName || "",
            en: data.marketName || "",
            vi: data.marketName || "",
          },
          enName: marketTag,
          isActive: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
        .returning();

      if (!market) {
        throw new Error("마켓 생성 실패");
      }

      // 4. 카테고리 저장
      try {
        const styleTags = data.marketStyles || [];
        const ageTags = data.marketTargetAge || [];
        const allTags = [...styleTags, ...ageTags].filter((tag) => tag && tag.trim());

        if (allTags.length > 0) {
          const categoryResults = await tx
            .select({ id: marketCategories.id, tag: marketCategories.tag })
            .from(marketCategories)
            .where(inArray(marketCategories.tag, allTags));

          if (categoryResults.length > 0) {
            const categoryIds = categoryResults.map((c) => c.id);
            await tx
              .update(markets)
              .set({ categories: categoryIds, updatedAt: new Date().toISOString() })
              .where(eq(markets.id, market.id));
          }
        }
      } catch (categoryError) {
        console.warn("카테고리 저장 실패 (무시됨):", categoryError);
      }

      // 5. market_names 테이블에 이름 등록
      try {
        await tx.execute(sql`SAVEPOINT market_names_savepoint`);
        const marketName = data.marketName || marketTag;
        const languages = ["ko", "en", "vi"] as const;
        for (const lang of languages) {
          await tx.execute(sql`
            INSERT INTO market_names (id, market_id, name, language)
            VALUES (generate_snowflake(now()), ${market.id}, ${marketName}, ${lang})
            ON CONFLICT DO NOTHING
          `);
        }
        await tx.execute(sql`RELEASE SAVEPOINT market_names_savepoint`);
      } catch (marketNamesError) {
        await tx.execute(sql`ROLLBACK TO SAVEPOINT market_names_savepoint`);
        console.warn("market_names 등록 실패 (무시됨):", marketNamesError);
      }

      // 6. 셀러가 연결된 경우 sellers 테이블 업데이트 + market_sellers 생성
      if (sellerId) {
        // 6-1. sellers 테이블 업데이트 (상태를 active/verified로)
        await tx
          .update(sellers)
          .set({
            status: "active",
            verificationStatus: "verified",
            // 신청서의 셀러 정보로 동기화
            realName: data.sellerRealname || undefined,
            email: data.sellerEmail || undefined,
            phoneNumber: data.sellerPhone || undefined,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(sellers.id, sellerId));

        // 6-2. market_sellers 생성
        // adminUserId가 유효한 UUID인지 확인
        const isValidUUID =
          adminUserId &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(adminUserId);
        await tx.insert(marketSellers).values({
          id: sql`generate_snowflake(now())`,
          marketId: market.id,
          sellerId: sellerId,
          assignedBy: isValidUUID ? adminUserId : null,
          createdAt: new Date().toISOString(),
        });
      }

      // 7. market_inquiry_info 생성
      await tx.insert(marketInquiryInfo).values({
        id: market.id,
        email: data.marketInquiryEmail || "",
        phone: data.marketInquiryPhone || "",
        snsIds: data.sns || {},
        updatedAt: new Date().toISOString(),
      });

      // 8. market_settlements 생성
      // bankId가 유효한 settlement_banks ID인지 확인
      let validBankId: number | null = null;
      if (data.settlementBank) {
        const bankIdNum = parseInt(data.settlementBank);
        const [existingBank] = await tx
          .select({ id: settlementBanks.id })
          .from(settlementBanks)
          .where(eq(settlementBanks.id, bankIdNum))
          .limit(1);
        if (existingBank) {
          validBankId = bankIdNum;
        }
      }
      await tx.insert(marketSettlements).values({
        marketId: market.id,
        accountHolder: data.settlementBankAccountHolder || "",
        accountNumber: data.settlementBankAccountNumber || "",
        bankId: validBankId,
        currency: data.country === "KR" ? "KRW" : "VND",
        status: "active",
        verificationStatus: "verified",
        updatedAt: new Date().toISOString(),
      });

      // 9. market_business_info 생성
      await tx.insert(marketBusinessInfo).values({
        id: market.id,
        businessType: data.businessType || "individual",
        businessName: data.businessName || "",
        representativeName: data.businessRepresentativeName || "",
        email: data.businessEmail || "",
        phone: data.sellerPhone || "",
        address: data.businessAddress || "",
        detailedAddress: data.businessDetailedAddress || "",
        taxCode: data.businessTaxCode || "",
        taxType: data.businessTaxType || "",
        ecommerceCode: data.businessEcommerceCode || "",
        updatedAt: new Date().toISOString(),
      });

      // 10. market_bank_accounts 생성
      const bankCodeStr = data.settlementBank || "";
      const bankName = getBankName(bankCodeStr, data.country as "VN" | "KR");
      await tx.insert(marketBankAccounts).values({
        id: sql`generate_snowflake(now())`,
        marketId: market.id,
        country: data.country,
        currency: data.country === "KR" ? "KRW" : "VND",
        bankName: bankName,
        bankCode: bankCodeStr,
        accountNumber: data.settlementBankAccountNumber || "",
        accountHolderName: data.settlementBankAccountHolder || "",
        verificationStatus: "verified",
        isActive: true,
        isPrimary: true,
        notes: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // 11. market_shipping_info 생성 (배송 정보가 있는 경우)
      if (data.shippingCompanyId || data.shippingFee || data.shippingReturnFee) {
        await tx.insert(marketShippingInfo).values({
          id: sql`generate_snowflake(now())`,
          marketId: market.id,
          companyId: data.shippingCompanyId || 0,
          cost: data.shippingFee || 0,
          returnCost: data.shippingReturnFee || 0,
          suburbExtraCost: null,
          freeAbove: null,
          currency: data.country === "KR" ? "KRW" : "VND",
          country: data.country,
          isInternational: false,
          returnPolicy: "no_return",
          shippingDays: "",
          marketAddress: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }

      // 12. 입점 신청서 저장 (셀러가 있는 경우에만)
      // requestedBy는 sellers.id를 참조하는 UUID 외래키이므로 셀러 없이는 생성 불가
      // 셀러 없이 마켓만 생성하는 경우 신청서는 나중에 셀러 매핑 시 생성 가능
      let finalApplicationId: string | null = null;
      if (sellerId) {
        finalApplicationId = applicationId;
        await tx.insert(marketVerificationRequests).values({
          id: applicationId,
          requestedBy: sellerId,
          country: data.country,
          type: data.marketType || "fashion_individual",
          status: "approved", // 즉시 승인
          marketId: market.id, // 생성된 마켓 ID 연결
          reviewedBy: adminUserId || null,
          // 셀러 정보 (선택적)
          sellerRealname: data.sellerRealname || null,
          sellerEmail: data.sellerEmail || null,
          sellerPhone: data.sellerPhone || null,
          // 사업자 정보
          businessType: data.businessType,
          businessName: data.businessName,
          businessRepresentativeName: data.businessRepresentativeName,
          businessTaxCode: data.businessTaxCode,
          businessTaxType: data.businessTaxType || null,
          businessEcommerceCode: data.businessEcommerceCode || null,
          businessAddress: businessAddressObj,
          businessEmail: data.businessEmail,
          // 마켓 정보
          marketName: data.marketName,
          marketTag: marketTag,
          marketStyles: data.marketStyles || [],
          marketTargetAge: data.marketTargetAge || null,
          marketInquiryEmail: data.marketInquiryEmail,
          marketInquiryPhone: data.marketInquiryPhone,
          sns: data.sns || {},
          // 정산 정보 (validBankId는 이미 유효성 검사 완료)
          settlementBank: validBankId,
          settlementBankAccountHolder: data.settlementBankAccountHolder,
          settlementBankAccountNumber: data.settlementBankAccountNumber,
          // 배송 정보
          shippingCompanyId: data.shippingCompanyId || null,
          shippingFee: data.shippingFee || null,
          shippingReturnFee: data.shippingReturnFee || null,
          // 파일
          files: filesArray,
          // 타임스탬프
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }

      revalidatePath("/admin/sellers-markets");
      revalidatePath("/admin/applications");
      revalidatePath("/admin/markets");

      return {
        success: true,
        applicationId: finalApplicationId || undefined,
        marketId: market.id,
      };
    });
  } catch (error: any) {
    console.error("어드민 마켓 생성 오류:", error);
    return { success: false, error: error.message || "마켓 생성에 실패했습니다." };
  }
}

/**
 * 배송사 목록 조회
 */
export async function getShippingCompanies(
  country?: "KR" | "VN"
): Promise<{ id: number; name: string; enName: string; country: string }[]> {
  try {
    const { shippingCompanies } = await import("@drizzle/schemas");

    let query = db
      .select({
        id: shippingCompanies.id,
        name: shippingCompanies.name,
        enName: shippingCompanies.enName,
        country: shippingCompanies.country,
      })
      .from(shippingCompanies);

    if (country) {
      query = query.where(eq(shippingCompanies.country, country)) as typeof query;
    }

    const result = await query;
    return result;
  } catch (error: any) {
    console.error("배송사 목록 조회 오류:", error);
    return [];
  }
}

/**
 * 어드민 입점 신청서 파일 업로드
 */
export async function uploadAdminApplicationFile(
  formData: FormData
): Promise<{ success: boolean; url?: string; name?: string; error?: string }> {
  await requirePermission("sellers_markets", "update");
  try {
    const file = formData.get("file") as File | null;
    const fileType = formData.get("fileType") as string | null;

    if (!file) {
      return { success: false, error: "파일이 제공되지 않았습니다." };
    }

    if (!fileType) {
      return { success: false, error: "파일 타입이 제공되지 않았습니다." };
    }

    let prepared;
    try {
      prepared = await prepareStorageBufferForUpload(file);
    } catch (prepErr: unknown) {
      const msg = prepErr instanceof Error ? prepErr.message : "파일 처리에 실패했습니다.";
      return { success: false, error: msg };
    }

    const fileName = `${fileType}-${Date.now()}-${Math.random().toString(36).substring(7)}.${prepared.fileExtension}`;
    const filePath = `admin-applications/${fileName}`;

    const { error } = await supabaseAdmin.storage
      .from("applications")
      .upload(filePath, prepared.buffer, {
        contentType: prepared.contentType,
        upsert: true,
      });

    if (error) {
      console.error("어드민 신청서 파일 업로드 오류:", error);
      return { success: false, error: error.message };
    }

    const { data: urlData } = supabaseAdmin.storage.from("applications").getPublicUrl(filePath);
    return {
      success: true,
      url: urlData.publicUrl,
      name: file.name,
    };
  } catch (error: any) {
    console.error("어드민 신청서 파일 업로드 실패:", error);
    return { success: false, error: error.message || "파일 업로드에 실패했습니다." };
  }
}

/**
 * 기존 마켓에 셀러 연동 및 입점신청서 생성
 * (셀러 없이 생성된 마켓에 나중에 셀러를 연동하고 입점신청서를 생성)
 */
export async function linkSellerAndCreateApplication(
  marketId: string,
  sellerId: string,
  adminUserId?: string
): Promise<{ success: boolean; error?: string; applicationId?: string }> {
  await requirePermission("sellers_markets", "create");
  try {
    return await db.transaction(async (tx) => {
      // 1. 마켓 정보 조회
      const [market] = await tx
        .select()
        .from(markets)
        .where(eq(markets.id, marketId))
        .limit(1);

      if (!market) {
        throw new Error("마켓을 찾을 수 없습니다.");
      }

      // 2. 셀러 정보 조회
      const [seller] = await tx
        .select()
        .from(sellers)
        .where(eq(sellers.id, sellerId))
        .limit(1);

      if (!seller) {
        throw new Error("셀러를 찾을 수 없습니다.");
      }

      // 3. 이미 입점신청서가 있는지 확인
      const [existingApp] = await tx
        .select({ id: marketVerificationRequests.id })
        .from(marketVerificationRequests)
        .where(eq(marketVerificationRequests.marketId, marketId))
        .limit(1);

      if (existingApp) {
        throw new Error("이미 입점신청서가 존재합니다.");
      }

      // 4. 이미 셀러가 연결되어 있는지 확인
      const [existingMapping] = await tx
        .select({ id: marketSellers.id })
        .from(marketSellers)
        .where(
          and(eq(marketSellers.marketId, marketId), eq(marketSellers.sellerId, sellerId))
        )
        .limit(1);

      // 5. 셀러 상태 업데이트
      await tx
        .update(sellers)
        .set({
          status: "active",
          verificationStatus: "verified",
          updatedAt: new Date().toISOString(),
        })
        .where(eq(sellers.id, sellerId));

      // 6. market_sellers 생성 (없는 경우에만)
      if (!existingMapping) {
        const isValidUUID =
          adminUserId &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(adminUserId);
        await tx.insert(marketSellers).values({
          id: sql`generate_snowflake(now())`,
          marketId: marketId,
          sellerId: sellerId,
          assignedBy: isValidUUID ? adminUserId : null,
          createdAt: new Date().toISOString(),
        });
      }

      // 7. 입점신청서 생성
      const applicationIdResult = await tx.execute<{ id: string }>(
        sql`SELECT generate_snowflake(now())::text as id`
      );
      const applicationId = (applicationIdResult as unknown as { id: string }[])[0]?.id;
      if (!applicationId) {
        throw new Error("신청서 ID 생성 실패");
      }

      await tx.insert(marketVerificationRequests).values({
        id: applicationId,
        requestedBy: sellerId,
        country: market.country,
        type: market.type || "fashion_individual",
        status: "approved",
        marketId: marketId,
        reviewedBy: adminUserId || null,
        // 셀러 정보
        sellerRealname: seller.realName || null,
        sellerEmail: seller.email || null,
        sellerPhone: seller.phoneNumber || null,
        // 마켓 정보
        marketName: market.tag || "",
        marketTag: market.tag || "",
        marketStyles: [],
        marketTargetAge: null,
        marketInquiryEmail: "",
        marketInquiryPhone: "",
        sns: {},
        // 기타 정보 (기본값)
        businessType: "individual",
        businessName: "",
        businessRepresentativeName: "",
        businessTaxCode: "",
        businessTaxType: null,
        businessEcommerceCode: null,
        businessAddress: {},
        businessEmail: "",
        settlementBank: null,
        settlementBankAccountHolder: "",
        settlementBankAccountNumber: "",
        shippingCompanyId: null,
        shippingFee: null,
        shippingReturnFee: null,
        files: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      revalidatePath("/admin/sellers-markets");
      revalidatePath("/admin/applications");
      revalidatePath("/admin/markets");

      return { success: true, applicationId };
    });
  } catch (error: any) {
    console.error("셀러 연동 및 입점신청서 생성 오류:", error);
    return { success: false, error: error.message || "처리에 실패했습니다." };
  }
}
