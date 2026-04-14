import { NextResponse } from "next/server";
import { getProductVariants } from "@/app/admin/products/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const params = await context.params;
    const variants = await getProductVariants(params.id);

    return NextResponse.json(variants);
  } catch (error: any) {
    console.error("상품 변형 조회 API 오류:", error);
    return NextResponse.json({ error: "상품 변형 정보를 불러오는데 실패했습니다." }, { status: 500 });
  }
}