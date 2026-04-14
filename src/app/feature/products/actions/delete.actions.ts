'use server';

import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { products } from '@drizzle/schemas';
import { inArray } from 'drizzle-orm';

export async function deleteProducts(productIds: string[], sellerId?: string) {
  try {
    const supabase = await createClient();

    if (!sellerId) {
      throw new Error('Seller ID is required (should be provided from sessionStorage)');
    }
    // 1. 상품들의 marketId 조회 (RLS 정책 준수를 위해)
    let productsToDelete: { id: string; marketId: string }[] = [];
    try {
      productsToDelete = await db
        .select({
          id: products.id,
          marketId: products.marketId,
        })
        .from(products)
        .where(inArray(products.id, productIds));
    } catch (fetchError) {
      console.error('Failed to fetch products for deletion:', fetchError);
      throw new Error(
        `Failed to fetch products: ${fetchError instanceof Error ? fetchError.message : String(fetchError)}`
      );
    }

    if (!productsToDelete || productsToDelete.length === 0) {
      console.warn('No products found for the given IDs:', productIds);
      return { success: false, message: 'No products found to delete' };
    }

    // 3. 소유권 검증된 상품들만 삭제
    try {
      await db.update(products).set({ isDeleted: true }).where(inArray(products.id, productIds));
    } catch (deleteError) {
      console.error('Failed to delete products:', deleteError);
      throw new Error(
        `Product deletion failed: ${deleteError instanceof Error ? deleteError.message : String(deleteError)}`
      );
    }

    revalidatePath('/products');

    return { success: true, message: 'Products deleted successfully' };
  } catch (error) {
    console.error('Delete Products Server Action Error:', error);
    throw new Error(error instanceof Error ? error.message : 'Failed to delete products');
  }
}
