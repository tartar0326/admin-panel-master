/**
 * 환율 관련 서버 액션
 * KRW ↔ VND 환율 조회 및 캐싱
 */

'use server';

import { ExchangeRate } from '@/app/feature/products/types/market-localization.types';
import * as exchangeRateService from '@/app/feature/products/services/exchange-rate.service';

/**
 * KRW → VND 환율 조회 - Drizzle
 * 우선순위: DB 캐시 (global_exchange_rates) → 기본값
 */
export async function getKRWtoVND(): Promise<ExchangeRate> {
  return exchangeRateService.getKRWtoVND();
}

/**
 * 환율 강제 갱신 (관리자용)
 * global_exchange_rates 테이블은 관리자가 직접 관리하는 경우가 많으므로
 * 이 함수는 외부 API 연동 시 사용
 */
export async function refreshExchangeRate(): Promise<{ success: boolean; rate?: ExchangeRate; error?: string }> {
  return exchangeRateService.refreshExchangeRate();
}
