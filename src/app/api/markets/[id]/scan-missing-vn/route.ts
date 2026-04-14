import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export type ScanMissingVnResult = {
  problematic: { sku: string; krProductId: string; displayName: string }[];
  cleanCount: number;
};

/**
 * POST /api/markets/:id/scan-missing-vn
 * Body: { skus: string[] }
 *
 * KR 상품은 있지만 VN 클론이 없는 상품을 감지하고,
 * 해당 KR 상품을 소프트 삭제(is_deleted=true, is_active=false, is_published=false)합니다.
 * 이후 upload-products API를 통해 재등록하면 KR+VN 모두 새로 생성됩니다.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const params = await context.params;
  const marketId = params.id;

  let body: { skus: string[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청" }, { status: 400 });
  }

  const { skus } = body;
  const validSkus = (skus ?? []).filter(
    (k) => k && !k.startsWith("AUTO-")
  );

  if (!validSkus.length) {
    return NextResponse.json({ problematic: [], cleanCount: 0 });
  }

  try {
    const skuList = sql.join(
      validSkus.map((k) => sql`${k}`),
      sql.raw(", ")
    );

    // 1. 해당 SKU를 가진 KR 상품 조회 (is_deleted=false)
    const krRows = await db.execute<{
      sku: string;
      id: string;
      display_name: string;
    }>(sql`
      SELECT meta->>'sku' AS sku, id::text AS id, display_name
      FROM products
      WHERE market_id = ${marketId}::bigint
        AND is_deleted = false
        AND country = 'KR'
        AND meta->>'sku' IN (${skuList})
    `);

    if (krRows.length === 0) {
      return NextResponse.json({ problematic: [], cleanCount: 0 });
    }

    // 2. VN 클론 존재 여부 확인 (meta->>'originProductId')
    const krIdsSql = krRows.map((r) => sql`${r.id}::bigint`);
    const krIdList = sql.join(krIdsSql, sql.raw(", "));

    const vnRows = await db.execute<{ origin_id: string }>(sql`
      SELECT meta->>'originProductId' AS origin_id
      FROM products
      WHERE market_id = ${marketId}::bigint
        AND is_deleted = false
        AND country = 'VN'
        AND (meta->>'originProductId')::bigint IN (${krIdList})
    `);

    const vnOriginIds = new Set(vnRows.map((v) => v.origin_id));

    // 3. VN 없는 KR 상품 목록 추출
    const problematic = krRows.filter((r) => !vnOriginIds.has(r.id));

    // 4. 문제 KR 상품 소프트 삭제
    if (problematic.length > 0) {
      const problemIdsSql = problematic.map((r) => sql`${r.id}::bigint`);
      const problemIdList = sql.join(problemIdsSql, sql.raw(", "));
      await db.execute(sql`
        UPDATE products
        SET is_deleted = true, is_active = false, is_published = false
        WHERE id IN (${problemIdList})
      `);
      console.log(
        `[scan-missing-vn] 소프트 삭제 완료: ${problematic.map((r) => r.sku).join(", ")}`
      );
    }

    return NextResponse.json({
      problematic: problematic.map((r) => ({
        sku: r.sku,
        krProductId: r.id,
        displayName: r.display_name,
      })),
      cleanCount: problematic.length,
    } satisfies ScanMissingVnResult);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[scan-missing-vn]", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
