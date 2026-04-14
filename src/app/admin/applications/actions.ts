"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import {
  marketVerificationRequests,
  sellers,
  markets,
  marketSellers,
  marketInquiryInfo,
  marketSettlements,
  marketBusinessInfo,
  marketBankAccounts,
  marketShippingInfo,
  marketCategories,
  MarketType,
} from "@drizzle/schemas";
import { generateMarketTag, getBankName } from "@/lib/utils";
import { revalidatePath } from "next/cache";
import { eq, inArray, sql } from "drizzle-orm";
import { ImageDto } from "@drizzle/dto/image.dto";

/**
 * 입점 신청 승인 처리 (트랜잭션 방식)
 */
export async function approveApplication(applicationId: string, adminUserId: string) {
  await requirePermission("applications", "update");
  try {
    return await db.transaction(async (tx) => {
      // 1. 신청서 조회
      const [application] = await tx
        .select()
        .from(marketVerificationRequests)
        .where(eq(marketVerificationRequests.id, applicationId))
        .limit(1);

      if (!application) {
        throw new Error("신청서 조회 실패");
      }

      if (application.status !== "pending") {
        throw new Error("이미 처리된 신청서입니다.");
      }

      // 1-1. sellers 테이블 업데이트 (신청서의 셀러 정보로 동기화)
      await tx
        .update(sellers)
        .set({
          status: "active",
          verificationStatus: "verified",
          // 신청서의 셀러 정보로 동기화
          realName: application.sellerRealname || undefined,
          email: application.sellerEmail || undefined,
          phoneNumber: application.sellerPhone || undefined,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(sellers.id, application.requestedBy!));

      // 2. 신청서의 files에서 로고 정보 추출
      let logoData: ImageDto = { url: "" };
      let bannerData: ImageDto = { url: "" };

      // files 필드 파싱 (문자열 또는 배열일 수 있음)
      let filesArray: any[] = [];
      if (application.files) {
        if (typeof application.files === "string") {
          try {
            filesArray = JSON.parse(application.files);
          } catch {
            filesArray = [];
          }
        } else if (Array.isArray(application.files)) {
          filesArray = application.files;
        }
      }

      // 로고 파일 찾기
      const logoFile = filesArray.find((f: any) => f.type === "logo");
      if (logoFile && logoFile.url) {
        logoData = {
          url: logoFile.url,
          alt: logoFile.name || "logo",
        };
      }

      // 배너 파일 찾기 (있는 경우)
      const bannerFile = filesArray.find((f: any) => f.type === "banner");
      if (bannerFile && bannerFile.url) {
        bannerData = {
          url: bannerFile.url,
          alt: bannerFile.name || "banner",
        };
      }

      // 3. markets 테이블에 마켓 생성 (snowflake ID 사용)
      const marketTag = application.marketTag || generateMarketTag(application.marketName || "");

      // snowflake ID 생성
      const marketIdResult = await tx.execute<{ id: string }>(
        sql`SELECT generate_snowflake(now()) as id`
      );
      const marketId = (marketIdResult as unknown as { id: string }[])[0]?.id;
      if (!marketId) {
        throw new Error("마켓 ID 생성 실패");
      }

      const [market] = await tx
        .insert(markets)
        .values({
          id: marketId,
          type: (application.type as MarketType) || "fashion_individual",
          tag: marketTag,
          country: application.country,
          status: "verified",
          logo: logoData,
          banner: bannerData,
          descriptions: {
            ko: application.marketName || "",
            en: application.marketName || "",
            vi: application.marketName || "",
          },
          enName: marketTag,
          isActive: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
        .returning();

      if (!market) {
        throw new Error("markets 생성 실패");
      }

      // 3-0. 카테고리 저장: market_styles + market_target_age → market_categories에서 ID 조회 → markets.categories에 저장
      try {
        // 스타일과 타겟연령 태그를 합침
        const styleTags = application.marketStyles || [];
        const ageTags = application.marketTargetAge || [];
        const allTags = [...styleTags, ...ageTags].filter((tag) => tag && tag.trim());

        if (allTags.length > 0) {
          // market_categories 테이블에서 해당 tag들의 ID 조회
          const categoryResults = await tx
            .select({
              id: marketCategories.id,
              tag: marketCategories.tag,
            })
            .from(marketCategories)
            .where(inArray(marketCategories.tag, allTags));

          if (categoryResults.length > 0) {
            const categoryIds = categoryResults.map((c) => c.id);

            // markets.categories 업데이트
            await tx
              .update(markets)
              .set({
                categories: categoryIds,
                updatedAt: new Date().toISOString(),
              })
              .where(eq(markets.id, market.id));

            console.log(
              `✅ 카테고리 저장 완료: ${categoryIds.length}개 (${categoryResults.map((c) => c.tag).join(", ")})`
            );
          } else {
            console.warn(`⚠️ 매칭되는 카테고리 없음: ${allTags.join(", ")}`);
          }
        }
      } catch (categoryError) {
        console.warn("카테고리 저장 실패 (무시됨):", categoryError);
      }

      // 3-1. market_names 테이블에 각 언어별 이름 등록 (snowflake ID 사용)
      try {
        await tx.execute(sql`SAVEPOINT market_names_savepoint`);
        const marketName = application.marketName || marketTag;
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

      // 4. market_sellers 생성 (snowflake ID 사용)
      await tx.insert(marketSellers).values({
        id: sql`generate_snowflake(now())`,
        marketId: market.id,
        sellerId: application.requestedBy!,
        assignedBy: null,
        createdAt: new Date().toISOString(),
      });

      // 5. market_inquiry_info 생성 (모든 컬럼 명시적 지정)
      await tx.insert(marketInquiryInfo).values({
        id: market.id,
        email: application.marketInquiryEmail || "",
        phone: application.marketInquiryPhone || "",
        snsIds: application.sns || {},
        updatedAt: new Date().toISOString(),
      });

      // 6. market_settlements 생성 (모든 컬럼 명시적 지정)
      await tx.insert(marketSettlements).values({
        marketId: market.id,
        accountHolder: application.settlementBankAccountHolder || "",
        accountNumber: application.settlementBankAccountNumber || "",
        bankId: application.settlementBank || null,
        currency: application.country === "KR" ? "KRW" : "VND",
        status: "active",
        verificationStatus: "verified",
        updatedAt: new Date().toISOString(),
      });

      // 7. market_business_info 생성
      // business_address가 객체일 수 있으므로 address와 detailed_address를 각각 추출
      let businessAddressStr = "";
      let businessDetailedAddressStr = "";
      if (application.businessAddress) {
        if (typeof application.businessAddress === "string") {
          businessAddressStr = application.businessAddress;
        } else if (typeof application.businessAddress === "object") {
          const addr = application.businessAddress as any;
          businessAddressStr = addr.address || "";
          businessDetailedAddressStr = addr.detailed_address || addr.detailedAddress || "";
        }
      }

      await tx.insert(marketBusinessInfo).values({
        id: market.id,
        businessType: application.businessType || "individual",
        businessName: application.businessName || "",
        representativeName: application.businessRepresentativeName || "",
        email: application.businessEmail || "",
        phone: application.sellerPhone || "",
        address: businessAddressStr,
        detailedAddress: businessDetailedAddressStr,
        taxCode: application.businessTaxCode || "",
        taxType: application.businessTaxType || "",
        ecommerceCode: application.businessEcommerceCode || "",
        updatedAt: new Date().toISOString(),
      });

      // 8. market_bank_accounts 생성 (주계좌, 모든 컬럼 명시적 지정)
      const bankCodeStr = application.settlementBank?.toString() || "";
      const bankName = getBankName(bankCodeStr, application.country as "VN" | "KR");
      await tx.insert(marketBankAccounts).values({
        id: sql`generate_snowflake(now())`,
        marketId: market.id,
        country: application.country,
        currency: application.country === "KR" ? "KRW" : "VND",
        bankName: bankName,
        bankCode: bankCodeStr,
        accountNumber: application.settlementBankAccountNumber || "",
        accountHolderName: application.settlementBankAccountHolder || "",
        verificationStatus: "verified",
        isActive: true,
        isPrimary: true,
        notes: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // 9. market_shipping_info 생성 (배송 정보)
      // 배송사 ID가 있거나 배송비 정보가 있으면 생성
      if (
        application.shippingCompanyId ||
        application.shippingFee ||
        application.shippingReturnFee
      ) {
        await tx.insert(marketShippingInfo).values({
          id: sql`generate_snowflake(now())`,
          marketId: market.id,
          companyId: application.shippingCompanyId || 0, // 배송사 미지정 시 0
          cost: application.shippingFee || 0,
          returnCost: application.shippingReturnFee || 0,
          suburbExtraCost: null,
          freeAbove: null,
          currency: application.country === "KR" ? "KRW" : "VND",
          country: application.country,
          isInternational: false,
          returnPolicy: "no_return",
          shippingDays: "",
          marketAddress: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }

      // 11. 신청서 상태 업데이트 (reviewed_by 포함)
      await tx
        .update(marketVerificationRequests)
        .set({
          status: "approved",
          marketId: market.id,
          reviewedBy: adminUserId,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(marketVerificationRequests.id, applicationId));

      // 12. 페이지 새로고침
      revalidatePath("/admin/applications");
      revalidatePath(`/admin/applications/${applicationId}`);

      return { success: true, message: "입점 신청이 승인되었습니다." };
    });
  } catch (error: any) {
    console.error("승인 처리 오류:", error);
    return {
      success: false,
      message: `승인 처리 중 오류가 발생했습니다: ${error.message}. 변경사항이 모두 취소되었습니다.`,
    };
  }
}

/**
 * 입점 신청 반려 처리
 */
export async function rejectApplication(
  applicationId: string,
  reason: string,
  adminUserId: string
) {
  await requirePermission("applications", "update");
  try {
    // 1. 반려 사유 검증
    if (!reason || reason.trim().length < 10) {
      throw new Error("반려 사유는 10자 이상이어야 합니다.");
    }

    // 2. 신청서 조회
    const [application] = await db
      .select({
        status: marketVerificationRequests.status,
        requestedBy: marketVerificationRequests.requestedBy,
      })
      .from(marketVerificationRequests)
      .where(eq(marketVerificationRequests.id, applicationId))
      .limit(1);

    if (!application) {
      throw new Error("신청서 조회 실패");
    }

    if (application.status !== "pending") {
      throw new Error("이미 처리된 신청서입니다.");
    }

    // 트랜잭션으로 처리
    await db.transaction(async (tx) => {
      // 2-1. sellers 테이블 업데이트
      if (application.requestedBy) {
        await tx
          .update(sellers)
          .set({
            status: "rejected",
            updatedAt: new Date().toISOString(),
          })
          .where(eq(sellers.id, application.requestedBy));
      }

      // 3. 신청서 상태 업데이트 (reviewed_by 포함)
      await tx
        .update(marketVerificationRequests)
        .set({
          status: "rejected",
          rejectReason: reason.trim(),
          reviewedBy: adminUserId,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(marketVerificationRequests.id, applicationId));
    });

    // 4. 페이지 새로고침
    revalidatePath("/admin/applications");
    revalidatePath(`/admin/applications/${applicationId}`);

    return { success: true, message: "입점 신청이 반려되었습니다." };
  } catch (error: any) {
    console.error("반려 처리 오류:", error);
    return { success: false, message: error.message || "반려 처리 중 오류가 발생했습니다." };
  }
}
