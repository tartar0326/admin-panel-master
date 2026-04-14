"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { normalizeRows } from "@/lib/normalize";
import { banners } from "@drizzle/schemas";
import { asc, eq, sql } from "drizzle-orm";

/** DB banners 테이블 row (execute 결과 정규화용) */
interface BannerRow {
  id?: unknown;
  translations?: unknown;
  image?: unknown;
  updated_at?: unknown;
  from_date?: unknown;
  to_date?: unknown;
  href?: unknown;
  position?: unknown;
  is_active?: unknown;
  country?: unknown;
  [key: string]: unknown;
}

/**
 * 모든 메인 배너 목록 조회 (순서대로)
 */
/**
 * 모든 메인 배너 목록 조회 (순서대로)
 * 실제 DB의 banners 테이블에서 조회
 */
export async function getAllBanners() {
  await requirePermission("apps", "read");
  try {
    const rawData = await db.execute(sql`
      SELECT * FROM banners 
      ORDER BY COALESCE(position, 0) ASC, updated_at DESC
    `);

    const data = normalizeRows<BannerRow>(rawData);

    // Date를 string으로 변환 (직렬화 가능하게)
    // 실제 DB 컬럼명에 맞게 매핑
    const mappedData = data.map((item: BannerRow, idx: number) => {
      // translations JSON에서 title, description 추출
      let title = "";
      let description = "";
      if (item.translations) {
        try {
          const translations =
            typeof item.translations === "string"
              ? JSON.parse(item.translations)
              : item.translations;

          // translations가 객체인 경우 (예: {ko: {title: "...", description: "..."}})
          if (translations && typeof translations === "object") {
            // 한국어 우선, 없으면 첫 번째 언어 사용
            const lang = translations.ko || translations.en || Object.values(translations)[0];
            if (lang && typeof lang === "object") {
              title = lang.title || lang.name || "";
              description = lang.description || lang.desc || "";
            } else if (typeof translations === "string") {
              title = translations;
            }
          }
        } catch {
          // translations 파싱 실패 시 무시
        }
      }

      // image JSON에서 url 추출
      let imageUrl = "";
      if (item.image !== null && item.image !== undefined) {
        try {
          let imageData: any = item.image;

          if (typeof item.image === "string") {
            if (item.image.trim()) {
              try {
                imageData = JSON.parse(item.image);
              } catch {
                imageUrl = item.image;
              }
            }
          }

          if (imageData && typeof imageData === "object" && !Array.isArray(imageData)) {
            if (imageData.url) {
              imageUrl = String(imageData.url);
            } else {
              imageUrl = JSON.stringify(imageData);
            }
          } else if (typeof item.image === "string" && !imageUrl) {
            imageUrl = item.image;
          }
        } catch (e) {
          if (process.env.NODE_ENV === "development") {
            console.error(`[getAllBanners] image 처리 오류 [${idx}]:`, e);
          }
          imageUrl = String(item.image);
        }
      }

      const updated_at =
        item.updated_at instanceof Date
          ? item.updated_at.toISOString()
          : item.updated_at
            ? String(item.updated_at)
            : "";
      const from_date =
        item.from_date instanceof Date
          ? item.from_date.toISOString()
          : item.from_date
            ? String(item.from_date)
            : null;
      const to_date =
        item.to_date instanceof Date
          ? item.to_date.toISOString()
          : item.to_date
            ? String(item.to_date)
            : null;

      // 실제 DB 컬럼명에 맞게 매핑
      // image_url이 있으면 배너로 인식 (title은 선택사항)
      const mapped = {
        id: String(item.id || ""),
        title: title || `배너 ${idx + 1}`, // title이 없으면 기본값 설정
        image_url: imageUrl || "", // image_url이 없어도 빈 문자열로 설정
        link_url: item.href ? String(item.href) : null,
        description: description || null,
        display_order: Number(item.position || 0),
        is_active: item.is_active !== undefined ? Boolean(item.is_active) : true,
        country: item.country ? String(item.country) : null,
        from_date,
        to_date,
        created_at: updated_at, // UI 호환성을 위해 created_at에도 updated_at 값 사용
        updated_at: updated_at,
      };

      return mapped;
    });

    return mappedData;
  } catch (error: unknown) {
    if (process.env.NODE_ENV === "development") {
      console.error("배너 목록 조회 오류:", error);
    }
    return [];
  }
}

/**
 * 활성화된 메인 배너 목록 조회
 */
export async function getActiveBanners() {
  await requirePermission("apps", "read");
  try {
    const rawData = await db.execute(sql`
      SELECT * FROM banners 
      WHERE is_active = true 
      ORDER BY COALESCE(position, 0) ASC, updated_at DESC
    `);
    const data = normalizeRows<BannerRow>(rawData);
    return data.map((item: BannerRow) => {
      // translations JSON에서 title, description 추출
      let title = "";
      let description = "";
      if (item.translations) {
        try {
          const translations =
            typeof item.translations === "string"
              ? JSON.parse(item.translations)
              : item.translations;

          if (translations && typeof translations === "object") {
            const lang = translations.ko || translations.en || Object.values(translations)[0];
            if (lang && typeof lang === "object") {
              title = lang.title || lang.name || "";
              description = lang.description || lang.desc || "";
            }
          }
        } catch (e) {
          if (process.env.NODE_ENV === "development") console.warn("translations 파싱 실패:", e);
        }
      }

      // image JSON에서 url 추출
      let imageUrl = "";
      if (item.image) {
        try {
          const imageData = typeof item.image === "string" ? JSON.parse(item.image) : item.image;

          if (imageData && typeof imageData === "object" && imageData.url) {
            imageUrl = String(imageData.url);
          } else if (typeof item.image === "string") {
            imageUrl = item.image;
          }
        } catch (e) {
          imageUrl = String(item.image);
        }
      }

      const updated_at =
        item.updated_at instanceof Date
          ? item.updated_at.toISOString()
          : item.updated_at
            ? String(item.updated_at)
            : "";

      return {
        id: String(item.id || ""),
        title: title || "",
        image_url: imageUrl,
        link_url: item.href ? String(item.href) : null,
        description: description || null,
        display_order: Number(item.position || 0),
        is_active: Boolean(item.is_active),
        country: item.country ? String(item.country) : null,
        created_at: updated_at,
        updated_at: updated_at,
      };
    });
  } catch (error) {
    console.error("활성 배너 목록 조회 오류:", error);
    return [];
  }
}

/**
 * 특정 배너 상세 정보 조회
 */
export async function getBannerById(bannerId: string) {
  await requirePermission("apps", "read");
  try {
    const rawData = await db.execute(sql`
      SELECT * FROM banners WHERE id = ${bannerId} LIMIT 1
    `);
    const data = normalizeRows<BannerRow>(rawData);
    const banner = data[0];

    if (!banner) return null;

    // translations JSON에서 title, description 추출
    let title = "";
    let description = "";
    if (banner.translations) {
      try {
        const translations =
          typeof banner.translations === "string"
            ? JSON.parse(banner.translations)
            : banner.translations;

        if (translations && typeof translations === "object") {
          const lang = translations.ko || translations.en || Object.values(translations)[0];
          if (lang && typeof lang === "object") {
            title = lang.title || lang.name || "";
            description = lang.description || lang.desc || "";
          }
        }
      } catch (e) {
        if (process.env.NODE_ENV === "development") console.warn("translations 파싱 실패:", e);
      }
    }

    // image JSON에서 url 추출
    let imageUrl = "";
    if (banner.image) {
      try {
        const imageData =
          typeof banner.image === "string" ? JSON.parse(banner.image) : banner.image;

        if (imageData && typeof imageData === "object" && imageData.url) {
          imageUrl = String(imageData.url);
        } else if (typeof banner.image === "string") {
          imageUrl = banner.image;
        }
      } catch (e) {
        imageUrl = String(banner.image);
      }
    }

    const updated_at =
      banner.updated_at instanceof Date
        ? banner.updated_at.toISOString()
        : banner.updated_at
          ? String(banner.updated_at)
          : "";

    // 실제 DB 컬럼에 맞게 매핑
    return {
      id: String(banner.id || ""),
      title: title || "",
      image_url: imageUrl,
      link_url: banner.href ? String(banner.href) : null,
      description: description || null,
      display_order: Number(banner.position || 0),
      is_active: Boolean(banner.is_active),
      country: banner.country ? String(banner.country) : null,
      created_at: updated_at,
      updated_at: updated_at,
    };
  } catch (error) {
    console.error("배너 상세 조회 실패:", error);
    return null;
  }
}
