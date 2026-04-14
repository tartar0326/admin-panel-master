import { NextResponse } from "next/server";
import { getAllProducts } from "@/app/admin/products/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const marketId = searchParams.get("market_id");

    if (marketId) {
      const { getProductsByMarketId } = await import("@/app/admin/products/queries");
      const products = await getProductsByMarketId(marketId);
      return NextResponse.json(products);
    }

    const products = await getAllProducts();
    return NextResponse.json(products);
  } catch (error: any) {
    console.error("상품 목록 조회 API 오류:", error);
    return NextResponse.json({ error: "상품 목록을 불러오는데 실패했습니다." }, { status: 500 });
  }
}