import { NextResponse } from "next/server";
import { getMarketById } from "@/app/admin/markets/queries";

// 캐시 비활성화
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const params = await context.params;
    console.log("🔍 API: 마켓 조회 요청 - ID:", params.id);
    const market = await getMarketById(params.id);
    console.log("📊 API: 조회된 마켓 데이터:", {
      id: market?.id,
      tag: market?.tag,
      has_business_info: !!market?.market_business_info,
      business_info_count: market?.market_business_info?.length,
    });

    if (!market) {
      return NextResponse.json({ error: "마켓을 찾을 수 없습니다" }, { status: 404 });
    }

    return NextResponse.json(market, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    });
  } catch (error) {
    console.error("API 마켓 상세 조회 오류:", error);
    return NextResponse.json({ error: "마켓 조회 실패" }, { status: 500 });
  }
}
