'use server';

import { db } from '@/lib/db';
import { products } from '@drizzle/schemas';
import { eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

export async function bulkUpdateDisplayStatus(productIds: string[], isActive: boolean) {
  try {
    await db
      .update(products)
      .set({ isActive: isActive, updatedAt: new Date().toISOString() })
      .where(inArray(products.id, productIds));

    revalidatePath('/products/list');
    return { success: true };
  } catch (error) {
    console.error('Bulk update display status error:', error);
    return { success: false, error: '진열 상태 변경 중 오류가 발생했습니다.' };
  }
}

export async function bulkUpdateSoldOutStatus(productIds: string[], isSoldOut: boolean) {
  try {
    const productsData = await db
      .select({ id: products.id, meta: products.meta })
      .from(products)
      .where(inArray(products.id, productIds));

    if (!productsData || productsData.length === 0) {
      console.error('Fetch products error: No products found');
      return { success: false, error: '상품 정보를 가져오는데 실패했습니다.' };
    }

    const updates = productsData.map((product) => {
      const meta = (product.meta as Record<string, unknown>) || {};
      return db
        .update(products)
        .set({
          meta: { ...meta, isSoldOut } as Record<string, unknown>,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(products.id, product.id));
    });

    await Promise.all(updates);

    revalidatePath('/products/list');
    return { success: true };
  } catch (error) {
    console.error('Bulk update sold out status error:', error);
    return { success: false, error: '품절 상태 변경 중 오류가 발생했습니다.' };
  }
}
