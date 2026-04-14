'use server';

import * as readService from '@/app/feature/products/services/read.service';

export async function getProductById(productId: string) {
  return readService.getProductById(productId);
}
