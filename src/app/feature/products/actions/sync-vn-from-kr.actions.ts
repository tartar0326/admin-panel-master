/**
 * KR 값으로 VN 초기화 (동기화 도우미) - Drizzle
 * VN 상품의 필드를 KR 상품 기반으로 재설정
 */

'use server';

import * as syncVnService from '@/app/feature/products/services/sync-vn.service';
import { SyncVNFromKRResult } from '@/app/feature/products/types/sync.types';

export type { SyncVNFromKRResult };

/**
 * VN 상품을 KR 상품 값으로 재초기화 - Drizzle
 * @param vnProductId VN 상품 ID
 * @param useCurrentExchangeRate true면 현재 환율, false면 저장된 환율
 * @returns 동기화된 VN 데이터 (미리보기용, 실제 저장 X)
 */
export async function syncVNFromKR(
  vnProductId: string,
  useCurrentExchangeRate: boolean = true
): Promise<SyncVNFromKRResult> {
  return syncVnService.syncVNFromKR(vnProductId, useCurrentExchangeRate);
}
