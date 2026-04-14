'use server';

import { db } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { productOptions, productOptionValues, productVariants } from '@drizzle/schemas';
import { eq, asc } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { normalizeRows } from '@/lib/normalize';
import { colorMap, sizeMap, materialMap } from '@/lib/i18n/optionMaps';
import { translateToKorean } from '@/utils/translator';
import { getProductIdsByMarkets } from './inspect-detail-images';

// ─── 역방향 정적 맵 ───────────────────────────────────────────────────────────
const reverseColorMap = Object.fromEntries(
  Object.entries(colorMap).map(([kr, vi]) => [vi, kr])
);
const reverseSizeMap = Object.fromEntries(
  Object.entries(sizeMap).map(([kr, vi]) => [vi, kr])
);
const reverseMaterialMap = Object.fromEntries(
  Object.entries(materialMap).map(([kr, en]) => [en, kr])
);
const reverseValueMap: Record<string, string> = {
  ...reverseColorMap,
  ...reverseSizeMap,
  ...reverseMaterialMap,
};

const reverseOptionNameMap: Record<string, string> = {
  'Màu sắc': '색상',
  'Màu': '색상',
  'Kích thước': '사이즈',
  'Cỡ': '사이즈',
  'Chất liệu': '소재',
  'Vật liệu': '소재',
  'Chất liệu vải': '소재',
  'Tùy chọn': '옵션',
  'Lựa chọn': '선택',
  'Color': '색상',
  'Size': '사이즈',
  'Material': '소재',
};

const KOREAN_REGEX = /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/;

function containsKorean(text: string): boolean {
  return KOREAN_REGEX.test(text);
}

async function restoreOptionName(name: string): Promise<string> {
  if (!name?.trim() || containsKorean(name)) return name;
  if (reverseOptionNameMap[name]) return reverseOptionNameMap[name];
  try {
    return await translateToKorean(name);
  } catch {
    return name;
  }
}

async function restoreOptionValue(value: string): Promise<string> {
  if (!value?.trim() || containsKorean(value)) return value;
  if (reverseValueMap[value]) return reverseValueMap[value];
  try {
    return await translateToKorean(value);
  } catch {
    return value;
  }
}

export type RestoreKrResult = {
  productId: string;
  success: boolean;
  restoredOptionNames: number;
  restoredOptionValues: number;
  restoredVariants: number;
  error?: string;
};

export async function restoreKrProductOptions(
  marketIds: string[]
): Promise<RestoreKrResult[]> {
  await requirePermission('products', 'update');

  if (marketIds.length === 0) return [];

  const productIds = await getProductIdsByMarkets(marketIds);
  if (productIds.length === 0) return [];

  const placeholders = sql.join(productIds.map((id) => sql`${id}`), sql`, `);

  // KR 상품만 필터
  const krRows = normalizeRows<{ id: string }>(
    await db.execute(sql`
      SELECT id::text AS id FROM products
      WHERE id::text = ANY(ARRAY[${placeholders}])
        AND country = 'KR'
    `)
  );
  const krIds = krRows.map((r) => r.id);

  if (krIds.length === 0) return [];

  const results: RestoreKrResult[] = [];

  for (const productId of krIds) {
    const result: RestoreKrResult = {
      productId,
      success: false,
      restoredOptionNames: 0,
      restoredOptionValues: 0,
      restoredVariants: 0,
    };

    try {
      // 1) 옵션 그룹 복원
      const optionsData = await db
        .select()
        .from(productOptions)
        .where(eq(productOptions.productId, productId))
        .orderBy(asc(productOptions.position));

      for (const opt of optionsData) {
        const restored = await restoreOptionName(opt.name || '');
        if (restored && restored !== opt.name) {
          await db
            .update(productOptions)
            .set({ name: restored })
            .where(eq(productOptions.id, opt.id));
          result.restoredOptionNames++;
        }

        // 2) 옵션값 복원
        const valuesData = await db
          .select()
          .from(productOptionValues)
          .where(eq(productOptionValues.optionId, opt.id))
          .orderBy(asc(productOptionValues.position));

        for (const val of valuesData) {
          const restoredVal = await restoreOptionValue(val.value || '');
          if (restoredVal && restoredVal !== val.value) {
            await db
              .update(productOptionValues)
              .set({ value: restoredVal })
              .where(eq(productOptionValues.id, val.id));
            result.restoredOptionValues++;
          }
        }
      }

      // 3) product_variants.meta.options 복원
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
          const newKey = await restoreOptionName(key);
          const newValue = await restoreOptionValue(value);
          if (newKey !== key || newValue !== value) changed = true;
          newOptions[newKey] = newValue;
        }

        if (changed) {
          await db
            .update(productVariants)
            .set({ meta: { ...meta, options: newOptions } })
            .where(eq(productVariants.id, variant.id));
          result.restoredVariants++;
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
