import { db } from '@/lib/db';
import {
  products,
  productDescriptions,
  productShippingInfo,
  productOptions,
  productOptionValues,
  productVariants,
} from '@drizzle/schemas';
import { eq, and, asc, inArray } from 'drizzle-orm';
import * as exchangeRateService from './exchange-rate.service';
import { convertKRWtoVND } from '@/app/feature/products/utils/exchange-rate.utils';
import { translateProductTitle, translateToVietnamese, translateHTMLToVietnamese } from '@/utils/translator';
import { detectOptionType } from '@/lib/i18n/optionMaps';
import { SyncVNFromKRResult } from '@/app/feature/products/types/sync.types';
import { mapOptionValue, translateOptionName } from '@/app/feature/products/utils/sync.utils';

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
  try {
    // 1. Drizzle: VN 상품 조회
    const vnProductData = await db.select().from(products).where(eq(products.id, vnProductId)).limit(1);

    if (vnProductData.length === 0) {
      // TODO: i18n - Replace Korean error message when API supports locale detection
      return {
        success: false,
        error: 'VN product not found.',
      };
    }

    const vnProduct = vnProductData[0];

    const vnMeta = (vnProduct.meta as Record<string, unknown> | null) || {};
    const originKrId = typeof vnMeta.originProductId === 'string' ? vnMeta.originProductId : null;
    const productCode = vnProduct.productCode as string | null;

    // 2. KR 상품: meta.originProductId 우선, 없으면 레거시 product_code (base-KR)
    let krProductData =
      originKrId != null && originKrId !== ''
        ? await db
            .select()
            .from(products)
            .where(
              and(
                eq(products.id, originKrId),
                eq(products.marketId, vnProduct.marketId),
                eq(products.isDeleted, false)
              )
            )
            .limit(1)
        : [];

    if (krProductData.length === 0 && productCode) {
      const baseId = productCode.replace(/-KR|-VN/gi, '');
      const krProductCode = `${baseId}-KR`;
      console.log('🔄 [Sync VN from KR] 레거시 product_code로 KR 검색:', { krProductCode });
      krProductData = await db
        .select()
        .from(products)
        .where(
          and(
            eq(products.productCode, krProductCode),
            eq(products.marketId, vnProduct.marketId),
            eq(products.isDeleted, false)
          )
        )
        .limit(1);
    }

    if (krProductData.length === 0) {
      console.error('❌ [Sync VN from KR] KR 상품 조회 실패: 상품 없음');
      return {
        success: false,
        error: 'KR product not found (originProductId / product_code).',
      };
    }

    const krProduct = krProductData[0];

    console.log('🔄 [Sync VN from KR] 동기화 시작:', {
      vnProductId,
      vnProductCode: productCode,
      originKrId,
      krProductId: krProduct.id,
    });

    console.log('✅ [Sync VN from KR] KR 상품 찾음:', {
      krProductId: krProduct.id,
      krProductCode: krProduct.productCode,
      krDisplayName: krProduct.displayName,
    });

    // 4. 환율 결정
    let exchangeRate: number;
    if (useCurrentExchangeRate) {
      // 현재 환율 조회
      const rateInfo = await exchangeRateService.getKRWtoVND();
      exchangeRate = rateInfo.rate;
    } else {
      // 저장된 환율 사용 (VN 상품의 meta에서)
      const vnMeta = vnProduct.meta as Record<string, unknown> | null;
      exchangeRate = (vnMeta?.exchangeRateAtClone as number) || 18.5;
    }

    // 5. KR 값을 VN으로 변환 (미리보기)
    const krDisplayPrice = typeof krProduct.displayPrice === 'number' ? krProduct.displayPrice : 0;
    const krDiscount = typeof krProduct.discount === 'number' ? krProduct.discount : 0;

    const vnDisplayPrice = convertKRWtoVND(krDisplayPrice, {
      base: 'KRW',
      quote: 'VND',
      rate: exchangeRate,
      fetchedAt: new Date().toISOString(),
    });
    const vnDiscount = convertKRWtoVND(krDiscount, {
      base: 'KRW',
      quote: 'VND',
      rate: exchangeRate,
      fetchedAt: new Date().toISOString(),
    });

    // 6. KR product_descriptions 조회
    const krDescriptionsData = await db
      .select()
      .from(productDescriptions)
      .where(eq(productDescriptions.productId, krProduct.id))
      .limit(1);

    const krDescriptions = krDescriptionsData[0];

    // 7. KR product_shipping_info 조회
    const krShippingData = await db
      .select()
      .from(productShippingInfo)
      .where(eq(productShippingInfo.productId, krProduct.id))
      .limit(1);

    const krShipping = krShippingData[0];

    // 8. 모든 텍스트 필드 자동 번역 (한국어 → 베트남어)
    console.log('🌐 [Sync VN from KR] 자동 번역 시작...');

    const krDisplayName = (krProduct.displayName as string) || '';
    const krMaterial = (krDescriptions?.matter || '').replace(/^["']|["']$/g, '');
    const krCountryOfOrigin = (krDescriptions?.manufacturingCountry || '').replace(/^["']|["']$/g, '');
    const krManufacturer = (krDescriptions?.manufacturingCompany || '').replace(/^["']|["']$/g, '');

    // 에디터 내용(상품 설명) 추출
    let krDescriptionContent = '';
    const krDescData = krDescriptions?.descriptionData;
    if (typeof krDescData === 'string') {
      krDescriptionContent = krDescData;
    } else if (krDescData && typeof krDescData === 'object' && 'content' in krDescData) {
      krDescriptionContent = ((krDescData as Record<string, unknown>).content as string) || '';
    }

    console.log('📝 [Sync VN from KR] 에디터 내용 추출:', {
      hasDescription: !!krDescriptionContent,
      descriptionLength: krDescriptionContent.length,
      descriptionPreview: krDescriptionContent.substring(0, 100),
    });

    // 번역 실행 (상품명은 Vertex AI, 나머지는 GCP Translate)
    let nameVN = '';
    let materialVN = '';
    let countryOfOriginVN = '';
    let manufacturerVN = '';
    let descriptionVN = '';

    try {
      console.log('🤖 [Sync VN from KR] 상품명 번역 시작 (Vertex AI)...');

      // 상품명은 Vertex AI로 먼저 번역 (자연스러운 상품명)
      if (krDisplayName) {
        nameVN = await translateProductTitle(krDisplayName);
        console.log('✅ [Sync VN from KR] 상품명 번역 완료 (Vertex AI):', nameVN);
      }

      // 나머지 필드는 GCP Translate로 병렬 번역
      console.log('📝 [Sync VN from KR] 기타 필드 번역 시작 (GCP Translate)...');
      const [translatedMaterial, translatedCountry, translatedManufacturer, translatedDescription] = await Promise.all([
        krMaterial ? translateToVietnamese(krMaterial) : Promise.resolve(''),
        krCountryOfOrigin ? translateToVietnamese(krCountryOfOrigin) : Promise.resolve(''),
        krManufacturer ? translateToVietnamese(krManufacturer) : Promise.resolve(''),
        krDescriptionContent ? translateHTMLToVietnamese(krDescriptionContent) : Promise.resolve(''),
      ]);

      materialVN = translatedMaterial || krMaterial;
      countryOfOriginVN = translatedCountry || krCountryOfOrigin;
      manufacturerVN = translatedManufacturer || krManufacturer;
      descriptionVN = translatedDescription || krDescriptionContent;

      console.log('✅ [Sync VN from KR] 기본 필드 번역 완료:', {
        nameVN,
        materialVN,
        countryOfOriginVN,
        manufacturerVN,
        descriptionVNLength: descriptionVN.length,
      });
    } catch (translateError) {
      console.error('❌ [Sync VN from KR] 번역 실패:', translateError);
      // 번역 실패 시 원본 사용
      nameVN = nameVN || krDisplayName;
      materialVN = krMaterial;
      countryOfOriginVN = krCountryOfOrigin;
      manufacturerVN = krManufacturer;
      descriptionVN = krDescriptionContent;
    }

    // 9. KR 상품의 옵션 데이터 조회 및 자동 번역 (product_options, product_variants에서)
    console.log('🔄 [Sync VN from KR] KR 옵션 데이터 조회 시작 (Drizzle):', krProduct.id);

    // KR product_options 조회 (Drizzle)
    const krOptionsData = await db
      .select()
      .from(productOptions)
      .where(eq(productOptions.productId, krProduct.id))
      .orderBy(asc(productOptions.position));

    // KR product_option_values 조회
    let krOptionValuesData: Array<{ id: string; optionId: string; value: string; position: number | null }> = [];
    if (krOptionsData.length > 0) {
      const optionIds = krOptionsData.map((opt) => opt.id);
      krOptionValuesData = await db
        .select()
        .from(productOptionValues)
        .where(inArray(productOptionValues.optionId, optionIds))
        .orderBy(asc(productOptionValues.position));
    }

    console.log('📦 [Sync VN from KR] KR options 조회 성공:', krOptionsData.length, '개');
    console.log('📦 [Sync VN from KR] KR option values 조회 성공:', krOptionValuesData.length, '개');

    let vnOptionGroups: unknown[] = [];

    interface OptionCombination {
      id: string;
      optionItems: string;
      finalPrice: number;
      stockQuantity: number;
      isDisplayed: boolean;
      isRepresentative: boolean;
      selected: boolean;
    }
    let vnOptionCombinations: OptionCombination[] = [];

    if (krOptionsData && krOptionsData.length > 0) {
      console.log('🌐 [Sync VN from KR] 옵션 그룹 번역 시작 (캐시 사용)...');

      // 옵션 그룹 변환 + 번역 (옵션명은 GCP Translate, 옵션값은 정적 매핑)
      vnOptionGroups = await Promise.all(
        krOptionsData.map(async (opt) => {
          const krOptionName = opt.name || '';
          const optionType = detectOptionType(krOptionName);

          // 옵션명 번역 (GCP Translate)
          const vnOptionName = await translateOptionName(krOptionName);

          // 이 옵션의 값들만 필터링
          const optionValues = krOptionValuesData.filter((val) => val.optionId === opt.id);

          // 옵션 값들 정적 매핑 (오타 교정 포함)
          const vnValues = optionValues.map((val) => {
            const vnValue = mapOptionValue(val.value || '', optionType);
            return {
              id: val.id,
              value: vnValue,
            };
          });

          console.log(
            `  옵션 그룹: "${krOptionName}" → "${vnOptionName}" (옵션명 번역), 값 ${vnValues.length}개 (정적 매핑)`
          );

          return {
            id: opt.id,
            name: vnOptionName,
            values: vnValues,
          };
        })
      );

      console.log('✅ [Sync VN from KR] 옵션 그룹 매핑 완료:', vnOptionGroups.length, '개 (정적 매핑)');

      // KR product_variants 조회 (stock 필드 명시적으로 포함) (Drizzle)
      console.log('🔍 [Sync VN from KR] KR variants 조회 중... (Drizzle)');
      const krVariants = await db
        .select({
          id: productVariants.id,
          stock: productVariants.stock,
          priceModifier: productVariants.priceModifier,
          isPublished: productVariants.isPublished,
          meta: productVariants.meta,
        })
        .from(productVariants)
        .where(eq(productVariants.productId, krProduct.id));

      if (krVariants && krVariants.length > 0) {
        console.log('📦 [Sync VN from KR] KR variants 조회 성공:', krVariants.length, '개');
        // 재고 수량 확인 로그
        krVariants.forEach((variant, idx) => {
          console.log(`📊 [Sync VN from KR] Variant ${idx + 1} 원본 데이터:`, {
            id: variant.id,
            stock: variant.stock,
            stockType: typeof variant.stock,
            stockIsNull: variant.stock === null,
            stockIsUndefined: variant.stock === undefined,
            priceModifier: variant.priceModifier,
          });
        });
        console.log('🌐 [Sync VN from KR] 옵션 조합 번역 시작 (캐시 사용)...');

        // 옵션 조합 변환 + 번역 (옵션명은 번역, 옵션값은 정적 매핑)
        vnOptionCombinations = await Promise.all(
          krVariants.map(async (variant, idx) => {
            const meta = variant.meta as { options?: Record<string, string>; is_representative?: boolean } | null;
            const krOptions = meta?.options || {};

            // ✅ 옵션 키는 번역, 값은 정적 매핑으로 "키:값,키:값" 형식 생성
            const vnOptionPairs: string[] = [];
            for (const [krKey, krValue] of Object.entries(krOptions)) {
              const keyType = detectOptionType(krKey);
              // 옵션명 번역 (GCP Translate)
              const vnKey = await translateOptionName(krKey);
              // 옵션값 정적 매핑 (오타 교정 포함)
              const vnValue = mapOptionValue(krValue, keyType);
              vnOptionPairs.push(`${vnKey}:${vnValue}`);
            }
            const optionItems = vnOptionPairs.join(',');

            // stock 필드가 null이거나 undefined인 경우 명시적으로 처리
            const stockValue = variant.stock !== null && variant.stock !== undefined ? Number(variant.stock) : 0;

            const combination = {
              id: variant.id,
              optionItems,
              finalPrice: (variant.priceModifier as number) || 0,
              stockQuantity: stockValue,
              isDisplayed: variant.isPublished || false,
              isRepresentative: meta?.is_representative || false,
              selected: false,
            };

            console.log(`📦 [Sync VN from KR] Variant ${idx + 1} 매핑:`, {
              krOptions,
              vnOptionItems: optionItems,
              stockQuantity: stockValue,
              variantStock: variant.stock,
              variantStockType: typeof variant.stock,
            });

            return combination;
          })
        );

        console.log('✅ [Sync VN from KR] 옵션 조합 매핑 완료:', vnOptionCombinations.length, '개 (정적 매핑)');

        // 최종 옵션 조합 재고 수량 확인 로그
        vnOptionCombinations.forEach((combo, idx) => {
          console.log(`📊 [Sync VN from KR] 최종 옵션 조합 ${idx + 1}:`, {
            optionItems: combo.optionItems,
            stockQuantity: combo.stockQuantity,
            stockQuantityType: typeof combo.stockQuantity,
          });
        });
      }
    }

    console.log('✅ [Sync VN from KR] 옵션 데이터 번역 완료:', {
      optionGroups: vnOptionGroups.length,
      optionCombinations: vnOptionCombinations.length,
    });

    // 10. 동기화된 데이터 반환 (모든 텍스트 필드 번역 완료)
    console.log('🎉 [Sync VN from KR] 전체 번역 완료! 반환 데이터 생성 중...');

    return {
      success: true,
      vnData: {
        display_name: nameVN || krDisplayName, // 번역된 베트남어 상품명
        display_price: vnDisplayPrice,
        discount: vnDiscount,
        exchangeRate,
        // 추가 필드 (모두 번역됨)
        nameKR: krDisplayName, // 한국어 상품명 (원본)
        nameVN: nameVN || krDisplayName, // 베트남어 상품명 (번역)
        material: materialVN, // 소재 (번역됨)
        countryOfOrigin: countryOfOriginVN, // 제조국 (번역됨)
        manufacturer: manufacturerVN, // 제조사 (번역됨)
        description: descriptionVN, // 에디터 내용 (상품 설명, 번역됨)
        shippingCompany: krShipping?.companyId ? String(krShipping.companyId) : '',
        marketAddressId: krShipping?.marketAddress ? String(krShipping.marketAddress) : '',
        shippingDays: krShipping?.shippingDays || '1',
        returnShippingFee: krShipping?.returnCost || 0,
        remoteAreaFee: krShipping?.suburbExtraCost || 0,
        // 옵션 데이터 (모두 번역됨)
        optionGroups: vnOptionGroups,
        optionCombinations: vnOptionCombinations,
      },
      message: `VN values calculated based on KR product data. (Exchange rate: ${exchangeRate})`,
    };
  } catch (error) {
    console.error('VN sync failed:', error);
    return {
      success: false,
      // TODO: i18n - Replace Korean error message when API supports locale detection
      error: error instanceof Error ? error.message : 'VN sync failed',
    };
  }
}
