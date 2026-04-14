import { db } from '@/lib/db';
import { productShippingInfo } from '@drizzle/schemas';
import { eq, sql } from 'drizzle-orm';
import { DrizzleTransaction } from './types';

/**
 * product_shipping_info 복제 (트랜잭션 지원)
 */
export async function cloneProductShippingInfoWithTx(
  tx: DrizzleTransaction,
  krProductId: string,
  vnProductId: string
): Promise<void> {
  const krShippingResult = await tx
    .select()
    .from(productShippingInfo)
    .where(eq(productShippingInfo.productId, krProductId))
    .limit(1);

  const krShipping = krShippingResult[0];

  if (!krShipping) {
    console.log(`ℹ️ [VN Clone TX] KR shipping info 없음, 스킵`);
    return;
  }

  const shippingIdResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
  const shippingIdRow = shippingIdResult[0] as { id: string | bigint } | undefined;
  if (!shippingIdRow) throw new Error('Shipping Snowflake ID 생성 실패');
  const shippingId = String(shippingIdRow.id);

  await tx.insert(productShippingInfo).values({
    id: shippingId,
    productId: vnProductId,
    companyId: krShipping.companyId,
    cost: krShipping.cost || 0,
    freeAbove: krShipping.freeAbove || 0,
    returnCost: krShipping.returnCost || 0,
    suburbExtraCost: krShipping.suburbExtraCost || 0,
    shippingDays: krShipping.shippingDays || '3',
    marketAddress: krShipping.marketAddress,
    country: 'VN',
    currency: 'VND',
    isInternational: true,
    returnPolicy: krShipping.returnPolicy || 'no_return',
  });

  console.log(`✅ [VN Clone TX] Shipping info 복제 완료`);
}

/**
 * product_shipping_info 복제
 */
export async function cloneProductShippingInfo(krProductId: string, vnProductId: string): Promise<void> {
  try {
    // Drizzle로 KR shipping info 조회
    const krShippingResult = await db
      .select()
      .from(productShippingInfo)
      .where(eq(productShippingInfo.productId, krProductId))
      .limit(1);

    const krShipping = krShippingResult[0];

    if (!krShipping) {
      console.log('ℹ️ [VN Clone] KR shipping info 없음, 스킵');
      return;
    }

    // VN shipping info 생성 - Drizzle (with Snowflake ID)
    const shippingIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
    const shippingIdRow = shippingIdResult[0] as { id: string | bigint } | undefined;
    if (!shippingIdRow) throw new Error('Shipping Snowflake ID 생성 실패');
    const shippingId = String(shippingIdRow.id);

    await db.insert(productShippingInfo).values({
      id: shippingId,
      productId: vnProductId,
      companyId: krShipping.companyId,
      cost: krShipping.cost || 0,
      freeAbove: krShipping.freeAbove || 0,
      returnCost: krShipping.returnCost || 0,
      suburbExtraCost: krShipping.suburbExtraCost || 0,
      shippingDays: krShipping.shippingDays || '3',
      marketAddress: krShipping.marketAddress,
      country: 'VN' as const,
      currency: 'VND' as const,
      isInternational: krShipping.isInternational || false,
      returnPolicy: krShipping.returnPolicy || 'no_return',
    });

    console.log(`✅ [VN Clone] Shipping info 복제 완료`);
  } catch (error) {
    console.error('❌ [VN Clone] Shipping info 복제 실패:', error);
  }
}

/**
 * VN → KR product_shipping_info 복제
 */
export async function cloneVNtoKRShipping(vnProductId: string, krProductId: string): Promise<void> {
  try {
    // Drizzle로 VN shipping info 조회
    const vnShippingResult = await db
      .select()
      .from(productShippingInfo)
      .where(eq(productShippingInfo.productId, vnProductId))
      .limit(1);

    const vnShipping = vnShippingResult[0];

    if (!vnShipping) {
      console.warn(`⚠️ [KR Clone] VN shipping info 없음`);
      return;
    }

    // Drizzle로 KR shipping info 삽입 (with Snowflake ID)
    try {
      const shippingIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
      const shippingIdRow = shippingIdResult[0] as { id: string | bigint } | undefined;
      if (!shippingIdRow) throw new Error('Shipping Snowflake ID 생성 실패');
      const shippingId = String(shippingIdRow.id);

      await db.insert(productShippingInfo).values({
        id: shippingId,
        productId: krProductId,
        companyId: vnShipping.companyId,
        cost: vnShipping.cost,
        country: 'KR' as const,
        currency: 'KRW' as const,
        freeAbove: vnShipping.freeAbove,
        marketAddress: vnShipping.marketAddress,
        returnCost: vnShipping.returnCost,
        returnPolicy: vnShipping.returnPolicy,
        shippingDays: vnShipping.shippingDays,
        suburbExtraCost: vnShipping.suburbExtraCost,
        isInternational: vnShipping.isInternational,
      });
    } catch (insertError) {
      console.error(`❌ [KR Clone] Shipping info 삽입 실패:`, insertError);
      return;
    }

    console.log(`✅ [KR Clone] Shipping info 복제 완료`);
  } catch (error) {
    console.error('❌ [KR Clone] Shipping info 복제 실패:', error);
  }
}
