import { DrizzleTransaction } from '@/app/feature/products/types/product.types';

export type { DrizzleTransaction };

export interface CloneProductToVNResult {
  success: boolean;
  vnProductId?: string;
  error?: string;
  message?: string;
}

export interface CloneProductToKRResult {
  success: boolean;
  krProductId?: string;
  error?: string;
  message?: string;
}
