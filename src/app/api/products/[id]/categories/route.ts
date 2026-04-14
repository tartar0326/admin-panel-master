import { NextResponse } from "next/server";
import { getProductCategories } from "@/app/admin/products/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const params = await context.params;
    const categories = await getProductCategories(params.id);

    return NextResponse.json(categories);
  } catch (error: any) {
    console.error("상품 카테고리 조회 API 오류:", error);
    return NextResponse.json({ error: "상품 카테고리 정보를 불러오는데 실패했습니다." }, { status: 500 });
  }
}