"use server";

import { db } from "@/lib/db";
import { requirePermission, getSession } from "@/lib/auth";
import { markets, marketNames, marketSellers } from "@drizzle/schemas";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { generateSnowflakeId } from "@/lib/snowflake";
import { supabaseAdmin } from "@/lib/supabaseClient";

// ── 헬퍼 ──────────────────────────────────────────────────────────

/** trg_on_profile_update 트리거를 일시 비활성화한 채 fn 실행 */
async function withTriggerDisabled<T>(fn: () => Promise<T>): Promise<T> {
  await db.execute(sql`ALTER TABLE profiles DISABLE TRIGGER trg_on_profile_update`);
  try {
    return await fn();
  } finally {
    await db.execute(sql`ALTER TABLE profiles ENABLE TRIGGER trg_on_profile_update`);
  }
}

/** auth.users raw_user_meta_data에 patch 병합 */
async function patchAuthMetadata(userId: string, patch: Record<string, string>) {
  const json = JSON.stringify(patch);
  await db.execute(sql`
    UPDATE auth.users
    SET raw_user_meta_data = raw_user_meta_data || ${json}::jsonb
    WHERE id = ${userId}::uuid
  `);
}

/** profiles.role → seller 보정 + auth metadata 보정 (트리거 비활성화 포함) */
async function ensureSellerProfile(
  userId: string,
  opts: { country?: string; lang?: string; curr?: string; phone?: string } = {}
) {
  const country = opts.country ?? "KR";
  const lang = opts.lang ?? (country === "KR" ? "ko" : "vi");
  const curr = opts.curr ?? (country === "KR" ? "KRW" : "VND");
  const phone = opts.phone ?? "000-0000-0000";

  await withTriggerDisabled(async () => {
    await db.execute(sql`
      UPDATE profiles
      SET role = 'seller'::app_role, country = ${country}::country,
          language = ${lang}::language, currency = ${curr}::currency, updated_at = now()
      WHERE id = ${userId}::uuid
    `);
    await patchAuthMetadata(userId, { role: "seller", country, language: lang, currency: curr, phone_number: phone });
  });
}

const revalidate = () => revalidatePath("/admin/beauty-markets");

// ── 타입 ──────────────────────────────────────────────────────────

export interface BeautyMarket {
  id: string;
  tag: string;
  enName: string | null;
  country: string;
  status: string;
  isActive: boolean;
  logo: { url: string; alt?: string };
  banner: { url: string; alt?: string };
  descriptions: { ko?: string; en?: string; vi?: string };
  createdAt: string;
  sellerCount: number;
}

export interface MarketSeller {
  marketSellerId: string;
  sellerId: string;
  email: string;
  realName: string;
  role: string;
  assignedBy: string | null;
  createdAt: string;
  assignedMarketCount: number;
}

export interface SellerSearchResult {
  id: string;
  email: string;
  realName: string;
  country: string;
  role: string;
  marketCount: number;
}

// ── 조회 ──────────────────────────────────────────────────────────

export async function getBeautyMarkets(): Promise<BeautyMarket[]> {
  await requirePermission("markets", "read");

  const rows = await db.execute<{
    id: string; tag: string; en_name: string | null;
    country: string; status: string; is_active: boolean;
    logo: any; banner: any; descriptions: any;
    created_at: string; seller_count: string;
  }>(sql`
    SELECT m.id::text, m.tag, m.en_name, m.country, m.status, m.is_active,
      m.logo, m.banner, m.descriptions, m.created_at,
      COALESCE((SELECT count(*) FROM market_sellers ms WHERE ms.market_id = m.id), 0)::text AS seller_count
    FROM markets m WHERE m.type = 'beauty_brand'
    ORDER BY m.created_at DESC
  `);

  return rows.map((r) => ({
    id: r.id, tag: r.tag, enName: r.en_name, country: r.country,
    status: r.status, isActive: r.is_active,
    logo: r.logo ?? { url: "" }, banner: r.banner ?? { url: "" },
    descriptions: r.descriptions ?? {}, createdAt: r.created_at,
    sellerCount: Number(r.seller_count),
  }));
}

export async function getMarketSellers(marketId: string): Promise<MarketSeller[]> {
  await requirePermission("markets", "read");

  const rows = await db.execute<{
    ms_id: string; seller_id: string; email: string; real_name: string;
    role: string; assigned_by: string | null; created_at: string; market_count: string;
  }>(sql`
    SELECT ms.id::text AS ms_id, ms.seller_id, s.email, s.real_name,
      COALESCE(p.role::text, 'unknown') AS role, ms.assigned_by::text, ms.created_at,
      (SELECT count(*) FROM market_sellers ms2 WHERE ms2.seller_id = ms.seller_id)::text AS market_count
    FROM market_sellers ms
    JOIN sellers s ON s.id = ms.seller_id
    LEFT JOIN profiles p ON p.id = ms.seller_id
    WHERE ms.market_id = ${marketId}::bigint
    ORDER BY ms.created_at DESC
  `);

  return rows.map((r) => ({
    marketSellerId: r.ms_id, sellerId: r.seller_id, email: r.email,
    realName: r.real_name, role: r.role, assignedBy: r.assigned_by,
    createdAt: r.created_at, assignedMarketCount: Number(r.market_count),
  }));
}

export async function searchSellers(query: string): Promise<SellerSearchResult[]> {
  await requirePermission("markets", "read");
  if (!query || query.length < 2) return [];

  const q = `%${query}%`;
  const rows = await db.execute<{
    id: string; email: string; real_name: string; country: string;
    role: string; market_count: string;
  }>(sql`
    SELECT s.id::text, s.email, s.real_name, s.country,
      COALESCE(p.role::text, 'unknown') AS role,
      (SELECT count(*) FROM market_sellers ms WHERE ms.seller_id = s.id)::text AS market_count
    FROM sellers s LEFT JOIN profiles p ON p.id = s.id
    WHERE (s.email ILIKE ${q} OR s.real_name ILIKE ${q}) AND s.status = 'active'
    ORDER BY s.real_name LIMIT 20
  `);

  return rows.map((r) => ({
    id: r.id, email: r.email, realName: r.real_name, country: r.country,
    role: r.role, marketCount: Number(r.market_count),
  }));
}

// ── 마켓 생성 ──────────────────────────────────────────────────────

export interface CreateBeautyMarketInput {
  tag: string;
  enName: string;
  country: "KR" | "VN";
  descriptions: { ko?: string; en?: string; vi?: string };
  logoUrl: string;
  bannerUrl: string;
}

export async function createBeautyMarket(
  data: CreateBeautyMarketInput
): Promise<{ success: boolean; error?: string; marketId?: string }> {
  await requirePermission("markets", "create");
  try {
    const dup = await db.execute<{ cnt: string }>(sql`SELECT count(*)::text AS cnt FROM markets WHERE tag = ${data.tag}`);
    if (Number(dup[0]?.cnt) > 0) return { success: false, error: `태그 "${data.tag}"가 이미 사용 중입니다.` };

    if (data.enName) {
      const enDup = await db.execute<{ cnt: string }>(sql`SELECT count(*)::text AS cnt FROM markets WHERE en_name = ${data.enName}`);
      if (Number(enDup[0]?.cnt) > 0) return { success: false, error: `영문 이름 "${data.enName}"이 이미 사용 중입니다.` };
    }

    const marketId = generateSnowflakeId();
    await db.transaction(async (tx) => {
      await tx.insert(markets).values({
        id: marketId, tag: data.tag, enName: data.enName || data.tag,
        country: data.country, status: "verified", type: "beauty_brand", isActive: true,
        logo: { url: data.logoUrl || "" }, banner: { url: data.bannerUrl || "" },
        descriptions: data.descriptions,
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      });
      for (const lang of ["ko", "en", "vi"] as const) {
        await tx.insert(marketNames).values({
          id: generateSnowflakeId(), marketId,
          name: data.descriptions[lang] || data.descriptions.ko || data.tag,
          language: lang, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
        });
      }
    });
    revalidate();
    return { success: true, marketId };
  } catch (err: any) {
    console.error("[createBeautyMarket]", err);
    return { success: false, error: err.message };
  }
}

// ── 마켓 수정 ──────────────────────────────────────────────────────

export interface UpdateBeautyMarketInput {
  marketId: string;
  tag: string;
  enName: string;
  country: "KR" | "VN";
  descriptions: { ko?: string; en?: string; vi?: string };
  logoUrl: string;
  bannerUrl: string;
  isActive: boolean;
}

export async function updateBeautyMarket(
  data: UpdateBeautyMarketInput
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("markets", "update");
  try {
    const dup = await db.execute<{ cnt: string }>(sql`SELECT count(*)::text AS cnt FROM markets WHERE tag = ${data.tag} AND id != ${data.marketId}::bigint`);
    if (Number(dup[0]?.cnt) > 0) return { success: false, error: `태그 "${data.tag}"가 이미 사용 중입니다.` };

    await db.transaction(async (tx) => {
      await tx.update(markets).set({
        tag: data.tag, enName: data.enName || data.tag, country: data.country,
        isActive: data.isActive, logo: { url: data.logoUrl || "" }, banner: { url: data.bannerUrl || "" },
        descriptions: data.descriptions, updatedAt: new Date().toISOString(),
      }).where(eq(markets.id, data.marketId));

      for (const lang of ["ko", "en", "vi"] as const) {
        const name = data.descriptions[lang] || data.descriptions.ko || data.tag;
        await tx.execute(sql`
          INSERT INTO market_names (id, market_id, name, language, created_at, updated_at)
          VALUES (${generateSnowflakeId()}::bigint, ${data.marketId}::bigint, ${name}, ${lang}, now(), now())
          ON CONFLICT (name, language) DO UPDATE SET name = ${name}, updated_at = now()
        `);
      }
    });
    revalidate();
    return { success: true };
  } catch (err: any) {
    console.error("[updateBeautyMarket]", err);
    return { success: false, error: err.message };
  }
}

// ── 셀러 배정 ──────────────────────────────────────────────────────

export async function assignSellerToBeautyMarket(
  marketId: string,
  sellerId: string
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("markets", "update");
  try {
    const session = await getSession();

    // 중복 체크
    const existing = await db.execute<{ cnt: string }>(sql`
      SELECT count(*)::text AS cnt FROM market_sellers WHERE market_id = ${marketId}::bigint AND seller_id = ${sellerId}::uuid
    `);
    if (Number(existing[0]?.cnt) > 0) return { success: false, error: "이미 배정된 셀러입니다." };

    // sellers 존재 확인
    const sellerCheck = await db.execute<{ id: string }>(sql`SELECT id::text FROM sellers WHERE id = ${sellerId}::uuid`);
    if (sellerCheck.length === 0) return { success: false, error: "sellers 테이블에 해당 계정이 없습니다." };

    // role 자동 보정
    const profRows = await db.execute<{ role: string }>(sql`SELECT role::text FROM profiles WHERE id = ${sellerId}::uuid`);
    if (profRows.length > 0 && profRows[0].role !== "seller") {
      await ensureSellerProfile(sellerId);
      console.warn(`[assignSeller] role 보정: ${sellerId} (${profRows[0].role} -> seller)`);
    }

    // assigned_by (어드민이 profiles에 없을 수 있음)
    let assignedBy: string | null = null;
    if (session?.userId) {
      const chk = await db.execute<{ id: string }>(sql`SELECT id::text FROM profiles WHERE id = ${session.userId}::uuid LIMIT 1`);
      if (chk.length > 0) assignedBy = session.userId;
    }

    // 마켓/셀러 정보 조회
    const [marketRow] = await db.execute<{ tag: string; country: string; name: string; type: string }>(sql`
      SELECT m.tag, m.country, COALESCE(m.descriptions->>'ko', m.tag) AS name, m.type FROM markets m WHERE m.id = ${marketId}::bigint
    `);
    const [sellerRow] = await db.execute<{ email: string; real_name: string; phone_number: string }>(sql`
      SELECT email, real_name, phone_number FROM sellers WHERE id = ${sellerId}::uuid
    `);

    await db.transaction(async (tx) => {
      await tx.insert(marketSellers).values({
        id: sql`generate_snowflake(now())`, marketId, sellerId, assignedBy,
        createdAt: new Date().toISOString(),
      });

      // 입점 신청서 자동 생성
      if (marketRow && sellerRow) {
        await tx.execute(sql`
          INSERT INTO market_verification_requests (
            id, requested_by, country, type, status, market_id,
            market_name, market_tag, market_styles,
            seller_realname, seller_email, seller_phone,
            business_type, business_name, business_representative_name,
            created_at, updated_at
          ) VALUES (
            generate_snowflake(now()), ${sellerId}::uuid, ${marketRow.country}, ${marketRow.type}, 'approved', ${marketId}::bigint,
            ${marketRow.name}, ${marketRow.tag}, ARRAY[]::text[],
            ${sellerRow.real_name}, ${sellerRow.email}, ${sellerRow.phone_number ?? ""},
            'individual', ${marketRow.name}, ${sellerRow.real_name}, now(), now()
          )
        `);
      }
    });

    revalidate();
    return { success: true };
  } catch (err: any) {
    console.error("[assignSeller]", err);
    return { success: false, error: err.message };
  }
}

// ── 셀러 배정 해제 ─────────────────────────────────────────────────

export async function unassignSellerFromBeautyMarket(
  marketSellerId: string
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("markets", "update");
  try {
    await db.delete(marketSellers).where(eq(marketSellers.id, marketSellerId));
    revalidate();
    return { success: true };
  } catch (err: any) {
    console.error("[unassignSeller]", err);
    return { success: false, error: err.message };
  }
}

// ── 셀러 계정 생성 ─────────────────────────────────────────────────

export interface CreateSellerInput {
  email: string;
  password: string;
  realName: string;
  phoneNumber: string;
  country: "KR" | "VN";
}

export async function createSellerAccount(
  data: CreateSellerInput
): Promise<{ success: boolean; error?: string; sellerId?: string }> {
  await requirePermission("accounts", "create");
  try {
    const lang = data.country === "KR" ? "ko" : "vi";
    const curr = data.country === "KR" ? "KRW" : "VND";

    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: {
        real_name: data.realName,
        phone_number: data.phoneNumber || "000-0000-0000",
        role: "seller", country: data.country, language: lang, currency: curr,
      },
    });

    if (authError || !authUser?.user) {
      console.error("[createSellerAccount] Auth:", authError?.message);
      return { success: false, error: authError?.message ?? "Auth 유저 생성 실패" };
    }

    const userId = authUser.user.id;

    // 트리거 기본값 보정
    try {
      await ensureSellerProfile(userId, { country: data.country, lang, curr, phone: data.phoneNumber || "000-0000-0000" });
    } catch (e: any) {
      console.error("[createSellerAccount] profiles 보정 실패:", e.message);
    }

    // sellers 보정
    try {
      await db.execute(sql`
        UPDATE sellers SET country = ${data.country}::country, real_name = ${data.realName},
          phone_number = ${data.phoneNumber || ""}, updated_at = now()
        WHERE id = ${userId}::uuid
      `);
    } catch (e: any) {
      console.error("[createSellerAccount] sellers 보정 실패:", e.message);
    }

    revalidate();
    return { success: true, sellerId: userId };
  } catch (err: any) {
    console.error("[createSellerAccount]", err);
    return { success: false, error: err.message };
  }
}

// ── 기존 계정 seller 보정 ───────────────────────────────────────────

export async function fixSellerRole(email: string): Promise<{ success: boolean; error?: string }> {
  await requirePermission("accounts", "update");
  try {
    // auth.users에서 직접 조회 (listUsers 대신 SQL)
    const authRows = await db.execute<{ id: string; raw_user_meta_data: any }>(sql`
      SELECT id::text, raw_user_meta_data FROM auth.users WHERE email = ${email} LIMIT 1
    `);
    if (authRows.length === 0) return { success: false, error: `Auth에 ${email} 유저가 없습니다.` };

    const userId = authRows[0].id;
    const meta = authRows[0].raw_user_meta_data ?? {};
    const phone = meta.phone_number || "000-0000-0000";

    // DB + auth metadata 보정
    await ensureSellerProfile(userId, { phone });

    // sellers upsert
    const realName = meta.real_name || email.split("@")[0];
    await db.execute(sql`
      INSERT INTO sellers (id, email, real_name, phone_number, country, status, verification_status, created_at, updated_at)
      VALUES (${userId}::uuid, ${email}, ${realName}, ${phone}, 'KR'::country, 'active', 'verified', now(), now())
      ON CONFLICT (id) DO UPDATE SET email = ${email}, real_name = ${realName}, status = 'active', verification_status = 'verified', updated_at = now()
    `);

    return { success: true };
  } catch (err: any) {
    console.error("[fixSellerRole]", err);
    return { success: false, error: err.message };
  }
}

// ── 셀러 상세 조회 ──────────────────────────────────────────────────

export interface SellerDetail {
  id: string;
  email: string;
  realName: string;
  phoneNumber: string | null;
  country: string;
  role: string;
  status: string;
  authMetadata: Record<string, any> | null;
  markets: { marketId: string; tag: string; name: string; type: string }[];
}

export async function getSellerDetail(sellerId: string): Promise<SellerDetail | null> {
  await requirePermission("markets", "read");

  const rows = await db.execute<{
    id: string; email: string; real_name: string; phone_number: string | null;
    country: string; role: string; status: string;
  }>(sql`
    SELECT s.id::text, s.email, s.real_name, s.phone_number, s.country,
      COALESCE(p.role::text, 'unknown') AS role, s.status
    FROM sellers s LEFT JOIN profiles p ON p.id = s.id
    WHERE s.id = ${sellerId}::uuid
  `);
  if (rows.length === 0) return null;
  const r = rows[0];

  let authMetadata: Record<string, any> | null = null;
  try {
    const { data } = await supabaseAdmin.auth.admin.getUserById(sellerId);
    authMetadata = data?.user?.user_metadata ?? null;
  } catch { /* ignore */ }

  const marketRows = await db.execute<{ market_id: string; tag: string; name: string; type: string }>(sql`
    SELECT m.id::text AS market_id, m.tag, COALESCE(m.descriptions->>'ko', m.tag) AS name, m.type
    FROM market_sellers ms JOIN markets m ON m.id = ms.market_id
    WHERE ms.seller_id = ${sellerId}::uuid ORDER BY ms.created_at DESC
  `);

  return {
    id: r.id, email: r.email, realName: r.real_name, phoneNumber: r.phone_number,
    country: r.country, role: r.role, status: r.status, authMetadata,
    markets: marketRows.map((m) => ({ marketId: m.market_id, tag: m.tag, name: m.name, type: m.type })),
  };
}
