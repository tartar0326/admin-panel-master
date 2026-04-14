import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

/**
 * 해당 마켓의 모든 상품을 일괄 진열처리:
 * - 상품: is_published = true, is_active = true (진열중)
 * - 옵션(변형): stock = 1000, is_active = true, is_published = true (진열중)
 */
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;
    const marketId = params.id;

    if (!marketId) {
      return NextResponse.json({ error: "마켓 ID가 필요합니다." }, { status: 400 });
    }

    // 1) 해당 마켓의 모든 상품: 진열중
    await db.execute(sql`
      UPDATE products
      SET is_published = true, is_active = true, updated_at = NOW()
      WHERE market_id::text = ${marketId}
    `);

    // 2) 해당 마켓 상품들의 모든 옵션(변형): 재고 1000, 진열중
    await db.execute(sql`
      UPDATE product_variants pv
      SET stock = 1000, is_active = true, is_published = true, updated_at = NOW()
      FROM products p
      WHERE pv.product_id = p.id AND p.market_id::text = ${marketId}
    `);

    return NextResponse.json({
      success: true,
      message: "해당 마켓의 모든 상품이 진열처리되었습니다.",
    });
  } catch (error) {
    console.error("일괄 진열처리 오류:", error);
    return NextResponse.json(
      { error: "일괄 진열처리에 실패했습니다." },
      { status: 500 }
    );
  }
}
