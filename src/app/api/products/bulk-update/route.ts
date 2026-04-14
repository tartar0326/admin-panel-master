import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

type BulkAction = "display" | "undisplay" | "sold_out" | "activate" | "set_stock";

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { product_ids, action, stock } = body as {
      product_ids: string[];
      action: BulkAction;
      stock?: number;
    };

    if (!product_ids?.length) {
      return NextResponse.json({ error: "상품 ID가 필요합니다." }, { status: 400 });
    }

    if (!action) {
      return NextResponse.json({ error: "액션이 필요합니다." }, { status: 400 });
    }

    const idParams = sql.join(
      product_ids.map((id) => sql`${id}`),
      sql`, `
    );

    switch (action) {
      case "display":
        await db.execute(sql`
          UPDATE products
          SET is_published = true, is_active = true, updated_at = NOW()
          WHERE id::text IN (${idParams})
        `);
        break;

      case "undisplay":
        await db.execute(sql`
          UPDATE products
          SET is_published = false, updated_at = NOW()
          WHERE id::text IN (${idParams})
        `);
        break;

      case "sold_out":
        await db.execute(sql`
          UPDATE product_variants
          SET stock = 0, updated_at = NOW()
          WHERE product_id::text IN (${idParams})
        `);
        break;

      case "activate":
        await db.execute(sql`
          UPDATE products
          SET is_active = true, updated_at = NOW()
          WHERE id::text IN (${idParams})
        `);
        break;

      case "set_stock":
        if (typeof stock !== "number" || stock < 0) {
          return NextResponse.json({ error: "유효한 재고 수량이 필요합니다." }, { status: 400 });
        }
        await db.execute(sql`
          UPDATE product_variants
          SET stock = ${stock}, updated_at = NOW()
          WHERE product_id::text IN (${idParams})
        `);
        break;

      default:
        return NextResponse.json({ error: "유효하지 않은 액션입니다." }, { status: 400 });
    }

    return NextResponse.json({ success: true, updated: product_ids.length });
  } catch (error: any) {
    console.error("상품 일괄 수정 오류:", error);
    return NextResponse.json({ error: "상품 일괄 수정에 실패했습니다." }, { status: 500 });
  }
}
