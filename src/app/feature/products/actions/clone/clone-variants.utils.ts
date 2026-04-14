import { db } from '@/lib/db';
import { productVariants } from '@drizzle/schemas';
import { eq, sql } from 'drizzle-orm';
import { ExchangeRate } from '@/app/feature/products/types/market-localization.types';
import { convertKRWtoVND } from '@/app/feature/products/utils/exchange-rate.utils';
import { DrizzleTransaction } from './types';

/**
 * product_variants 복제 (트랜잭션 지원)
 * - meta.options: KR과 동일하게 유지 (엑셀/관리자 입력 원문 그대로)
 * - priceModifier만 환율 적용
 * @returns KR variant_id → VN variant_id 매핑
 */
export async function cloneProductVariantsWithTx(
  tx: DrizzleTransaction,
  krProductId: string,
  vnProductId: string,
  exchangeRate: ExchangeRate
): Promise<Map<string, string>> {
  console.log(`\n📦 [Variants Clone] ========== Variants 복제 시작 ==========`);
  console.log(`📦 [Variants Clone] KR Product ID: ${krProductId}`);
  console.log(`📦 [Variants Clone] VN Product ID: ${vnProductId}`);

  // KR variant_id → VN variant_id 매핑
  const variantIdMap = new Map<string, string>();

  const krVariants = await tx.select().from(productVariants).where(eq(productVariants.productId, krProductId));

  console.log(`📦 [Variants Clone] KR variants 조회 결과: ${krVariants?.length || 0}개`);

  if (!krVariants || krVariants.length === 0) {
    console.log(`ℹ️ [Variants Clone] KR variants 없음, 스킵`);
    console.log(`📦 [Variants Clone] ========== Variants 복제 완료 (없음) ==========\n`);
    return variantIdMap;
  }

  console.log(`📦 [Variants Clone] ${krVariants.length}개 variant 복제 (옵션 조합 원문 유지, 가격만 환율)`);
  console.log(`💰 [Variants Clone] 환율: ${exchangeRate.rate} (KRW → VND)`);

  const vnVariantsData = krVariants.map((variant, idx) => {
    console.log(`  ┌─ Variant ${idx + 1}/${krVariants.length} ─────────────────────────`);
    console.log(`  │ KR Variant ID: ${variant.id}`);
    console.log(`  │ SKU: ${variant.sku || 'N/A'}`);
    console.log(`  │ 재고: ${variant.stock || 0}개`);

    const priceModifier = typeof variant.priceModifier === 'number' ? variant.priceModifier : 0;
    const vnPriceModifier = Math.round(convertKRWtoVND(priceModifier, exchangeRate));

    console.log(`  │ KR 가격 조정: ${priceModifier.toLocaleString()} KRW`);
    console.log(`  │ VN 가격 조정 (환율): ${vnPriceModifier.toLocaleString()} VND`);
    console.log(`  │ meta.options: KR 원문 그대로 유지`);
    console.log(`  └────────────────────────────────────────────────`);

    return {
      krVariantId: variant.id,
      productId: vnProductId,
      sku: variant.sku,
      stock: variant.stock,
      priceModifier: vnPriceModifier,
      isActive: variant.isActive,
      isPublished: variant.isPublished,
      meta: variant.meta,
    };
  });

  console.log(`\n💾 [Variants Clone] ${vnVariantsData.length}개 variant 데이터 DB 삽입 시작...`);
  // 각 variant에 Snowflake ID 추가 및 매핑 저장
  const variantsWithIds = await Promise.all(
    vnVariantsData.map(async (variant) => {
      const variantIdResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
      const variantIdRow = variantIdResult[0] as { id: string | bigint } | undefined;
      if (!variantIdRow) throw new Error('Variant Snowflake ID 생성 실패');
      const vnVariantId = String(variantIdRow.id);

      // KR → VN variant ID 매핑 저장
      variantIdMap.set(variant.krVariantId, vnVariantId);
      console.log(`  📎 Variant ID 매핑: ${variant.krVariantId} → ${vnVariantId}`);

      // krVariantId는 DB에 저장하지 않으므로 제거
      const { krVariantId, ...variantData } = variant;
      return { ...variantData, id: vnVariantId };
    })
  );
  await tx.insert(productVariants).values(variantsWithIds);
  console.log(`✅ [Variants Clone] ${vnVariantsData.length}개 variant 복제 완료`);
  console.log(`📦 [Variants Clone] Variant ID 매핑 개수: ${variantIdMap.size}개`);
  console.log(`📦 [Variants Clone] ========== Variants 복제 완료 ==========\n`);

  return variantIdMap;
}

/**
 * product_variants 복제 (옵션 가격 변환)
 */
export async function cloneProductVariants(
  krProductId: string,
  vnProductId: string,
  exchangeRate: ExchangeRate
): Promise<void> {
  try {
    console.log(`🔧 [VN Clone Variants] 시작 - KR: ${krProductId}, VN: ${vnProductId}`);
    // KR variants 조회 (Drizzle)
    console.log(`🔍 [VN Clone Variants] KR variants 조회 중... (Drizzle)`);
    const krVariants = await db.select().from(productVariants).where(eq(productVariants.productId, krProductId));

    console.log(`📦 [VN Clone Variants] KR variants 조회 결과:`, krVariants);
    console.log(`📊 [VN Clone Variants] KR variants 개수: ${krVariants?.length || 0}`);

    if (!krVariants || krVariants.length === 0) {
      console.log(`ℹ️ [VN Clone Variants] KR variants 없음, 스킵`);
      return;
    }

    // VN variants 생성 (가격 변환)
    const vnVariants = krVariants.map((variant) => {
      const priceModifier = typeof variant.priceModifier === 'number' ? variant.priceModifier : 0;
      const vnPriceModifier = Math.round(convertKRWtoVND(priceModifier, exchangeRate));

      console.log(`💰 [VN Clone Variants] 옵션 가격 변환:`, {
        krPriceModifier: priceModifier,
        vnPriceModifier: vnPriceModifier,
      });

      return {
        productId: vnProductId,
        sku: variant.sku,
        stock: variant.stock,
        priceModifier: vnPriceModifier,
        isActive: variant.isActive,
        isPublished: variant.isPublished,
        meta: variant.meta,
      };
    });

    console.log(`💾 [VN Clone Variants] VN variants 삽입 시도:`, vnVariants);

    // Drizzle로 변환 (with Snowflake IDs)
    const drizzleVariants = await Promise.all(
      vnVariants.map(async (v) => {
        const variantIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
        const variantIdRow = variantIdResult[0] as { id: string | bigint } | undefined;
        if (!variantIdRow) throw new Error('Variant Snowflake ID 생성 실패');
        return {
          id: String(variantIdRow.id),
          productId: v.productId,
          sku: v.sku,
          stock: v.stock,
          priceModifier: v.priceModifier,
          isActive: v.isActive,
          isPublished: v.isPublished,
          meta: v.meta as Record<string, unknown> | null,
        };
      })
    );

    try {
      await db.insert(productVariants).values(drizzleVariants);
    } catch (insertError) {
      console.error(`❌ [VN Clone Variants] 삽입 에러:`, insertError);
      throw insertError;
    }

    console.log(`✅ [VN Clone Variants] ${vnVariants.length}개 variant 복제 완료`);
  } catch (error) {
    console.error('❌ [VN Clone Variants] 전체 실패:', error);
    throw error; // 에러를 상위로 전파
  }
}
