'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { useCategory } from '@/hooks/useCategory';
import { useParams } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { usePageLeaveWarning } from './usePageLeaveWarning';
import { formatNumber } from '@/utils/format';

import { useProductEditImages } from './edit/useProductEditImages';
import { useProductEditSubmit } from './edit/useProductEditSubmit';
import { useProductSync } from './edit/useProductSync';
import { useProductEditData } from './edit/useProductEditData';
import { LocalProductFormData, MarketAddress, ShippingCompany } from '@/app/feature/products/components/edit/types';

export function useProductEdit() {
  const { t } = useSafeTranslation(['common', 'categories', 'products']);
  const params = useParams();
  const productId = params.id as string;

  const {
    getMainCategories,
    getMiddleCategories,
    getSubCategories,
    getCategoryBreadcrumbs,
    getCategoryDisplayName,
    loading: categoriesLoading,
  } = useCategory();

  const methods = useForm<LocalProductFormData>({
    mode: 'onChange',
    defaultValues: {
      // 기본 정보
      name: '',
      category: '', // 카테고리 (최종 선택된 소분류 tag)
      mainCategory: '', // 대분류
      middleCategory: '', // 중분류
      subCategory: '', // 소분류
      brand: '',
      sku: '',
      saleStatus: 'on_sale',
      nationality: ['KR', 'VN'],
      displayChannel: ['app', 'web'],
      country: 'KR',
      currency: 'KRW',
      isSoldOut: false, // 품절 상태

      // 가격 설정
      price: 0, // 판매가
      discountEnabled: false, // 할인 적용 여부
      discountType: 'amount', // 할인 방식: 'amount' or 'rate'
      discountRate: 0, // 할인율 (%)
      discountAmount: 0, // 할인 금액 (원)

      // 상품 옵션
      optionType: 'option_product',
      optionGroups: [],
      optionCombinations: [],

      // 상품 이미지
      mainImage: null,
      mainImagePreview: '',
      mainImageUrl: '', // 업로드된 URL
      detailImages: [],
      detailImagePreviews: [],
      detailImageUrls: [], // 업로드된 URL들

      // 상품 상세 정보
      description: '',
      material: '',
      countryOfOrigin: '' as string,
      manufacturer: '',
      warranty_options: '',

      // 배송 정보
      shippingType: 'free',
      shippingFee: 0,
      shippingCompany: '0', // 기본값: 선택되지 않은 상태
      deliveryPeriod: '',
      remoteAreaFee: 0, // 도서산간 추가배송비

      // 교환/반품 정보
      exchangeReturnPeriod: '',
      returnShippingFee: 0,
      returnPolicy: '',

      // 베트남 상품 수정 시 사용
      nameKR: '',
      nameVN: '',
    },
  });

  const { watch, setValue, getValues, reset, control } = methods;

  // UI States
  const [priceDisplay, setPriceDisplay] = useState('');
  const [discountAmountDisplay, setDiscountAmountDisplay] = useState('');
  const [useDefaultShippingInfo, setUseDefaultShippingInfo] = useState(true);
  const [estimatedDays, setEstimatedDays] = useState(1);
  const [shippingCompaniesList, setShippingCompaniesList] = useState<ShippingCompany[]>([]);
  const [loadingShippingCompanies, setLoadingShippingCompanies] = useState(true);
  const [marketAddresses, setMarketAddresses] = useState<MarketAddress[]>([]);
  const [loadingMarketAddresses, setLoadingMarketAddresses] = useState(true);
  const [defaultShippingInfo, setDefaultShippingInfo] = useState<{
    id: string;
    cost?: number;
    return_cost?: number;
    suburb_extra_cost?: number;
    company_id?: string;
    shipping_days?: number;
  } | null>(null);

  // Data Loading Hook
  const { isLoading, loadError, pairedProduct } = useProductEditData({
    productId,
    reset,
    setValue,
    setEstimatedDays,
    setUseDefaultShippingInfo,
    t,
  });

  const getMarketId = useCallback(async (): Promise<string | null> => {
    try {
      const marketStorageData = typeof window !== 'undefined' ? sessionStorage.getItem('selected_markets') : null;
      const selectedMarkets = marketStorageData ? JSON.parse(marketStorageData) : [];
      if (selectedMarkets.length > 0) return selectedMarkets[0];
      const sellerInfoData = typeof window !== 'undefined' ? sessionStorage.getItem('seller_info') : null;
      const sellerInfo = sellerInfoData ? JSON.parse(sellerInfoData) : null;
      if (sellerInfo?.markets?.length > 0) {
        const marketId = sellerInfo.markets[0].id;
        if (typeof window !== 'undefined') sessionStorage.setItem('selected_markets', JSON.stringify([marketId]));
        return marketId;
      }
      return null;
    } catch (error) {
      console.error('Failed to get market ID:', error);
      return null;
    }
  }, []);

  const getSellerId = useCallback(async (): Promise<string | null> => {
    try {
      const sellerInfoData = typeof window !== 'undefined' ? sessionStorage.getItem('seller_info') : null;
      const sellerInfo = sellerInfoData ? JSON.parse(sellerInfoData) : null;
      if (sellerInfo?.id) return sellerInfo.id;
      return await getMarketId();
    } catch (error) {
      console.error('Failed to get seller ID:', error);
      return await getMarketId();
    }
  }, [getMarketId]);

  // 택배사 목록 로딩
  useEffect(() => {
    const loadShippingCompanies = async () => {
      try {
        const response = await fetch('/api/products/shipping-companies');
        const result = await response.json();
        if (result.success) {
          setShippingCompaniesList(result.data);
        } else {
          console.error('Failed to load shipping companies:', result.error);
        }
      } catch (error) {
        console.error('Error loading shipping companies:', error);
      } finally {
        setLoadingShippingCompanies(false);
      }
    };

    loadShippingCompanies();
  }, []);

  const { optionKey, handleVNSync } = useProductSync({ setValue, setEstimatedDays });

  const {
    handleMainImageUpload,
    handleMainImageDelete,
    handleCoverImagesUpload,
    handleCoverImageDelete,
    handleCoverImageReorder,
    mainImageUploading,
    coverImagesUploading,
    isEditorUploading,
    setIsEditorUploading,
  } = useProductEditImages({ getValues, setValue, getSellerId, t });

  const { isSubmitting, isFormSubmitted, handleSubmitForm } = useProductEditSubmit({
    productId,
    getSellerId,
    getMarketId,
    useDefaultShippingInfo,
    estimatedDays,
    t,
    getValues,
  });

  // ✅ useWatch로 값 구독 (무한 루프 방지)
  const watchedCountry = useWatch({ control, name: 'country' });
  const isVNProduct = pairedProduct?.currentCountry === 'VN';

  // 가격 표시 초기화 useEffect
  const watchedPrice = watch('price');
  const watchedDiscountAmount = watch('discountAmount');

  useEffect(() => {
    if (typeof watchedPrice === 'number' && watchedPrice > 0) {
      setPriceDisplay(formatNumber(watchedPrice));
    }
  }, [watchedPrice]);

  useEffect(() => {
    if (typeof watchedDiscountAmount === 'number' && watchedDiscountAmount > 0) {
      setDiscountAmountDisplay(formatNumber(watchedDiscountAmount));
    }
  }, [watchedDiscountAmount]);

  // 출고지 목록 로드
  useEffect(() => {
    const loadMarketAddresses = async () => {
      const marketIdValue = await getMarketId();
      if (!marketIdValue) return;
      setLoadingMarketAddresses(true);
      try {
        const [marketAddressesResponse, shippingInfoResponse] = await Promise.all([
          fetch(`/api/products/market-addresses?marketId=${marketIdValue}`),
          fetch(`/api/products/default-shipping-info?marketId=${marketIdValue}`),
        ]);
        const result = await marketAddressesResponse.json();
        if (result.success && result.data) {
          const convertedAddresses: MarketAddress[] = result.data.map((addr: Record<string, unknown>) => ({
            id: String(addr.id),
            display_name: (addr.displayName as string) || (addr.display_name as string) || null,
            displayName: (addr.displayName as string) || (addr.display_name as string) || null,
            address: addr.address as string,
            detailed_address: (addr.detailedAddress as string) || (addr.detailed_address as string) || undefined,
            detailedAddress: (addr.detailedAddress as string) || (addr.detailed_address as string) || undefined,
            is_default: (addr.is_default as boolean) || false,
            isDefault: (addr.is_default as boolean) || false,
          }));
          setMarketAddresses(convertedAddresses);
        }
        const shippingInfoResult = await shippingInfoResponse.json();
        if (shippingInfoResult.success && shippingInfoResult.data && shippingInfoResult.data.length > 0) {
          setDefaultShippingInfo(
            shippingInfoResult.data[0] as unknown as {
              id: string;
              cost?: number;
              return_cost?: number;
              suburb_extra_cost?: number;
              company_id?: string;
              shipping_days?: number;
            }
          );
        }
      } catch (error) {
        console.error('Failed to load market addresses:', error);
      } finally {
        setLoadingMarketAddresses(false);
      }
    };
    loadMarketAddresses();
  }, [getMarketId]);

  const shippingCompanies = shippingCompaniesList;

  // reset()에서 설정된 원본 shippingCompany 값을 보존
  const loadedShippingCompanyRef = useRef<string>('');
  const hasRestoredShippingRef = useRef(false);

  const watchedShippingCompany = watch('shippingCompany');

  useEffect(() => {
    if (watchedShippingCompany && watchedShippingCompany !== '0' && !loadedShippingCompanyRef.current) {
      loadedShippingCompanyRef.current = String(watchedShippingCompany);
    }
  }, [watchedShippingCompany]);

  // 택배사 목록 로드 완료 후: 1회만 복원
  useEffect(() => {
    if (hasRestoredShippingRef.current) return;
    if (loadingShippingCompanies || shippingCompaniesList.length === 0) return;

    const currentVal = getValues('shippingCompany');
    const savedVal = loadedShippingCompanyRef.current;

    if ((!currentVal || currentVal === '0') && savedVal && savedVal !== '0') {
      const isValid = shippingCompaniesList.some((c) => String(c.id) === savedVal);
      if (isValid) {
        hasRestoredShippingRef.current = true;
        setValue('shippingCompany', savedVal, { shouldValidate: false, shouldDirty: false });
        console.log('🔄 [useProductEdit] shippingCompany restored:', savedVal);
      }
    }
  }, [loadingShippingCompanies, shippingCompaniesList]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    methods,
    isLoading,
    isSubmitting,
    isFormSubmitted,
    shippingCompanies,
    marketAddresses,
    loadingMarketAddresses,
    loadingShippingCompanies,
    pairedProduct,
    isVNProduct,
    priceDisplay,
    setPriceDisplay,
    discountAmountDisplay,
    setDiscountAmountDisplay,
    optionKey,
    useDefaultShippingInfo,
    setUseDefaultShippingInfo,
    estimatedDays,
    setEstimatedDays,
    defaultShippingInfo,
    handleVNSync,
    handleSubmitForm,
    handleMainImageUpload,
    handleMainImageDelete,
    handleCoverImagesUpload,
    handleCoverImageDelete,
    handleCoverImageReorder,
    mainImageUploading,
    coverImagesUploading,
    loadError,
    setIsEditorUploading,
    isEditorUploading,
    categories: {
      getMainCategories,
      getMiddleCategories,
      getSubCategories,
      getCategoryBreadcrumbs,
      getCategoryDisplayName,
      categoriesLoading,
    },
    watchedCountry,
    productId,
  };
}
