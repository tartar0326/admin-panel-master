'use client';

import { useState, useEffect, useRef } from 'react';
import { UseFormReset, UseFormSetValue } from 'react-hook-form';
import { LocalProductFormData } from '@/app/feature/products/components/edit/types';
import { OptionGroup, OptionCombination } from '@/app/feature/products/components/new/types';
import { convertKRWtoVND } from '@/app/feature/products/utils/exchange-rate.utils';

interface PairedProductResult {
  success: boolean;
  krProductId?: string;
  vnProductId?: string;
  currentCountry: 'KR' | 'VN';
  hasPair: boolean;
  error?: string;
}

interface UseProductEditDataProps {
  productId: string;
  reset: UseFormReset<LocalProductFormData>;
  setValue: UseFormSetValue<LocalProductFormData>;
  setEstimatedDays: (days: number) => void;
  setUseDefaultShippingInfo: (use: boolean) => void;
  t: (key: string, options?: Record<string, unknown>) => string;
}

export function useProductEditData({
  productId,
  reset,
  setValue,
  setEstimatedDays,
  setUseDefaultShippingInfo,
  t,
}: UseProductEditDataProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pairedProduct, setPairedProduct] = useState<PairedProductResult | null>(null);

  const tRef = useRef(t);
  tRef.current = t;

  const hasLoadedRef = useRef(false);

  useEffect(() => {
    if (hasLoadedRef.current) return;

    const loadProductData = async () => {
      try {
        setIsLoading(true);
        setLoadError(null);
        const response = await fetch(`/api/products/${productId}`);
        const result = await response.json();
        if (!result || !result.success || !result.data) {
          const errorMsg = result?.error || tRef.current('messages.productNotFound', { ns: 'products' });
          throw new Error(errorMsg);
        }
        const product = result.data;
        const categoryData =
          typeof product.category === 'object' && product.category !== null
            ? product.category
            : { main: '', middle: '', sub: '' };

        // 배송 정보 state 설정
        if (product.useDefaultShippingInfo !== undefined) {
          setUseDefaultShippingInfo(product.useDefaultShippingInfo);
        }
        if (product.deliveryPeriod) {
          const days = parseInt(product.deliveryPeriod);
          if (!isNaN(days)) {
            setEstimatedDays(days);
          }
        }

        // 폼 데이터 재설정
        reset({
          // 기본 정보
          name: product.name || '',
          productCode: product.productCode || '', // 상품번호 (자동 생성)
          category: categoryData.sub || categoryData.middle || categoryData.main || '',
          mainCategory: categoryData.main || '',
          middleCategory: categoryData.middle || '',
          subCategory: categoryData.sub || '',
          brand: product.brand || '',
          sku: product.sku || '', // 판매자상품코드 (SKU) - 별도 필드
          saleStatus: product.saleStatus || 'on_sale',
          isSoldOut: product.isSoldOut || false, // ✅ DB에서 직접 불러온 값 사용
          nationality: product.nationality || ['KR', 'VN'],
          displayChannel: product.displayChannel || ['web', 'app'], // ✅ 표시 채널 (진열 상태 계산에 필수)
          country: product.country || 'KR',
          currency: product.currency || 'KRW',

          // 가격 설정 (✅ DB에서 직접 불러온 값 사용)
          price: product.price || 0,
          discountEnabled: product.discountEnabled || false,
          discountType: product.discountType || 'amount',
          discountRate: product.discountRate || 0,
          discountAmount: product.discountAmount || 0,

          // 상품 옵션 (✅ DB에서 직접 불러온 값 사용)
          optionType: product.optionType || 'none',
          optionGroups: product.optionGroups || [],
          optionCombinations: product.optionCombinations || [],

          // 상품 이미지
          mainImageUrl: product.mainImageUrl || '',
          mainImagePreview: product.mainImageUrl || '',
          detailImageUrls: product.detailImageUrls || [],

          // 상품 상세 정보
          description: product.description || '',
          renderedDescriptionUrl: product.renderedDescriptionUrl || '',
          renderedDescriptionWidth: product.renderedDescriptionWidth || 0,
          renderedDescriptionHeight: product.renderedDescriptionHeight || 0,
          renderedDescriptionChunks: product.renderedDescriptionChunks || [],
          material: product.material || '',
          countryOfOrigin: product.countryOfOrigin || '',
          manufacturer: product.manufacturer || '',
          warranty_options: product.warranty_options || '',

          // 배송 정보
          shippingCompany: product.shippingCompany || '0',
          marketAddressId: product.marketAddressId ? String(product.marketAddressId) : '', // ✅ 출고지 정보 (문자열로 변환)
          deliveryPeriod: product.deliveryPeriod || '1', // ✅ 예상발송소요일
          returnShippingFee: product.returnShippingFee || 0,
          remoteAreaFee: product.remoteAreaFee || 0,
          useDefaultShippingInfo: product.useDefaultShippingInfo || false,

          // 베트남 상품 수정 시 사용 (KR/VN 쌍 조회 후 덮어씀)
          nameKR: '',
          nameVN: '',
        });

        hasLoadedRef.current = true;
        console.log('✅ Form data configuration completed');

        if (typeof window !== 'undefined') {
          sessionStorage.setItem(
            `original_description_${productId}`,
            product.description || ''
          );
        }

        // ✅ KR/VN 쌍 상품 조회
        try {
          console.log('🔄 [ProductEdit] Starting paired product lookup, productId:', productId);
          // NEW: Fetch pair via API
          const pairResponse = await fetch(`/api/products/${productId}/pair`);
          const pairedResult = await pairResponse.json();
          console.log('📋 [ProductEdit] findPairedProduct result:', pairedResult);

          if (pairedResult && pairedResult.success) {
            setPairedProduct(pairedResult);
            console.log('✅ Paired product lookup completed:', pairedResult);

            // 베트남 상품일 때 한국어/베트남어 상품명 설정
            if (pairedResult.currentCountry === 'VN') {
              // translations + kr-data 병렬 fetch
              const [translationsResponse, krDataResponse] = await Promise.all([
                fetch(`/api/products/${productId}/translations`),
                pairedResult.krProductId
                  ? fetch(`/api/products/${pairedResult.krProductId}/kr-data`)
                  : Promise.resolve(null),
              ]);

              const translationsResult = await translationsResponse.json();
              const displayNameTranslations = translationsResult.success ? translationsResult.data : null;

              let nameKR = '';

              if (displayNameTranslations) {
                try {
                  if (Array.isArray(displayNameTranslations)) {
                    if (displayNameTranslations.length > 0) {
                      const firstItem = displayNameTranslations[0];
                      if (typeof firstItem === 'object' && firstItem !== null) {
                        const translations = firstItem as Record<string, string>;
                        nameKR = translations.ko || '';
                      } else if (typeof firstItem === 'string') {
                        nameKR = firstItem;
                      }
                    }
                  } else if (typeof displayNameTranslations === 'object' && displayNameTranslations !== null) {
                    const translations = displayNameTranslations as Record<string, string>;
                    nameKR = translations.ko || '';
                  } else if (typeof displayNameTranslations === 'string') {
                    nameKR = displayNameTranslations;
                  }
                } catch (error) {
                  console.warn('⚠️ [ProductEdit] Failed to parse display_name_translations:', error);
                }
              }

              if (krDataResponse) {
                try {
                  const krDataResult = await krDataResponse.json();
                  const krData = krDataResult.success ? krDataResult.data : null;

                  const krProduct = krData?.basicInfo;

                  if (krProduct) {
                    nameKR = (krProduct.displayName as string) || '';

                    const krDisplayPrice = krProduct.displayPrice as number;
                    if (krDisplayPrice && krDisplayPrice > 0) {
                      const exchangeRateVal = krData.exchangeRate || 18.5;
                      const vnPrice = convertKRWtoVND(krDisplayPrice, {
                        base: 'KRW',
                        quote: 'VND',
                        rate: exchangeRateVal,
                        fetchedAt: new Date().toISOString(),
                      });

                      setValue('price', vnPrice, { shouldValidate: false, shouldDirty: false });
                      setValue('salePrice', vnPrice, { shouldValidate: false, shouldDirty: false });
                    }

                    const krDescriptions = krData?.descriptions;

                    if (krDescriptions) {
                      const krMaterial = krDescriptions.matter || '';
                      const krCountryOfOrigin = krDescriptions.manufacturingCountry || '';
                      const krManufacturer = krDescriptions.manufacturingCompany || '';

                      setValue('material', krMaterial, { shouldValidate: false, shouldDirty: false });
                      setValue('countryOfOrigin', krCountryOfOrigin, { shouldValidate: false, shouldDirty: false });
                      setValue('manufacturer', krManufacturer, { shouldValidate: false, shouldDirty: false });
                    }

                    const krShippingInfo = krData?.shippingInfo;

                    if (krShippingInfo) {
                      if (krShippingInfo.marketAddress) {
                        setValue('marketAddressId', String(krShippingInfo.marketAddress), {
                          shouldValidate: false,
                          shouldDirty: false,
                        });
                      }
                      if (krShippingInfo.companyId) {
                        setValue('shippingCompany', String(krShippingInfo.companyId), {
                          shouldValidate: false,
                          shouldDirty: false,
                        });
                      }
                      if (krShippingInfo.shippingDays) {
                        const shippingDays = Number(krShippingInfo.shippingDays);
                        if (!isNaN(shippingDays)) {
                          setEstimatedDays(shippingDays);
                        }
                      }
                      if (krShippingInfo.cost !== undefined && krShippingInfo.cost !== null) {
                        setValue('shippingFee', krShippingInfo.cost as number, {
                          shouldValidate: false,
                          shouldDirty: false,
                        });
                      }
                      if (krShippingInfo.returnCost !== undefined && krShippingInfo.returnCost !== null) {
                        setValue('returnShippingFee', krShippingInfo.returnCost as number, {
                          shouldValidate: false,
                          shouldDirty: false,
                        });
                      }
                      if (krShippingInfo.suburbExtraCost !== undefined && krShippingInfo.suburbExtraCost !== null) {
                        setValue('remoteAreaFee', krShippingInfo.suburbExtraCost as number, {
                          shouldValidate: false,
                          shouldDirty: false,
                        });
                      }
                    }

                    if ((!product.optionGroups || product.optionGroups.length === 0) && krProduct) {
                      try {
                        const krOptions = krData?.options;

                        if (krOptions && krOptions.length > 0) {
                          const krOptionGroups = krOptions.map((opt: any) => ({
                            id: opt.id,
                            name: opt.name,
                            values: (opt.productOptionValues || []).map((val: { id: string; value: string }) => ({
                              id: val.id,
                              value: val.value,
                            })),
                          }));

                          const krVariants = krData?.variants;

                          if (krVariants && krVariants.length > 0) {
                            const krOptionCombinations = krVariants.map((variant: any, idx: number) => {
                              const meta = variant.meta as {
                                options?: Record<string, string>;
                                isRepresentative?: boolean;
                              } | null;
                              const options = meta?.options || {};
                              const optionItems = Object.values(options).join(', ');

                              return {
                                id: variant.id,
                                optionItems,
                                finalPrice: (variant.priceModifier as number) || 0,
                                stockQuantity: variant.stock || 0,
                                isDisplayed: variant.isPublished || false,
                                isRepresentative: meta?.isRepresentative || false,
                                selected: false,
                              };
                            });

                            setValue('optionGroups', krOptionGroups as OptionGroup[], {
                              shouldValidate: false,
                              shouldDirty: false,
                            });
                            setValue('optionCombinations', krOptionCombinations as OptionCombination[], {
                              shouldValidate: false,
                              shouldDirty: false,
                            });
                          }
                        }
                      } catch (optionError) {
                        console.error('❌ [ProductEdit] Failed to fetch KR options:', optionError);
                      }
                    }
                  }
                } catch (error) {
                  console.error('❌ [ProductEdit] Failed to fetch data from KR product:', error);
                }
              }

              setValue('nameKR', nameKR, { shouldValidate: false, shouldDirty: false });

              // Auto translate nameVN if empty
              let nameVN = product.name || '';
              if (!nameVN && nameKR) {
                try {
                  const response = await fetch('/api/i18n/title-ko-to-vi', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ text: nameKR, source: 'ko', target: 'vi' }),
                  });
                  const data = await response.json();
                  if (data.translated) {
                    nameVN = data.translated;
                  }
                } catch (translateError) {
                  console.error('❌ [ProductEdit] Product name translation failed:', translateError);
                }
              }

              setValue('nameVN', nameVN, { shouldValidate: false, shouldDirty: false });
            }
          }
        } catch (pairError) {
          console.error('⚠️ Paired product lookup failed (ignored):', pairError);
        }
      } catch (error) {
        console.error('❌ Failed to load product data:', error);
        setLoadError(error instanceof Error ? error.message : tRef.current('messages.loadProductError', { ns: 'products' }));
        alert(tRef.current('messages.loadProductFailed', { ns: 'products' }));
      } finally {
        setIsLoading(false);
      }
    };

    if (productId) {
      loadProductData();
    }
  }, [productId, reset, setEstimatedDays, setUseDefaultShippingInfo, setValue]);

  return { isLoading, loadError, pairedProduct };
}
