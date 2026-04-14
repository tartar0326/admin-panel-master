import { NextResponse } from "next/server";
import { getMarketOrders, getMarketOrderStats } from "@/app/admin/markets/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const params = await context.params;
    const [ordersList, stats] = await Promise.all([
      getMarketOrders(params.id),
      getMarketOrderStats(params.id),
    ]);

    return NextResponse.json(
      { orders: ordersList, stats },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("API 마켓 주문 목록 조회 오류:", error);
    return NextResponse.json({ error: "주문 목록 조회 실패" }, { status: 500 });
  }
}
