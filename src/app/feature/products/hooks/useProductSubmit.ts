import { useCallback, MutableRefObject } from 'react';
import { UseFormSetValue, SubmitHandler } from 'react-hook-form';
import { toast } from '@/utils/toast';
import { LocalProductFormData, MarketAddress } from '@/app/feature/products/components/new';
import { ProductFormData } from '@/app/feature/products/types/product.types';
import { createProduct } from '@/app/feature/products/actions'; // Still using server action for write
import {
  getMarketId,
  getSellerId,
  sanitizeFormData,
  validateOptionCombinations,
  validateNumber,
  validateStringLength,
  isValidImageUrl,
  withTimeout,
  handleError,
  VALIDATION_CONSTANTS,
} from '@/utils/product-form-utils';
import { sanitizeHTML } from '@/utils/sanitize-html';
import { uploadMultipleProductImages, uploadProductImageToTmp } from '@/utils/supabase/client-image-upload';
import { MAX_RAW_IMAGE_INPUT_BYTES } from '@/utils/image-upload-constants';

interface UseProductSubmitProps {
  isSubmittingRef: MutableRefObject<boolean>;
  setIsSubmitting: (value: boolean) => void;
  setIsFormSubmitted: (value: boolean) => void;
  setSubmissionProgress: (value: string) => void;
  setValue: UseFormSetValue<LocalProductFormData>;
  t: (key: string, options?: any) => string;
  marketAddress: string | null;
  useDefaultShippingInfo: boolean;
  defaultShippingInfoRef: MutableRefObject<any>; // Adjust type as needed
  submissionLockRef: MutableRefObject<Promise<unknown> | null>;
}

export function useProductSubmit({
  isSubmittingRef,
  setIsSubmitting,
  setIsFormSubmitted,
  setSubmissionProgress,
  setValue,
  t,
  marketAddress,
  useDefaultShippingInfo,
  defaultShippingInfoRef,
  submissionLockRef,
}: UseProductSubmitProps) {
  const handleSubmitForm: SubmitHandler<ProductFormData> = useCallback(
    async (formData) => {
      console.log('📝 Form submission starting, formData:', formData);

      if (isSubmittingRef.current) {
        console.warn('⚠️ Already submitting. Preventing duplicate execution.');
        return;
      }

      isSubmittingRef.current = true;
      setIsSubmitting(true);

      const submissionPromise = (async () => {
        try {
          console.log('✅ Validation passed, starting server action call');

          // Validation Logic
          try {
            validateStringLength(formData.name, t('validation.productName', { ns: 'products' }), VALIDATION_CONSTANTS.MAX_PRODUCT_NAME_LENGTH, 1);
            if (formData.brand) {
              validateStringLength(formData.brand, t('validation.brandName', { ns: 'products' }), VALIDATION_CONSTANTS.MAX_BRAND_LENGTH);
            }
            if (formData.sku) {
              validateStringLength(formData.sku, t('validation.sellerCode', { ns: 'products' }), VALIDATION_CONSTANTS.MAX_SKU_LENGTH);
            }
            if (formData.material) {
              validateStringLength(formData.material, t('validation.material', { ns: 'products' }), VALIDATION_CONSTANTS.MAX_MATERIAL_LENGTH);
            }
            if (formData.manufacturer) {
              validateStringLength(formData.manufacturer, t('validation.manufacturer', { ns: 'products' }), VALIDATION_CONSTANTS.MAX_MANUFACTURER_LENGTH);
            }
            if (formData.warranty_options) {
              validateStringLength(
                formData.warranty_options,
                t('validation.warrantyOptions', { ns: 'products' }),
                VALIDATION_CONSTANTS.MAX_WARRANTY_OPTIONS_LENGTH
              );
            }
            if (formData.description) {
              const strippedDescription = formData.description.replace(/<[^>]*>/g, '');
              validateStringLength(strippedDescription, t('validation.description', { ns: 'products' }), VALIDATION_CONSTANTS.MAX_DESCRIPTION_LENGTH);
            }
          } catch (validationError) {
            handleError(validationError, t('validation.inputValidation', { ns: 'products' }), true);
            isSubmittingRef.current = false;
            setIsSubmitting(false);
            return;
          }

          try {
            validateNumber(
              formData.salePrice || formData.price || 0,
              t('validation.salePrice', { ns: 'products' }),
              VALIDATION_CONSTANTS.MIN_PRICE,
              VALIDATION_CONSTANTS.MAX_PRICE
            );
            validateNumber(
              formData.stockQuantity || 0,
              t('validation.stock', { ns: 'products' }),
              VALIDATION_CONSTANTS.MIN_STOCK,
              VALIDATION_CONSTANTS.MAX_STOCK
            );
            if (formData.discountValue) {
              validateNumber(formData.discountValue, t('validation.discountAmount', { ns: 'products' }), 0, 32767);
            }
          } catch (validationError) {
            handleError(validationError, t('validation.priceStockValidation', { ns: 'products' }), true);
            isSubmittingRef.current = false;
            setIsSubmitting(false);
            return;
          }

          console.log('📦 [Product Registration] optionCombinations to submit:', formData.optionCombinations);

          const displayPrice = Math.max(formData.salePrice || formData.price || 1, 1);
          const basePrice = formData.price || 0;

          if (formData.optionCombinations && formData.optionCombinations.length > 0) {
            const validation = validateOptionCombinations(formData.optionCombinations, basePrice, displayPrice);
            if (!validation.valid) {
              toast.error(validation.errorMessage || t('validation.optionValidationFailed', { ns: 'products' }));
              isSubmittingRef.current = false;
              setIsSubmitting(false);
              return;
            }
          }

          // Required field validation
          if (!formData.mainImage && !formData.mainImageUrl) {
            toast.error(t('messages.imageRequired', { ns: 'products' }));
            isSubmittingRef.current = false;
            setIsSubmitting(false);
            return;
          }

          const getCategoryValue = (
            category: string | { main: string; middle: string; sub: string } | undefined
          ): string => {
            if (!category) return '';
            if (typeof category === 'string') return category;
            return category.sub || '';
          };
          const categoryValue = getCategoryValue(formData.category);
          if (!categoryValue || categoryValue.trim() === '') {
            toast.error(t('messages.categoryRequired', { ns: 'products' }));
            isSubmittingRef.current = false;
            setIsSubmitting(false);
            return;
          }

          if (formData.optionType === 'option_product') {
            if (!formData.optionCombinations || formData.optionCombinations.length === 0) {
              toast.error(t('validation.optionRequired', { ns: 'products' }));
              isSubmittingRef.current = false;
              setIsSubmitting(false);
              return;
            }
          }

          if (!useDefaultShippingInfo) {
            if (!formData.shippingCompany || formData.shippingCompany === '0' || formData.shippingCompany === '') {
              toast.error(t('messages.selectShippingCompany', { ns: 'products' }));
              isSubmittingRef.current = false;
              setIsSubmitting(false);
              return;
            }
            if (!formData.deliveryPeriod || formData.deliveryPeriod.trim() === '') {
              toast.error(t('messages.selectEstimatedShippingDays', { ns: 'products' }));
              isSubmittingRef.current = false;
              setIsSubmitting(false);
              return;
            }
          }

          if (!formData.marketAddressId || formData.marketAddressId.trim() === '') {
            toast.error(t('messages.selectMarketAddress', { ns: 'products' }));
            isSubmittingRef.current = false;
            setIsSubmitting(false);
            return;
          }

          if (formData.mainImageUrl && !isValidImageUrl(formData.mainImageUrl)) {
            toast.error(t('validation.mainImageUrlInvalid', { ns: 'products' }));
            isSubmittingRef.current = false;
            setIsSubmitting(false);
            return;
          }
          for (const url of formData.detailImageUrls) {
            if (url && !isValidImageUrl(url)) {
              toast.error(t('validation.detailImageUrlInvalid', { ns: 'products' }));
              isSubmittingRef.current = false;
              setIsSubmitting(false);
              return;
            }
          }

          if (formData.mainImage && formData.mainImage.size > MAX_RAW_IMAGE_INPUT_BYTES) {
            toast.error(
              t('validation.mainImageTooLarge', {
                ns: 'products',
                max: MAX_RAW_IMAGE_INPUT_BYTES / 1024 / 1024,
              })
            );
            isSubmittingRef.current = false;
            setIsSubmitting(false);
            return;
          }
          for (const file of formData.detailImages) {
            if (file && file.size > MAX_RAW_IMAGE_INPUT_BYTES) {
              toast.error(
                t('validation.detailImageTooLarge', {
                  ns: 'products',
                  max: MAX_RAW_IMAGE_INPUT_BYTES / 1024 / 1024,
                })
              );
              isSubmittingRef.current = false;
              setIsSubmitting(false);
              return;
            }
          }

          const marketId = await getMarketId();
          if (!marketId) {
            toast.error(t('messages.required', { ns: 'products' }));
            isSubmittingRef.current = false;
            setIsSubmitting(false);
            return;
          }
          console.log('🔍 [Market ID for upload]:', marketId);

          const uploadSellerId = await getSellerId();
          if (!uploadSellerId) {
            toast.error(t('messages.required', { ns: 'products' }));
            isSubmittingRef.current = false;
            setIsSubmitting(false);
            return;
          }

          const imageUploadPromises: Array<Promise<unknown>> = [];

          if (!formData.mainImageUrl && formData.mainImage) {
            const mainImageFile = formData.mainImage;
            imageUploadPromises.push(
              (async () => {
                try {
                  console.log('🔄 Main image not uploaded yet, starting upload...');
                  const uploadResult = await withTimeout(
                    uploadProductImageToTmp(mainImageFile, uploadSellerId, true),
                    VALIDATION_CONSTANTS.IMAGE_UPLOAD_TIMEOUT_MS,
                    'Image upload timeout exceeded.'
                  );
                  console.log('✅ Main image upload complete:', uploadResult.url);
                  setValue('mainImageUrl', uploadResult.url);
                  return uploadResult;
                } catch (error) {
                  handleError(error, 'Main image upload', false);
                  throw error;
                }
              })()
            );
          }

          if (formData.detailImages.length > 0 && formData.detailImageUrls.length < formData.detailImages.length) {
            imageUploadPromises.push(
              (async () => {
                try {
                  console.log('🔄 Some detail images not uploaded yet, starting upload...');
                  const remainingFiles = formData.detailImages.slice(formData.detailImageUrls.length);
                  const uploadResults = await withTimeout(
                    uploadMultipleProductImages(remainingFiles, uploadSellerId, true),
                    VALIDATION_CONSTANTS.IMAGE_UPLOAD_TIMEOUT_MS,
                    'Image upload timeout exceeded.'
                  );
                  const uploadedUrls = uploadResults.map((result) => result.url);
                  console.log(`✅ ${uploadedUrls.length} additional detail images upload complete:`, uploadedUrls);
                  setValue('detailImageUrls', [...formData.detailImageUrls, ...uploadedUrls]);
                  return uploadResults;
                } catch (error) {
                  const errorMessage = handleError(error, 'Detail images upload', false);
                  toast.warning(`Detail images upload failed: ${errorMessage}\nContinuing with main image only.`);
                  return null;
                }
              })()
            );
          }

          if (imageUploadPromises.length > 0) {
            try {
              await Promise.all(imageUploadPromises);
              console.log(`✅ All image uploads complete (${imageUploadPromises.length} parallel tasks)`);
            } catch (error) {
              toast.error(t('validation.imageUploadFailed', { ns: 'products' }));
              isSubmittingRef.current = false;
              setIsSubmitting(false);
              return;
            }
          }

          console.log('🔍 [Market ID]:', marketId);
          console.log('🔍 [Market Address]:', marketAddress);

          if (!formData.mainImageUrl || formData.mainImageUrl.trim() === '') {
            console.warn('⚠️ Main image URL is empty!');
            toast.error(t('messages.imageUploadFailed', { ns: 'products' }));
            isSubmittingRef.current = false;
            setIsSubmitting(false);
            return;
          }

          const sellerId = uploadSellerId;

          if (!isSubmittingRef.current) {
            console.warn('⚠️ [Duplicate Prevention] Submission already complete or canceled. Aborting API call.');
            return;
          }

          console.log(
            '🔍 [Duplicate Prevention] Before product registration API call - isSubmittingRef:',
            isSubmittingRef.current
          );

          console.log('🖼️ Image metadata collection starting...');
          setSubmissionProgress('Collecting image metadata...');

          setSubmissionProgress('Collecting image metadata and rendering...');
          let mainImageWidth = 0;
          let mainImageHeight = 0;
          let detailImagesMetadata: Array<{ url: string; width: number; height: number }> = [];
          let renderedDescriptionUrl = '';
          let renderedDescriptionWidth = 0;
          let renderedDescriptionHeight = 0;
          let renderedDescriptionFormat: 'webp' | 'jpeg' = 'webp';

          const DEFAULT_IMAGE_WIDTH = 800;
          const DEFAULT_IMAGE_HEIGHT = 1000;
          const MAX_RETRIES = 2;
          const RETRY_DELAY_MS = 500;

          const metadataPromises: Array<Promise<unknown>> = [];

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

                    if (formData.mainImageUrl) {
                      const mainDimension = allDimensions[0];
                      mainImageWidth = mainDimension.width;
                      mainImageHeight = mainDimension.height;
                      console.log('✅ Main image dimensions:', { width: mainImageWidth, height: mainImageHeight });
                    }

                    if (formData.detailImageUrls && formData.detailImageUrls.length > 0) {
                      detailImagesMetadata = allDimensions.slice(formData.mainImageUrl ? 1 : 0);
                      console.log('✅ Cover image dimensions:', detailImagesMetadata);
                    }

                    break;
                  } catch (error) {
                    retryCount++;
                    if (retryCount > MAX_RETRIES) {
                      console.error('⚠️ Failed to get image dimensions (retries exhausted):', error);
                      if (formData.mainImageUrl) {
                        mainImageWidth = DEFAULT_IMAGE_WIDTH;
                        mainImageHeight = DEFAULT_IMAGE_HEIGHT;
                        console.warn(
                          `⚠️ Using default values for main image: ${DEFAULT_IMAGE_WIDTH}x${DEFAULT_IMAGE_HEIGHT} (4:5 ratio)`
                        );
                      }
                      if (formData.detailImageUrls && formData.detailImageUrls.length > 0) {
                        detailImagesMetadata = formData.detailImageUrls.map((url: string) => ({
                          url,
                          width: DEFAULT_IMAGE_WIDTH,
                          height: DEFAULT_IMAGE_HEIGHT,
                        }));
                        console.warn(
                          `⚠️ Using default values for cover images: ${DEFAULT_IMAGE_WIDTH}x${DEFAULT_IMAGE_HEIGHT} (4:5 ratio)`
                        );
                      }
                    } else {
                      console.warn(`⚠️ Failed to get image dimensions, retrying... (${retryCount}/${MAX_RETRIES})`);
                      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
                    }
                  }
                }
              })()
            );
          }

          if (
            formData.description &&
            formData.description.trim() !== '' &&
            formData.description.trim() !== '<p></p>' &&
            sellerId
          ) {
            metadataPromises.push(
              (async () => {
                const { renderHTMLToImage } = await import('@/utils/render-html-to-image');
                const MAX_RETRIES = 2;
                const RETRY_DELAY_MS = 500;
                let retryCount = 0;

                while (retryCount <= MAX_RETRIES) {
                  try {
                    console.log(`🖼️ Rendering editor HTML to WebP... (attempt ${retryCount + 1}/${MAX_RETRIES + 1})`);
                    const rendered = await withTimeout(
                      renderHTMLToImage(formData.description, sellerId),
                      VALIDATION_CONSTANTS.IMAGE_UPLOAD_TIMEOUT_MS,
                      'Editor rendering timeout exceeded.'
                    );
                    renderedDescriptionUrl = rendered.url;
                    renderedDescriptionWidth = rendered.width;
                    renderedDescriptionHeight = rendered.height;
                    renderedDescriptionFormat = rendered.format;
                    console.log('✅ Editor rendering complete:', {
                      url: renderedDescriptionUrl,
                      width: renderedDescriptionWidth,
                      height: renderedDescriptionHeight,
                      format: renderedDescriptionFormat,
                    });
                    break;
                  } catch (error) {
                    retryCount++;
                    if (retryCount > MAX_RETRIES) {
                      handleError(error, 'Editor rendering', true);
                      console.warn('⚠️ Editor rendering failed after retries, saving as original HTML.');
                    } else {
                      console.warn(`⚠️ Editor rendering failed, retrying... (${retryCount}/${MAX_RETRIES})`);
                      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
                    }
                  }
                }
              })()
            );
          } else if (!sellerId) {
            console.warn('⚠️ Skipping editor rendering due to missing Seller ID.');
          }

          if (metadataPromises.length > 0) {
            await Promise.all(metadataPromises);
            console.log(
              `✅ Image metadata collection and rendering complete (${metadataPromises.length} parallel tasks)`
            );
          }

          const sanitizedDescription = formData.description ? sanitizeHTML(formData.description) : '';

          const sanitizedData = sanitizeFormData(
            {
              ...formData,
              description: sanitizedDescription,
              mainImageWidth,
              mainImageHeight,
              detailImagesMetadata,
              renderedDescriptionUrl,
              renderedDescriptionWidth,
              renderedDescriptionHeight,
              renderedDescriptionFormat,
            },
            t
          );

          console.log('🔍 [Browser] Image metadata:', {
            mainImage: { width: mainImageWidth, height: mainImageHeight },
            detailImages: detailImagesMetadata,
            renderedDescription: {
              url: renderedDescriptionUrl,
              width: renderedDescriptionWidth,
              height: renderedDescriptionHeight,
              format: renderedDescriptionFormat,
            },
          });

          if (useDefaultShippingInfo && defaultShippingInfoRef.current) {
            sanitizedData.shippingFee = defaultShippingInfoRef.current.cost || 0;

            const defaultCompanyId = defaultShippingInfoRef.current.company_id;
            if (defaultCompanyId && Number(defaultCompanyId) > 0) {
              sanitizedData.shippingCompany = String(defaultCompanyId);
            } else {
              toast.error(t('messages.defaultShippingInfoNoCompany'));
              isSubmittingRef.current = false;
              setIsSubmitting(false);
              return;
            }

            sanitizedData.deliveryPeriod = (
              parseInt('' + defaultShippingInfoRef.current.shipping_days) || 0
            ).toString();
            sanitizedData.remoteAreaFee = defaultShippingInfoRef.current.cost || 0;
            sanitizedData.returnShippingFee = defaultShippingInfoRef.current.return_cost || 0;
          }

          if (!isSubmittingRef.current) {
            console.warn('⚠️ [중복 방지] 제출 상태가 초기화되었습니다. API 호출을 중단합니다.');
            return;
          }

          setSubmissionProgress(t('messages.registering', { ns: 'products' }));

          // Vercel 서버리스 함수 4.5MB 페이로드 제한 대응: 서버에서 사용하지 않는 대용량 필드 제거
          const {
            mainImage: _mainImage,
            detailImages: _detailImages,
            mainImagePreview: _mainImagePreview,
            detailImagePreviews: _detailImagePreviews,
            ...serverPayload
          } = sanitizedData;

          const result = (await withTimeout(
            createProduct(serverPayload as ProductFormData, marketId, marketAddress as string | null | undefined, sellerId ?? undefined),
            VALIDATION_CONSTANTS.DEFAULT_TIMEOUT_MS,
            t('validation.registrationTimeout', { ns: 'products' })
          )) as { success: boolean; productId: string; vnProductId?: string };
          console.log('✅ 상품 등록 성공:', result);

          if (formData.country === 'KR' && !result.vnProductId) {
            console.warn('⚠️ 베트남 상품 자동 생성이 실패했습니다.');
          }

          let successMessage =
            t('messages.registerSuccess', { ns: 'products' }) +
            '\n\n' +
            t('fields.productName', { ns: 'products' }) +
            ' ID: ' +
            result.productId;

          if (formData.country === 'KR' && result.vnProductId) {
            successMessage +=
              '\n\n' + t('products:sync.vnAutoCreateSuccess');
          } else if (formData.country === 'KR' && !result.vnProductId) {
            successMessage += '\n\n' + t('products:sync.vnAutoCreateFailed');
          }

          setIsFormSubmitted(true);

          await new Promise((resolve) => setTimeout(resolve, 100));

          toast.success(successMessage, { autoClose: 5000 });

          setTimeout(() => {
            window.location.href = `/products/list?success=true&productId=${result.productId}`;
          }, 2000);
        } catch (error) {
          if (error instanceof Error) {
            try {
              const errorData = JSON.parse(error.message);
              if (errorData?.needMarketApplication) {
                toast.error(t('messages.required', { ns: 'products' }));
                isSubmittingRef.current = false;
                setIsSubmitting(false);
                return;
              }
            } catch {
              // Ignore
            }
          }

          handleError(error, t('validation.productRegistration', { ns: 'products' }), true);
          throw error;
        } finally {
          isSubmittingRef.current = false;
          setIsSubmitting(false);
          setSubmissionProgress('');
        }
      })();

      submissionLockRef.current = submissionPromise;

      try {
        await submissionPromise;
      } finally {
        submissionLockRef.current = null;
      }
    },
    [
      setValue,
      t,
      marketAddress,
      useDefaultShippingInfo,
      isSubmittingRef,
      setIsFormSubmitted,
      setIsSubmitting,
      setSubmissionProgress,
      defaultShippingInfoRef,
      submissionLockRef,
    ]
  );

  // 대량 등록용 개별 상품 처리 함수 (리다이렉션 없음, 상태창만 업데이트)
  const processSingleProductForBulk = async (formData: LocalProductFormData): Promise<{ success: boolean; error?: string }> => {
    try {
      setSubmissionProgress('Validating product data...');
      
      const marketId = await getMarketId();
      const uploadSellerId = await getSellerId();
      if (!marketId || !uploadSellerId) {
        return { success: false, error: 'User session invalid.' };
      }

      const displayPrice = Math.max(formData.salePrice || formData.price || 1, 1);
      const basePrice = formData.price || 0;

      if (formData.optionCombinations && formData.optionCombinations.length > 0) {
        const validation = validateOptionCombinations(formData.optionCombinations, basePrice, displayPrice);
        if (!validation.valid) {
          return { success: false, error: validation.errorMessage || 'Option validation failed' };
        }
      }

      setSubmissionProgress('Collecting image dimensions...');
      let mainImageWidth = 800;
      let mainImageHeight = 1000;
      let detailImagesMetadata: Array<{ url: string; width: number; height: number }> = [];
      let renderedDescriptionUrl = '';
      let renderedDescriptionWidth = 0;
      let renderedDescriptionHeight = 0;
      let renderedDescriptionFormat: 'webp' | 'jpeg' = 'webp';

      const { getMultipleImageDimensions } = await import('@/utils/image-utils');
      const allImageUrls = [
        ...(formData.mainImageUrl ? [formData.mainImageUrl] : []),
        ...(formData.detailImageUrls || []),
      ];

      // 대용량 처리를 위해 타임아웃을 길게 처리하거나 오류 시 기본값 넘김 로직 간소화
      if (allImageUrls.length > 0) {
        try {
          const allDimensions = await getMultipleImageDimensions(allImageUrls);
          if (formData.mainImageUrl) {
            mainImageWidth = allDimensions[0].width;
            mainImageHeight = allDimensions[0].height;
          }
          if (formData.detailImageUrls && formData.detailImageUrls.length > 0) {
             detailImagesMetadata = allDimensions.slice(formData.mainImageUrl ? 1 : 0);
          }
        } catch {
             detailImagesMetadata = formData.detailImageUrls.map((url: string) => ({
              url,
              width: 800,
              height: 1000,
            }));
        }
      }

      if (formData.description && formData.description.trim() !== '') {
        try {
          const { renderHTMLToImage } = await import('@/utils/render-html-to-image');
          setSubmissionProgress('Rendering HTML to Image...');
          const rendered = await renderHTMLToImage(formData.description, uploadSellerId);
          renderedDescriptionUrl = rendered.url;
          renderedDescriptionWidth = rendered.width;
          renderedDescriptionHeight = rendered.height;
          renderedDescriptionFormat = rendered.format;
        } catch (e) {
          console.warn('Editor rendering failed, falling back to original HTML');
        }
      }

      const sanitizedDescription = formData.description ? sanitizeHTML(formData.description) : '';
      const sanitizedData = sanitizeFormData(
        {
          ...formData,
          description: sanitizedDescription,
          mainImageWidth,
          mainImageHeight,
          detailImagesMetadata,
          renderedDescriptionUrl,
          renderedDescriptionWidth,
          renderedDescriptionHeight,
          renderedDescriptionFormat,
        },
        t
      );

      if (useDefaultShippingInfo && defaultShippingInfoRef.current) {
        sanitizedData.shippingFee = defaultShippingInfoRef.current.cost || 0;
        const defaultCompanyId = defaultShippingInfoRef.current.company_id;
        sanitizedData.shippingCompany = String(defaultCompanyId || '0');
        sanitizedData.deliveryPeriod = (
          parseInt('' + defaultShippingInfoRef.current.shipping_days) || 0
        ).toString();
        sanitizedData.remoteAreaFee = defaultShippingInfoRef.current.cost || 0;
        sanitizedData.returnShippingFee = defaultShippingInfoRef.current.return_cost || 0;
      }

      const {
        mainImage: _mainImage,
        detailImages: _detailImages,
        mainImagePreview: _mainImagePreview,
        detailImagePreviews: _detailImagePreviews,
        ...serverPayload
      } = sanitizedData;

      setSubmissionProgress('Creating product in DB...');
      await createProduct(serverPayload as ProductFormData, marketId, marketAddress as string | null | undefined, uploadSellerId);
      
      return { success: true };
    } catch (e) {
      console.error('Bulk insert failed for row:', e);
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  };

  return { handleSubmitForm, processSingleProductForBulk };
}
