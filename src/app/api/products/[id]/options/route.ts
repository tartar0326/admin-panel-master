import { NextResponse } from "next/server";
import { getProductOptions } from "@/app/admin/products/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const params = await context.params;
    const options = await getProductOptions(params.id);

    return NextResponse.json(options);
  } catch (error: any) {
    console.error("상품 옵션 조회 API 오류:", error);
    return NextResponse.json({ error: "상품 옵션 정보를 불러오는데 실패했습니다." }, { status: 500 });
  }
}