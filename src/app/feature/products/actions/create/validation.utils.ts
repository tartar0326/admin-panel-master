import { ProductFormData } from '@/app/feature/products/types/product.types';
import { validateNumber, validateStringLength, VALIDATION_CONSTANTS } from '@/utils/product-form-utils';

type TranslateFunction = (key: string) => string;

// Default label resolver when no t function is provided (server-side fallback)
const defaultLabels: Record<string, string> = {
  'validation.salePrice': 'Sale Price',
  'validation.stock': 'Stock',
  'validation.productName': 'Product Name',
  'validation.brandName': 'Brand Name',
  'validation.sellerCode': 'Seller Product Code',
  'validation.dataValidationFailed': 'Data validation failed',
};

const fallbackT: TranslateFunction = (key: string) => defaultLabels[key] || key;

export function validateProductData(productData: ProductFormData, uniqueId: string, t?: TranslateFunction) {
  const translate = t || fallbackT;

  // ✅ 문자열 필드 trim 처리 (공백 제거)
  productData.name = productData.name?.trim() || '';
  if (productData.brand) productData.brand = productData.brand.trim();
  if (productData.sku) productData.sku = productData.sku.trim();
  if (productData.material) productData.material = productData.material.trim();
  if (productData.manufacturer) productData.manufacturer = productData.manufacturer.trim();
  if (productData.countryOfOrigin) productData.countryOfOrigin = productData.countryOfOrigin.trim();
  if (productData.warranty_options) productData.warranty_options = productData.warranty_options.trim();

  // ✅ 서버 사이드 데이터 검증
  console.log(`🔍 [${uniqueId}] 데이터 검증 시작...`);
  try {
    // 숫자 타입 검증
    validateNumber(
      productData.salePrice || productData.price || 0,
      translate('validation.salePrice'),
      VALIDATION_CONSTANTS.MIN_PRICE,
      VALIDATION_CONSTANTS.MAX_PRICE
    );
    validateNumber(
      productData.stockQuantity || 0,
      translate('validation.stock'),
      VALIDATION_CONSTANTS.MIN_STOCK,
      VALIDATION_CONSTANTS.MAX_STOCK
    );

    // 문자열 길이 검증
    validateStringLength(productData.name, translate('validation.productName'), VALIDATION_CONSTANTS.MAX_PRODUCT_NAME_LENGTH, 1);
    if (productData.brand) {
      validateStringLength(productData.brand, translate('validation.brandName'), VALIDATION_CONSTANTS.MAX_BRAND_LENGTH);
    }
    if (productData.sku) {
      validateStringLength(productData.sku, translate('validation.sellerCode'), VALIDATION_CONSTANTS.MAX_SKU_LENGTH);
    }
  } catch (validationError) {
    const errorMessage = validationError instanceof Error ? validationError.message : translate('validation.dataValidationFailed');
    console.error(`❌ [${uniqueId}] 서버 사이드 검증 실패:`, errorMessage);
    throw new Error(`${translate('validation.dataValidationFailed')}: ${errorMessage}`);
  }
  console.log(`✅ [${uniqueId}] 데이터 검증 완료`);
}
