/**
 * 상품 등록/수정 폼 제출 관련 유틸리티 함수
 * handleSubmitForm의 복잡한 로직을 분리하여 재사용성과 유지보수성 향상
 */

import {
  validateStringLength,
  validateNumber,
  validateOptionCombinations,
  isValidImageUrl,
  handleError,
  VALIDATION_CONSTANTS,
} from '@/utils/product-form-utils';
import { ProductFormData } from '@/app/feature/products/actions';

// 검증 결과 타입
interface ValidationResult {
  valid: boolean;
  errorMessage?: string;
}

/**
 * 문자열 필드 검증
 */
export const validateStringFields = (formData: ProductFormData): ValidationResult => {
  try {
    validateStringLength(formData.name, '상품명', VALIDATION_CONSTANTS.MAX_PRODUCT_NAME_LENGTH, 1);

    if (formData.brand) {
      validateStringLength(formData.brand, '브랜드명', VALIDATION_CONSTANTS.MAX_BRAND_LENGTH);
    }
    if (formData.sku) {
      validateStringLength(formData.sku, '판매자 상품코드', VALIDATION_CONSTANTS.MAX_SKU_LENGTH);
    }
    if (formData.material) {
      validateStringLength(formData.material, '소재', VALIDATION_CONSTANTS.MAX_MATERIAL_LENGTH);
    }
    if (formData.manufacturer) {
      validateStringLength(formData.manufacturer, '제조사', VALIDATION_CONSTANTS.MAX_MANUFACTURER_LENGTH);
    }
    if (formData.warranty_options) {
      validateStringLength(formData.warranty_options, '품질보증기준', VALIDATION_CONSTANTS.MAX_WARRANTY_OPTIONS_LENGTH);
    }
    if (formData.description) {
      const strippedDescription = formData.description.replace(/<[^>]*>/g, '');
      validateStringLength(strippedDescription, '상품 설명', VALIDATION_CONSTANTS.MAX_DESCRIPTION_LENGTH);
    }

    return { valid: true };
  } catch (error) {
    handleError(error, '입력값 검증', true);
    return {
      valid: false,
      errorMessage: error instanceof Error ? error.message : '입력값 검증 실패',
    };
  }
};

/**
 * 숫자 필드 검증 (가격, 재고 등)
 */
export const validateNumericFields = (formData: ProductFormData): ValidationResult => {
  try {
    // 판매가 검증
    validateNumber(
      formData.salePrice || formData.price || 0,
      '판매가',
      VALIDATION_CONSTANTS.MIN_PRICE,
      VALIDATION_CONSTANTS.MAX_PRICE
    );

    // 재고 검증
    validateNumber(formData.stockQuantity || 0, '재고', VALIDATION_CONSTANTS.MIN_STOCK, VALIDATION_CONSTANTS.MAX_STOCK);

    // 할인 금액 검증 (선택적)
    if (formData.discountValue) {
      validateNumber(formData.discountValue, '할인 금액', 0, 32767);
    }

    return { valid: true };
  } catch (error) {
    handleError(error, '가격/재고 검증', true);
    return {
      valid: false,
      errorMessage: error instanceof Error ? error.message : '가격/재고 검증 실패',
    };
  }
};

/**
 * 옵션 조합 검증
 */
export const validateOptions = (formData: ProductFormData): ValidationResult => {
  const displayPrice = Math.max(formData.salePrice || formData.price || 1, 1);
  const basePrice = formData.price || 0;

  if (formData.optionCombinations && formData.optionCombinations.length > 0) {
    const validation = validateOptionCombinations(formData.optionCombinations, basePrice, displayPrice);
    if (!validation.valid) {
      return { valid: false, errorMessage: validation.errorMessage };
    }
  }

  return { valid: true };
};

/**
 * 이미지 URL 검증
 */
export const validateImageUrls = (
  formData: ProductFormData,
  t: (key: string, options?: { ns: string }) => string
): ValidationResult => {
  // 메인 이미지 필수 확인
  if (!formData.mainImage && !formData.mainImageUrl) {
    return {
      valid: false,
      errorMessage: t('messages.imageRequired', { ns: 'products' }),
    };
  }

  // 메인 이미지 URL 형식 검증
  if (formData.mainImageUrl && !isValidImageUrl(formData.mainImageUrl)) {
    return {
      valid: false,
      errorMessage: '메인 이미지 URL이 유효하지 않습니다. 다시 업로드해주세요.',
    };
  }

  // 상세 이미지 URL 형식 검증
  for (const url of formData.detailImageUrls) {
    if (url && !isValidImageUrl(url)) {
      return {
        valid: false,
        errorMessage: '상세 이미지 URL이 유효하지 않습니다. 다시 업로드해주세요.',
      };
    }
  }

  return { valid: true };
};

/**
 * 이미지 크기 정보 가져오기 (재시도 로직 포함)
 */
export const getImageDimensionsWithRetry = async (
  imageUrl: string,
  maxRetries: number = 2
): Promise<{ width: number; height: number }> => {
  const { getImageDimensions } = await import('@/utils/image-utils');
  let retryCount = 0;

  while (retryCount <= maxRetries) {
    try {
      const dimensions = await getImageDimensions(imageUrl);
      console.log('✅ 이미지 크기:', dimensions);
      return dimensions;
    } catch (error) {
      retryCount++;
      if (retryCount > maxRetries) {
        console.error('⚠️ 이미지 크기 가져오기 실패 (재시도 완료):', error);
        // 재시도 실패 시 기본값 사용 (4:5 비율 가정)
        console.warn('⚠️ 기본값 사용: 800x1000 (4:5 비율)');
        return { width: 800, height: 1000 };
      } else {
        console.warn(`⚠️ 이미지 크기 가져오기 실패, 재시도 중... (${retryCount}/${maxRetries})`);
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }
  }

  return { width: 800, height: 1000 };
};

/**
 * 여러 이미지 크기 정보 가져오기 (재시도 로직 포함)
 */
export const getMultipleImageDimensionsWithRetry = async (
  imageUrls: string[],
  maxRetries: number = 2
): Promise<Array<{ url: string; width: number; height: number }>> => {
  if (!imageUrls || imageUrls.length === 0) {
    return [];
  }

  const { getMultipleImageDimensions } = await import('@/utils/image-utils');
  let retryCount = 0;

  while (retryCount <= maxRetries) {
    try {
      const metadata = await getMultipleImageDimensions(imageUrls);
      console.log('✅ 커버 이미지 크기:', metadata);
      return metadata;
    } catch (error) {
      retryCount++;
      if (retryCount > maxRetries) {
        console.error('⚠️ 커버 이미지 크기 가져오기 실패 (재시도 완료):', error);
        // Fallback: 크기 정보 없이 URL만 사용 (기본값 4:5 비율)
        console.warn('⚠️ 기본값 사용: 800x1000 (4:5 비율)');
        return imageUrls.map((url) => ({
          url,
          width: 800,
          height: 1000,
        }));
      } else {
        console.warn(`⚠️ 커버 이미지 크기 가져오기 실패, 재시도 중... (${retryCount}/${maxRetries})`);
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }
  }

  return imageUrls.map((url) => ({ url, width: 800, height: 1000 }));
};

/**
 * 에디터 HTML을 이미지로 렌더링
 */
export const renderEditorToImage = async (
  description: string,
  sellerId: string
): Promise<{ url: string; width: number; height: number; format: 'webp' | 'jpeg' } | null> => {
  if (!description || description.trim() === '' || description.trim() === '<p></p>') {
    console.log('ℹ️ 에디터 내용이 비어있어 렌더링을 건너뜁니다.');
    return null;
  }

  try {
    console.log('🖼️ 에디터 HTML을 WEBP로 렌더링 중...');
    const { renderHTMLToImage } = await import('@/utils/render-html-to-image');
    const { withTimeout, VALIDATION_CONSTANTS } = await import('@/utils/product-form-utils');

    const rendered = await withTimeout(
      renderHTMLToImage(description, sellerId),
      VALIDATION_CONSTANTS.IMAGE_UPLOAD_TIMEOUT_MS,
      '에디터 렌더링 시간이 초과되었습니다.'
    );

    console.log('✅ 에디터 렌더링 완료:', {
      url: rendered.url,
      width: rendered.width,
      height: rendered.height,
    });

    return rendered;
  } catch (error) {
    handleError(error, '에디터 렌더링', true);
    console.warn('⚠️ 에디터 렌더링 실패, 원본 HTML로 저장됩니다.');
    return null;
  }
};

/**
 * 성공 메시지 생성
 */
export const createSuccessMessage = (
  productId: string,
  vnProductId: string | null | undefined,
  country: string,
  t: (key: string, options?: { ns: string }) => string
): string => {
  let message =
    t('messages.registerSuccess', { ns: 'products' }) +
    '\n\n' +
    t('fields.productName', { ns: 'products' }) +
    ' ID: ' +
    productId;

  if (country === 'KR' && vnProductId) {
    message += '\n\n✅ 베트남(VN) 상품이 자동으로 생성되었습니다.\n상품 수정 페이지에서 VN 상품을 편집할 수 있습니다.';
  } else if (country === 'KR' && !vnProductId) {
    message += '\n\n⚠️ 베트남(VN) 상품 자동 생성에 실패했습니다.\n한국 상품은 정상 등록되었습니다.';
  }

  return message;
};
