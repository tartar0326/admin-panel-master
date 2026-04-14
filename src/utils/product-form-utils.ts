import { getFirstMarketId } from '@/utils/market-storage';
import { toast } from '@/utils/toast';

// ─── Constants ────────────────────────────────────────────────────────────────

export const VALIDATION_CONSTANTS = {
  MAX_PRODUCT_NAME_LENGTH: 200,
  MAX_BRAND_LENGTH: 100,
  MAX_SKU_LENGTH: 100,
  MAX_MATERIAL_LENGTH: 200,
  MAX_MANUFACTURER_LENGTH: 100,
  MAX_WARRANTY_OPTIONS_LENGTH: 500,
  MAX_DESCRIPTION_LENGTH: 50000,
  MIN_PRICE: 0,
  MAX_PRICE: 99_999_999,
  MIN_STOCK: 0,
  MAX_STOCK: 999_999,
  IMAGE_UPLOAD_TIMEOUT_MS: 30_000,
  DEFAULT_TIMEOUT_MS: 10_000,
} as const;

// ─── Storage helpers ──────────────────────────────────────────────────────────

interface SellerInfo {
  id?: string;
  markets?: Array<{ id: string; type: string }>;
}

function getSellerInfo(): SellerInfo | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem('seller_info');
    return raw ? (JSON.parse(raw) as SellerInfo) : null;
  } catch {
    return null;
  }
}

export async function getMarketId(): Promise<string | null> {
  try {
    const fromStorage = getFirstMarketId();
    if (fromStorage) return fromStorage;

    const sellerInfo = getSellerInfo();
    if (sellerInfo?.markets?.length) {
      const marketId = sellerInfo.markets[0].id;
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('selected_markets', JSON.stringify([marketId]));
      }
      return marketId;
    }
    return null;
  } catch {
    return null;
  }
}

export async function getSellerId(): Promise<string | null> {
  try {
    const sellerInfo = getSellerInfo();
    if (sellerInfo?.id) return sellerInfo.id;
    return await getMarketId();
  } catch {
    return null;
  }
}

// ─── Validation ───────────────────────────────────────────────────────────────

export function validateStringLength(
  value: string,
  fieldName: string,
  maxLength: number,
  minLength: number = 0
): void {
  if (minLength > 0 && (!value || value.trim().length < minLength)) {
    throw new Error(`${fieldName}을(를) 입력해주세요.`);
  }
  if (value && value.length > maxLength) {
    throw new Error(`${fieldName}은(는) ${maxLength}자 이하여야 합니다.`);
  }
}

export function validateNumber(
  value: number,
  fieldName: string,
  min: number,
  max: number
): number {
  if (isNaN(value) || value < min || value > max) {
    throw new Error(
      `${fieldName}은(는) ${min.toLocaleString()}~${max.toLocaleString()} 범위여야 합니다.`
    );
  }
  return value;
}

interface OptionCombination {
  finalPrice?: number;
  stockQuantity?: number;
}

interface ValidationResult {
  valid: boolean;
  errorMessage?: string;
}

export function validateOptionCombinations(
  combinations: OptionCombination[],
  basePrice: number,
  displayPrice: number
): ValidationResult {
  if (!combinations || combinations.length === 0) {
    return { valid: true };
  }
  for (const combo of combinations) {
    const price = combo.finalPrice ?? basePrice ?? displayPrice;
    if (price < VALIDATION_CONSTANTS.MIN_PRICE || price > VALIDATION_CONSTANTS.MAX_PRICE) {
      return {
        valid: false,
        errorMessage: `옵션 가격은 ${VALIDATION_CONSTANTS.MIN_PRICE.toLocaleString()}~${VALIDATION_CONSTANTS.MAX_PRICE.toLocaleString()} 범위여야 합니다.`,
      };
    }
    const stock = combo.stockQuantity ?? 0;
    if (stock < VALIDATION_CONSTANTS.MIN_STOCK || stock > VALIDATION_CONSTANTS.MAX_STOCK) {
      return {
        valid: false,
        errorMessage: `옵션 재고는 ${VALIDATION_CONSTANTS.MIN_STOCK}~${VALIDATION_CONSTANTS.MAX_STOCK} 범위여야 합니다.`,
      };
    }
  }
  return { valid: true };
}

export function isValidImageUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  timeoutMessage: string
): Promise<T> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error(timeoutMessage)), ms)
  );
  return Promise.race([promise, timeout]);
}

export function handleError(
  error: unknown,
  context: string,
  showToast: boolean = false
): string {
  const message =
    error instanceof Error ? error.message : `${context} 중 오류가 발생했습니다.`;
  console.error(`[${context}]`, error);
  if (showToast) {
    toast.error(message);
  }
  return message;
}

export function sanitizeFormData<T extends Record<string, unknown>>(
  data: T,
  _t?: (key: string, options?: Record<string, unknown>) => string
): T {
  const result = { ...data };
  for (const key of Object.keys(result)) {
    const value = result[key];
    if (typeof value === 'string') {
      (result as Record<string, unknown>)[key] = value.trim();
    }
  }
  return result;
}
