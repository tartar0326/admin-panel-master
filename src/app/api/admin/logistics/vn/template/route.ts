import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { VN_LOGISTICS_EXCEL_HEADERS } from "@/lib/logistics/vn-order-export";

export const dynamic = "force-dynamic";

/** 국제 물류(VN) 엑셀 양식 — 헤더만 있는 빈 시트 */
export async function GET() {
  try {
    const headerRow = [...VN_LOGISTICS_EXCEL_HEADERS];
    const exampleRow = headerRow.map(() => "");
    const ws = XLSX.utils.aoa_to_sheet([headerRow, exampleRow]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "양식");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    const filename = "국제물류_VN_엑셀양식.xlsx";
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("VN logistics template:", e);
    return NextResponse.json({ error: "양식 생성 실패" }, { status: 500 });
  }
}
