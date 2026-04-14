import { ExchangeRate } from '@/app/feature/products/types/market-localization.types';
import { validateExchangeRate } from '@/app/feature/products/utils/exchange-rate.utils';
import { db } from '@/lib/db';
import { globalExchangeRates } from '@drizzle/schemas';
import { eq, and, desc, sql } from 'drizzle-orm';

/**
 * KRW → VND 환율 조회 - Drizzle
 * 우선순위: `global_exchange_rates` 에서 from_currency=KRW, to_currency=VND 이고
 *          `updated_at` 이 가장 최신인 행 → 없거나 무효하면 기본값
 *
 * (DB에 저장된 관리 환율을 항상 신뢰. 과거 1시간 TTL로 기본값을 쓰던 동작은 제거함)
 */
export async function getKRWtoVND(): Promise<ExchangeRate> {
  console.log('🔄 [getKRWtoVND] 환율 조회 함수 시작...');
  try {
    console.log('🔄 [getKRWtoVND] DB에서 환율 조회 시도...');
    const dbRate = await getExchangeRateFromDB();
    console.log('🔄 [getKRWtoVND] DB 환율 조회 결과:', dbRate);
    if (dbRate && validateExchangeRate(dbRate)) {
      console.log('✅ global_exchange_rates (최신 updated_at) 환율 사용:', dbRate);
      return dbRate;
    }

    // 기본값 반환 (환율 정보 없을 시)
    const defaultRate: ExchangeRate = {
      base: 'KRW',
      quote: 'VND',
      rate: 18.5, // 기본 환율: 1 KRW = 18.5 VND
      fetchedAt: new Date().toISOString(),
    };

    console.log('⚠️ 환율 DB 조회 실패 또는 만료, 기본값 사용:', defaultRate);

    return defaultRate;
  } catch (error) {
    console.error('❌ 환율 조회 실패:', error);

    // 에러 발생 시 기본값 반환
    return {
      base: 'KRW',
      quote: 'VND',
      rate: 18.5,
      fetchedAt: new Date().toISOString(),
    };
  }
}

/**
 * DB global_exchange_rates 테이블에서 환율 조회 - Drizzle
 * from_currency = 'KRW', to_currency = 'VND'
 * 동일 통화쌍이 여러 행이 있을 수 있으면 updated_at 내림차순으로 가장 최신 1건
 * (스키마에 UNIQUE(from,to)가 있어도 ORDER BY는 명시적으로 유지)
 */
async function getExchangeRateFromDB(): Promise<ExchangeRate | null> {
  try {
    const data = await db
      .select()
      .from(globalExchangeRates)
      .where(and(eq(globalExchangeRates.fromCurrency, 'KRW'), eq(globalExchangeRates.toCurrency, 'VND')))
      .orderBy(desc(globalExchangeRates.updatedAt), desc(globalExchangeRates.id))
      .limit(1);

    if (data.length === 0) {
      console.log('ℹ️ global_exchange_rates 테이블 없음 또는 KRW→VND 환율 데이터 없음');
      return null;
    }

    const rate = data[0];

    console.log(
      `💱 global_exchange_rates 조회 성공: from_currency=${rate.fromCurrency}, to_currency=${rate.toCurrency}, rate=${rate.rate}`
    );

    return {
      base: 'KRW',
      quote: 'VND',
      rate: rate.rate,
      fetchedAt: rate.updatedAt || new Date().toISOString(),
    };
  } catch (error) {
    console.error('❌ global_exchange_rates 조회 실패:', error);
    return null;
  }
}

/**
 * 환율을 global_exchange_rates 테이블에 저장/업데이트 - Drizzle
 * (관리자가 직접 DB에서 관리하는 경우가 많으므로 이 함수는 참고용)
 */
export async function saveExchangeRateToCache(exchangeRate: ExchangeRate): Promise<boolean> {
  try {
    // Snowflake ID 생성
    const idResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
    const idRow = idResult[0] as { id: string | bigint } | undefined;
    if (!idRow) throw new Error('Snowflake ID 생성 실패');
    const newId = String(idRow.id);

    // Drizzle: upsert (on conflict update)
    await db
      .insert(globalExchangeRates)
      .values({
        id: newId,
        fromCurrency: exchangeRate.base as 'KRW' | 'VND' | 'USD' | 'JPY' | 'CNY',
        toCurrency: exchangeRate.quote as 'KRW' | 'VND' | 'USD' | 'JPY' | 'CNY',
        rate: exchangeRate.rate,
        updatedAt: exchangeRate.fetchedAt,
      })
      .onConflictDoUpdate({
        target: [globalExchangeRates.fromCurrency, globalExchangeRates.toCurrency],
        set: {
          rate: exchangeRate.rate,
          updatedAt: exchangeRate.fetchedAt,
        },
      });

    console.log('✅ global_exchange_rates에 환율 저장 성공');
    return true;
  } catch (error) {
    console.error('❌ global_exchange_rates 저장 실패:', error);
    return false;
  }
}

/**
 * 환율 강제 갱신 (관리자용)
 * global_exchange_rates 테이블은 관리자가 직접 관리하는 경우가 많으므로
 * 이 함수는 외부 API 연동 시 사용
 */
export async function refreshExchangeRate(): Promise<{ success: boolean; rate?: ExchangeRate; error?: string }> {
  try {
    // 외부 API에서 최신 환율 조회 (구현 필요 시)
    // const apiRate = await fetchExchangeRateFromAPI();

    // 현재는 DB의 global_exchange_rates 테이블을 직접 조회만 함
    const currentRate = await getKRWtoVND();

    return {
      success: true,
      rate: currentRate,
    };
  } catch (error) {
    console.error('❌ 환율 갱신 실패:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : '환율 갱신 실패',
    };
  }
}
