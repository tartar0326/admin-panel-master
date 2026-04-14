import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export interface SkuCheckResult {
  sku: string;
  krExists: boolean;
  vnExists: boolean;
  krProductId?: string;
  vnProductId?: string;
  krDisplayName?: string;
  vnDisplayName?: string;
}

/**
 * POST /api/products/check-skus
 * body: { skus: string[], marketId: string }
 * SKU 목록을 받아 KR/VN 각각 존재 여부를 반환
 */
export async function POST(request: Request) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const { skus, marketId }: { skus: string[]; marketId: string } = body;
  if (!skus?.length || !marketId) {
    return NextResponse.json({ error: "skus, marketId 필수" }, { status: 400 });
  }

  // 중복 제거
  const uniqueSkus = [...new Set(skus)];

  try {
    const skuList = sql.join(uniqueSkus.map((s) => sql`${s}`), sql.raw(", "));

    // KR 상품 조회
    const krRows = await db.execute<{ sku: string; id: string; display_name: string }>(sql`
      SELECT meta->>'sku' AS sku, id::text AS id, display_name
      FROM products
      WHERE market_id = ${marketId}::bigint
        AND is_deleted = false
        AND meta->>'sku' IN (${skuList})
    `);

    const krMap = new Map<string, { id: string; displayName: string }>();
    for (const r of krRows) {
      if (r.sku) krMap.set(r.sku, { id: r.id, displayName: r.display_name });
    }

    // VN 클론 조회 (originProductId 기준)
    const vnMap = new Map<string, { id: string; displayName: string }>();
    if (krMap.size > 0) {
      const krIds = [...krMap.values()].map((v) => sql`${v.id}`);
      const krIdList = sql.join(krIds, sql.raw(", "));
      const vnRows = await db.execute<{ origin_id: string; id: string; display_name: string }>(sql`
        SELECT meta->>'originProductId' AS origin_id, id::text AS id, display_name
        FROM products
        WHERE is_deleted = false
          AND country = 'VN'
          AND meta->>'originProductId' IN (${krIdList})
      `);
      for (const v of vnRows) {
        // origin_id → sku 매핑
        for (const [sku, info] of krMap) {
          if (info.id === v.origin_id) {
            vnMap.set(sku, { id: v.id, displayName: v.display_name });
          }
        }
      }
    }

    // 전체 VN 마켓에서도 직접 SKU 조회 (KR 없이 VN만 있는 경우 대응)
    const vnDirectRows = await db.execute<{ sku: string; id: string; display_name: string }>(sql`
      SELECT meta->>'sku' AS sku, id::text AS id, display_name
      FROM products
      WHERE is_deleted = false
        AND country = 'VN'
        AND meta->>'sku' IN (${skuList})
    `);
    for (const r of vnDirectRows) {
      if (r.sku && !vnMap.has(r.sku)) {
        vnMap.set(r.sku, { id: r.id, displayName: r.display_name });
      }
    }

    const results: SkuCheckResult[] = uniqueSkus.map((sku) => {
      const kr = krMap.get(sku);
      const vn = vnMap.get(sku);
      return {
        sku,
        krExists: !!kr,
        vnExists: !!vn,
        krProductId: kr?.id,
        vnProductId: vn?.id,
        krDisplayName: kr?.displayName,
        vnDisplayName: vn?.displayName,
      };
    });

    return NextResponse.json({ results });
  } catch (err: any) {
    console.error("[check-skus] 오류:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
