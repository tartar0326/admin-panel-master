import { useState, useRef } from 'react';
import { UseFormGetValues } from 'react-hook-form';
import { ProductFormData, updateProduct } from '@/app/feature/products/actions';
import { LocalProductFormData } from '@/app/feature/products/components/edit/types';
import {
  validateNumber,
  validateStringLength,
  isValidImageUrl,
  validateOptionCombinations,
  handleError,
  withTimeout,
  VALIDATION_CONSTANTS,
} from '@/utils/product-form-utils';
import { sanitizeHTML } from '@/utils/sanitize-html';
import { usePageLeaveWarning } from '@/app/feature/products/hooks/usePageLeaveWarning';

interface UseProductEditSubmitProps {
  productId: string;
  getSellerId: () => Promise<string | null>;
  getMarketId: () => Promise<string | null>;
  useDefaultShippingInfo: boolean;
  estimatedDays: number;
  t: (key: string, options?: any) => string;
  getValues: UseFormGetValues<LocalProductFormData>;
}

export function useProductEditSubmit({
  productId,
  getSellerId,
  getMarketId,
  useDefaultShippingInfo,
  estimatedDays,
  t,
  getValues,
}: UseProductEditSubmitProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFormSubmitted, setIsFormSubmitted] = useState(false);

  // ✅ 중복 제출 방지용 ref
  const isSubmittingRef = useRef(false);

  // ✅ 제출 완료 즉시 반영용 ref (state는 re-render 전까지 반영 안 되므로 ref 병행)
  const isFormSubmittedRef = useRef(false);

  // ✅ 페이지 이탈 경고 훅
  usePageLeaveWarning(isFormSubmitted, getValues as unknown as UseFormGetValues<ProductFormData>, isSubmittingRef, t, isFormSubmittedRef);

  // 빈 값들을 기본값으로 변환하는 함수
  const sanitizeFormData = (data: ProductFormData | LocalProductFormData): ProductFormData => {
    const localData = data as LocalProductFormData;
    // 할인 값 계산
    const basePrice = data.price || 0;
    let discountValue = 0;
    let isPercentage = false;

    if (data.discountEnabled) {
      if (data.discountType === 'rate') {
        discountValue = data.discountRate || 0;
        isPercentage = true;
      } else {
        discountValue = data.discountAmount || 0;
        isPercentage = false;
      }
    }

    // 판매가 계산
    let salePrice = basePrice;
    if (data.discountEnabled) {
      if (isPercentage) {
        salePrice = Math.floor(basePrice * (1 - discountValue / 100));
      } else {
        salePrice = basePrice - discountValue;
      }
    }
    salePrice = Math.max(0, salePrice);

    return {
      ...data,
      // 기본 정보: 브랜드명과 SKU는 빈 문자열 유지
      brand: data.brand || '',
      sku: data.sku || '',

      // 베트남 상품명 필드 (베트남 상품일 때만 사용)
      nameKR: localData.nameKR,
      nameVN: localData.nameVN,

      // ✅ 진열 상태 관련 필드 (명시적으로 포함)
      saleStatus: data.saleStatus || 'on_sale',
      isSoldOut: data.isSoldOut || false,
      nationality: data.nationality || ['KR', 'VN'],
      displayChannel: data.displayChannel || ['web', 'app'], // ✅ is_published 계산에 필수

      // 가격 및 재고: 할인 관련 필드들 설정
      discountValue: discountValue,
      discountIsPercentage: isPercentage,
      salePrice: salePrice,

      // 배송 정보
      useDefaultShippingInfo: useDefaultShippingInfo,
      deliveryPeriod: String(estimatedDays),
      marketAddressId: data.marketAddressId, // ✅ 출고지 ID 명시적 포함
      shippingCompany: data.shippingCompany, // ✅ 택배사 ID 명시적 포함
      returnShippingFee: data.returnShippingFee || 0, // ✅ 반품 배송비
      remoteAreaFee: data.remoteAreaFee || 0, // ✅ 도서산간 추가비

      // 상품 상세 정보: 빈 값이면 "상품 상세 설명을 참고하세요"로 설정
      material: data.material.trim() || t('fields.material', { ns: 'products' }),
      countryOfOrigin: data.countryOfOrigin || '',
      manufacturer: data.manufacturer.trim() || t('fields.manufacturer', { ns: 'products' }),
      warranty_options: data.warranty_options.trim() || t('fields.warrantyOptions', { ns: 'products' }),

      // 에디터 description은 빈 문자열 유지
      description: data.description || '',
    };
  };

  const handleSubmitForm = async (rawFormData: ProductFormData) => {
    const allValues = getValues() as unknown as ProductFormData;

    // DOM select 값 직접 읽기 (react-hook-form 내부상태-DOM 불일치 대비 fallback)
    const domMarketAddressId = typeof document !== 'undefined'
      ? (document.querySelector('select[name="marketAddressId"]') as HTMLSelectElement | null)?.value || ''
      : '';
    const domShippingCompany = typeof document !== 'undefined'
      ? (document.querySelector('select[name="shippingCompany"]') as HTMLSelectElement | null)?.value || ''
      : '';

    const formData: ProductFormData = {
      ...rawFormData,
      ...allValues,
      name: rawFormData.name || allValues.name,
      price: rawFormData.price ?? allValues.price,
      saleStatus: allValues.saleStatus || rawFormData.saleStatus || 'on_sale',
      isSoldOut: allValues.isSoldOut ?? rawFormData.isSoldOut ?? false,
      optionCombinations: allValues.optionCombinations || rawFormData.optionCombinations || [],
      optionGroups: allValues.optionGroups || rawFormData.optionGroups || [],
      marketAddressId: allValues.marketAddressId || rawFormData.marketAddressId || domMarketAddressId,
      shippingCompany: allValues.shippingCompany || rawFormData.shippingCompany || domShippingCompany,
    };

    console.log('📝 Form submission - saleStatus:', formData.saleStatus, 'isSoldOut:', formData.isSoldOut);
    console.log('📝 Form submission - optionCombinations count:', formData.optionCombinations?.length, 'stocks:', formData.optionCombinations?.map(c => c.stockQuantity));
    console.log('📝 Form submission - marketAddressId:', formData.marketAddressId, '(allValues:', allValues.marketAddressId, '| raw:', rawFormData.marketAddressId, '| dom:', domMarketAddressId, ')');
    console.log('📝 Form submission - shippingCompany:', formData.shippingCompany, '(allValues:', allValues.shippingCompany, '| raw:', rawFormData.shippingCompany, '| dom:', domShippingCompany, ')');

    // ✅ 이미 제출 중이면 중복 실행 방지 (ref 사용으로 즉시 체크)
    if (isSubmittingRef.current || isSubmitting) {
      console.warn('⚠️ Already submitting. Preventing duplicate execution.');
      return;
    }

    // ✅ 수정 중 상태 시작 (ref와 state 모두 설정)
    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      console.log('✅ Validation started');

      // ✅ 문자열 길이 검증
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
          validateStringLength(
            formData.warranty_options,
            '품질보증기준',
            VALIDATION_CONSTANTS.MAX_WARRANTY_OPTIONS_LENGTH
          );
        }
        if (formData.description) {
          const strippedDescription = formData.description.replace(/<[^>]*>/g, '');
          validateStringLength(strippedDescription, '상품 설명', VALIDATION_CONSTANTS.MAX_DESCRIPTION_LENGTH);
        }
      } catch (validationError) {
        handleError(validationError, '입력값 검증', true);
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        return;
      }

      // ✅ 숫자 타입 검증
      try {
        validateNumber(
          formData.salePrice || formData.price || 0,
          '판매가',
          VALIDATION_CONSTANTS.MIN_PRICE,
          VALIDATION_CONSTANTS.MAX_PRICE
        );
        if (formData.discountValue) {
          validateNumber(formData.discountValue, '할인 금액', 0, 32767);
        }
      } catch (validationError) {
        handleError(validationError, '가격 검증', true);
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        return;
      }

      // ✅ 옵션 조합 검증
      const displayPrice = Math.max(formData.salePrice || formData.price || 1, 1);
      const basePrice = formData.price || 0;

      if (formData.optionCombinations && formData.optionCombinations.length > 0) {
        const validation = validateOptionCombinations(formData.optionCombinations, basePrice, displayPrice);
        if (!validation.valid) {
          alert(validation.errorMessage || t('messages.optionValidationFailed', { ns: 'products' }));
          isSubmittingRef.current = false;
          setIsSubmitting(false);
          return;
        }
      }

      // ✅ 이미지 URL 형식 검증
      if (formData.mainImageUrl && !isValidImageUrl(formData.mainImageUrl)) {
        alert(t('messages.mainImageUrlInvalid', { ns: 'products' }));
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        return;
      }
      for (const url of formData.detailImageUrls || []) {
        if (url && !isValidImageUrl(url)) {
          alert(t('messages.detailImageUrlInvalid', { ns: 'products' }));
          isSubmittingRef.current = false;
          setIsSubmitting(false);
          return;
        }
      }

      // 메인 이미지 파일 확인
      if (!formData.mainImageUrl) {
        alert(t('messages.imageRequired', { ns: 'products' }));
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        return;
      }

      // 마켓 ID 가져오기
      const marketId = await getMarketId();
      if (!marketId) {
        alert(t('messages.required', { ns: 'products' }));
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        return;
      }

      // 데이터 정리 후 제출
      const sellerId = await getSellerId();

      console.log('🖼️ Starting image metadata collection and rendering...');

      // ✅ 상수 정의
      const DEFAULT_IMAGE_WIDTH = 800;
      const DEFAULT_IMAGE_HEIGHT = 1000;
      const MAX_RETRIES = 2;
      const RETRY_DELAY_MS = 500;

      let mainImageWidth = 0;
      let mainImageHeight = 0;
      let detailImagesMetadata: Array<{ url: string; width: number; height: number }> = [];
      let renderedDescriptionUrl = '';
      let renderedDescriptionWidth = 0;
      let renderedDescriptionHeight = 0;
      let renderedDescriptionFormat: 'webp' | 'jpeg' = 'webp';

      const originalDescription = typeof window !== 'undefined'
        ? sessionStorage.getItem(`original_description_${productId}`) || ''
        : '';
      const currentDescription = formData.description || '';
      const descriptionChanged = currentDescription !== originalDescription;

      const existingRenderedUrl = getValues('renderedDescriptionUrl') || '';
      const existingRenderedWidth = getValues('renderedDescriptionWidth') || 0;
      const existingRenderedHeight = getValues('renderedDescriptionHeight') || 0;

      // ✅ 병렬 처리: 이미지 메타데이터 수집 + HTML 렌더링
      const metadataPromises: Array<Promise<unknown>> = [];

      // 1. 이미지 메타데이터 수집 (재시도 로직 포함)
      const { getMultipleImageDimensions } = await import('@/utils/image-utils');
      const allImageUrls = [
        ...(formData.mainImageUrl ? [formData.mainImageUrl] : []),
        ...(formData.detailImageUrls || []),
      ];

      if (allImageUrls.length > 0) {
        metadataPromises.push(
          (async () => {
            let retryCount = 0;

            while (retryCount <= MAX_RETRIES) {
              try {
                const allDimensions = await getMultipleImageDimensions(allImageUrls);

                // 메인 이미지 크기 추출
                if (formData.mainImageUrl) {
                  const mainDimension = allDimensions[0];
                  mainImageWidth = mainDimension.width;
                  mainImageHeight = mainDimension.height;
                }

                // 커버 이미지 크기 추출
                if (formData.detailImageUrls && formData.detailImageUrls.length > 0) {
                  detailImagesMetadata = allDimensions.slice(formData.mainImageUrl ? 1 : 0);
                }

                break; // 성공 시 루프 종료
              } catch (error) {
                retryCount++;
                if (retryCount > MAX_RETRIES) {
                  console.error('⚠️ Failed to get image dimensions (retries completed):', error);
                  // 재시도 실패 시 기본값 사용
                  if (formData.mainImageUrl) {
                    mainImageWidth = DEFAULT_IMAGE_WIDTH;
                    mainImageHeight = DEFAULT_IMAGE_HEIGHT;
                  }
                  if (formData.detailImageUrls && formData.detailImageUrls.length > 0) {
                    detailImagesMetadata = formData.detailImageUrls.map((url) => ({
                      url,
                      width: DEFAULT_IMAGE_WIDTH,
                      height: DEFAULT_IMAGE_HEIGHT,
                    }));
                  }
                } else {
                  await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
                }
              }
            }
          })()
        );
      }

      // 2. 에디터 HTML을 WebP로 렌더링 (description이 변경된 경우에만)
      if (
        descriptionChanged &&
        currentDescription.trim() !== '' &&
        currentDescription.trim() !== '<p></p>' &&
        sellerId
      ) {
        console.log('📝 Description changed, re-rendering to WebP...');
        metadataPromises.push(
          (async () => {
            const { renderHTMLToImage } = await import('@/utils/render-html-to-image');
            let retryCount = 0;

            while (retryCount <= MAX_RETRIES) {
              try {
                console.log(`🖼️ Rendering editor HTML to WebP... (attempt ${retryCount + 1}/${MAX_RETRIES + 1})`);
                const rendered = await withTimeout(
                  renderHTMLToImage(formData.description, sellerId),
                  VALIDATION_CONSTANTS.IMAGE_UPLOAD_TIMEOUT_MS,
                  '에디터 렌더링 시간이 초과되었습니다.'
                );
                renderedDescriptionUrl = rendered.url;
                renderedDescriptionWidth = rendered.width;
                renderedDescriptionHeight = rendered.height;
                renderedDescriptionFormat = rendered.format;
                break;
              } catch (error) {
                retryCount++;
                if (retryCount > MAX_RETRIES) {
                  handleError(error, '에디터 렌더링', false);
                  console.warn('⚠️ Editor rendering failed after retries, will save as original HTML.');
                } else {
                  console.warn(`⚠️ Editor rendering failed, retrying... (${retryCount}/${MAX_RETRIES})`);
                  await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
                }
              }
            }
          })()
        );
      } else if (existingRenderedUrl) {
        console.log('📝 Description unchanged, preserving existing rendered_content');
        renderedDescriptionUrl = existingRenderedUrl;
        renderedDescriptionWidth = existingRenderedWidth;
        renderedDescriptionHeight = existingRenderedHeight;
      }

      // ✅ 모든 메타데이터 수집 및 렌더링 작업 병렬 실행
      if (metadataPromises.length > 0) {
        await Promise.all(metadataPromises);
      }

      // ✅ XSS 방지: HTML sanitization
      const sanitizedDescription = formData.description ? sanitizeHTML(formData.description) : '';

      // 마이그레이션은 서버 사이드에서 처리
      const sanitizedData = sanitizeFormData({
        ...formData,
        description: sanitizedDescription,
        mainImageWidth,
        mainImageHeight,
        detailImagesMetadata,
        renderedDescriptionUrl,
        renderedDescriptionWidth,
        renderedDescriptionHeight,
        renderedDescriptionFormat,
      });

      // Vercel 서버리스 함수 4.5MB 페이로드 제한 대응: 서버에서 사용하지 않는 대용량 필드 제거
      const {
        mainImage: _mainImage,
        detailImages: _detailImages,
        mainImagePreview: _mainImagePreview,
        detailImagePreviews: _detailImagePreviews,
        ...serverPayload
      } = sanitizedData;

      const result = await updateProduct(productId, serverPayload as ProductFormData, sellerId ?? undefined);
      console.log('✅ Product update successful:', result);

      // ✅ 제출 성공 플래그 설정 (ref 먼저 → alert 블로킹 중에도 beforeunload에서 즉시 확인 가능)
      isFormSubmittedRef.current = true;
      setIsFormSubmitted(true);

      alert(
        t('messages.updateSuccessMessage', { ns: 'products' }) +
          '\n\n' +
          t('messages.productIdLabel', { ns: 'products' }) +
          ': ' +
          productId
      );

      // 성공 후 sessionStorage 정리
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem(`original_description_${productId}`);
      }

      // 성공 후 상품 목록 페이지로 이동
      window.location.href = `/products/list?success=true&productId=${productId}`;
    } catch (error) {
      // ✅ 통일된 에러 처리
      handleError(error, '상품 수정', true);
    } finally {
      // ✅ ref와 state 모두 초기화
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return {
    isSubmitting,
    isFormSubmitted,
    handleSubmitForm,
  };
}
