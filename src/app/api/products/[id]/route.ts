import { NextResponse } from "next/server";
import { getProductById } from "@/app/admin/products/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const params = await context.params;
    const product = await getProductById(params.id);

    if (!product) {
      return NextResponse.json({ error: "상품을 찾을 수 없습니다." }, { status: 404 });
    }

    return NextResponse.json(product);
  } catch (error: any) {
    console.error("상품 상세 조회 API 오류:", error);
    return NextResponse.json({ error: "상품 정보를 불러오는데 실패했습니다." }, { status: 500 });
  }
}
