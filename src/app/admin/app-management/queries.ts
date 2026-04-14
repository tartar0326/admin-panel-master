"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { normalizeRows } from "@/lib/normalize";
import { sql } from "drizzle-orm";

// 바이어(customer) 목록 조회 (조작용만 - @dummy.com으로 끝나는 이메일)
export async function getBuyers(country?: "KR" | "VN", limit = 50, offset = 0) {
  await requirePermission("app_management", "read");
  try {
    let query;
    if (country) {
      query = sql`
        SELECT 
          p.id::text as id,
          p.email,
          p.role::text as role,
          p.country::text as country,
          p.language::text as language,
          p.currency::text as currency,
          p.created_at,
          p.updated_at,
          COALESCE((SELECT raw_user_meta_data->>'name' FROM auth.users WHERE id = p.id), '') as name,
          (SELECT COUNT(*) FROM market_followers mf WHERE mf.customer_id = p.id) as follow_count,
          (SELECT COUNT(*) FROM reviews r WHERE r.customer_id = p.id) as review_count,
          (SELECT COUNT(*) FROM wishlist w WHERE w.customer_id = p.id) as wishlist_count
        FROM profiles p
        WHERE p.role = 'customer'::app_role
          AND p.email LIKE '%@dummy.com'
          AND p.country = ${country}::country
        ORDER BY p.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `;
    } else {
      query = sql`
        SELECT 
          p.id::text as id,
          p.email,
          p.role::text as role,
          p.country::text as country,
          p.language::text as language,
          p.currency::text as currency,
          p.created_at,
          p.updated_at,
          COALESCE((SELECT raw_user_meta_data->>'name' FROM auth.users WHERE id = p.id), '') as name,
          (SELECT COUNT(*) FROM market_followers mf WHERE mf.customer_id = p.id) as follow_count,
          (SELECT COUNT(*) FROM reviews r WHERE r.customer_id = p.id) as review_count,
          (SELECT COUNT(*) FROM wishlist w WHERE w.customer_id = p.id) as wishlist_count
        FROM profiles p
        WHERE p.role = 'customer'::app_role
          AND p.email LIKE '%@dummy.com'
        ORDER BY p.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `;
    }

    const result = await db.execute(query);
    return normalizeRows(result);
  } catch (error: unknown) {
    console.error("바이어 목록 조회 오류:", error);
    return [];
  }
}

// 바이어(customer) 총 수 (조작용만)
export async function getBuyerCount(country?: "KR" | "VN") {
  await requirePermission("app_management", "read");
  try {
    let query;
    if (country) {
      query = sql`
        SELECT COUNT(*) as count 
        FROM profiles 
        WHERE role = 'customer'::app_role 
          AND email LIKE '%@dummy.com'
          AND country = ${country}::country
      `;
    } else {
      query = sql`
        SELECT COUNT(*) as count 
        FROM profiles 
        WHERE role = 'customer'::app_role 
          AND email LIKE '%@dummy.com'
      `;
    }

    const result = await db.execute(query);
    const rows = normalizeRows<{ count?: string | number }>(result);
    return Number(rows[0]?.count ?? 0);
  } catch (error) {
    console.error("바이어 수 조회 오류:", error);
    return 0;
  }
}

// 마켓 목록 조회 (팔로우 추가용)
export async function getMarkets() {
  await requirePermission("app_management", "read");
  try {
    const result = await db.execute(sql`
      SELECT 
        m.id::text as id,
        m.tag,
        m.country::text as country,
        m.status::text as status,
        (SELECT name FROM market_names mn WHERE mn.market_id = m.id AND mn.language = 'ko' LIMIT 1) as name_ko,
        (SELECT COUNT(*) FROM market_followers mf WHERE mf.market_id = m.id) as follower_count
      FROM markets m
      WHERE m.status = 'verified'::market_status
      ORDER BY m.tag ASC
    `);

    return normalizeRows(result);
  } catch (error) {
    console.error("마켓 목록 조회 오류:", error);
    return [];
  }
}

// 상품 목록 조회 (리뷰/찜 추가용)
export async function getProducts(marketId?: string, limit = 100) {
  await requirePermission("app_management", "read");
  try {
    let query;
    if (marketId) {
      query = sql`
        SELECT 
          p.id::text as id,
          p.market_id::text as market_id,
          (SELECT name FROM market_names mn WHERE mn.market_id = p.market_id AND mn.language = 'ko' LIMIT 1) as market_name,
          p.display_name as name_ko,
          p.display_name_translations->>'en' as name_en,
          p.is_active,
          p.is_published,
          (SELECT COUNT(*) FROM wishlist w WHERE w.product_id = p.id) as wishlist_count,
          (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) as review_count
        FROM products p
        WHERE p.market_id = ${BigInt(marketId)} AND p.is_active = true AND p.is_published = true
        ORDER BY p.created_at DESC
        LIMIT ${limit}
      `;
    } else {
      query = sql`
        SELECT 
          p.id::text as id,
          p.market_id::text as market_id,
          (SELECT name FROM market_names mn WHERE mn.market_id = p.market_id AND mn.language = 'ko' LIMIT 1) as market_name,
          p.display_name as name_ko,
          p.display_name_translations->>'en' as name_en,
          p.is_active,
          p.is_published,
          (SELECT COUNT(*) FROM wishlist w WHERE w.product_id = p.id) as wishlist_count,
          (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) as review_count
        FROM products p
        WHERE p.is_active = true AND p.is_published = true
        ORDER BY p.created_at DESC
        LIMIT ${limit}
      `;
    }
    const result = await db.execute(query);
    return normalizeRows(result);
  } catch (error) {
    console.error("상품 목록 조회 오류:", error);
    return [];
  }
}

// 특정 바이어의 팔로우 목록
export async function getBuyerFollows(buyerId: string) {
  await requirePermission("app_management", "read");
  try {
    const result = await db.execute(sql`
      SELECT 
        mf.id::text as id,
        mf.market_id::text as market_id,
        mf.created_at,
        m.tag as market_tag,
        (SELECT name FROM market_names mn WHERE mn.market_id = m.id AND mn.language = 'ko' LIMIT 1) as market_name
      FROM market_followers mf
      JOIN markets m ON m.id = mf.market_id
      WHERE mf.customer_id = ${buyerId}::uuid
      ORDER BY mf.created_at DESC
    `);

    return normalizeRows(result);
  } catch (error) {
    console.error("바이어 팔로우 목록 조회 오류:", error);
    return [];
  }
}

// 특정 바이어의 리뷰 목록
export async function getBuyerReviews(buyerId: string) {
  await requirePermission("app_management", "read");
  try {
    const result = await db.execute(sql`
      SELECT 
        r.id::text as id,
        r.product_id::text as product_id,
        r.rating,
        r.content,
        r.images,
        r.is_hidden,
        r.created_at,
        p.display_name as product_name
      FROM reviews r
      LEFT JOIN products p ON p.id = r.product_id
      WHERE r.customer_id = ${buyerId}::uuid
      ORDER BY r.created_at DESC
    `);

    return normalizeRows(result);
  } catch (error) {
    console.error("바이어 리뷰 목록 조회 오류:", error);
    return [];
  }
}

// 특정 바이어의 찜 목록
export async function getBuyerWishlist(buyerId: string) {
  await requirePermission("app_management", "read");
  try {
    const result = await db.execute(sql`
      SELECT 
        w.id::text as id,
        w.product_id::text as product_id,
        w.created_at,
        p.display_name as product_name,
        (SELECT name FROM market_names mn WHERE mn.market_id = p.market_id AND mn.language = 'ko' LIMIT 1) as market_name
      FROM wishlist w
      JOIN products p ON p.id = w.product_id
      WHERE w.customer_id = ${buyerId}::uuid
      ORDER BY w.created_at DESC
    `);

    return normalizeRows(result);
  } catch (error) {
    console.error("바이어 찜 목록 조회 오류:", error);
    return [];
  }
}
