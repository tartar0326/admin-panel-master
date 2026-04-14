'use server';

import * as readService from '@/app/feature/products/services/read.service';
import { ProductListParams } from '@/app/feature/products/types/product.types';

export async function getProducts(params: ProductListParams = {}, marketId?: string) {
  return readService.getProducts(params, marketId);
}
