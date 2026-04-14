'use server';

import { createClient } from '@/utils/supabase/server';
import { ProductFormData } from '@/app/feature/products/types/product.types';
import { ExchangeRate } from '@/app/feature/products/types/market-localization.types';
import { convertKRWtoVND } from '@/app/feature/products/utils/exchange-rate.utils';
import { getKRWtoVND } from '@/app/feature/products/actions/exchange-rate.actions';
import { translateProductTitle } from '@/utils/translator';
import { Database } from '@/types/database.types.extended';
import { db } from '@/lib/db';
import { products } from '@drizzle/schemas';
import { eq, sql, and } from 'drizzle-orm';
import { CloneProductToVNResult, DrizzleTransaction } from './types';
import { cloneProductVariants, cloneProductVariantsWithTx } from './clone-variants.utils';
import {
  cloneProductOptions,
  cloneProductOptionsWithTx,
  cloneProductVariantOptionsWithTx,
} from './clone-options.utils';
import { cloneProductDescription, cloneProductDescriptionWithTx } from './clone-description.utils';
import { cloneProductCategories, cloneProductCategoriesWithTx } from './clone-categories.utils';
import { cloneProductShippingInfo, cloneProductShippingInfoWithTx } from './clone-shipping.utils';

/**
 * KR 상품 데이터를 기반으로 VN 상품 생성 (기존 함수 - 호환성 유지)
 * - DB에서 실제 상품 데이터를 조회하여 복제
 * - 상품명: 베트남어로 자동 번역
 * - 가격: 환율 적용 + 국제 배송비 80,000 VND 추가
 * - 진열 상태: KR 상품과 동일하게 설정
 * @deprecated cloneProductToVNWithTx 사용 권장
 */
export async function cloneProductToVN(
  krProductId: string,
  _krProductData: ProductFormData, // 미사용 (DB에서 직접 조회)
  marketId: string,
  _sellerId: string // 미사용
): Promise<CloneProductToVNResult> {
  try {
    console.log(`🔄 [VN Clone] KR 상품 ${krProductId}을 VN으로 복제 시작...`);

    // 1. 환율 조회
    const exchangeRate = await getKRWtoVND();
    console.log(`💱 [VN Clone] 환율 정보:`, exchangeRate);

    // 2. Drizzle: KR 상품 데이터 조회 (실제 저장된 데이터 확인)
    const krProductData2 = await db.select().from(products).where(eq(products.id, krProductId)).limit(1);

    if (krProductData2.length === 0) {
      throw new Error(`KR 상품 조회 실패: 데이터 없음`);
    }

    const krProduct = krProductData2[0];

    console.log(`📦 [VN Clone] KR 상품 데이터:`, krProduct);

    // 3. VN 상품 데이터 생성 (환율 적용)
    const vnProductDataToInsert = await createVNProductData(
      krProduct as Record<string, unknown>,
      exchangeRate,
      krProductId
    );

    console.log(`🇻🇳 [VN Clone] VN 상품 데이터:`, vnProductDataToInsert);
    console.log(`🔍 [VN Clone] display_name_translations 확인:`, {
      값: vnProductDataToInsert.display_name_translations,
      JSON문자열: JSON.stringify(vnProductDataToInsert.display_name_translations),
      타입: typeof vnProductDataToInsert.display_name_translations,
      배열여부: Array.isArray(vnProductDataToInsert.display_name_translations),
    });

    // 4. Drizzle: VN 상품 레코드 생성
    console.log(`🔄 [VN Clone] VN 상품 INSERT 중... (Drizzle)`);
    const vnProductIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
    const vnProductIdRow = vnProductIdResult[0] as { id: string | bigint } | undefined;
    if (!vnProductIdRow) throw new Error('VN Product Snowflake ID 생성 실패');
    const vnProductId = String(vnProductIdRow.id);

    const vnProductResult = await db
      .insert(products)
      .values({
        ...vnProductDataToInsert,
        id: vnProductId,
        marketId: vnProductDataToInsert.market_id as string,
        displayName: vnProductDataToInsert.display_name as string,
        thumbnailImage: vnProductDataToInsert.thumbnail_image as { url: string },
        productCode: `${krProductId}-VN`,
      })
      .returning();

    if (!vnProductResult || vnProductResult.length === 0) {
      console.error(`❌ [VN Clone] DB 삽입 실패: 반환된 데이터 없음`);
      throw new Error(`VN 상품 생성 실패: 데이터 없음`);
    }

    const vnProduct = vnProductResult[0];
    console.log(`✅ [VN Clone] VN 상품 생성 완료: ${vnProduct.id}`);
    console.log(`🔍 [VN Clone] DB에 저장된 display_name_translations:`, {
      값: vnProduct.displayNameTranslations,
      JSON문자열: JSON.stringify(vnProduct.displayNameTranslations),
      타입: typeof vnProduct.displayNameTranslations,
    });

    // 5. VN product_variants 복제 (DB에서 KR variants 존재 여부 확인)
    await cloneProductVariants(krProductId, vnProduct.id, exchangeRate);

    // 6. VN product_descriptions 복제
    await cloneProductDescription(krProductId, vnProduct.id);

    // 7. VN product_categories 복제
    await cloneProductCategories(krProductId, vnProduct.id);

    // 8. VN product_shipping_info 복제
    await cloneProductShippingInfo(krProductId, vnProduct.id);

    // 10. VN product_options 복제
    await cloneProductOptions(krProductId, vnProduct.id);

    console.log(`✅ [VN Clone] 전체 복제 완료`);

    return {
      success: true,
      vnProductId: vnProduct.id,
      message: 'VN 상품이 자동 생성되었습니다.',
    };
  } catch (error) {
    console.error('❌ [VN Clone] VN 상품 생성 실패:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'VN 상품 생성 실패',
    };
  }
}

/**
 * KR 상품 데이터를 기반으로 VN 상품 생성 (트랜잭션 지원)
 * - 동일 트랜잭션에서 실행되어 KR + VN 상품 모두 원자적 처리
 * - 실패 시 자동 롤백
 * - DB에서 실제 상품 데이터를 조회하여 복제
 */
export async function cloneProductToVNWithTx(
  tx: DrizzleTransaction,
  krProductId: string,
  _krProductData: ProductFormData, // 미사용 (DB에서 직접 조회)
  _marketId: string,
  _sellerId: string,
  preloadedExchangeRate?: ExchangeRate | null,
  preloadedVNDisplayName?: string // 트랜잭션 밖에서 미리 번역된 VN 상품명
): Promise<{ vnProductId: string }> {
  console.log(`🔄 [VN Clone TX] KR 상품 ${krProductId}을 VN으로 복제 시작 (트랜잭션)...`);

  // 1. 환율 사용 (트랜잭션 외부에서 미리 조회된 환율 사용)
  // ⚠️ 트랜잭션 내에서 db를 사용하면 연결 풀 블로킹이 발생하므로 미리 조회한 환율 사용
  let exchangeRate: ExchangeRate;
  if (preloadedExchangeRate) {
    console.log(`💱 [VN Clone TX] 미리 조회된 환율 사용:`, preloadedExchangeRate);
    exchangeRate = preloadedExchangeRate;
  } else {
    // 폴백: 기본 환율 사용 (트랜잭션 외부 조회 실패 시)
    console.warn(`⚠️ [VN Clone TX] 미리 조회된 환율이 없음, 기본값 사용`);
    exchangeRate = { base: 'KRW', quote: 'VND', rate: 18.5, fetchedAt: new Date().toISOString() };
  }
  console.log(`💱 [VN Clone TX] 1단계 완료 - 환율 정보:`, exchangeRate);

  // 2. KR 상품 데이터 조회 (트랜잭션 내에서)
  const krProductData2 = await tx.select().from(products).where(eq(products.id, krProductId)).limit(1);

  if (krProductData2.length === 0) {
    throw new Error(`KR 상품 조회 실패: 데이터 없음`);
  }

  const krProduct = krProductData2[0];
  console.log(`📦 [VN Clone TX] KR 상품 데이터 조회 완료`);

  // 3. VN 상품 데이터 생성 (환율 적용)
  const vnProductDataToInsert = await createVNProductData(
    krProduct as Record<string, unknown>,
    exchangeRate,
    krProductId,
    preloadedVNDisplayName // 미리 번역된 이름이 있으면 Gemini 호출 생략
  );

  // 4. VN Snowflake ID 생성
  const snowflakeResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
  const snowflakeRow = snowflakeResult[0] as { id: string | bigint } | undefined;
  if (!snowflakeRow) throw new Error('VN Snowflake ID 생성 실패');
  const vnProductId = String(snowflakeRow.id);
  console.log(`🆔 [VN Clone TX] VN Product ID 생성: ${vnProductId}`);

  // 5. VN 상품 레코드 삽입 (Drizzle 트랜잭션)
  // ⚠️ displayNameTranslations는 NOT NULL이므로 null인 경우 빈 배열 사용
  await tx.insert(products).values({
    id: vnProductId,
    marketId: vnProductDataToInsert.market_id,
    displayName: vnProductDataToInsert.display_name || '',
    displayNameTranslations: (vnProductDataToInsert.display_name_translations || []) as Record<string, unknown>[],
    displayPrice: vnProductDataToInsert.display_price ?? 0,
    discount: vnProductDataToInsert.discount ?? 0,
    discountIsPercentage: vnProductDataToInsert.discount_is_percentage ?? false,
    country: 'VN',
    currency: 'VND',
    productCode: `${krProductId}-VN`,
    isActive: vnProductDataToInsert.is_active ?? true, // 기본값 true (진열)
    isPublished: vnProductDataToInsert.is_published ?? true, // 기본값 true (진열)
    isDeleted: false,
    images: vnProductDataToInsert.images as { url: string; alt: string; width: number; height: number }[],
    thumbnailImage: vnProductDataToInsert.thumbnail_image as {
      url: string;
      alt: string;
      width: number;
      height: number;
    },
    meta: vnProductDataToInsert.meta as Record<string, unknown>,
    searchVector: '',
  });

  console.log(`✅ [VN Clone TX] 2단계 완료 - VN 상품 생성: ${vnProductId}`);
  console.log(`📊 [VN Clone TX] VN 상품 기본 정보:`, {
    displayName: vnProductDataToInsert.display_name,
    displayPrice: vnProductDataToInsert.display_price,
    discount: vnProductDataToInsert.discount,
    country: 'VN',
    currency: 'VND',
  });

  // 6. VN product_options 복제 (먼저 옵션 생성 - variants보다 먼저 실행)
  console.log(`🔧 [VN Clone TX] 3단계 시작 - product_options 복제`);
  const optionValueIdMap = await cloneProductOptionsWithTx(tx, krProductId, vnProductId);
  console.log(`✅ [VN Clone TX] 3단계 완료 - product_options 복제 완료 (옵션 값 매핑: ${optionValueIdMap.size}개)`);

  // 7. VN product_variants 복제 (DB에서 KR variants 존재 여부 확인)
  console.log(`🔧 [VN Clone TX] 4단계 시작 - product_variants 복제`);
  const variantIdMap = await cloneProductVariantsWithTx(tx, krProductId, vnProductId, exchangeRate);
  console.log(`✅ [VN Clone TX] 4단계 완료 - product_variants 복제 완료 (variant 매핑: ${variantIdMap.size}개)`);

  // 7.5. VN product_variant_options 복제 (variant와 option_value 연결)
  console.log(`🔗 [VN Clone TX] 4.5단계 시작 - product_variant_options 복제`);
  await cloneProductVariantOptionsWithTx(tx, krProductId, variantIdMap, optionValueIdMap);
  console.log(`✅ [VN Clone TX] 4.5단계 완료 - product_variant_options 복제 완료`);

  // 8. VN product_descriptions 복제
  console.log(`📝 [VN Clone TX] 5단계 시작 - product_descriptions 복제`);
  await cloneProductDescriptionWithTx(tx, krProductId, vnProductId);
  console.log(`✅ [VN Clone TX] 5단계 완료 - product_descriptions 복제 완료`);

  // 9. VN product_categories 복제
  console.log(`🗂️ [VN Clone TX] 6단계 시작 - product_categories 복제`);
  await cloneProductCategoriesWithTx(tx, krProductId, vnProductId);
  console.log(`✅ [VN Clone TX] 6단계 완료 - product_categories 복제 완료`);

  // 10. VN product_shipping_info 복제
  console.log(`🚚 [VN Clone TX] 8단계 시작 - product_shipping_info 복제`);
  await cloneProductShippingInfoWithTx(tx, krProductId, vnProductId);
  console.log(`✅ [VN Clone TX] 8단계 완료 - product_shipping_info 복제 완료`);

  const vnProductCode = `${krProductId}-VN`;
  console.log(`🔢 [VN Clone TX] product_code: ${vnProductCode} (KR 스노우플레이크-VN, INSERT 시 반영됨)`);

  console.log(`\n🎉 [VN Clone TX] ============================================`);
  console.log(`🎉 [VN Clone TX] 전체 복제 완료!`);
  console.log(`🎉 [VN Clone TX] KR Product ID: ${krProductId}`);
  console.log(`🎉 [VN Clone TX] VN Product ID: ${vnProductId}`);
  console.log(`🎉 [VN Clone TX] VN Product Code: ${vnProductCode}`);
  console.log(`🎉 [VN Clone TX] ============================================\n`);

  return { vnProductId };
}

/**
 * 선택한 KR 상품들 중 VN 버전이 없는 상품을 VN으로 복제
 */
export async function bulkCloneToVN(productIds: string[]) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: '인증되지 않은 사용자입니다.' };
  }

  try {
    const results: {
      productId: string;
      status: 'success' | 'skipped' | 'failed';
      message: string;
      vnProductId?: string;
    }[] = [];
    let clonedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (const productId of productIds) {
      try {
        // 1. 상품 정보 조회
        const productData = await db
          .select({
            id: products.id,
            marketId: products.marketId,
            country: products.country,
            productCode: products.productCode,
            meta: products.meta,
            displayName: products.displayName,
            displayPrice: products.displayPrice,
            discount: products.discount,
            discountIsPercentage: products.discountIsPercentage,
            isActive: products.isActive,
          })
          .from(products)
          .where(eq(products.id, productId))
          .limit(1);

        if (!productData || productData.length === 0) {
          results.push({ productId, status: 'failed', message: '상품을 찾을 수 없습니다.' });
          failedCount++;
          continue;
        }

        const product = productData[0];

        // 2. KR 상품인지 확인
        if (product.country !== 'KR') {
          results.push({ productId, status: 'skipped', message: 'KR 상품이 아닙니다.' });
          skippedCount++;
          continue;
        }

        // 3. 이미 VN 버전이 있는지 확인 (meta.originProductId — product_code는 행별 snowflake-VN 이라 코드 매칭 불가)
        const existingVn = await db
          .select({ id: products.id })
          .from(products)
          .where(
            and(
              eq(products.marketId, product.marketId),
              eq(products.country, 'VN'),
              eq(products.isDeleted, false),
              sql`${products.meta}->>'originProductId' = ${productId}`
            )
          )
          .limit(1);

        const hasVNVersion = existingVn && existingVn.length > 0;

        if (hasVNVersion) {
          results.push({
            productId,
            status: 'skipped',
            message: `이미 VN 버전이 있습니다. (originProductId=${productId})`,
          });
          skippedCount++;
          continue;
        }

        // 4. VN 복제 실행
        // cloneProductToVN은 DB에서 직접 조회하므로 빈 ProductFormData 전달
        const emptyProductData = {} as ProductFormData;

        const cloneResult = await cloneProductToVN(productId, emptyProductData, product.marketId, user.id);

        if (cloneResult.success && cloneResult.vnProductId) {
          results.push({
            productId,
            status: 'success',
            message: 'VN 복제 완료',
            vnProductId: cloneResult.vnProductId,
          });
          clonedCount++;
        } else {
          results.push({
            productId,
            status: 'failed',
            message: cloneResult.error || 'VN 복제 실패',
          });
          failedCount++;
        }
      } catch (productError) {
        console.error(`❌ [${productId}] Clone to VN error:`, productError);
        results.push({
          productId,
          status: 'failed',
          message: productError instanceof Error ? productError.message : 'VN 복제 실패',
        });
        failedCount++;
      }
    }

    return {
      success: true,
      clonedCount,
      skippedCount,
      failedCount,
      results,
    };
  } catch (error) {
    console.error('Bulk clone to VN error:', error);
    return { success: false, error: 'VN 복제 중 오류가 발생했습니다.' };
  }
}

/**
 * VN 상품 데이터 생성 (환율 적용)
 */
async function createVNProductData(
  krProduct: Record<string, unknown>,
  exchangeRate: ExchangeRate,
  krProductId: string,
  preloadedVNDisplayName?: string // 트랜잭션 밖에서 미리 번역된 이름 (있으면 Gemini 호출 생략)
): Promise<Database['public']['Tables']['products']['Insert']> {
  // ⚠️ Drizzle ORM은 camelCase 필드명을 반환 (displayPrice, not display_price)
  // 가격 변환 (할인 전 판매가 기준으로 환율 적용)
  const displayPrice = typeof krProduct.displayPrice === 'number' ? krProduct.displayPrice : 0;
  const discount = typeof krProduct.discount === 'number' ? krProduct.discount : 0;
  const isPercentage = krProduct.discountIsPercentage === true;

  // ✅ 할인 전 원가 계산
  let originalPrice = displayPrice;
  if (discount > 0) {
    if (isPercentage) {
      // 할인율인 경우: 원가 = 할인가 / (1 - 할인율/100)
      originalPrice = displayPrice / (1 - discount / 100);
    } else {
      // 할인 금액인 경우: 원가 = 할인가 + 할인금액
      originalPrice = displayPrice + discount;
    }
  }

  console.log('💰 [VN Clone Price] KR 가격 정보:', {
    displayPrice: displayPrice,
    discount: discount,
    isPercentage: isPercentage,
    '→ originalPrice (할인 전)': originalPrice,
  });

  // ✅ 할인 전 판매가를 기준으로 환율 적용
  const vnOriginalPrice = convertKRWtoVND(originalPrice, exchangeRate);
  /** DB 제약: discount_is_percentage 이면 discount는 0~99 (퍼센트). 금액 할인만 KRW→VND 변환 */
  const vnDiscountAmount = isPercentage ? 0 : convertKRWtoVND(discount, exchangeRate);
  const discountForInsert = isPercentage ? discount : vnDiscountAmount;

  // ✅ VN 최종 판매가 = VN 원가 - VN 할인
  let vnDisplayPrice = Math.round(vnOriginalPrice);
  if (discount > 0) {
    if (isPercentage) {
      // 할인율: VN 원가 * (1 - 할인율/100) — 퍼센트 값은 KR과 동일
      vnDisplayPrice = Math.round(vnOriginalPrice * (1 - discount / 100));
    } else {
      // 할인 금액: VN 원가 - VN 할인금액
      vnDisplayPrice = Math.round(vnOriginalPrice - vnDiscountAmount);
    }
  }

  console.log('💱 [VN Clone Price] VN 가격 정보:', {
    vnOriginalPrice: vnOriginalPrice,
    vnDiscountAmount,
    discountForInsert,
    isPercentage,
    vnDisplayPrice: vnDisplayPrice,
    exchangeRate: exchangeRate.rate,
  });

  // meta 정보 복사 및 클론 정보 추가
  const krMeta = (krProduct.meta as Record<string, unknown>) || {};
  const vnMeta = {
    ...krMeta,
    isClone: true,
    originProductId: krProductId,
    exchangeRateAtClone: exchangeRate.rate,
    clonedAt: new Date().toISOString(),
  };

  // VN 상품 데이터
  // ✅ 자동 번역 적용: 상품명을 한국어 → 베트남어로 자동 번역
  // ⚠️ Drizzle ORM은 camelCase 필드명을 반환 (displayName, not display_name)
  const krDisplayName = (krProduct.displayName as string) || '';
  console.log(`🌐 [VN Clone Translation] 상품명 번역 시작:`, {
    krDisplayName,
    원본값: krProduct.displayName,
    타입: typeof krProduct.displayName,
    길이: krDisplayName.length,
    trim후길이: krDisplayName.trim().length,
  });

  // 상품명 번역: 미리 번역된 이름이 있으면 사용, 없으면 Vertex AI 호출
  let vnDisplayName: string;
  if (preloadedVNDisplayName) {
    vnDisplayName = preloadedVNDisplayName;
    console.log(`✅ [VN Clone Translation] 사전 번역된 상품명 사용: ${vnDisplayName}`);
  } else {
    console.log('🤖 [VN Clone Translation] 상품명 번역 시작 (Vertex AI)...');
    vnDisplayName = await translateProductTitle(krDisplayName);
    console.log(`✅ [VN Clone Translation] 상품명 번역 완료 (Vertex AI): ${vnDisplayName}`);
  }

  // product_code: VN 클론은 원본 KR id 기준 `${krProductId}-VN` (행 id는 vnProductId 별도)

  // display_name_translations: 한국어 원본 상품명을 JSONB 배열 형태로 저장
  // DB 스키마: [{ "ko": "한국어 상품명" }]
  // ⚠️ NOT NULL 제약조건이 있으므로 null 대신 빈 배열 사용
  const displayNameTranslations = krDisplayName && krDisplayName.trim() !== '' ? [{ ko: krDisplayName }] : [];

  console.log('✅ [VN Clone] display_name_translations 설정:', {
    한국어원본: krDisplayName,
    저장값: displayNameTranslations,
    JSON문자열: JSON.stringify(displayNameTranslations),
    타입: typeof displayNameTranslations,
    배열여부: Array.isArray(displayNameTranslations),
  });

  // ⚠️ Drizzle ORM은 camelCase 필드명을 반환하므로 해당 형식 사용
  return {
    market_id: krProduct.marketId as string,
    display_name: vnDisplayName, // 자동 번역된 베트남어 상품명
    display_name_translations:
      displayNameTranslations as Database['public']['Tables']['products']['Insert']['display_name_translations'], // 한국어 원본 상품명을 배열로 저장
    display_price: vnDisplayPrice,
    discount: discountForInsert,
    discount_is_percentage: krProduct.discountIsPercentage as boolean,
    country: 'VN',
    currency: 'VND',
    product_code: `${krProductId}-VN`,
    is_active: krProduct.isActive === true, // DB에서 직접 가져옴 (진열 상태)
    is_published: true, // VN 상품도 기본 진열
    is_deleted: false,
    images: krProduct.images as Database['public']['Tables']['products']['Row']['images'], // 이미지 공유
    thumbnail_image: krProduct.thumbnailImage as Database['public']['Tables']['products']['Row']['thumbnail_image'],
    meta: vnMeta as Database['public']['Tables']['products']['Row']['meta'],
  };
}
