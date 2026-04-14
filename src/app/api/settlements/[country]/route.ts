import { NextResponse } from "next/server";
import { getSettlementsByCountry } from "@/app/admin/settlements/queries";

export async function GET(request: Request, context: { params: Promise<{ country: string }> }) {
  const startTime = Date.now();
  let country: string = '';
  
  try {
    const params = await context.params;
    country = params.country?.toUpperCase() || '';

    // 입력 검증 강화
    if (!country) {
      console.warn(`[WARNING] API 정산 조회 - 국가 파라미터 누락, 시각: ${new Date().toISOString()}`);
      return NextResponse.json({ 
        error: "국가 파라미터가 필요합니다.", 
        code: "MISSING_COUNTRY_PARAM" 
      }, { status: 400 });
    }

    if (!["KR", "VN"].includes(country)) {
      console.warn(`[WARNING] API 정산 조회 - 잘못된 국가 코드: ${country}, 시각: ${new Date().toISOString()}`);
      return NextResponse.json({ 
        error: "잘못된 국가 코드입니다. KR 또는 VN을 사용하세요.", 
        code: "INVALID_COUNTRY_CODE",
        validCountries: ["KR", "VN"]
      }, { status: 400 });
    }

    // 정산 정보 조회
    const settlements = await getSettlementsByCountry(country as "KR" | "VN");
    const responseTime = Date.now() - startTime;

    // 성공 감사 로그
    console.log(`[AUDIT] API 정산 조회 성공 - 국가: ${country}, 마켓 수: ${settlements.length}, 응답시간: ${responseTime}ms, 시각: ${new Date().toISOString()}`);

    // 캐싱 헤더 추가 (정산 데이터는 5분 캐시)
    return NextResponse.json(settlements, {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        'X-Response-Time': `${responseTime}ms`,
        'X-Data-Count': settlements.length.toString(),
      }
    });
  } catch (error) {
    const responseTime = Date.now() - startTime;
    
    // 에러 로깅 강화
    console.error(`[ERROR] API 정산 정보 조회 실패 - 국가: ${country}, 응답시간: ${responseTime}ms:`, {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
      userAgent: request.headers.get('user-agent'),
      ip: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip'),
    });
    
    // 권한 관련 에러 처리
    if (error instanceof Error && error.message.includes('권한')) {
      return NextResponse.json({ 
        error: "정산 정보 조회 권한이 없습니다.", 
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
      error: "정산 정보 조회 중 오류가 발생했습니다.", 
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
