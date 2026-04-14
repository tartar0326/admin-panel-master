import { NextResponse } from "next/server";
import { getAllOrders, getAllOrdersStats } from "@/app/admin/markets/queries";

export async function GET(request: Request) {
  const startTime = Date.now();
  
  try {
    const [ordersList, stats] = await Promise.all([
      getAllOrders(),
      getAllOrdersStats(),
    ]);

    const responseTime = Date.now() - startTime;

    // 성공 감사 로그
    console.log(`[AUDIT] API 주문 조회 성공 - 주문 수: ${ordersList.length}, 응답시간: ${responseTime}ms, 시각: ${new Date().toISOString()}`);

    // 주문 데이터는 실시간성이 중요하므로 짧은 캐시 (30초)
    return NextResponse.json(
      { orders: ordersList, stats },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
          'X-Response-Time': `${responseTime}ms`,
          'X-Data-Count': ordersList.length.toString(),
        },
      }
    );
  } catch (error) {
    const responseTime = Date.now() - startTime;
    
    // 에러 로깅 강화
    console.error(`[ERROR] API 주문 조회 실패 - 응답시간: ${responseTime}ms:`, {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
      userAgent: request.headers.get('user-agent'),
      ip: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip'),
    });
    
    // 권한 관련 에러 처리
    if (error instanceof Error && error.message.includes('권한')) {
      return NextResponse.json({ 
        error: "주문 조회 권한이 없습니다.", 
        code: "PERMISSION_DENIED" 
      }, { status: 403 });
    }
    
    // 일반적인 에러 응답
    return NextResponse.json({ 
      error: "주문 목록 조회 중 오류가 발생했습니다.", 
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : '알 수 없는 오류'
    }, { 
      status: 500,
      headers: {
        'X-Response-Time': `${responseTime}ms`,
      }
    });
  }
}
