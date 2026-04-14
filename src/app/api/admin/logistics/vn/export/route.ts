import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { getVnSalesLogisticsForDate } from "@/app/admin/logistics/queries";
import { rowsToSheetObjects, VN_LOGISTICS_EXCEL_HEADERS } from "@/lib/logistics/vn-order-export";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date");
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "유효한 date(YYYY-MM-DD)가 필요합니다." }, { status: 400 });
  }

  try {
    const rows = await getVnSalesLogisticsForDate(date);
    const sheetData = rowsToSheetObjects(rows);
    const ws =
      sheetData.length > 0
        ? XLSX.utils.json_to_sheet(sheetData)
        : XLSX.utils.aoa_to_sheet([[...VN_LOGISTICS_EXCEL_HEADERS]]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "VN판매");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    const filename = `국제물류_VN판매_${date}.xlsx`;
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("VN logistics export:", e);
    return NextResponse.json({ error: "엑셀 생성 실패" }, { status: 500 });
  }
}
