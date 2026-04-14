import { db } from '@/lib/db';
import { productOptions, productOptionValues, productVariantOptions } from '@drizzle/schemas';
import { eq, sql, inArray } from 'drizzle-orm';
import { DrizzleTransaction } from './types';
import { ExchangeRate } from '@/app/feature/products/types/market-localization.types';

/**
 * product_options 및 product_option_values 복제 (트랜잭션 지원)
 * @returns KR option_value_id → VN option_value_id 매핑
 */
export async function cloneProductOptionsWithTx(
  tx: DrizzleTransaction,
  krProductId: string,
  vnProductId: string
): Promise<Map<string, string>> {
  console.log(`\n📋 [Options Clone] ========== 옵션 복제 시작 ==========`);
  console.log(`📋 [Options Clone] KR Product ID: ${krProductId}`);
  console.log(`📋 [Options Clone] VN Product ID: ${vnProductId}`);

  // KR option_value_id → VN option_value_id 매핑
  const optionValueIdMap = new Map<string, string>();

  const krOptions = await tx.select().from(productOptions).where(eq(productOptions.productId, krProductId));

  console.log(`📋 [Options Clone] KR 옵션 조회 결과: ${krOptions?.length || 0}개`);

  if (!krOptions || krOptions.length === 0) {
    console.log(`ℹ️ [Options Clone] KR options 없음, 스킵`);
    console.log(`📋 [Options Clone] ========== 옵션 복제 완료 (없음) ==========\n`);
    return optionValueIdMap;
  }

  console.log(`📋 [Options Clone] 옵션 원문 복제 (번역/매핑 없음) — 총 ${krOptions.length}개`);

  let optionIndex = 1;
  for (const krOption of krOptions) {
    console.log(`\n  ┌─ 옵션 ${optionIndex}/${krOptions.length} ─────────────────────────`);
    console.log(`  │ KR 옵션 ID: ${krOption.id}`);
    console.log(`  │ 옵션명(그대로): "${krOption.name}"`);
    console.log(`  │ 타입: ${krOption.type}`);
    console.log(`  │ 위치: ${krOption.position}`);

    // KR과 동일한 옵션명·값 유지 (엑셀/관리자 입력 원문 그대로)
    const vnOptionName = krOption.name || '';

    const snowflakeResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
    const optionSnowflakeRow = snowflakeResult[0] as { id: string | bigint } | undefined;
    if (!optionSnowflakeRow) throw new Error('VN Option Snowflake ID 생성 실패');
    const vnOptionId = String(optionSnowflakeRow.id);
    console.log(`  │ VN 옵션 ID: ${vnOptionId} (생성됨)`);

    await tx.insert(productOptions).values({
      id: vnOptionId,
      productId: vnProductId,
      name: vnOptionName,
      type: krOption.type,
      position: krOption.position || 0,
    });
    console.log(`  │ ✅ VN 옵션 삽입 완료`);

    const krOptionValues = await tx
      .select()
      .from(productOptionValues)
      .where(eq(productOptionValues.optionId, krOption.id));

    console.log(`  │ 옵션 값 개수: ${krOptionValues?.length || 0}개`);

    if (krOptionValues && krOptionValues.length > 0) {
      const copiedValues = await Promise.all(
        krOptionValues.map(async (val, idx) => {
          const krValue = val.value || '';

          const optionValueIdResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
          const optionValueIdRow = optionValueIdResult[0] as { id: string | bigint } | undefined;
          if (!optionValueIdRow) throw new Error('OptionValue Snowflake ID 생성 실패');

          const vnOptionValueId = String(optionValueIdRow.id);
          optionValueIdMap.set(val.id, vnOptionValueId);
          console.log(`  │   ${idx + 1}. "${krValue}" (원문 유지) → ID ${val.id} → ${vnOptionValueId}`);

          return {
            id: vnOptionValueId,
            optionId: vnOptionId,
            value: krValue,
            position: val.position || 0,
            meta: val.meta as Record<string, unknown> | undefined,
          };
        })
      );

      await tx.insert(productOptionValues).values(copiedValues);
      console.log(`  │ ✅ ${copiedValues.length}개 옵션 값 삽입 완료`);
    }

    console.log(`  └────────────────────────────────────────────────`);
    optionIndex++;
  }

  console.log(`\n✅ [Options Clone] ${krOptions.length}개 옵션 그룹 복제 완료`);
  console.log(`📋 [Options Clone] 옵션 값 ID 매핑 개수: ${optionValueIdMap.size}개`);
  console.log(`📋 [Options Clone] ========== 옵션 복제 완료 ==========\n`);

  return optionValueIdMap;
}

/**
 * product_variant_options 복제 (트랜잭션 지원)
 * - variant와 option_value 간의 연결 테이블 복제
 * @param tx Drizzle 트랜잭션
 * @param krProductId KR 상품 ID
 * @param variantIdMap KR variant_id → VN variant_id 매핑
 * @param optionValueIdMap KR option_value_id → VN option_value_id 매핑
 */
export async function cloneProductVariantOptionsWithTx(
  tx: DrizzleTransaction,
  krProductId: string,
  variantIdMap: Map<string, string>,
  optionValueIdMap: Map<string, string>
): Promise<void> {
  console.log(`\n🔗 [VariantOptions Clone] ========== Variant-Option 연결 복제 시작 ==========`);
  console.log(`🔗 [VariantOptions Clone] KR Product ID: ${krProductId}`);
  console.log(`🔗 [VariantOptions Clone] Variant ID 매핑 개수: ${variantIdMap.size}개`);
  console.log(`🔗 [VariantOptions Clone] Option Value ID 매핑 개수: ${optionValueIdMap.size}개`);

  if (variantIdMap.size === 0 || optionValueIdMap.size === 0) {
    console.log(`ℹ️ [VariantOptions Clone] 매핑이 없음, 스킵`);
    console.log(`🔗 [VariantOptions Clone] ========== 연결 복제 완료 (없음) ==========\n`);
    return;
  }

  // KR variant IDs 배열 생성
  const krVariantIds = Array.from(variantIdMap.keys());

  // KR product_variant_options 조회
  const krVariantOptions = await tx
    .select()
    .from(productVariantOptions)
    .where(inArray(productVariantOptions.variantId, krVariantIds));

  console.log(`🔗 [VariantOptions Clone] KR variant_options 조회 결과: ${krVariantOptions?.length || 0}개`);

  if (!krVariantOptions || krVariantOptions.length === 0) {
    console.log(`ℹ️ [VariantOptions Clone] KR variant_options 없음, 스킵`);
    console.log(`🔗 [VariantOptions Clone] ========== 연결 복제 완료 (없음) ==========\n`);
    return;
  }

  // VN product_variant_options 생성
  const vnVariantOptionsData = await Promise.all(
    krVariantOptions.map(async (vo) => {
      const vnVariantId = variantIdMap.get(vo.variantId);
      const vnValueId = optionValueIdMap.get(vo.valueId);

      if (!vnVariantId) {
        console.warn(`  ⚠️ KR variant ID ${vo.variantId}에 대한 VN 매핑 없음`);
        return null;
      }
      if (!vnValueId) {
        console.warn(`  ⚠️ KR option value ID ${vo.valueId}에 대한 VN 매핑 없음`);
        return null;
      }

      const snowflakeResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
      const snowflakeRow = snowflakeResult[0] as { id: string | bigint } | undefined;
      if (!snowflakeRow) throw new Error('VariantOption Snowflake ID 생성 실패');

      console.log(`  📎 연결 복제: variant ${vo.variantId} → ${vnVariantId}, value ${vo.valueId} → ${vnValueId}`);

      return {
        id: String(snowflakeRow.id),
        variantId: vnVariantId,
        valueId: vnValueId,
      };
    })
  );

  // null 값 필터링
  const validVnVariantOptions = vnVariantOptionsData.filter((vo): vo is NonNullable<typeof vo> => vo !== null);

  if (validVnVariantOptions.length > 0) {
    await tx.insert(productVariantOptions).values(validVnVariantOptions);
    console.log(`✅ [VariantOptions Clone] ${validVnVariantOptions.length}개 variant-option 연결 복제 완료`);
  } else {
    console.log(`⚠️ [VariantOptions Clone] 유효한 연결이 없음`);
  }

  console.log(`🔗 [VariantOptions Clone] ========== 연결 복제 완료 ==========\n`);
}

/**
 * product_options 및 product_option_values 복제
 */
export async function cloneProductOptions(krProductId: string, vnProductId: string): Promise<void> {
  try {
    // KR options 조회 (Drizzle)
    console.log(`🔍 [VN Clone Options] KR options 조회 중... (Drizzle)`);
    const krOptions = await db.select().from(productOptions).where(eq(productOptions.productId, krProductId));

    if (!krOptions || krOptions.length === 0) {
      console.log(`ℹ️ [VN Clone Options] KR options 없음, 스킵`);
      return;
    }

    // KR option values 조회
    const krOptionIds = krOptions.map((opt) => opt.id);
    const krOptionValues = await db
      .select()
      .from(productOptionValues)
      .where(inArray(productOptionValues.optionId, krOptionIds));

    console.log(`📦 [VN Clone Options] KR options: ${krOptions.length}개, values: ${krOptionValues.length}개`);

    console.log(`📋 [VN Clone Options] 옵션 원문 복제 (번역/매핑 없음)`);

    for (const krOption of krOptions) {
      const vnOptionName = krOption.name || '';

      const optionIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
      const optionIdRow = optionIdResult[0] as { id: string | bigint } | undefined;
      if (!optionIdRow) throw new Error('Option Snowflake ID 생성 실패');
      const optionId = String(optionIdRow.id);

      const vnOptionResult = await db
        .insert(productOptions)
        .values({
          id: optionId,
          productId: vnProductId,
          name: vnOptionName,
          type: krOption.type,
          position: krOption.position || 0,
        })
        .returning();

      if (!vnOptionResult || vnOptionResult.length === 0) {
        console.error('옵션 복제 실패: 반환된 데이터 없음');
        continue;
      }

      const vnOption = vnOptionResult[0];
      const optionValuesForThisOption = krOptionValues.filter((val) => val.optionId === krOption.id);

      if (optionValuesForThisOption && optionValuesForThisOption.length > 0) {
        const drizzleOptionValues = await Promise.all(
          optionValuesForThisOption.map(async (val) => {
            const valueIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
            const valueIdRow = valueIdResult[0] as { id: string | bigint } | undefined;
            if (!valueIdRow) throw new Error('OptionValue Snowflake ID 생성 실패');
            return {
              id: String(valueIdRow.id),
              optionId: vnOption.id,
              value: val.value || '',
              position: val.position || 0,
              meta: val.meta as Record<string, unknown> | undefined,
            };
          })
        );

        try {
          await db.insert(productOptionValues).values(drizzleOptionValues);
        } catch (valuesError) {
          console.error('옵션 값 복제 실패:', valuesError);
        }
      }
    }

    console.log(`✅ [VN Clone Options] 옵션 원문 복제 완료`);
    console.log(`✅ [VN Clone] ${krOptions.length}개 option 복제 완료`);
  } catch (error) {
    console.error('❌ [VN Clone] Options 복제 실패:', error);
  }
}

/**
 * VN → KR product_options 복제 (가격 역환산)
 */
export async function cloneVNtoKROptions(
  vnProductId: string,
  krProductId: string,
  exchangeRate: ExchangeRate
): Promise<void> {
  try {
    // Drizzle로 VN options 조회
    const vnOptions = await db.select().from(productOptions).where(eq(productOptions.productId, vnProductId));

    if (!vnOptions || vnOptions.length === 0) {
      console.log(`ℹ️ [KR Clone] VN options 없음, 스킵`);
      return;
    }

    // KR options 생성 - Drizzle (with Snowflake IDs)
    const krOptionsData = await Promise.all(
      vnOptions.map(async (option) => {
        const optionIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
        const optionIdRow = optionIdResult[0] as { id: string | bigint } | undefined;
        if (!optionIdRow) throw new Error('Option Snowflake ID 생성 실패');
        return {
          id: String(optionIdRow.id),
          productId: krProductId,
          name: option.name,
          position: option.position,
          type: option.type,
        };
      })
    );

    const insertedOptions = await db.insert(productOptions).values(krOptionsData).returning();

    if (!insertedOptions || insertedOptions.length === 0) {
      console.error('❌ [KR Clone] Options 삽입 실패');
      return;
    }

    // Option values 복제 (가격 역환산)
    for (let i = 0; i < vnOptions.length; i++) {
      const vnOption = vnOptions[i];
      const krOption = insertedOptions[i];

      const vnOptionValuesData = await db
        .select()
        .from(productOptionValues)
        .where(eq(productOptionValues.optionId, vnOption.id));

      if (vnOptionValuesData && vnOptionValuesData.length > 0) {
        const krOptionValuesData = await Promise.all(
          vnOptionValuesData.map(async (val) => {
            const valueIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
            const valueIdRow = valueIdResult[0] as { id: string | bigint } | undefined;
            if (!valueIdRow) throw new Error('OptionValue Snowflake ID 생성 실패');
            return {
              id: String(valueIdRow.id),
              optionId: krOption.id,
              value: val.value,
              position: val.position || 0,
              meta: val.meta as Record<string, unknown> | null,
            };
          })
        );

        await db.insert(productOptionValues).values(krOptionValuesData);
      }
    }

    console.log(`✅ [KR Clone] ${vnOptions.length}개 option 복제 완료`);
  } catch (error) {
    console.error('❌ [KR Clone] Options 복제 실패:', error);
  }
}
