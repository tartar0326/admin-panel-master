'use server';

import { db } from '@/lib/db';
import { productCategories, categories } from '@drizzle/schemas';
import { eq, sql } from 'drizzle-orm';

export async function updateProductCategories(
  productId: string,
  categoryInput: { main?: string; middle?: string; sub?: string },
  supabase: any
) {
  try {
    const categoryTag = categoryInput.sub || categoryInput.middle || categoryInput.main;
    if (!categoryTag) return;

    const categoryResult = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.tag, categoryTag))
      .limit(1);
    const categoryData = categoryResult[0] || null;

    if (!categoryData) {
      console.log('category not exists: ', categoryTag);
      return;
    }

    await db.delete(productCategories).where(eq(productCategories.productId, productId));

    try {
      const categoryRelationIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
      const categoryRelationIdRow = categoryRelationIdResult[0] as { id: string | bigint } | undefined;
      if (!categoryRelationIdRow) throw new Error('Category Relation Snowflake ID 생성 실패');
      const newCategoryRelationId = String(categoryRelationIdRow.id);

      await db.insert(productCategories).values({
        id: newCategoryRelationId,
        productId: productId,
        categoryId: categoryData.id,
      });
    } catch (insertError) {
      console.error('🚨 Insert Product Category Failed:', insertError);
    }
  } catch (error) {
    console.error('🚨 Update Product Category Failed', error);
  }
}
