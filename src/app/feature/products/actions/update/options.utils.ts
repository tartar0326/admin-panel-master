'use server';

import { db } from '@/lib/db';
import {
  productOptions,
  productOptionValues,
  productVariants,
  productVariantOptions,
  orderProducts,
  cartItems,
} from '@drizzle/schemas';
import { eq, inArray, sql } from 'drizzle-orm';
import { ProductFormData } from '@/app/feature/products/types/product.types';
import { generateSnowflakeIds } from '@/utils/snowflake';

export async function updateProductOptions(
  productId: string,
  sellerId: string | null,
  productData: ProductFormData,
  supabase: any // Type workaround if not imported
) {
  try {
    if (!sellerId) {
      throw new Error('Seller ID is required (should be provided from sessionStorage)');
    }

    console.log('🔄 [updateProductOptions] 시작 - 기존 ID 유지 방식');

    // ✅ 1. 기존 데이터 조회
    const existingOptions = await db.select().from(productOptions).where(eq(productOptions.productId, productId));

    const existingVariants = await db.select().from(productVariants).where(eq(productVariants.productId, productId));

    // ✅ 2. 새 데이터에서 ID 추출
    const newOptionIds = new Set(productData.optionGroups?.map((g) => g.id).filter(Boolean) || []);
    const newVariantIds = new Set(productData.optionCombinations?.map((c) => c.id).filter(Boolean) || []);

    // ✅ 3. 삭제할 항목 찾기 (기존에 있지만 새 데이터에 없는 것)
    const optionsToDelete = existingOptions.filter((opt) => !newOptionIds.has(opt.id as string));
    const variantsToDelete = existingVariants.filter((v) => !newVariantIds.has(v.id as string));

    // ✅ 4. 삭제/비활성화 (외래 키 순서 고려)
    if (variantsToDelete.length > 0) {
      const variantIdsToDelete = variantsToDelete.map((v) => v.id as string);

      // ⚠️ order_products에서 참조하는 variant 확인
      const referencedInOrders = await db
        .select({ variantId: orderProducts.variantId })
        .from(orderProducts)
        .where(inArray(orderProducts.variantId, variantIdsToDelete));

      const referencedVariantIds = new Set(referencedInOrders.map((r) => r.variantId));
      const variantsToDeactivate = variantIdsToDelete.filter((id) => referencedVariantIds.has(id));
      const variantsToActuallyDelete = variantIdsToDelete.filter((id) => !referencedVariantIds.has(id));

      if (variantsToDeactivate.length > 0) {
        await db
          .update(productVariants)
          .set({ isActive: false, isPublished: false })
          .where(inArray(productVariants.id, variantsToDeactivate));
      }

      if (variantsToActuallyDelete.length > 0) {
        await db.delete(cartItems).where(inArray(cartItems.productVariantId, variantsToActuallyDelete));
        await db
          .delete(productVariantOptions)
          .where(inArray(productVariantOptions.variantId, variantsToActuallyDelete));
        await db.delete(productVariants).where(inArray(productVariants.id, variantsToActuallyDelete));
      }
    }

    if (optionsToDelete.length > 0) {
      const optionIdsToDelete = optionsToDelete.map((o) => o.id as string);
      const optionValuesToDelete = await db
        .select({ id: productOptionValues.id })
        .from(productOptionValues)
        .where(inArray(productOptionValues.optionId, optionIdsToDelete));

      const optionValueIdsToDelete = optionValuesToDelete.map((v) => v.id as string);

      if (optionValueIdsToDelete.length > 0) {
        await db.delete(productVariantOptions).where(inArray(productVariantOptions.valueId, optionValueIdsToDelete));
      }

      await db.delete(productOptionValues).where(inArray(productOptionValues.optionId, optionIdsToDelete));
      await db.delete(productOptions).where(inArray(productOptions.id, optionIdsToDelete));
    }

    // ✅ 5. 옵션 그룹 INSERT/UPDATE
    await upsertProductOptions(productData, productId, supabase);
  } catch (error) {
    console.error('Update Product Options Error:', error);
    throw new Error(error instanceof Error ? error.message : 'Failed to update product options');
  }
}

export async function upsertProductOptions(
  productData: ProductFormData,
  productId: string,
  supabase: any
): Promise<void> {
  console.log('🔄 [upsertProductOptions] 시작');

  const optionValueMap = new Map<string, string>();

  // ✅ 1. 옵션 그룹 UPSERT
  if (productData.optionGroups && productData.optionGroups.length > 0) {
    for (let groupIndex = 0; groupIndex < productData.optionGroups.length; groupIndex++) {
      const optionGroup = productData.optionGroups[groupIndex];
      let optionId = optionGroup.id;
      const isValidId = optionId && /^\d+$/.test(optionId);

      if (isValidId && optionId.length > 0) {
        const existingOption = await db
          .select({ id: productOptions.id })
          .from(productOptions)
          .where(eq(productOptions.id, optionId))
          .limit(1);

        if (existingOption.length > 0) {
          await db
            .update(productOptions)
            .set({ name: optionGroup.name, position: groupIndex })
            .where(eq(productOptions.id, optionId));
        } else {
          const snowflakeResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
          const snowflakeRow = snowflakeResult[0] as { id: string | bigint } | undefined;
          if (!snowflakeRow) throw new Error('Snowflake ID 생성 실패');
          optionId = String(snowflakeRow.id);
          await db.insert(productOptions).values({
            id: optionId,
            productId: productId,
            name: optionGroup.name,
            type: 'custom',
            position: groupIndex,
          });
        }
      } else {
        const snowflakeResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
        const snowflakeRow = snowflakeResult[0] as { id: string | bigint } | undefined;
        if (!snowflakeRow) throw new Error('Snowflake ID 생성 실패');
        optionId = String(snowflakeRow.id);
        await db
          .insert(productOptions)
          .values({ id: optionId, productId: productId, name: optionGroup.name, type: 'custom', position: groupIndex });
      }

      // ✅ 2. 옵션 값 UPSERT
      if (optionGroup.values && optionGroup.values.length > 0) {
        const existingValues = await db
          .select()
          .from(productOptionValues)
          .where(eq(productOptionValues.optionId, optionId));
        const existingValueMap = new Map((existingValues || []).map((v) => [v.value, v.id]));

        for (let valueIndex = 0; valueIndex < optionGroup.values.length; valueIndex++) {
          const optionValue = optionGroup.values[valueIndex];
          const isValidId = optionValue.id && /^\d+$/.test(optionValue.id);
          let valueId = isValidId ? optionValue.id : existingValueMap.get(optionValue.value);

          if (valueId && valueId.length > 0 && /^\d+$/.test(valueId)) {
            await db
              .update(productOptionValues)
              .set({ optionId: optionId, value: optionValue.value, position: valueIndex })
              .where(eq(productOptionValues.id, valueId));
          } else {
            const valueSnowflakeResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
            const valueSnowflakeRow = valueSnowflakeResult[0] as { id: string | bigint } | undefined;
            if (!valueSnowflakeRow) throw new Error('Option Value Snowflake ID 생성 실패');
            valueId = String(valueSnowflakeRow.id);
            await db.insert(productOptionValues).values({
              id: valueId,
              optionId: optionId as string,
              value: optionValue.value,
              position: valueIndex,
              meta: { [optionGroup.name]: optionValue.value, price_modifier: 0 },
            });
          }
          const mapKey = `${optionGroup.name}:${optionValue.value}`;
          optionValueMap.set(mapKey, valueId as string);
        }
      }
    }
  }

  // ✅ 3. Variant UPSERT
  if (productData.optionCombinations && productData.optionCombinations.length > 0) {
    for (const [index, combo] of productData.optionCombinations.entries()) {
      const optionPairs = combo.optionItems.split(',').map((item) => item.trim());
      const optionsObj: Record<string, string> = {};
      optionPairs.forEach((pair) => {
        const [key, value] = pair.split(':').map((s) => s.trim());
        if (key && value) optionsObj[key] = value;
      });

      const basePrice = productData.price || 0;
      const finalPrice = combo.finalPrice || 0;
      const priceModifier = isNaN(finalPrice - basePrice) ? 0 : finalPrice - basePrice;
      const stockQuantity = Math.max(0, Math.min(combo.stockQuantity || 0, Number.MAX_SAFE_INTEGER));
      const variantIsPublished = stockQuantity > 0 && combo.isDisplayed;

      const variantData = {
        productId: productId,
        sku: combo.selected ? productData.sku : `${productData.sku}-${index + 1}`,
        stock: stockQuantity,
        priceModifier: priceModifier,
        isActive: true,
        isPublished: variantIsPublished,
        meta: {
          options: optionsObj,
          additionalFees: priceModifier,
          isRepresentative: combo.isRepresentative || combo.selected || false,
        },
      };

      let variantId = combo.id;
      const isValidVariantId = variantId && /^\d+$/.test(variantId);
      let variantExistsInDb = false;

      if (isValidVariantId && variantId.length > 0) {
        const existingVariant = await db
          .select({ id: productVariants.id })
          .from(productVariants)
          .where(eq(productVariants.id, variantId))
          .limit(1);
        variantExistsInDb = existingVariant.length > 0;
      }

      if (isValidVariantId && variantId.length > 0 && variantExistsInDb) {
        await db.update(productVariants).set(variantData).where(eq(productVariants.id, variantId));
        await db.delete(productVariantOptions).where(eq(productVariantOptions.variantId, variantId));
      } else {
        const variantSnowflakeResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
        const variantSnowflakeRow = variantSnowflakeResult[0] as { id: string | bigint } | undefined;
        if (!variantSnowflakeRow) throw new Error('Variant Snowflake ID 생성 실패');
        variantId = String(variantSnowflakeRow.id);
        await db.insert(productVariants).values({ id: variantId, ...variantData });
      }

      if (Object.keys(optionsObj).length > 0) {
        const optionEntries = Object.entries(optionsObj);
        const variantOptionIds = generateSnowflakeIds(optionEntries.length);
        const variantOptionInserts = optionEntries.map(([optionName, optionValue], idx) => {
          const mapKey = `${optionName}:${optionValue}`;
          const optionValueId = optionValueMap.get(mapKey);
          if (!optionValueId) throw new Error(`옵션 값 "${mapKey}"에 해당하는 ID를 찾을 수 없습니다.`);
          return { id: variantOptionIds[idx], variantId: variantId as string, valueId: optionValueId };
        });
        await db.insert(productVariantOptions).values(variantOptionInserts);
      }
    }
  }
  console.log('✅ [upsertProductOptions] 완료');
}
