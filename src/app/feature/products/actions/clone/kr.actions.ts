'use server';

import { ExchangeRate } from '@/app/feature/products/types/market-localization.types';
import { getKRWtoVND } from '@/app/feature/products/actions/exchange-rate.actions';
import { Database } from '@/types/database.types.extended';
import { db } from '@/lib/db';
import { products } from '@drizzle/schemas';
import { eq, sql } from 'drizzle-orm';
import { CloneProductToKRResult } from './types';
import { cloneVNtoKRDescription } from './clone-description.utils';
import { cloneVNtoKRShipping } from './clone-shipping.utils';
import { cloneVNtoKROptions } from './clone-options.utils';

/**
 * VN 상품을 KR로 복제
 * @param vnProductId VN 상품 ID
 * @returns KR 상품 생성 결과
 */
export async function cloneProductToKR(vnProductId: string): Promise<CloneProductToKRResult> {
  try {
    console.log(`🔄 [KR Clone] VN 상품 ${vnProductId}을 KR로 복제 시작...`);

    // 1. 환율 조회 (역환산용)
    const exchangeRate = await getKRWtoVND();
    console.log(`💱 [KR Clone] 환율 정보:`, exchangeRate);

    // 2. VN 상품 데이터 조회 (Drizzle)
    console.log(`🔍 [KR Clone] VN 상품 조회 중... (Drizzle)`);
    const vnProducts = await db.select().from(products).where(eq(products.id, vnProductId)).limit(1);

    if (!vnProducts || vnProducts.length === 0) {
      throw new Error(`VN 상품 조회 실패: 데이터 없음`);
    }

    const vnProduct = vnProducts[0];
    console.log(`📦 [KR Clone] VN 상품 데이터:`, vnProduct);

    // 3. KR 상품 데이터 생성 (역환율 적용)
    const krProductData = await createKRProductData(vnProduct, exchangeRate, vnProductId);

    console.log(`🇰🇷 [KR Clone] KR 상품 데이터:`, krProductData);

    // 4. KR 상품 레코드 생성 (Drizzle)
    console.log(`🔄 [KR Clone] KR 상품 INSERT 중... (Drizzle)`);
    const krProductIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
    const krProductIdRow = krProductIdResult[0] as { id: string | bigint } | undefined;
    if (!krProductIdRow) throw new Error('KR Product Snowflake ID 생성 실패');
    const newKrProductId = String(krProductIdRow.id);

    const krProductResult = await db
      .insert(products)
      .values({
        ...krProductData,
        id: newKrProductId,
        marketId: krProductData.market_id as string,
        displayName: krProductData.display_name as string,
        thumbnailImage: krProductData.thumbnail_image as { url: string },
        productCode: `${newKrProductId}-KR`,
      })
      .returning();

    if (!krProductResult || krProductResult.length === 0) {
      throw new Error(`KR 상품 생성 실패: 데이터 없음`);
    }

    const krProduct = krProductResult[0];
    console.log(`✅ [KR Clone] KR 상품 생성 완료: ${krProduct.id}`);

    // 5. product_descriptions 복제
    await cloneVNtoKRDescription(vnProductId, krProduct.id);

    // 6. product_shipping_info 복제
    await cloneVNtoKRShipping(vnProductId, krProduct.id);

    // 7. product_options 복제
    await cloneVNtoKROptions(vnProductId, krProduct.id, exchangeRate);

    return {
      success: true,
      krProductId: krProduct.id,
      message: 'KR 상품 복제 완료',
    };
  } catch (error) {
    console.error('❌ [KR Clone] 전체 실패:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * KR 상품 데이터 생성 (VN 가격 → KR 가격 역환산)
 */
async function createKRProductData(
  vnProduct: Record<string, unknown>,
  exchangeRate: ExchangeRate,
  vnProductId: string
): Promise<Database['public']['Tables']['products']['Insert']> {
  // 가격 역환산: VND → KRW
  const vnDisplayPrice = typeof vnProduct.display_price === 'number' ? vnProduct.display_price : 0;
  const vnDiscount = typeof vnProduct.discount === 'number' ? vnProduct.discount : 0;
  const vnDiscountIsPercentage =
    typeof vnProduct.discount_is_percentage === 'boolean' ? vnProduct.discount_is_percentage : false;

  // VND → KRW (환율로 나누기)
  const krDisplayPrice = Math.round(vnDisplayPrice / exchangeRate.rate);

  console.log('💱 [KR Clone Price] KR 가격 정보:', {
    krDisplayPrice,
    vnDiscount,
    vnDiscountIsPercentage,
    exchangeRate: exchangeRate.rate,
  });

  // meta 정보 복사 및 클론 정보 추가
  const vnMeta = (vnProduct.meta as Record<string, unknown>) || {};
  const krMeta = {
    ...vnMeta,
    isClone: true,
    originProductId: vnProductId,
    exchangeRateAtClone: exchangeRate.rate,
    clonedAt: new Date().toISOString(),
  };

  // product_code: 새 KR 행 INSERT 시 `${newKrProductId}-KR` 로 설정

  return {
    market_id: vnProduct.market_id as string,
    display_name: vnProduct.display_name as string,
    product_code: null,
    display_price: krDisplayPrice,
    discount: vnDiscount,
    discount_is_percentage: vnDiscountIsPercentage,
    country: 'KR',
    currency: 'KRW',
    thumbnail_image: vnProduct.thumbnail_image as Database['public']['Tables']['products']['Row']['thumbnail_image'],
    images: vnProduct.images as Database['public']['Tables']['products']['Row']['images'],
    is_active: vnProduct.is_active as boolean,
    is_published: vnProduct.is_published as boolean,
    meta: krMeta as Database['public']['Tables']['products']['Row']['meta'],
  };
}
