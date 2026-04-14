import { db } from '@/lib/db';
import { productCategories } from '@drizzle/schemas';
import { eq, sql } from 'drizzle-orm';
import { DrizzleTransaction } from './types';

/**
 * product_categories 복제 (트랜잭션 지원)
 */
export async function cloneProductCategoriesWithTx(
  tx: DrizzleTransaction,
  krProductId: string,
  vnProductId: string
): Promise<void> {
  const krCategories = await tx.select().from(productCategories).where(eq(productCategories.productId, krProductId));

  if (!krCategories || krCategories.length === 0) return;

  // 각 카테고리에 Snowflake ID 추가
  const vnCategoriesData = await Promise.all(
    krCategories.map(async (cat) => {
      const catIdResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
      const catIdRow = catIdResult[0] as { id: string | bigint } | undefined;
      if (!catIdRow) throw new Error('Category Snowflake ID 생성 실패');
      return {
        id: String(catIdRow.id),
        productId: vnProductId,
        categoryId: cat.categoryId,
      };
    })
  );

  await tx.insert(productCategories).values(vnCategoriesData);
  console.log(`✅ [VN Clone TX] ${vnCategoriesData.length}개 category 복제 완료`);
}

/**
 * product_categories 복제
 */
export async function cloneProductCategories(krProductId: string, vnProductId: string): Promise<void> {
  try {
    // Drizzle로 KR categories 조회
    const krCategories = await db.select().from(productCategories).where(eq(productCategories.productId, krProductId));

    if (!krCategories || krCategories.length === 0) return;

    // VN categories 생성 - Drizzle (with Snowflake IDs)
    const vnCategoriesData = await Promise.all(
      krCategories.map(async (cat) => {
        const catIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
        const catIdRow = catIdResult[0] as { id: string | bigint } | undefined;
        if (!catIdRow) throw new Error('Category Snowflake ID 생성 실패');
        return {
          id: String(catIdRow.id),
          productId: vnProductId,
          categoryId: cat.categoryId,
        };
      })
    );

    await db.insert(productCategories).values(vnCategoriesData);

    console.log(`✅ [VN Clone] ${vnCategoriesData.length}개 category 복제 완료`);
  } catch (error) {
    console.error('❌ [VN Clone] Categories 복제 실패:', error);
  }
}
