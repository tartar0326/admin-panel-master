'use server';

import { db } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { productOptions, productOptionValues, productVariants } from '@drizzle/schemas';
import { eq, inArray, asc, sql } from 'drizzle-orm';
import { normalizeRows } from '@/lib/normalize';
import { detectOptionType } from '@/lib/i18n/optionMaps';
import { mapOptionValue, translateOptionName } from '@/app/feature/products/utils/sync.utils';
import { translateToVietnamese } from '@/utils/translator';

const KOREAN_REGEX = /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/;

function containsKorean(text: string): boolean {
  return KOREAN_REGEX.test(text);
}

export type RetranslateOptionResult = {
  productId: string;
  success: boolean;
  updatedOptionNames: number;
  updatedOptionValues: number;
  updatedVariants: number;
  error?: string;
};

export async function retranslateProductOptions(
  productIds: string[]
): Promise<RetranslateOptionResult[]> {
  await requirePermission('products', 'update');

  if (productIds.length === 0) return [];

  // VN 상품만 처리
  const placeholders = sql.join(productIds.map((id) => sql`${id}`), sql`, `);
  const vnRows = normalizeRows<{ id: string }>(
    await db.execute(sql`
      SELECT id::text AS id FROM products
      WHERE id::text = ANY(ARRAY[${placeholders}])
        AND country = 'VN'
    `)
  );
  const vnIds = vnRows.map((r) => r.id);

  if (vnIds.length === 0) return [];

  const results: RetranslateOptionResult[] = [];

  for (const productId of vnIds) {
    const result: RetranslateOptionResult = {
      productId,
      success: false,
      updatedOptionNames: 0,
      updatedOptionValues: 0,
      updatedVariants: 0,
    };

    try {
      // 1) 옵션 그룹 조회
      const optionsData = await db
        .select()
        .from(productOptions)
        .where(eq(productOptions.productId, productId))
        .orderBy(asc(productOptions.position));

      for (const opt of optionsData) {
        const optionType = detectOptionType(opt.name || '');

        // 옵션명 한글이면 번역
        if (containsKorean(opt.name || '')) {
          const translated = await translateOptionName(opt.name || '');
          if (translated && translated !== opt.name) {
            await db
              .update(productOptions)
              .set({ name: translated })
              .where(eq(productOptions.id, opt.id));
            result.updatedOptionNames++;
          }
        }

        // 옵션값 조회
        const valuesData = await db
          .select()
          .from(productOptionValues)
          .where(eq(productOptionValues.optionId, opt.id))
          .orderBy(asc(productOptionValues.position));

        for (const val of valuesData) {
          if (!containsKorean(val.value || '')) continue;

          let translated = mapOptionValue(val.value || '', optionType);

          // 정적 매핑 실패 시 AI 번역 폴백
          if (translated === val.value && val.value?.trim()) {
            try {
              translated = await translateToVietnamese(val.value);
            } catch {
              // 번역 실패 시 원문 유지
            }
          }

          if (translated && translated !== val.value) {
            await db
              .update(productOptionValues)
              .set({ value: translated })
              .where(eq(productOptionValues.id, val.id));
            result.updatedOptionValues++;
          }
        }
      }

      // 2) product_variants.meta.options 재매핑
      const variantsData = await db
        .select({ id: productVariants.id, meta: productVariants.meta })
        .from(productVariants)
        .where(eq(productVariants.productId, productId));

      for (const variant of variantsData) {
        const meta = (variant.meta as Record<string, unknown>) || {};
        const options = (meta.options as Record<string, string>) || {};

        if (Object.keys(options).length === 0) continue;

        let changed = false;
        const newOptions: Record<string, string> = {};

        for (const [key, value] of Object.entries(options)) {
          let newKey = key;
          let newValue = value;

          if (containsKorean(key)) {
            newKey = await translateOptionName(key);
            if (newKey !== key) changed = true;
          }

          if (containsKorean(value)) {
            const keyType = detectOptionType(key);
            let mapped = mapOptionValue(value, keyType);
            if (mapped === value && value.trim()) {
              try {
                mapped = await translateToVietnamese(value);
              } catch {
                mapped = value;
              }
            }
            if (mapped !== value) {
              newValue = mapped;
              changed = true;
            }
          }

          newOptions[newKey] = newValue;
        }

        if (changed) {
          await db
            .update(productVariants)
            .set({ meta: { ...meta, options: newOptions } })
            .where(eq(productVariants.id, variant.id));
          result.updatedVariants++;
        }
      }

      result.success = true;
    } catch (error) {
      result.error = error instanceof Error ? error.message : String(error);
    }

    results.push(result);
  }

  return results;
}
