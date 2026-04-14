/**
 * KR/VN 쌍 상품 조회 액션 - Drizzle
 */

'use server';

import { db } from '@/lib/db';
import { products } from '@drizzle/schemas';
import { eq, and, sql } from 'drizzle-orm';

export interface PairedProductResult {
  success: boolean;
  krProductId?: string;
  vnProductId?: string;
  currentCountry: 'KR' | 'VN';
  hasPair: boolean;
  error?: string;
}

/**
 * 상품 ID로 KR/VN 쌍 상품 정보 조회 - Drizzle
 * 우선 meta.originProductId 로 쌍을 찾고, 구 데이터는 product_code 접미사 규칙으로 폴백합니다.
 *
 * @param productId 현재 상품 ID
 * @returns 쌍 상품 정보
 */
export async function findPairedProduct(productId: string): Promise<PairedProductResult> {
  try {
    // 1. Drizzle: 현재 상품 조회 (product_code 포함)
    const currentProductData = await db
      .select({
        id: products.id,
        country: products.country,
        productCode: products.productCode,
        marketId: products.marketId,
        meta: products.meta,
      })
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);

    if (currentProductData.length === 0) {
      console.error('❌ [Paired Product] 현재 상품 조회 실패: 상품 없음');
      return {
        success: false,
        currentCountry: 'KR',
        hasPair: false,
        error: '상품을 찾을 수 없습니다.',
      };
    }

    const currentProduct = currentProductData[0];

    const currentCountry = currentProduct.country as 'KR' | 'VN';
    const productCode = currentProduct.productCode;
    const meta = (currentProduct.meta as Record<string, unknown> | null) || {};
    const originProductId = typeof meta.originProductId === 'string' ? meta.originProductId : undefined;

    console.log('🔍 [Paired Product] 현재 상품:', {
      id: currentProduct.id,
      country: currentCountry,
      productCode: productCode,
      originProductId,
    });

    // 2. meta.originProductId → 상대 행 ID (KR←VN 클론 시 KR에만 있음)
    if (originProductId) {
      const otherData = await db
        .select({
          id: products.id,
          country: products.country,
          productCode: products.productCode,
        })
        .from(products)
        .where(
          and(eq(products.id, originProductId), eq(products.isDeleted, false), eq(products.marketId, currentProduct.marketId))
        )
        .limit(1);

      const pairedProduct = otherData.length > 0 ? otherData[0] : null;

      console.log('✅ [Paired Product] originProductId 기준 쌍:', { pairedProduct });

      return {
        success: true,
        krProductId: currentCountry === 'KR' ? productId : pairedProduct?.id,
        vnProductId: currentCountry === 'VN' ? productId : pairedProduct?.id,
        currentCountry,
        hasPair: !!pairedProduct,
      };
    }

    // 3. KR 원본(대량업로드 등) — meta 없음 → VN 행이 meta.originProductId 로 나를 가리키는지 검색
    if (currentCountry === 'KR') {
      const vnFromKr = await db
        .select({ id: products.id })
        .from(products)
        .where(
          and(
            eq(products.marketId, currentProduct.marketId),
            eq(products.country, 'VN'),
            eq(products.isDeleted, false),
            sql`${products.meta}->>'originProductId' = ${productId}`
          )
        )
        .limit(1);

      if (vnFromKr.length > 0) {
        return {
          success: true,
          krProductId: productId,
          vnProductId: vnFromKr[0].id,
          currentCountry,
          hasPair: true,
        };
      }
    }

    // 4. 구 방식: 동일 베이스 product_code (레거시)
    if (!productCode) {
      console.warn('⚠️ [Paired Product] product_code·origin 없음');
      return {
        success: true,
        krProductId: currentCountry === 'KR' ? productId : undefined,
        vnProductId: currentCountry === 'VN' ? productId : undefined,
        currentCountry,
        hasPair: false,
      };
    }

    const baseId = productCode.replace(/-KR|-VN/gi, '');
    const targetCountry = currentCountry === 'KR' ? 'VN' : 'KR';
    const targetProductCode = `${baseId}-${targetCountry}`;

    const pairedProductData = await db
      .select({
        id: products.id,
        productCode: products.productCode,
        country: products.country,
        displayName: products.displayName,
      })
      .from(products)
      .where(
        and(
          eq(products.productCode, targetProductCode),
          eq(products.marketId, currentProduct.marketId),
          eq(products.isDeleted, false)
        )
      )
      .limit(1);

    const pairedProduct = pairedProductData.length > 0 ? pairedProductData[0] : null;

    console.log('✅ [Paired Product] 쌍 상품 조회 결과:', {
      찾은상품: pairedProduct,
      hasPair: !!pairedProduct,
    });

    // 5. 결과 반환
    return {
      success: true,
      krProductId: currentCountry === 'KR' ? productId : pairedProduct?.id,
      vnProductId: currentCountry === 'VN' ? productId : pairedProduct?.id,
      currentCountry,
      hasPair: !!pairedProduct,
    };
  } catch (error) {
    console.error('❌ [Paired Product] 쌍 상품 조회 실패:', error);
    return {
      success: false,
      currentCountry: 'KR',
      hasPair: false,
      error: error instanceof Error ? error.message : '쌍 상품 조회 실패',
    };
  }
}
