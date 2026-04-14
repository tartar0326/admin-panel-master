"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { banners } from "@drizzle/schemas";
import { supabaseAdmin } from "@/lib/supabaseClient";
import { eq, sql } from "drizzle-orm";

/**
 * 이미지 파일을 Supabase Storage에 업로드
 * (Storage는 Supabase 클라이언트 유지)
 * FormData를 통해 파일을 받음
 */
export async function uploadBannerImage(
  formData: FormData
): Promise<{ success: boolean; url?: string; error?: string }> {
  await requirePermission("apps", "create");
  try {
    const file = formData.get("file") as File;
    if (!file) {
      return { success: false, error: "파일이 제공되지 않았습니다." };
    }

    const fileExt = file.name.split(".").pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
    const filePath = `banners/${fileName}`;

    // 파일을 ArrayBuffer로 변환
    const arrayBuffer = await file.arrayBuffer();
    const { data, error } = await supabaseAdmin.storage
      .from("banners")
      .upload(filePath, arrayBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      console.error("이미지 업로드 오류:", error);
      return { success: false, error: error.message };
    }

    // 공개 URL 가져오기
    const { data: urlData } = supabaseAdmin.storage.from("banners").getPublicUrl(filePath);

    return { success: true, url: urlData.publicUrl };
  } catch (error: any) {
    console.error("이미지 업로드 실패:", error);
    return { success: false, error: error.message || "이미지 업로드에 실패했습니다." };
  }
}

/**
 * 배너 이미지 삭제
 */
export async function deleteBannerImage(
  imageUrl: string
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("apps", "delete");
  try {
    // URL에서 파일 경로 추출
    // URL 형식: https://...supabase.co/storage/v1/object/public/banners/banners/...
    const urlParts = imageUrl.split("/banners/");
    if (urlParts.length < 2) {
      return { success: false, error: "잘못된 이미지 URL입니다." };
    }

    const filePath = urlParts[1].split("?")[0];
    const { error } = await supabaseAdmin.storage.from("banners").remove([filePath]);

    if (error) {
      console.error("이미지 삭제 오류:", error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error: any) {
    console.error("이미지 삭제 실패:", error);
    return { success: false, error: error.message || "이미지 삭제에 실패했습니다." };
  }
}

/**
 * 새 배너 생성
 * 실제 DB의 banners 테이블에 저장
 */
export async function createBanner(bannerData: {
  title: string;
  image_url: string;
  link_url?: string;
  display_order: number;
  is_active?: boolean;
  description?: string;
  country?: string | null;
}) {
  await requirePermission("apps", "create");
  try {
    // 필수 필드 검증 (image_url만 필수)
    if (!bannerData.image_url) {
      return { success: false, error: "이미지 URL은 필수입니다." };
    }

    // 실제 DB 구조에 맞게 처리
    // 실제 컬럼: image, href, position, translations, is_active, country, from_date, to_date, updated_at
    // id는 bigserial로 자동 생성되므로 명시적으로 지정하지 않음
    const insertData: any = {
      position: bannerData.display_order || 0,
      is_active: bannerData.is_active !== undefined ? bannerData.is_active : true,
      updated_at: new Date(),
    };

    // image는 JSON 형식으로 저장: {"url": "..."}
    if (bannerData.image_url) {
      insertData.image = {
        url: bannerData.image_url,
      };
    }

    // href (link_url)
    if (bannerData.link_url) {
      insertData.href = bannerData.link_url;
    }

    // country (국가)
    if (bannerData.country) {
      insertData.country = bannerData.country;
    }

    // translations JSON에 title, description 포함
    if (bannerData.title || bannerData.description) {
      insertData.translations = {
        ko: {
          title: bannerData.title || "",
          description: bannerData.description || "",
        },
      };
    }

    // Raw SQL을 사용하여 INSERT
    // 실제 DB에 시퀀스가 없으므로 max id + 1로 새 id 생성
    // JSONB 필드는 JSON.stringify로 변환 후 ::jsonb로 캐스팅
    const imageJson = insertData.image ? JSON.stringify(insertData.image) : null;
    const translationsJson = insertData.translations
      ? JSON.stringify(insertData.translations)
      : null;
    const updatedAt =
      insertData.updated_at instanceof Date
        ? insertData.updated_at.toISOString()
        : new Date().toISOString();

    const result = await db.execute(sql`
      INSERT INTO banners (id, image, href, position, translations, is_active, country, updated_at)
      VALUES (
        (SELECT COALESCE(MAX(id), 0) + 1 FROM banners),
        ${imageJson}::jsonb,
        ${insertData.href || null},
        ${insertData.position},
        ${translationsJson}::jsonb,
        ${insertData.is_active},
        ${insertData.country || null},
        ${updatedAt}::timestamp
      )
      RETURNING *
    `);

    const data = (result as any[])[0];
    if (!data) {
      return { success: false, error: "배너 생성에 실패했습니다." };
    }

    // Date를 string으로 변환하여 직렬화 가능하게 만듦
    const serializedData = {
      ...data,
      created_at:
        data.updated_at instanceof Date
          ? data.updated_at.toISOString()
          : String(data.updated_at || ""),
      updated_at:
        data.updated_at instanceof Date
          ? data.updated_at.toISOString()
          : String(data.updated_at || ""),
    };

    return { success: true, data: serializedData };
  } catch (error: any) {
    console.error("배너 생성 실패:", error);
    console.error("에러 상세:", {
      message: error.message,
      code: error.code,
      detail: error.detail,
    });
    return { success: false, error: error.message || "배너 생성에 실패했습니다." };
  }
}

/**
 * 배너 정보 업데이트
 * 실제 DB의 banners 테이블 업데이트
 */
export async function updateBanner(
  bannerId: string,
  updates: {
    title?: string;
    image_url?: string;
    link_url?: string;
    display_order?: number;
    is_active?: boolean;
    description?: string;
    country?: string | null;
  }
) {
  await requirePermission("apps", "update");
  try {
    if (!bannerId) {
      return { success: false, error: "배너 ID가 필요합니다." };
    }

    // 업데이트할 데이터 구성 (실제 DB 컬럼에 맞게)
    // 실제 컬럼: image, href, position, translations, is_active, country, from_date, to_date, updated_at
    const updateData: any = {
      updatedAt: new Date(),
    };

    // 실제 DB에 있는 컬럼만 업데이트
    if (updates.image_url !== undefined) {
      // image는 JSON 형식으로 저장: {"url": "..."}
      updateData.image = {
        url: updates.image_url,
      };
    }
    if (updates.link_url !== undefined) updateData.href = updates.link_url || null;
    if (updates.display_order !== undefined) updateData.position = updates.display_order;
    if (updates.is_active !== undefined) updateData.isActive = updates.is_active;
    if (updates.country !== undefined) updateData.country = updates.country || null;

    // translations 업데이트 (title, description 포함)
    if (updates.title !== undefined || updates.description !== undefined) {
      // 기존 translations 가져오기
      const [existing] = await db
        .select({ translations: banners.translations })
        .from(banners)
        .where(eq(banners.id, bannerId))
        .limit(1);

      let translations: any = existing?.translations || {};
      if (typeof translations === "string") {
        try {
          translations = JSON.parse(translations);
        } catch {
          translations = {};
        }
      }

      if (!translations.ko) translations.ko = {};
      if (updates.title !== undefined) translations.ko.title = updates.title;
      if (updates.description !== undefined) translations.ko.description = updates.description;

      updateData.translations = translations;
    }

    const [data] = await db
      .update(banners)
      .set(updateData)
      .where(eq(banners.id, bannerId))
      .returning();

    if (!data) {
      return { success: false, error: "배너를 찾을 수 없습니다." };
    }

    // Date를 string으로 변환하여 직렬화 가능하게 만듦
    const serializedData = {
      ...data,
      created_at:
        (data as any).updatedAt instanceof Date
          ? (data as any).updatedAt.toISOString()
          : String((data as any).updatedAt || ""),
      updated_at:
        (data as any).updatedAt instanceof Date
          ? (data as any).updatedAt.toISOString()
          : String((data as any).updatedAt || ""),
    };

    return { success: true, data: serializedData };
  } catch (error: any) {
    console.error("배너 업데이트 실패:", error);
    console.error("에러 상세:", {
      message: error.message,
      code: error.code,
      detail: error.detail,
    });
    return { success: false, error: error.message || "배너 업데이트에 실패했습니다." };
  }
}

/**
 * 배너 삭제
 * 실제 DB의 banners 테이블에서 삭제
 */
export async function deleteBanner(bannerId: string, imageUrl?: string) {
  await requirePermission("apps", "delete");
  try {
    if (!bannerId) {
      return { success: false, error: "배너 ID가 필요합니다." };
    }

    // 이미지가 있으면 먼저 삭제 (에러가 나도 DB 삭제는 진행)
    if (imageUrl) {
      try {
        await deleteBannerImage(imageUrl);
      } catch (imageError) {
        console.warn("이미지 삭제 실패 (DB 삭제는 계속 진행):", imageError);
      }
    }

    const result = await db
      .delete(banners)
      .where(eq(banners.id, bannerId))
      .returning();

    if (!result || result.length === 0) {
      return { success: false, error: "배너를 찾을 수 없습니다." };
    }

    return { success: true };
  } catch (error: any) {
    console.error("배너 삭제 실패:", error);
    console.error("에러 상세:", {
      message: error.message,
      code: error.code,
      detail: error.detail,
    });
    return { success: false, error: error.message || "배너 삭제에 실패했습니다." };
  }
}

/**
 * 배너 활성화/비활성화 토글
 */
export async function toggleBannerStatus(bannerId: string, isActive: boolean) {
  await requirePermission("apps", "update");
  try {
    const [data] = await db
      .update(banners)
      .set({
        isActive: isActive,
      })
      .where(eq(banners.id, bannerId))
      .returning();

    if (!data) {
      return { success: false, error: "배너를 찾을 수 없습니다." };
    }

    // Date를 string으로 변환하여 직렬화 가능하게 만듦
    const serializedData = {
      ...data,
      created_at:
        (data as any).updatedAt instanceof Date
          ? (data as any).updatedAt.toISOString()
          : String((data as any).updatedAt || ""),
      updated_at:
        (data as any).updatedAt instanceof Date
          ? (data as any).updatedAt.toISOString()
          : String((data as any).updatedAt || ""),
    };

    return { success: true, data: serializedData };
  } catch (error: any) {
    console.error("배너 상태 변경 실패:", error);
    return { success: false, error: error.message || "배너 상태 변경에 실패했습니다." };
  }
}

/**
 * 배너 순서 변경
 */
export async function updateBannerOrder(bannerId: string, newOrder: number) {
  await requirePermission("apps", "update");
  try {
    const [data] = await db
      .update(banners)
      .set({
        position: newOrder,
      })
      .where(eq(banners.id, bannerId))
      .returning();

    if (!data) {
      return { success: false, error: "배너를 찾을 수 없습니다." };
    }

    // Date를 string으로 변환하여 직렬화 가능하게 만듦
    const serializedData = {
      ...data,
      created_at:
        (data as any).updatedAt instanceof Date
          ? (data as any).updatedAt.toISOString()
          : String((data as any).updatedAt || ""),
      updated_at:
        (data as any).updatedAt instanceof Date
          ? (data as any).updatedAt.toISOString()
          : String((data as any).updatedAt || ""),
    };

    return { success: true, data: serializedData };
  } catch (error: any) {
    console.error("배너 순서 변경 실패:", error);
    return { success: false, error: error.message || "배너 순서 변경에 실패했습니다." };
  }
}

/**
 * 배너 순서 일괄 업데이트
 */
export async function updateBannerOrders(updates: { id: string; display_order: number }[]) {
  await requirePermission("apps", "update");
  try {
    // 트랜잭션으로 처리
    await db.transaction(async (tx) => {
      for (const update of updates) {
        await tx
          .update(banners)
          .set({
            position: update.display_order,
          })
          .where(eq(banners.id, update.id));
      }
    });

    return { success: true };
  } catch (error: any) {
    console.error("배너 순서 일괄 업데이트 실패:", error);
    return { success: false, error: error.message || "배너 순서 일괄 업데이트에 실패했습니다." };
  }
}
