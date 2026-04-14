"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import {
  markets,
  marketBusinessInfo,
  marketInquiryInfo,
  marketSettlements,
  marketBankAccounts,
  marketVerificationRequests,
  marketSellers,
  sellers,
  marketShippingInfo,
  marketAddress,
} from "@drizzle/schemas";
import { getBankName, getCountryLabel } from "@/lib/utils";
import { revalidatePath } from "next/cache";
import { eq, and, sql } from "drizzle-orm";
import { supabaseAdmin } from "@/lib/supabaseClient";
import { prepareStorageBufferForUpload } from "@/lib/prepare-storage-file";

/**
 * 입점 신청서 첨부 파일 업로드 (Supabase Storage)
 */
export async function uploadApplicationFile(
  marketId: string,
  file: File,
  fileType: string
): Promise<{ success: boolean; url?: string; error?: string }> {
  await requirePermission("markets", "update");
  try {
    if (!file) {
      return { success: false, error: "파일이 제공되지 않았습니다." };
    }

    let prepared;
    try {
      prepared = await prepareStorageBufferForUpload(file);
    } catch (prepErr: unknown) {
      const msg = prepErr instanceof Error ? prepErr.message : "파일 처리에 실패했습니다.";
      return { success: false, error: msg };
    }

    const fileName = `${fileType}-${Date.now()}-${Math.random().toString(36).substring(7)}.${prepared.fileExtension}`;
    const filePath = `applications/${marketId}/${fileName}`;

    const { error } = await supabaseAdmin.storage
      .from("applications")
      .upload(filePath, prepared.buffer, {
        contentType: prepared.contentType,
        upsert: false,
      });

    if (error) {
      console.error("입점 신청 파일 업로드 오류:", error);
      return { success: false, error: error.message };
    }

    const { data: urlData } = supabaseAdmin.storage.from("applications").getPublicUrl(filePath);
    return { success: true, url: urlData.publicUrl };
  } catch (error: any) {
    console.error("입점 신청 파일 업로드 실패:", error);
    return { success: false, error: error.message || "파일 업로드에 실패했습니다." };
  }
}

/**
 * 마켓 파일 업로드 (FormData 지원)
 */
export async function uploadMarketFile(
  formData: FormData
): Promise<{ success: boolean; url?: string; name?: string; error?: string }> {
  await requirePermission("markets", "update");
  try {
    const file = formData.get("file") as File | null;
    const fileType = formData.get("fileType") as string | null;
    const marketId = formData.get("marketId") as string | null;

    if (!file) {
      return { success: false, error: "파일이 제공되지 않았습니다." };
    }
    if (!fileType) {
      return { success: false, error: "파일 타입이 제공되지 않았습니다." };
    }
    if (!marketId) {
      return { success: false, error: "마켓 ID가 제공되지 않았습니다." };
    }

    let prepared;
    try {
      prepared = await prepareStorageBufferForUpload(file);
    } catch (prepErr: unknown) {
      const msg = prepErr instanceof Error ? prepErr.message : "파일 처리에 실패했습니다.";
      return { success: false, error: msg };
    }

    const fileName = `${fileType}-${Date.now()}-${Math.random().toString(36).substring(7)}.${prepared.fileExtension}`;
    const filePath = `${marketId}/${fileName}`;

    const { error } = await supabaseAdmin.storage
      .from("applications")
      .upload(filePath, prepared.buffer, {
        contentType: prepared.contentType,
        upsert: true,
      });

    if (error) {
      console.error("마켓 파일 업로드 오류:", error);
      return { success: false, error: error.message };
    }

    const { data: urlData } = supabaseAdmin.storage.from("applications").getPublicUrl(filePath);
    return { success: true, url: urlData.publicUrl, name: file.name };
  } catch (error: any) {
    console.error("마켓 파일 업로드 실패:", error);
    return { success: false, error: error.message || "파일 업로드에 실패했습니다." };
  }
}

/**
 * 입점신청서 첨부파일 업데이트
 */
export async function updateApplicationFiles(
  marketId: string,
  fileType: string,
  fileUrl: string,
  fileName: string
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("markets", "update");
  try {
    // 연결된 입점 신청서 조회
    const [application] = await db
      .select()
      .from(marketVerificationRequests)
      .where(eq(marketVerificationRequests.marketId, marketId))
      .orderBy(marketVerificationRequests.createdAt)
      .limit(1);

    if (!application) {
      return { success: false, error: "연결된 입점 신청서를 찾을 수 없습니다." };
    }

    // 기존 파일 배열 가져오기
    let filesArray: { type: string; url: string; name: string }[] = [];
    if (application.files) {
      if (typeof application.files === "string") {
        try {
          filesArray = JSON.parse(application.files);
        } catch {
          filesArray = [];
        }
      } else if (Array.isArray(application.files)) {
        filesArray = application.files as { type: string; url: string; name: string }[];
      }
    }

    // 같은 타입의 기존 파일 제거 후 새 파일 추가
    filesArray = filesArray.filter((f) => f.type !== fileType);
    filesArray.push({ type: fileType, url: fileUrl, name: fileName });

    // 입점신청서 업데이트
    await db
      .update(marketVerificationRequests)
      .set({
        files: filesArray,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(marketVerificationRequests.id, application.id));

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);

    return { success: true };
  } catch (error: any) {
    console.error("입점신청서 파일 업데이트 오류:", error);
    return { success: false, error: error.message || "파일 업데이트에 실패했습니다." };
  }
}

/**
 * 마켓 로고/배너 이미지 업데이트
 */
export async function updateMarketImage(
  marketId: string,
  imageType: "logo" | "banner",
  imageUrl: string,
  imageName: string
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("markets", "update");
  try {
    const updateData: Record<string, any> = {
      updatedAt: new Date().toISOString(),
    };

    updateData[imageType] = {
      url: imageUrl,
      name: imageName,
      mimeType: imageName.endsWith(".png") ? "image/png" : "image/jpeg",
    };

    await db.update(markets).set(updateData).where(eq(markets.id, marketId));

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);

    return { success: true };
  } catch (error: any) {
    console.error("마켓 이미지 업데이트 오류:", error);
    return { success: false, error: error.message || "이미지 업데이트에 실패했습니다." };
  }
}

/**
 * 마켓 이름 업데이트 (market_names 테이블)
 */
export async function updateMarketNames(
  marketId: string,
  names: {
    ko: string;
    en: string;
    vi: string;
  }
) {
  await requirePermission("markets", "update");
  try {
    const languages = ["ko", "en", "vi"] as const;

    for (const lang of languages) {
      const name = names[lang];

      // 기존 레코드 확인 (market_id가 bigint 타입이므로 BigInt로 변환)
      const marketIdBigInt = BigInt(marketId);

      const existingResult = await db.execute(sql`
        SELECT id FROM market_names 
        WHERE market_id = ${marketIdBigInt} AND language = ${lang}
        LIMIT 1
      `);
      const rows = Array.isArray(existingResult)
        ? existingResult
        : (existingResult as { rows?: unknown[] }).rows ?? [];
      if (rows.length > 0) {
        // 업데이트
        await db.execute(sql`
          UPDATE market_names 
          SET name = ${name}, updated_at = NOW()
          WHERE market_id = ${marketIdBigInt} AND language = ${lang}
        `);
      } else {
        // 신규 생성
        await db.execute(sql`
          INSERT INTO market_names (market_id, name, language)
          VALUES (${marketIdBigInt}, ${name}, ${lang})
        `);
      }
    }

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);
    revalidatePath(`/admin/markets/${marketId}/edit`);

    return { success: true, message: "마켓 이름이 업데이트되었습니다." };
  } catch (error: any) {
    console.error("마켓 이름 업데이트 오류:", error);
    return { success: false, message: error.message || "업데이트에 실패했습니다." };
  }
}

/**
 * 마켓 기본 정보 업데이트
 */
export async function updateMarketBasicInfo(
  marketId: string,
  data: {
    descriptions: { ko: string; en: string; vi: string };
    is_active: boolean;
  }
) {
  await requirePermission("markets", "update");
  try {
    await db
      .update(markets)
      .set({
        descriptions: data.descriptions,
        isActive: data.is_active,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(markets.id, marketId));

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);

    return { success: true, message: "마켓 정보가 업데이트되었습니다." };
  } catch (error: any) {
    console.error("마켓 정보 업데이트 오류:", error);
    return { success: false, message: error.message || "업데이트에 실패했습니다." };
  }
}

/**
 * 입점 신청서 정보 생성 또는 업데이트
 */
export async function createOrUpdateVerificationRequest(
  marketId: string,
  applicationId: string | null,
  data: {
    seller_realname?: string;
    seller_email?: string;
    seller_phone?: string;
    business_type?: string;
    business_name?: string;
    business_representative_name?: string;
    business_tax_code?: string;
    business_tax_type?: string;
    business_ecommerce_code?: string;
    business_address?: string;
    business_email?: string;
    market_name?: string;
    market_tag?: string;
    market_styles?: any;
    market_target_age?: any;
    market_inquiry_email?: string;
    market_inquiry_phone?: string;
    sns?: any;
    settlement_bank?: number; // 실제로는 숫자 ID로 저장됨
    settlement_bank_account_holder?: string;
    settlement_bank_account_number?: string;
    shipping_company_id?: number; // 실제로는 숫자 ID로 저장됨
    shipping_fee?: string; // 실제로는 문자열로 저장됨
    shipping_return_fee?: string; // 실제로는 문자열로 저장됨
    files?: any; // 배열 형태: [{url, name, type, mimeType}, ...]
  }
) {
  await requirePermission("markets", "update");
  try {
    // 마켓 정보 조회 (country 등 필요한 정보)
    const [market] = await db.select().from(markets).where(eq(markets.id, marketId)).limit(1);

    if (!market) {
      return { success: false, message: "마켓을 찾을 수 없습니다." };
    }

    // 마켓에 연결된 셀러 조회 (requested_by에 사용)
    const [marketSeller] = await db
      .select()
      .from(marketSellers)
      .where(eq(marketSellers.marketId, marketId))
      .limit(1);

    const requestedBy = marketSeller?.sellerId || null;

    if (applicationId) {
      // 기존 신청서 업데이트
      // business_phone 컬럼은 실제 DB에 없으므로 제외
      // JSON 타입 필드들은 배열, 객체 모두 허용
      const {
        business_phone,
        market_styles,
        market_target_age,
        sns,
        files,
        business_address,
        ...dataWithoutBusinessPhone
      } = data as any;

      // JSONB 필드 정규화: 빈 배열/객체는 기본값(빈 배열/객체)으로 저장
      // 중요: DB에 not-null 제약이 있으므로 null 대신 빈 배열/객체로 저장
      // Drizzle이 JSONB 필드에 JavaScript 배열/객체를 직접 전달하면 올바르게 처리됨
      const normalizeJsonValue = (value: any, defaultValue: any): any => {
        if (value === null || value === undefined) {
          return defaultValue;
        }
        // 배열인 경우 그대로 반환 (빈 배열도 허용)
        if (Array.isArray(value)) {
          return value;
        }
        // 객체인 경우 그대로 반환 (빈 객체도 허용)
        if (typeof value === "object" && value !== null && !Array.isArray(value)) {
          return value;
        }
        // 문자열인 경우 JSON 파싱 시도
        if (typeof value === "string") {
          // 빈 문자열이면 기본값 반환
          if (value.trim() === "") return defaultValue;
          // "[]" 또는 "{}" 같은 문자열은 파싱하여 반환
          if (value === "[]" || value === "{}") {
            try {
              return JSON.parse(value);
            } catch {
              return defaultValue;
            }
          }
          try {
            return JSON.parse(value);
          } catch {
            return defaultValue;
          }
        }
        return defaultValue;
      };

      // business_address 처리: 실제로는 JSON 객체로 저장됨
      const normalizeBusinessAddress = (address: any): any => {
        if (!address) return null;
        if (typeof address === "string") {
          try {
            return JSON.parse(address);
          } catch {
            return { address: address };
          }
        }
        if (typeof address === "object") {
          return address; // JSONB로 저장
        }
        return null;
      };

      // settlement_bank와 shipping_company_id는 숫자 ID로 변환
      const normalizeToNumber = (value: any): number | null => {
        if (value === null || value === undefined) return null;
        if (typeof value === "number") return value;
        if (typeof value === "string") {
          const num = parseInt(value, 10);
          return isNaN(num) ? null : num;
        }
        return null;
      };

      const updateData: any = {
        ...dataWithoutBusinessPhone,
        updatedAt: new Date().toISOString(),
      };

      // PostgreSQL 배열 타입 정규화 (text[] 타입)
      const normalizeArrayValue = (value: any): string[] => {
        if (!value) return [];
        if (Array.isArray(value)) return value.filter((v) => typeof v === "string");
        if (typeof value === "string") {
          try {
            const parsed = JSON.parse(value);
            if (Array.isArray(parsed)) return parsed.filter((v: any) => typeof v === "string");
          } catch {
            // 파싱 실패시 빈 배열 반환
          }
        }
        return [];
      };

      // market_styles, market_target_age는 PostgreSQL 배열 타입 (text[])
      if (market_styles !== undefined) {
        updateData.market_styles = normalizeArrayValue(market_styles);
      }
      if (market_target_age !== undefined) {
        updateData.market_target_age = normalizeArrayValue(market_target_age);
      }
      // sns는 JSONB 타입
      if (sns !== undefined) {
        updateData.sns = normalizeJsonValue(sns, {});
      }
      if (files !== undefined) {
        updateData.files = normalizeJsonValue(files, []);
      }
      if (business_address !== undefined) {
        updateData.business_address = normalizeBusinessAddress(business_address);
      }
      if (data.settlement_bank !== undefined) {
        updateData.settlement_bank = normalizeToNumber(data.settlement_bank);
      }
      if (data.shipping_company_id !== undefined) {
        updateData.shipping_company_id = normalizeToNumber(data.shipping_company_id);
      }

      await db
        .update(marketVerificationRequests)
        .set(updateData)
        .where(eq(marketVerificationRequests.id, applicationId));

      revalidatePath("/admin/markets");
      revalidatePath("/admin/applications");
      revalidatePath(`/admin/markets/${marketId}/application`);

      return { success: true, message: "입점 신청서 정보가 업데이트되었습니다." };
    } else {
      // 새 신청서 생성
      // JSONB 필드 처리: 배열, 객체 모두 허용 (셀러 페이지에서 배열로 전송됨)
      // JSONB 필드 정규화: 빈 배열/객체는 null로 변환 (필수 사항이 아니므로)
      // 중요: Drizzle이 JSONB 필드에 빈 배열/객체를 전달할 때 문자열로 변환되는 문제 방지
      const normalizeJsonValue = (value: any, defaultValue: any = null): any => {
        if (value === null || value === undefined) {
          return defaultValue;
        }
        // 빈 배열은 null로 변환 (필수 사항이 아니므로)
        if (Array.isArray(value)) {
          return value.length > 0 ? value : defaultValue;
        }
        // 빈 객체는 null로 변환 (필수 사항이 아니므로)
        if (typeof value === "object" && value !== null && !Array.isArray(value)) {
          return Object.keys(value).length > 0 ? value : defaultValue;
        }
        // 문자열인 경우 JSON 파싱 시도
        if (typeof value === "string") {
          // 빈 문자열이면 기본값 반환
          if (value.trim() === "") return defaultValue;
          // "[]" 또는 "{}" 같은 문자열은 null로 변환
          if (value === "[]" || value === "{}") {
            return defaultValue;
          }
          try {
            const parsed = JSON.parse(value);
            // 파싱된 결과가 빈 배열/객체면 null로 변환
            if (Array.isArray(parsed)) {
              return parsed.length > 0 ? parsed : defaultValue;
            }
            if (typeof parsed === "object" && parsed !== null) {
              return Object.keys(parsed).length > 0 ? parsed : defaultValue;
            }
            return parsed;
          } catch {
            return defaultValue;
          }
        }
        return defaultValue;
      };

      // business_address 처리: 실제로는 JSON 객체로 저장됨
      // { "address": "...", "country": "KR", "zip_code": "...", "detailed_address": "..." }
      const normalizeBusinessAddress = (address: any): any => {
        if (!address) return null;
        if (typeof address === "string") {
          // 문자열인 경우 JSON 파싱 시도
          try {
            return JSON.parse(address);
          } catch {
            // JSON이 아니면 객체로 변환
            return { address: address };
          }
        }
        if (typeof address === "object") {
          // 이미 객체인 경우 그대로 반환
          return address;
        }
        return null;
      };

      // PostgreSQL 배열 타입 정규화 (text[] 타입)
      // market_styles, market_target_age는 PostgreSQL 배열 타입 (text[])이므로 JavaScript 배열을 직접 전달
      const normalizeArrayValue = (value: any): string[] => {
        if (!value) return [];
        if (Array.isArray(value)) return value.filter((v) => typeof v === "string");
        if (typeof value === "string") {
          // JSON 문자열인 경우 파싱 시도
          try {
            const parsed = JSON.parse(value);
            if (Array.isArray(parsed)) return parsed.filter((v: any) => typeof v === "string");
          } catch {
            // 파싱 실패시 빈 배열 반환
          }
        }
        return [];
      };

      // market_styles, market_target_age는 PostgreSQL 배열 타입 (text[])
      const marketStylesValue = normalizeArrayValue(data.market_styles);
      const marketTargetAgeValue = normalizeArrayValue(data.market_target_age);

      // sns, files는 JSONB 타입
      const snsValue = normalizeJsonValue(data.sns, {});
      const filesValue = normalizeJsonValue(data.files, []);
      const businessAddressValue = normalizeBusinessAddress(data.business_address);

      // settlement_bank와 shipping_company_id는 숫자 ID로 변환
      // 폼에서 문자열로 올 수 있으므로 숫자로 변환 시도
      const normalizeToNumber = (value: any): number | null => {
        if (value === null || value === undefined) return null;
        if (typeof value === "number") return value;
        if (typeof value === "string") {
          const num = parseInt(value, 10);
          return isNaN(num) ? null : num;
        }
        return null;
      };

      const settlementBankValue = normalizeToNumber(data.settlement_bank);
      const shippingCompanyIdValue = normalizeToNumber(data.shipping_company_id);

      // Drizzle의 필드 순서 매핑 문제 해결
      // 스키마 정의 순서와 정확히 일치하도록 필드를 명시적으로 지정
      // JSON 필드는 null로 명시적으로 설정하여 필드 순서 혼동 방지
      // requested_by는 해당 마켓에 연결된 셀러 ID로 설정
      const insertValues: any = {
        status: "approved",
        country: market.country,
        requested_by: requestedBy, // 마켓에 연결된 셀러 ID
        seller_realname: data.seller_realname ?? null,
        seller_email: data.seller_email ?? null,
        seller_phone: data.seller_phone ?? null,
        business_type: data.business_type ?? null,
        business_name: data.business_name ?? null,
        business_representative_name: data.business_representative_name ?? null,
        business_tax_code: data.business_tax_code ?? null,
        business_tax_type: data.business_tax_type ?? null,
        business_ecommerce_code: data.business_ecommerce_code ?? null,
        business_address: businessAddressValue,
        business_email: data.business_email ?? null,
        market_name: data.market_name ?? null,
        market_tag: data.market_tag ?? null,
        market_styles: marketStylesValue,
        market_target_age: marketTargetAgeValue,
        market_inquiry_email: data.market_inquiry_email ?? null,
        market_inquiry_phone: data.market_inquiry_phone ?? null,
        sns: snsValue,
        settlement_bank: settlementBankValue,
        settlement_bank_account_holder: data.settlement_bank_account_holder ?? null,
        settlement_bank_account_number: data.settlement_bank_account_number ?? null,
        shipping_company_id: shippingCompanyIdValue,
        shipping_fee: data.shipping_fee ?? null,
        shipping_return_fee: data.shipping_return_fee ?? null,
        files: filesValue,
        market_id: marketId,
      };

      const [newApplication] = await db
        .insert(marketVerificationRequests)
        .values(insertValues)
        .returning();

      revalidatePath("/admin/markets");
      revalidatePath("/admin/applications");
      revalidatePath(`/admin/markets/${marketId}/application`);

      return {
        success: true,
        message: "입점 신청서가 생성되었습니다.",
        applicationId: newApplication.id,
      };
    }
  } catch (error: any) {
    console.error("입점 신청서 생성/업데이트 오류:", error);
    return { success: false, message: error.message || "처리에 실패했습니다." };
  }
}

/**
 * 입점 신청서 정보 업데이트 (기존 함수, 호환성 유지)
 */
export async function updateVerificationRequest(
  applicationId: string,
  data: {
    seller_realname?: string;
    seller_email?: string;
    seller_phone?: string;
    business_type?: string;
    business_name?: string;
    business_representative_name?: string;
    business_tax_code?: string;
    business_tax_type?: string;
    business_ecommerce_code?: string;
    business_address?: string;
    business_email?: string;
    market_name?: string;
    market_tag?: string;
    market_styles?: any;
    market_target_age?: any;
    market_inquiry_email?: string;
    market_inquiry_phone?: string;
    sns?: any;
    settlement_bank?: number; // 실제로는 숫자 ID로 저장됨
    settlement_bank_account_holder?: string;
    settlement_bank_account_number?: string;
    shipping_company_id?: number; // 실제로는 숫자 ID로 저장됨
    shipping_fee?: string; // 실제로는 문자열로 저장됨
    shipping_return_fee?: string; // 실제로는 문자열로 저장됨
  }
) {
  await requirePermission("markets", "update");
  try {
    // 기존 신청서 조회하여 marketId 확인
    const [application] = await db
      .select({ marketId: marketVerificationRequests.marketId })
      .from(marketVerificationRequests)
      .where(eq(marketVerificationRequests.id, applicationId))
      .limit(1);

    if (!application || !application.marketId) {
      return { success: false, message: "신청서를 찾을 수 없거나 마켓이 연결되지 않았습니다." };
    }

    return await createOrUpdateVerificationRequest(application.marketId, applicationId, data);
  } catch (error: any) {
    console.error("입점 신청서 업데이트 오류:", error);
    return { success: false, message: error.message || "업데이트에 실패했습니다." };
  }
}

/**
 * 마켓 삭제
 */
export async function deleteMarket(marketId: string) {
  await requirePermission("markets", "delete");
  try {
    await db.transaction(async (tx) => {
      // 관련 데이터 삭제 (market_market_categories는 FK onDelete cascade로 자동 삭제)
      await tx.delete(marketBankAccounts).where(eq(marketBankAccounts.marketId, marketId));
      await tx.delete(marketSettlements).where(eq(marketSettlements.marketId, marketId));
      await tx.delete(marketInquiryInfo).where(eq(marketInquiryInfo.id, marketId));
      await tx.delete(marketBusinessInfo).where(eq(marketBusinessInfo.id, marketId));
      await tx.delete(marketSellers).where(eq(marketSellers.marketId, marketId));
      await tx.delete(markets).where(eq(markets.id, marketId));
    });

    revalidatePath("/admin/markets");
    return { success: true, message: "마켓이 삭제되었습니다." };
  } catch (error: any) {
    console.error("마켓 삭제 오류:", error);
    return { success: false, message: error.message || "삭제에 실패했습니다." };
  }
}

/**
 * 누락된 마켓 데이터 동기화 (임시 버튼용)
 */
export async function syncMarketData(marketId: string) {
  await requirePermission("markets", "update");
  try {
    // 마켓 조회
    const [market] = await db.select().from(markets).where(eq(markets.id, marketId)).limit(1);

    if (!market) {
      return {
        success: false,
        message: "마켓을 찾을 수 없습니다.",
      };
    }

    // 연결된 입점 신청서 조회
    const [application] = await db
      .select()
      .from(marketVerificationRequests)
      .where(eq(marketVerificationRequests.marketId, marketId))
      .orderBy(marketVerificationRequests.createdAt)
      .limit(1);

    if (!application) {
      return {
        success: false,
        message: "연결된 입점 신청서를 찾을 수 없습니다.",
      };
    }

    // 트랜잭션으로 처리
    await db.transaction(async (tx) => {
      // 신청서의 files에서 로고/배너 정보 추출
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

      // 마켓 로고가 비어있으면 신청서에서 가져와서 업데이트
      const currentLogo = market.logo as Record<string, any> | null;
      const currentBanner = market.banner as Record<string, any> | null;
      const isLogoEmpty = !currentLogo || Object.keys(currentLogo).length === 0;
      const isBannerEmpty = !currentBanner || Object.keys(currentBanner).length === 0;

      if (isLogoEmpty || isBannerEmpty) {
        const updateData: Record<string, any> = {};

        if (isLogoEmpty) {
          const logoFile = filesArray.find((f: any) => f.type === "logo");
          if (logoFile && logoFile.url) {
            updateData.logo = {
              url: logoFile.url,
              name: logoFile.name || "logo",
              mimeType: logoFile.mimeType || "image/jpeg",
            };
          }
        }

        if (isBannerEmpty) {
          const bannerFile = filesArray.find((f: any) => f.type === "banner");
          if (bannerFile && bannerFile.url) {
            updateData.banner = {
              url: bannerFile.url,
              name: bannerFile.name || "banner",
              mimeType: bannerFile.mimeType || "image/jpeg",
            };
          }
        }

        if (Object.keys(updateData).length > 0) {
          await tx
            .update(markets)
            .set({
              ...updateData,
              updatedAt: new Date().toISOString(),
            })
            .where(eq(markets.id, marketId));
        }
      }

      // market_inquiry_info 확인 및 생성
      const [existingInquiry] = await tx
        .select()
        .from(marketInquiryInfo)
        .where(eq(marketInquiryInfo.id, marketId))
        .limit(1);

      if (!existingInquiry) {
        await tx.insert(marketInquiryInfo).values({
          id: marketId,
          email: application.marketInquiryEmail || "",
          phone: application.marketInquiryPhone || "",
          snsIds: application.sns || {},
        });
      }

      // market_business_info 확인 및 생성
      const [existingBusiness] = await tx
        .select()
        .from(marketBusinessInfo)
        .where(eq(marketBusinessInfo.id, marketId))
        .limit(1);

      if (!existingBusiness) {
        const businessAddressStr =
          typeof application.businessAddress === "string"
            ? application.businessAddress
            : application.businessAddress &&
                typeof application.businessAddress === "object" &&
                "address" in application.businessAddress
              ? String((application.businessAddress as { address?: string }).address ?? "")
              : "";
        await tx.insert(marketBusinessInfo).values({
          id: marketId,
          businessType: application.businessType || "individual",
          businessName: application.businessName || "",
          representativeName: application.businessRepresentativeName || "",
          email: application.businessEmail || "",
          phone: application.sellerPhone || "",
          address: businessAddressStr,
          detailedAddress: "",
          taxCode: application.businessTaxCode || "",
          taxType: application.businessTaxType || "",
          ecommerceCode: application.businessEcommerceCode || "",
        });
      }

      // market_settlements 확인 및 생성
      const [existingSettlement] = await tx
        .select()
        .from(marketSettlements)
        .where(eq(marketSettlements.marketId, marketId))
        .limit(1);

      if (!existingSettlement) {
        await tx.insert(marketSettlements).values({
          marketId: marketId,
          accountHolder: application.settlementBankAccountHolder || "",
          accountNumber: application.settlementBankAccountNumber || "",
          bankId: application.settlementBank != null ? Number(application.settlementBank) : null,
          currency: application.country === "KR" ? "KRW" : "VND",
          status: "active",
          verificationStatus: "verified",
        });
      }

      // market_bank_accounts 확인 및 생성
      const [existingBankAccount] = await tx
        .select()
        .from(marketBankAccounts)
        .where(
          and(eq(marketBankAccounts.marketId, marketId), eq(marketBankAccounts.isPrimary, true))
        )
        .limit(1);

      if (!existingBankAccount && application.settlementBank) {
        const bankCodeStr = application.settlementBank?.toString() || "";
        const bankName = getBankName(bankCodeStr, application.country as "KR" | "VN");
        await tx.insert(marketBankAccounts).values({
          id: sql`generate_snowflake(now())`,
          marketId: marketId,
          country: application.country,
          currency: application.country === "KR" ? "KRW" : "VND",
          bankName: bankName,
          bankCode: bankCodeStr,
          accountNumber: application.settlementBankAccountNumber || "",
          accountHolderName: application.settlementBankAccountHolder || "",
          verificationStatus: "verified",
          isActive: true,
          isPrimary: true,
        });
      }

      // market_shipping_info 확인 및 생성
      const [existingShipping] = await tx
        .select()
        .from(marketShippingInfo)
        .where(eq(marketShippingInfo.marketId, marketId))
        .limit(1);

      if (!existingShipping && application.shippingCompanyId) {
        await tx.insert(marketShippingInfo).values({
          id: sql`generate_snowflake(now())`,
          marketId: marketId,
          companyId: Number(application.shippingCompanyId) || 0,
          cost: Number(application.shippingFee) || 0,
          returnCost: Number(application.shippingReturnFee) || 0,
          suburbExtraCost: null,
          freeAbove: null,
          currency: application.country === "KR" ? "KRW" : "VND",
          country: application.country,
          isInternational: false,
          returnPolicy: "no_return",
          shippingDays: "",
        });
      }
    });

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);

    return {
      success: true,
      message: "마켓 데이터가 성공적으로 동기화되었습니다.",
    };
  } catch (error: any) {
    console.error("마켓 데이터 동기화 오류:", error);
    return {
      success: false,
      message: error.message || "동기화에 실패했습니다.",
    };
  }
}

/**
 * 마켓 정보를 입점신청서로 동기화
 * (마켓 → 입점신청서)
 */
export async function syncApplicationFromMarket(marketId: string) {
  await requirePermission("markets", "update");
  try {
    // 마켓 조회
    const [market] = await db.select().from(markets).where(eq(markets.id, marketId)).limit(1);

    if (!market) {
      return {
        success: false,
        message: "마켓을 찾을 수 없습니다.",
      };
    }

    // 연결된 입점 신청서 조회
    const [application] = await db
      .select()
      .from(marketVerificationRequests)
      .where(eq(marketVerificationRequests.marketId, marketId))
      .orderBy(marketVerificationRequests.createdAt)
      .limit(1);

    if (!application) {
      return {
        success: false,
        message: "연결된 입점 신청서를 찾을 수 없습니다.",
      };
    }

    // 마켓 관련 정보 조회
    const [businessInfoData] = await db
      .select()
      .from(marketBusinessInfo)
      .where(eq(marketBusinessInfo.id, marketId))
      .limit(1);

    const [inquiryInfoData] = await db
      .select()
      .from(marketInquiryInfo)
      .where(eq(marketInquiryInfo.id, marketId))
      .limit(1);

    const [settlementData] = await db
      .select()
      .from(marketSettlements)
      .where(eq(marketSettlements.marketId, marketId))
      .limit(1);

    const [shippingData] = await db
      .select()
      .from(marketShippingInfo)
      .where(eq(marketShippingInfo.marketId, marketId))
      .limit(1);

    // 입점신청서 업데이트
    await db
      .update(marketVerificationRequests)
      .set({
        // 마켓 기본 정보
        marketName: market.tag || application.marketName,
        marketTag: market.tag || application.marketTag,
        // 사업자 정보
        businessType: businessInfoData?.businessType || application.businessType,
        businessName: businessInfoData?.businessName || application.businessName,
        businessRepresentativeName:
          businessInfoData?.representativeName || application.businessRepresentativeName,
        businessEmail: businessInfoData?.email || application.businessEmail,
        businessTaxCode: businessInfoData?.taxCode || application.businessTaxCode,
        businessTaxType: businessInfoData?.taxType || application.businessTaxType,
        businessEcommerceCode: businessInfoData?.ecommerceCode || application.businessEcommerceCode,
        businessAddress: businessInfoData?.address
          ? { address: businessInfoData.address, detailedAddress: businessInfoData.detailedAddress }
          : application.businessAddress,
        // 문의 정보
        marketInquiryEmail: inquiryInfoData?.email || application.marketInquiryEmail,
        marketInquiryPhone: inquiryInfoData?.phone || application.marketInquiryPhone,
        sns: (inquiryInfoData?.snsIds as object) || application.sns,
        // 정산 정보
        settlementBank:
          settlementData?.bankId != null
            ? Number(settlementData.bankId)
            : application.settlementBank,
        settlementBankAccountHolder:
          settlementData?.accountHolder || application.settlementBankAccountHolder,
        settlementBankAccountNumber:
          settlementData?.accountNumber || application.settlementBankAccountNumber,
        // 배송 정보
        shippingCompanyId:
          shippingData?.companyId != null
            ? Number(shippingData.companyId)
            : application.shippingCompanyId,
        shippingFee:
          shippingData?.cost != null ? Number(shippingData.cost) : application.shippingFee,
        shippingReturnFee:
          shippingData?.returnCost != null
            ? Number(shippingData.returnCost)
            : application.shippingReturnFee,
        // 업데이트 시간
        updatedAt: new Date().toISOString(),
      })
      .where(eq(marketVerificationRequests.id, application.id));

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);
    revalidatePath("/admin/applications");

    return {
      success: true,
      message: "마켓 정보가 입점신청서에 성공적으로 동기화되었습니다.",
    };
  } catch (error: any) {
    console.error("입점신청서 동기화 오류:", error);
    return {
      success: false,
      message: error.message || "동기화에 실패했습니다.",
    };
  }
}

/**
 * 사업자 정보 업데이트
 */
export async function updateBusinessInfo(
  marketId: string,
  data: {
    business_name?: string;
    representative_name?: string;
    email?: string;
    phone?: string;
    address?: string;
    detailed_address?: string;
    tax_code?: string;
    business_type?: string;
    tax_type?: string;
    ecommerce_code?: string;
  }
) {
  await requirePermission("markets", "update");
  try {
    const [existing] = await db
      .select()
      .from(marketBusinessInfo)
      .where(eq(marketBusinessInfo.id, marketId))
      .limit(1);

    if (existing) {
      await db
        .update(marketBusinessInfo)
        .set({
          businessName: data.business_name,
          representativeName: data.representative_name,
          email: data.email,
          phone: data.phone,
          address: data.address,
          detailedAddress: data.detailed_address,
          taxCode: data.tax_code,
          businessType: data.business_type,
          taxType: data.tax_type,
          ecommerceCode: data.ecommerce_code,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(marketBusinessInfo.id, marketId));
    } else {
      await db.insert(marketBusinessInfo).values({
        id: marketId,
        businessName: data.business_name ?? "",
        representativeName: data.representative_name ?? "",
        email: data.email ?? "",
        phone: data.phone ?? "",
        address: data.address ?? "",
        detailedAddress: data.detailed_address ?? "",
        taxCode: data.tax_code ?? "",
        businessType: data.business_type ?? "individual",
        taxType: data.tax_type ?? "",
        ecommerceCode: data.ecommerce_code ?? "",
      });
    }

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);
    revalidatePath(`/admin/markets/${marketId}/edit`);

    return { success: true, message: "사업자 정보가 업데이트되었습니다." };
  } catch (error: any) {
    console.error("사업자 정보 업데이트 오류:", error);
    return { success: false, message: error.message || "업데이트에 실패했습니다." };
  }
}

/**
 * 문의 정보 업데이트
 */
export async function updateInquiryInfo(
  marketId: string,
  data: {
    email?: string;
    phone?: string;
    sns_ids?: any;
  }
) {
  await requirePermission("markets", "update");
  try {
    const [existing] = await db
      .select()
      .from(marketInquiryInfo)
      .where(eq(marketInquiryInfo.id, marketId))
      .limit(1);

    if (existing) {
      await db
        .update(marketInquiryInfo)
        .set({
          email: data.email,
          phone: data.phone,
          snsIds: data.sns_ids,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(marketInquiryInfo.id, marketId));
    } else {
      await db.insert(marketInquiryInfo).values({
        id: marketId,
        email: data.email ?? "",
        phone: data.phone ?? "",
        snsIds: data.sns_ids,
      });
    }

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);
    revalidatePath(`/admin/markets/${marketId}/edit`);

    return { success: true, message: "문의 정보가 업데이트되었습니다." };
  } catch (error: any) {
    console.error("문의 정보 업데이트 오류:", error);
    return { success: false, message: error.message || "업데이트에 실패했습니다." };
  }
}

/**
 * 정산 정보 업데이트
 */
export async function updateSettlementInfo(
  marketId: string,
  data: {
    account_holder?: string;
    account_number?: string;
    bank_id?: string;
    currency?: string;
  }
) {
  await requirePermission("markets", "update");
  try {
    const [existing] = await db
      .select()
      .from(marketSettlements)
      .where(eq(marketSettlements.marketId, marketId))
      .limit(1);

    if (existing) {
      await db
        .update(marketSettlements)
        .set({
          accountHolder: data.account_holder,
          accountNumber: data.account_number,
          bankId: data.bank_id ? Number(data.bank_id) : null,
          currency: (data.currency as "KRW" | "VND" | "USD" | "JPY" | "CNY") || undefined,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(marketSettlements.marketId, marketId));
    } else {
      await db.insert(marketSettlements).values({
        marketId: marketId,
        accountHolder: data.account_holder ?? "",
        accountNumber: data.account_number ?? "",
        bankId: data.bank_id ? Number(data.bank_id) : null,
        currency: (data.currency as "KRW" | "VND" | "USD" | "JPY" | "CNY") ?? "KRW",
        status: "active",
        verificationStatus: "verified",
      });
    }

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);
    revalidatePath(`/admin/markets/${marketId}/edit`);

    return { success: true, message: "정산 정보가 업데이트되었습니다." };
  } catch (error: any) {
    console.error("정산 정보 업데이트 오류:", error);
    return { success: false, message: error.message || "업데이트에 실패했습니다." };
  }
}

/**
 * 마켓 상태 토글
 */
export async function toggleMarketStatus(marketId: string, isActive: boolean) {
  await requirePermission("markets", "update");
  try {
    await db
      .update(markets)
      .set({
        isActive: isActive,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(markets.id, marketId));

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);
    revalidatePath(`/admin/markets/${marketId}/edit`);

    return { success: true, message: `마켓이 ${isActive ? "활성화" : "비활성화"}되었습니다.` };
  } catch (error: any) {
    console.error("마켓 상태 변경 오류:", error);
    return { success: false, message: error.message || "상태 변경에 실패했습니다." };
  }
}

/**
 * 은행 계좌 추가
 */
export async function addBankAccount(
  marketId: string,
  data: {
    country: string;
    currency: string;
    bank_code: string;
    account_number: string;
    account_holder_name: string;
    bank_name?: string;
  }
) {
  await requirePermission("markets", "update");
  try {
    const bankName = data.bank_name || getBankName(data.bank_code, data.country as "KR" | "VN");

    await db.insert(marketBankAccounts).values({
      id: sql`generate_snowflake(now())`,
      marketId: marketId,
      country: data.country as "KR" | "VN" | "US" | "JP" | "CN",
      currency: data.currency as "KRW" | "VND" | "USD" | "JPY" | "CNY",
      bankName: bankName,
      bankCode: data.bank_code,
      accountNumber: data.account_number,
      accountHolderName: data.account_holder_name,
      verificationStatus: "verified",
      isActive: true,
      isPrimary: false,
    });

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);
    revalidatePath(`/admin/markets/${marketId}/edit`);

    return { success: true, message: "은행 계좌가 추가되었습니다." };
  } catch (error: any) {
    console.error("은행 계좌 추가 오류:", error);
    return { success: false, message: error.message || "계좌 추가에 실패했습니다." };
  }
}

/**
 * 은행 계좌 삭제
 */
export async function deleteBankAccount(accountId: string) {
  await requirePermission("markets", "delete");
  try {
    await db.delete(marketBankAccounts).where(eq(marketBankAccounts.id, accountId));

    revalidatePath("/admin/markets");

    return { success: true, message: "은행 계좌가 삭제되었습니다." };
  } catch (error: any) {
    console.error("은행 계좌 삭제 오류:", error);
    return { success: false, message: error.message || "계좌 삭제에 실패했습니다." };
  }
}

/**
 * 주계좌 설정
 */
export async function setPrimaryBankAccount(marketId: string, accountId: string) {
  await requirePermission("markets", "update");
  try {
    await db.transaction(async (tx) => {
      // 모든 계좌의 주계좌 해제
      await tx
        .update(marketBankAccounts)
        .set({ isPrimary: false })
        .where(eq(marketBankAccounts.marketId, marketId));

      // 선택한 계좌를 주계좌로 설정
      await tx
        .update(marketBankAccounts)
        .set({ isPrimary: true })
        .where(eq(marketBankAccounts.id, accountId));
    });

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);
    revalidatePath(`/admin/markets/${marketId}/edit`);

    return { success: true, message: "주계좌가 설정되었습니다." };
  } catch (error: any) {
    console.error("주계좌 설정 오류:", error);
    return { success: false, message: error.message || "주계좌 설정에 실패했습니다." };
  }
}

/**
 * 은행 계좌 상태 토글
 */
export async function toggleBankAccountStatus(accountId: string, isActive: boolean) {
  await requirePermission("markets", "update");
  try {
    await db
      .update(marketBankAccounts)
      .set({
        isActive: isActive,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(marketBankAccounts.id, accountId));

    // 계좌 정보 조회하여 marketId 가져오기
    const [account] = await db
      .select({ marketId: marketBankAccounts.marketId })
      .from(marketBankAccounts)
      .where(eq(marketBankAccounts.id, accountId))
      .limit(1);

    revalidatePath("/admin/markets");
    if (account) {
      revalidatePath(`/admin/markets/${account.marketId}`);
      revalidatePath(`/admin/markets/${account.marketId}/edit`);
    }

    return { success: true, message: `은행 계좌가 ${isActive ? "활성화" : "비활성화"}되었습니다.` };
  } catch (error: any) {
    console.error("은행 계좌 상태 변경 오류:", error);
    return { success: false, message: error.message || "상태 변경에 실패했습니다." };
  }
}

/**
 * 출고지(market_address) 추가
 */
export async function addMarketAddress(
  marketId: string,
  data: {
    display_name: string;
    address: string;
    detailed_address: string;
    zip_code?: string;
  }
): Promise<{ success: boolean; message: string }> {
  try {
    if (!data.display_name?.trim() || !data.address?.trim() || !data.detailed_address?.trim()) {
      return { success: false, message: "출고지 이름, 주소, 상세주소를 모두 입력해주세요." };
    }
    await db.insert(marketAddress).values({
      id: sql`generate_snowflake(now())`,
      marketId: marketId,
      displayName: data.display_name.trim(),
      address: data.address.trim(),
      detailedAddress: data.detailed_address.trim(),
      zipCode: data.zip_code?.trim() || null,
    });

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);
    revalidatePath(`/admin/markets/${marketId}/edit`);

    return { success: true, message: "출고지가 추가되었습니다." };
  } catch (error: any) {
    console.error("출고지 추가 오류:", error);
    return { success: false, message: error.message || "출고지 추가에 실패했습니다." };
  }
}

/**
 * 출고지(market_address) 수정
 */
export async function updateMarketAddress(
  addressId: string,
  data: {
    display_name?: string;
    address?: string;
    detailed_address?: string;
    zip_code?: string;
  }
): Promise<{ success: boolean; message: string }> {
  try {
    const updateData: Record<string, unknown> = {};
    if (data.display_name !== undefined) updateData.displayName = data.display_name.trim();
    if (data.address !== undefined) updateData.address = data.address.trim();
    if (data.detailed_address !== undefined) updateData.detailedAddress = data.detailed_address.trim();
    if (data.zip_code !== undefined) updateData.zipCode = data.zip_code?.trim() || null;

    if (Object.keys(updateData).length === 0) {
      return { success: true, message: "변경 사항이 없습니다." };
    }

    const [row] = await db
      .select({ marketId: marketAddress.marketId })
      .from(marketAddress)
      .where(eq(marketAddress.id, addressId))
      .limit(1);

    await db.update(marketAddress).set(updateData).where(eq(marketAddress.id, addressId));

    revalidatePath("/admin/markets");
    if (row?.marketId) {
      revalidatePath(`/admin/markets/${row.marketId}`);
      revalidatePath(`/admin/markets/${row.marketId}/edit`);
    }
    return { success: true, message: "출고지 정보가 수정되었습니다." };
  } catch (error: any) {
    console.error("출고지 수정 오류:", error);
    return { success: false, message: error.message || "출고지 수정에 실패했습니다." };
  }
}

/**
 * 출고지(market_address) 삭제
 */
export async function deleteMarketAddress(addressId: string): Promise<{ success: boolean; message: string }> {
  try {
    const [row] = await db
      .select({ marketId: marketAddress.marketId })
      .from(marketAddress)
      .where(eq(marketAddress.id, addressId))
      .limit(1);

    await db.delete(marketAddress).where(eq(marketAddress.id, addressId));

    revalidatePath("/admin/markets");
    if (row?.marketId) {
      revalidatePath(`/admin/markets/${row.marketId}`);
      revalidatePath(`/admin/markets/${row.marketId}/edit`);
    }
    return { success: true, message: "출고지가 삭제되었습니다." };
  } catch (error: any) {
    console.error("출고지 삭제 오류:", error);
    return { success: false, message: error.message || "출고지 삭제에 실패했습니다." };
  }
}

/**
 * 마켓 국가 변경
 */
export async function updateMarketCountry(marketId: string, country: "KR" | "VN") {
  await requirePermission("markets", "update");
  try {
    await db
      .update(markets)
      .set({
        country,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(markets.id, marketId));

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);
    revalidatePath(`/admin/markets/${marketId}/edit`);

    return {
      success: true,
      message: `마켓 국가가 ${getCountryLabel(country)}으로 변경되었습니다.`,
    };
  } catch (error: any) {
    console.error("마켓 국가 변경 오류:", error);
    return { success: false, message: error.message || "국가 변경에 실패했습니다." };
  }
}

/**
 * 셀러 국가 변경
 */
export async function updateSellerCountry(sellerId: string, country: "KR" | "VN") {
  await requirePermission("markets", "update");
  try {
    await db
      .update(sellers)
      .set({
        country,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(sellers.id, sellerId));

    revalidatePath("/admin/markets");
    revalidatePath("/admin/sellers-markets");

    return {
      success: true,
      message: `셀러 국가가 ${getCountryLabel(country)}으로 변경되었습니다.`,
    };
  } catch (error: any) {
    console.error("셀러 국가 변경 오류:", error);
    return { success: false, message: error.message || "국가 변경에 실패했습니다." };
  }
}

/**
 * 은행 계좌 정보 수정 (통화/국가 포함)
 */
export async function updateBankAccount(
  accountId: string,
  data: {
    country?: string;
    currency?: string;
    bank_name?: string;
    bank_code?: string;
    account_number?: string;
    account_holder_name?: string;
  }
) {
  await requirePermission("markets", "update");
  try {
    const updateData: Record<string, any> = {
      updatedAt: new Date().toISOString(),
    };

    if (data.country !== undefined) updateData.country = data.country;
    if (data.currency !== undefined) updateData.currency = data.currency;
    if (data.bank_name !== undefined) updateData.bankName = data.bank_name;
    if (data.bank_code !== undefined) updateData.bankCode = data.bank_code;
    if (data.account_number !== undefined) updateData.accountNumber = data.account_number;
    if (data.account_holder_name !== undefined)
      updateData.accountHolderName = data.account_holder_name;

    await db.update(marketBankAccounts).set(updateData).where(eq(marketBankAccounts.id, accountId));

    // 계좌 정보 조회하여 marketId 가져오기
    const [account] = await db
      .select({ marketId: marketBankAccounts.marketId })
      .from(marketBankAccounts)
      .where(eq(marketBankAccounts.id, accountId))
      .limit(1);

    revalidatePath("/admin/markets");
    if (account) {
      revalidatePath(`/admin/markets/${account.marketId}`);
      revalidatePath(`/admin/markets/${account.marketId}/edit`);
    }

    return { success: true, message: "은행 계좌 정보가 수정되었습니다." };
  } catch (error: any) {
    console.error("은행 계좌 수정 오류:", error);
    return { success: false, message: error.message || "계좌 수정에 실패했습니다." };
  }
}

/**
 * 배송 정보 수정
 */
export async function updateShippingInfo(
  marketId: string,
  data: {
    company_id?: number;
    cost?: string;
    return_cost?: string;
    suburb_extra_cost?: string | null;
    free_above?: string | null;
    currency?: string;
    is_international?: boolean;
    return_policy?: string;
    shipping_days?: string;
  }
) {
  await requirePermission("markets", "update");
  try {
    // 기존 배송 정보 확인
    const [existingShipping] = await db
      .select()
      .from(marketShippingInfo)
      .where(eq(marketShippingInfo.marketId, marketId))
      .limit(1);

    if (existingShipping) {
      // 업데이트
      const updateData: Record<string, any> = {
        updatedAt: new Date().toISOString(),
      };

      if (data.company_id !== undefined) updateData.companyId = data.company_id;
      if (data.cost !== undefined) updateData.cost = data.cost;
      if (data.return_cost !== undefined) updateData.returnCost = data.return_cost;
      if (data.suburb_extra_cost !== undefined)
        updateData.suburbExtraCost = data.suburb_extra_cost;
      if (data.free_above !== undefined) updateData.freeAbove = data.free_above;
      if (data.currency !== undefined) updateData.currency = data.currency;
      if (data.is_international !== undefined) updateData.isInternational = data.is_international;
      if (data.return_policy !== undefined) updateData.returnPolicy = data.return_policy;
      if (data.shipping_days !== undefined) updateData.shippingDays = data.shipping_days;

      await db
        .update(marketShippingInfo)
        .set(updateData)
        .where(eq(marketShippingInfo.marketId, marketId));
    } else {
      // 마켓 국가 조회
      const [market] = await db
        .select({ country: markets.country })
        .from(markets)
        .where(eq(markets.id, marketId))
        .limit(1);

      if (!market) {
        return { success: false, message: "마켓을 찾을 수 없습니다." };
      }

      // 신규 생성
      await db.insert(marketShippingInfo).values({
        id: sql`generate_snowflake(now())`,
        marketId: marketId,
        companyId: data.company_id || 0,
        cost: Number(data.cost) || 0,
        returnCost: Number(data.return_cost) || 0,
        suburbExtraCost: data.suburb_extra_cost ? Number(data.suburb_extra_cost) : null,
        freeAbove: data.free_above ? Number(data.free_above) : null,
        currency: (data.currency as "KRW" | "VND" | "USD" | "JPY" | "CNY") || (market.country === "KR" ? "KRW" : "VND"),
        country: market.country,
        isInternational: data.is_international || false,
        returnPolicy: data.return_policy || "no_return",
        shippingDays: data.shipping_days || "",
      });
    }

    revalidatePath("/admin/markets");
    revalidatePath(`/admin/markets/${marketId}`);
    revalidatePath(`/admin/markets/${marketId}/edit`);

    return { success: true, message: "배송 정보가 수정되었습니다." };
  } catch (error: any) {
    console.error("배송 정보 수정 오류:", error);
    return { success: false, message: error.message || "배송 정보 수정에 실패했습니다." };
  }
}
