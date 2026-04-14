/**
 * 환율 관련 유틸리티 함수
 * KRW ↔ VND 환율 처리
 */

import { ExchangeRate, VND_ROUNDING_UNIT } from '@/app/feature/products/types/market-localization.types';

/**
 * VND 금액을 천 단위로 반올림
 * @param value 반올림할 금액
 * @returns 반올림된 금액
 */
export function roundVND(value: number): number {
  const unit = VND_ROUNDING_UNIT;
  return Math.round(value / unit) * unit;
}

/**
 * KRW 금액을 VND로 변환
 * @param krwAmount 원화 금액
 * @param exchangeRate 환율 정보
 * @returns VND 금액 (반올림 적용)
 */
export function convertKRWtoVND(krwAmount: number, exchangeRate: ExchangeRate): number {
  const vndAmount = krwAmount * exchangeRate.rate;
  return roundVND(vndAmount);
}

/**
 * VND 금액을 KRW로 역변환 (참고용)
 * @param vndAmount VND 금액
 * @param exchangeRate 환율 정보
 * @returns KRW 금액 (반올림 적용)
 */
export function convertVNDtoKRW(vndAmount: number, exchangeRate: ExchangeRate): number {
  const krwAmount = vndAmount / exchangeRate.rate;
  return Math.round(krwAmount);
}

/**
 * 옵션 가격 배열을 KRW에서 VND로 변환
 * @param optionsKR KR 옵션 배열
 * @param exchangeRate 환율 정보
 * @returns VND 옵션 배열
 */
export function convertOptionsKRWtoVND(
  optionsKR: Array<{ name: string; priceDiff: number }>,
  exchangeRate: ExchangeRate
): Array<{ name: string; priceDiff: number }> {
  return optionsKR.map((option) => ({
    name: option.name,
    priceDiff: roundVND(option.priceDiff * exchangeRate.rate),
  }));
}

/**
 * 환율 정보 검증
 * @param exchangeRate 검증할 환율 정보
 * @returns 유효성 여부
 */
export function validateExchangeRate(exchangeRate: ExchangeRate): boolean {
  if (!exchangeRate) return false;
  if (exchangeRate.base !== 'KRW') return false;
  if (exchangeRate.quote !== 'VND') return false;
  if (typeof exchangeRate.rate !== 'number' || exchangeRate.rate <= 0) return false;
  if (isNaN(exchangeRate.rate) || !isFinite(exchangeRate.rate)) return false;
  if (!exchangeRate.fetchedAt) return false;

  return true;
}

/**
 * 환율을 보기 좋은 형식으로 포맷
 * @param exchangeRate 환율 정보
 * @returns 포맷된 문자열
 */
export function formatExchangeRate(exchangeRate: ExchangeRate): string {
  return `1 ${exchangeRate.base} = ${exchangeRate.rate.toFixed(2)} ${exchangeRate.quote}`;
}

/**
 * 환율 조회 시간을 보기 좋은 형식으로 포맷
 * @param isoString ISO 8601 형식 시간
 * @returns 포맷된 문자열
 */
export function formatExchangeRateDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    return date.toLocaleString('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return isoString;
  }
}

/**
 * 가격 미리보기 생성 (환율 적용 전후 비교)
 * @param krwPrice KRW 가격
 * @param exchangeRate 환율 정보
 * @returns 변환된 VND 가격
 */
export function previewPriceConversion(krwPrice: number, exchangeRate: ExchangeRate): number {
  return convertKRWtoVND(krwPrice, exchangeRate);
}
