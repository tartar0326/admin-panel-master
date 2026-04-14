'use server';

import { db } from '@/lib/db';
import { products, productOptions, productOptionValues, productVariants, productVariantOptions, productDescriptions } from '@drizzle/schemas';
import { eq, and, inArray, asc } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { detectOptionType } from '@/lib/i18n/optionMaps';
import { mapOptionValue, translateOptionName } from '@/app/feature/products/utils/sync.utils';
import { translateProductTitle, translateHTMLToVietnamese, translateToVietnamese } from '@/utils/translator';

interface RetranslateResult {
  success: boolean;
  totalProcessed: number;
  successCount: number;
  failedCount: number;
  skippedCount: number;
  errors: string[];
}

/**
 * VN 상품 옵션값 + 상품명 일괄 재번역
 * - 옵션값(색상/사이즈/소재): 정적 매핑 테이블로 즉시 변환 (API 호출 없음)
 * - 옵션명: GCP Translate
 * - 상품명: KR 상품의 원본 한국어 이름으로부터 Vertex AI 재번역
 */
export async function bulkRetranslateVNProducts(productIds: string[]): Promise<RetranslateResult> {
  const errors: string[] = [];
  let successCount = 0;
  let failedCount = 0;
  let skippedCount = 0;

  for (const vnProductId of productIds) {
    try {
      const vnProductData = await db.select().from(products).where(eq(products.id, vnProductId)).limit(1);

      if (vnProductData.length === 0) {
        skippedCount++;
        continue;
      }

      const vnProduct = vnProductData[0];
      const productCode = vnProduct.productCode as string | null;
      const vnMeta = (vnProduct.meta as Record<string, unknown> | null) || {};
      const originKrId = typeof vnMeta.originProductId === 'string' ? vnMeta.originProductId : null;

      if (!productCode?.endsWith('-VN')) {
        skippedCount++;
        continue;
      }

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
        const baseId = productCode.replace(/-VN$/i, '');
        const krProductCode = `${baseId}-KR`;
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
        skippedCount++;
        continue;
      }

      const krProduct = krProductData[0];
      const krDisplayName = (krProduct.displayName as string) || '';

      // 1) 상품명 재번역 (Vertex AI)
      let nameVN = '';
      if (krDisplayName) {
        try {
          nameVN = await translateProductTitle(krDisplayName);
        } catch {
          nameVN = '';
        }
      }

      if (nameVN) {
        await db
          .update(products)
          .set({
            displayName: nameVN,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(products.id, vnProductId));
      }

      // 2) KR 상품 설명 재번역
      const krDescData = await db
        .select()
        .from(productDescriptions)
        .where(eq(productDescriptions.productId, krProduct.id))
        .limit(1);

      if (krDescData.length > 0) {
        const krDesc = krDescData[0];
        const krMaterial = (krDesc.matter || '').replace(/^["']|["']$/g, '');
        const krCountryOfOrigin = (krDesc.manufacturingCountry || '').replace(/^["']|["']$/g, '');
        const krManufacturer = (krDesc.manufacturingCompany || '').replace(/^["']|["']$/g, '');

        let krDescContent = '';
        const descData = krDesc.descriptionData;
        if (typeof descData === 'string') {
          krDescContent = descData;
        } else if (descData && typeof descData === 'object' && 'content' in descData) {
          krDescContent = ((descData as Record<string, unknown>).content as string) || '';
        }

        const [materialVN, countryVN, manufacturerVN, descriptionVN] = await Promise.all([
          krMaterial ? translateToVietnamese(krMaterial).catch(() => '') : Promise.resolve(''),
          krCountryOfOrigin ? translateToVietnamese(krCountryOfOrigin).catch(() => '') : Promise.resolve(''),
          krManufacturer ? translateToVietnamese(krManufacturer).catch(() => '') : Promise.resolve(''),
          krDescContent ? translateHTMLToVietnamese(krDescContent).catch(() => '') : Promise.resolve(''),
        ]);

        const vnDescData = await db
          .select()
          .from(productDescriptions)
          .where(eq(productDescriptions.productId, vnProductId))
          .limit(1);

        if (vnDescData.length > 0) {
          const updateFields: Record<string, unknown> = {};
          if (materialVN) updateFields.matter = materialVN;
          if (countryVN) updateFields.manufacturingCountry = countryVN;
          if (manufacturerVN) updateFields.manufacturingCompany = manufacturerVN;
          if (descriptionVN) updateFields.descriptionData = descriptionVN;

          if (Object.keys(updateFields).length > 0) {
            await db
              .update(productDescriptions)
              .set(updateFields)
              .where(eq(productDescriptions.productId, vnProductId));
          }
        }
      }

      // 3) 옵션값 재매핑 (정적 사전, API 미사용)
      const vnOptionsData = await db
        .select()
        .from(productOptions)
        .where(eq(productOptions.productId, vnProductId))
        .orderBy(asc(productOptions.position));

      // KR 옵션 데이터로 타입 감지
      const krOptionsData = await db
        .select()
        .from(productOptions)
        .where(eq(productOptions.productId, krProduct.id))
        .orderBy(asc(productOptions.position));

      if (vnOptionsData.length > 0) {
        for (let i = 0; i < vnOptionsData.length; i++) {
          const vnOpt = vnOptionsData[i];
          const krOpt = krOptionsData[i];
          const optionType = detectOptionType(krOpt?.name || vnOpt.name || '');

          // 옵션명 번역
          if (krOpt?.name) {
            const vnOptionName = await translateOptionName(krOpt.name);
            if (vnOptionName && vnOptionName !== vnOpt.name) {
              await db
                .update(productOptions)
                .set({ name: vnOptionName })
                .where(eq(productOptions.id, vnOpt.id));
            }
          }

          // 옵션 값 매핑
          const krOptionValuesData = krOpt
            ? await db
                .select()
                .from(productOptionValues)
                .where(eq(productOptionValues.optionId, krOpt.id))
                .orderBy(asc(productOptionValues.position))
            : [];

          const vnOptionValuesData = await db
            .select()
            .from(productOptionValues)
            .where(eq(productOptionValues.optionId, vnOpt.id))
            .orderBy(asc(productOptionValues.position));

          for (let j = 0; j < vnOptionValuesData.length; j++) {
            const vnVal = vnOptionValuesData[j];
            const krVal = krOptionValuesData[j];
            const sourceValue = krVal?.value || vnVal.value || '';

            if (sourceValue) {
              const mappedValue = mapOptionValue(sourceValue, optionType);
              if (mappedValue !== vnVal.value) {
                await db
                  .update(productOptionValues)
                  .set({ value: mappedValue })
                  .where(eq(productOptionValues.id, vnVal.id));
              }
            }
          }
        }
      }

      // 4) variant의 meta.options도 재매핑
      const vnVariantsData = await db
        .select({
          id: productVariants.id,
          meta: productVariants.meta,
        })
        .from(productVariants)
        .where(eq(productVariants.productId, vnProductId));

      const krVariantsData = await db
        .select({
          id: productVariants.id,
          meta: productVariants.meta,
        })
        .from(productVariants)
        .where(eq(productVariants.productId, krProduct.id));

      for (let i = 0; i < vnVariantsData.length; i++) {
        const vnVariant = vnVariantsData[i];
        const krVariant = krVariantsData[i];
        const krMeta = krVariant?.meta as { options?: Record<string, string> } | null;
        const krOptions = krMeta?.options || {};

        if (Object.keys(krOptions).length > 0) {
          const vnOptions: Record<string, string> = {};

          for (const [krKey, krValue] of Object.entries(krOptions)) {
            const keyType = detectOptionType(krKey);
            const vnKey = await translateOptionName(krKey);
            const vnValue = mapOptionValue(krValue, keyType);
            vnOptions[vnKey] = vnValue;
          }

          const existingMeta = (vnVariant.meta as Record<string, unknown>) || {};
          await db
            .update(productVariants)
            .set({
              meta: { ...existingMeta, options: vnOptions },
            })
            .where(eq(productVariants.id, vnVariant.id));
        }
      }

      // 5) VN variant에 연결된 옵션값 중 한글이 남아있는 것들 추가 번역
      //    option_id가 null이라 step 3에서 누락된 고아 레코드 + 번역 누락 레코드 처리
      const koreanRegex = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/;

      if (vnVariantsData.length > 0) {
        const vnVariantIds = vnVariantsData.map((v) => v.id);

        const vnVarOpts = await db
          .select()
          .from(productVariantOptions)
          .where(inArray(productVariantOptions.variantId, vnVariantIds));

        if (vnVarOpts.length > 0) {
          const valueIds = [...new Set(vnVarOpts.map((vo) => vo.valueId))];

          const linkedValues = await db
            .select()
            .from(productOptionValues)
            .where(inArray(productOptionValues.id, valueIds));

          const koreanValues = linkedValues.filter((v) => koreanRegex.test(v.value));

          for (const val of koreanValues) {
            let translated = mapOptionValue(val.value, null);

            if (translated === val.value && val.value.trim()) {
              try {
                translated = await translateToVietnamese(val.value);
              } catch {
                // 번역 실패 시 원문 유지
              }
            }

            if (translated !== val.value) {
              await db
                .update(productOptionValues)
                .set({ value: translated })
                .where(eq(productOptionValues.id, val.id));
            }
          }
        }
      }

      successCount++;
    } catch (error) {
      failedCount++;
      const msg = error instanceof Error ? error.message : 'Unknown error';
      errors.push(`Product ${vnProductId}: ${msg}`);
    }
  }

  revalidatePath('/products/list');

  return {
    success: failedCount === 0,
    totalProcessed: productIds.length,
    successCount,
    failedCount,
    skippedCount,
    errors,
  };
}
