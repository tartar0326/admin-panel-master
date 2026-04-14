'use server';

import {
  productOptions,
  productOptionValues,
  productVariants,
  productVariantOptions,
  productDescriptions,
} from '@drizzle/schemas';
import { sql } from 'drizzle-orm';
import { DrizzleTransaction, ProductFormData } from '@/app/feature/products/types/product.types';
import { buildProductDescriptionDataPayload } from './update/description.utils';

/**
 * 상품 옵션 및 variants 삽입 (트랜잭션 지원)
 */
export async function insertProductOptionsWithTx(
  tx: DrizzleTransaction,
  productData: ProductFormData,
  productId: string
): Promise<{
  variantIds: string[];
  optionIds: string[];
  optionValueIds: string[];
}> {
  console.log('🔍 [insertProductOptionsWithTx] 시작');

  const createdIds = {
    variantIds: [] as string[],
    optionIds: [] as string[],
    optionValueIds: [] as string[],
  };

  // 옵션 이름:값 → option_value_id 매핑
  const optionValueMap = new Map<string, string>();

  // 1. product_options 테이블에 옵션 그룹들을 삽입
  if (productData.optionGroups && productData.optionGroups.length > 0) {
    for (let groupIndex = 0; groupIndex < productData.optionGroups.length; groupIndex++) {
      const optionGroup = productData.optionGroups[groupIndex];

      // Snowflake ID 생성
      const snowflakeResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
      const snowflakeRow = snowflakeResult[0] as { id: string | bigint } | undefined;
      if (!snowflakeRow) throw new Error('Snowflake ID 생성 실패');
      const optionId = String(snowflakeRow.id);

      await tx.insert(productOptions).values({
        id: optionId,
        productId: productId,
        name: optionGroup.name,
        type: 'custom',
        position: groupIndex,
      });

      createdIds.optionIds.push(optionId);

      // 옵션 값들을 product_option_values 테이블에 삽입
      if (optionGroup.values && optionGroup.values.length > 0) {
        for (let valueIndex = 0; valueIndex < optionGroup.values.length; valueIndex++) {
          const optionValue = optionGroup.values[valueIndex];

          // Snowflake ID 생성
          const valueSnowflakeResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
          const valueSnowflakeRow = valueSnowflakeResult[0] as { id: string | bigint } | undefined;
          if (!valueSnowflakeRow) throw new Error('Option Value Snowflake ID 생성 실패');
          const optionValueId = String(valueSnowflakeRow.id);

          await tx.insert(productOptionValues).values({
            id: optionValueId,
            optionId: optionId,
            value: optionValue.value,
            position: valueIndex,
            meta: {
              [optionGroup.name]: optionValue.value,
              price_modifier: 0,
            },
          });

          createdIds.optionValueIds.push(optionValueId);
          const mapKey = `${optionGroup.name}:${optionValue.value}`;
          optionValueMap.set(mapKey, optionValueId);
        }
      }
    }
  }

  console.log('✅ [insertProductOptionsWithTx] 옵션 값 매핑 완료');

  // 2. 옵션 조합별로 variant 생성
  for (const [index, combo] of productData.optionCombinations.entries()) {
    const optionPairs = combo.optionItems.split(',').map((item) => item.trim());
    const optionsObj: Record<string, string> = {};
    optionPairs.forEach((pair) => {
      const [key, value] = pair.split(':').map((s) => s.trim());
      if (key && value) {
        optionsObj[key] = value;
      }
    });

    const basePrice = productData.price || 0;
    const finalPrice = combo.finalPrice || 0;
    const priceModifier = finalPrice - basePrice;
    const safePriceModifier = isNaN(priceModifier) ? 0 : priceModifier;

    const displayPrice = Math.max(productData.salePrice || productData.price || 1, 1);

    if (safePriceModifier > displayPrice) {
      throw new Error(
        `옵션 "${combo.optionItems}"의 추가 금액(${safePriceModifier}원)이 상품의 최종 판매가(${displayPrice}원)보다 클 수 없습니다.`
      );
    }

    const stockQuantity = Math.max(0, Math.min(combo.stockQuantity || 0, Number.MAX_SAFE_INTEGER));
    const variantIsPublished = stockQuantity > 0 && combo.isDisplayed;

    // Variant ID 생성
    const variantIdResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
    const variantIdRow = variantIdResult[0] as { id: string | bigint } | undefined;
    if (!variantIdRow) throw new Error('Variant Snowflake ID 생성 실패');
    const newVariantId = String(variantIdRow.id);

    // Variant 삽입
    const variantResult = await tx
      .insert(productVariants)
      .values({
        id: newVariantId,
        productId: productId,
        sku: combo.selected ? productData.sku : `${productData.sku}-${index + 1}`,
        stock: stockQuantity,
        priceModifier: safePriceModifier,
        isActive: true,
        isPublished: variantIsPublished,
        meta: {
          options: optionsObj,
          additional_fees: safePriceModifier,
          is_representative: combo.isRepresentative || combo.selected || false,
        },
      })
      .returning({ id: productVariants.id });

    if (!variantResult || variantResult.length === 0) {
      throw new Error('Product variant creation failed');
    }

    const variantId = String(variantResult[0].id);
    createdIds.variantIds.push(variantId);

    // product_variant_options 테이블에 연결
    for (const [optionName, optionValue] of Object.entries(optionsObj)) {
      const mapKey = `${optionName}:${optionValue}`;
      const optionValueId = optionValueMap.get(mapKey);

      if (!optionValueId) {
        throw new Error(`옵션 값 "${mapKey}"에 해당하는 ID를 찾을 수 없습니다.`);
      }

      const variantOptionIdResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
      const variantOptionIdRow = variantOptionIdResult[0] as { id: string | bigint } | undefined;
      if (!variantOptionIdRow) throw new Error('VariantOption Snowflake ID 생성 실패');
      const variantOptionId = String(variantOptionIdRow.id);

      await tx.insert(productVariantOptions).values({
        id: variantOptionId,
        variantId: variantId,
        valueId: optionValueId,
      });
    }
  }

  console.log('✅ [insertProductOptionsWithTx] 완료');
  return createdIds;
}

/**
 * 상품 설명 삽입 (트랜잭션 지원)
 */
export async function insertProductDescriptionWithTx(
  tx: DrizzleTransaction,
  productData: ProductFormData,
  productId: string
): Promise<{ descriptionId: string | null }> {
  const descriptionData = buildProductDescriptionDataPayload(productData, 'ko');

  const descIdResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
  const descIdRow = descIdResult[0] as { id: string | bigint } | undefined;
  if (!descIdRow) throw new Error('Description Snowflake ID 생성 실패');
  const descId = String(descIdRow.id);

  const result = await tx
    .insert(productDescriptions)
    .values({
      id: descId,
      productId: productId,
      language: 'ko',
      descriptionData: descriptionData as Record<string, unknown>,
      matter: productData.material || '',
      manufacturingCompany: productData.manufacturer || '',
      manufacturingCountry: (productData.countryOfOrigin as 'KR' | 'VN') || 'KR',
      warrantyOptions: productData.warranty_options || '',
      meta: productData.meta || {},
    })
    .returning({ id: productDescriptions.id });

  console.log('✅ [insertProductDescriptionWithTx] 완료');
  return { descriptionId: result?.[0]?.id ? String(result[0].id) : null };
}
