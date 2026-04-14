import { NextResponse } from "next/server";
import { getApprovedMarkets } from "@/app/admin/markets/queries";

export async function GET(request: Request) {
  const startTime = Date.now();
  
  try {
    const markets = await getApprovedMarkets();
    const responseTime = Date.now() - startTime;

    // 성공 감사 로그
    console.log(`[AUDIT] API 마켓 조회 성공 - 마켓 수: ${markets.length}, 응답시간: ${responseTime}ms, 시각: ${new Date().toISOString()}`);

    // 캐싱 헤더 추가 (마켓 데이터는 10분 캐시)
    return NextResponse.json(markets, {
      headers: {
        'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1200',
        'X-Response-Time': `${responseTime}ms`,
        'X-Data-Count': markets.length.toString(),
      }
    });
  } catch (error) {
    const responseTime = Date.now() - startTime;
    
    // 에러 로깅 강화
    console.error(`[ERROR] API 마켓 조회 실패 - 응답시간: ${responseTime}ms:`, {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
      userAgent: request.headers.get('user-agent'),
      ip: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip'),
    });
    
    // 권한 관련 에러 처리
    if (error instanceof Error && error.message.includes('권한')) {
      return NextResponse.json({ 
        error: "마켓 조회 권한이 없습니다.", 
        code: "PERMISSION_DENIED" 
      }, { status: 403 });
    }
    
    // 데이터베이스 연결 에러 처리
    if (error instanceof Error && (error.message.includes('connection') || error.message.includes('database'))) {
      return NextResponse.json({ 
        error: "데이터베이스 연결 오류가 발생했습니다. 잠시 후 다시 시도해주세요.", 
        code: "DATABASE_ERROR" 
      }, { status: 503 });
    }
    
    // 일반적인 에러 응답
    return NextResponse.json({ 
      error: "마켓 목록 조회 중 오류가 발생했습니다.", 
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
