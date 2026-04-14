import { NextRequest, NextResponse } from "next/server";
import { getVnSalesLogisticsForDate } from "@/app/admin/logistics/queries";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date");
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "유효한 date(YYYY-MM-DD)가 필요합니다." }, { status: 400 });
  }

  try {
    const rows = await getVnSalesLogisticsForDate(date);
    return NextResponse.json({ date, count: rows.length, rows });
  } catch (e) {
    console.error("VN logistics list:", e);
    return NextResponse.json({ error: "목록 조회 실패" }, { status: 500 });
  }
}
