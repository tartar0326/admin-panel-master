import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

/**
 * DELETE /api/markets/[id]/delete-all-products
 * 해당 마켓의 모든 상품을 소프트 삭제 (KR + VN 모두)
 * VN 클론은 originProductId로 연결된 것까지 함께 삭제
 */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: marketId } = await context.params;

  try {
    // 1. 해당 마켓의 활성 상품 ID 수집
    const activeProducts = await db.execute<{ id: string }>(sql`
      SELECT id::text AS id FROM products
      WHERE market_id = ${marketId}::bigint
        AND is_deleted = false
    `);

    if (activeProducts.length === 0) {
      return NextResponse.json({ message: "삭제할 상품이 없습니다.", deletedKr: 0, deletedVn: 0 });
    }

    const productIds = activeProducts.map((r) => r.id);
    const idList = sql.join(productIds.map((id) => sql`${id}`), sql.raw(", "));

    // 2. VN 클론 소프트 삭제 (originProductId 기준)
    const vnDeleted = await db.execute<{ id: string }>(sql`
      UPDATE products
      SET is_deleted = true, is_active = false, is_published = false
      WHERE is_deleted = false
        AND country = 'VN'
        AND meta->>'originProductId' IN (${idList})
      RETURNING id::text AS id
    `);

    // 3. 해당 마켓 상품 전체 소프트 삭제
    const krDeleted = await db.execute<{ id: string }>(sql`
      UPDATE products
      SET is_deleted = true, is_active = false, is_published = false
      WHERE market_id = ${marketId}::bigint
        AND is_deleted = false
      RETURNING id::text AS id
    `);

    console.log(`[delete-all-products] market=${marketId} → 마켓 ${krDeleted.length}개, VN ${vnDeleted.length}개 소프트 삭제`);

    return NextResponse.json({
      message: "삭제 완료",
      deletedKr: krDeleted.length,
      deletedVn: vnDeleted.length,
      totalDeleted: krDeleted.length + vnDeleted.length,
    });
  } catch (err: any) {
    console.error("[delete-all-products] 오류:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
