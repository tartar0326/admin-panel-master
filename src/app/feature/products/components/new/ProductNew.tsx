'use client';

import React from 'react';
import { createPortal } from 'react-dom';
import { useCategory } from '@/hooks/useCategory';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { getFirstMarketId } from '@/utils/market-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { FormProvider, useForm, useWatch, UseFormGetValues } from 'react-hook-form';
import { ProductFormData } from '@/app/feature/products/types/product.types';
import { DEFAULT_ESTIMATED_DAYS } from '@/app/feature/products/constants';
import { useShippingCompanies } from '@/app/feature/products/hooks/useShippingCompanies';
import { useProductFormState } from '@/app/feature/products/hooks/useProductFormState';
import { usePageLeaveWarning } from '@/app/feature/products/hooks/usePageLeaveWarning';
import { Skeleton } from '@/components/ui/Skeleton';
import { useProductDraft } from '@/app/feature/products/hooks/useProductDraft';
import { useProductImageUpload } from '@/app/feature/products/hooks/useProductImageUpload';
import { useProductSubmit } from '@/app/feature/products/hooks/useProductSubmit';
import { useMarket } from '@/contexts/MarketContext';
import { useSidebar } from '@/contexts/SidebarContext';
import { getSellerGroupFromMarketType, SellerGroup } from '@/constants/seller';
import { BeautyDetailInfoSection } from './beauty/BeautyDetailInfoSection';
import { BEAUTY_META_DEFAULTS } from './beauty/types';
import { BulkUploadModal } from './BulkUploadModal';
import { BulkParsedProduct } from '@/app/feature/products/utils/bulkMapper';
import { useDraftProduct } from '@/app/feature/products/hooks/useDraftProduct';
import { useProductFormAutosave } from '@/app/feature/products/hooks/useProductFormAutosave';
import { useProductTitleUpdater } from '@/app/feature/products/hooks/useProductTitleUpdater';
import type { OptionGroup, OptionCombination } from '@/components/forms/sections/ProductOptionsInput';
import {
  BasicInfoSectionUpdated,
  DisplayStatusSection,
  CategorySection,
  DetailInfoSection,
  ImagesSection,
  LocalProductFormData,
  MarketAddress,
  MarketAddressSection,
  PriceStockSection,
  ShippingSection,
} from '.';
import { KRAutoCloneNotice } from './KRAutoCloneNotice';
import { toast } from '@/utils/toast';

const ProductOptionsInput = dynamic(
  () => import('@/components/forms/sections/ProductOptionsInput').then((mod) => mod.ProductOptionsInput),
  {
    loading: () => <Skeleton height="300px" className="rounded-lg" />,
    ssr: false,
  }
);

// 쿠키에서 셀러 국가 읽기
const getSellerCountryFromCookie = (): 'KR' | 'VN' => {
  if (typeof window === 'undefined') return 'KR';
  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const [name, value] = cookie.trim().split('=');
    if (name === 'SELLER_COUNTRY') {
      return value === 'VN' ? 'VN' : 'KR';
    }
  }
  return 'KR';
};

const ProductNewComponent = () => {
  const { t, ready: translationsReady } = useSafeTranslation(['common', 'categories', 'products']);
  const {
    getMainCategories,
    getMiddleCategories,
    getSubCategories,
    getCategoryBreadcrumbs,
    getCategoryDisplayName,
    loading: categoriesLoading,
    marketAddress,
  } = useCategory();

  const { sellerInfo, selectedMarkets } = useMarket();

  const isBeautySeller = useMemo(() => {
    if (!sellerInfo?.markets?.length) return false;
    const currentMarketId = selectedMarkets[0];
    const currentMarket = sellerInfo.markets.find((m: { id: string; type: string }) => m.id === currentMarketId);
    const marketType = currentMarket?.type ?? sellerInfo.markets[0]?.type;
    return getSellerGroupFromMarketType(marketType) === SellerGroup.BEAUTY;
  }, [sellerInfo, selectedMarkets]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const { setNavigationLocked } = useSidebar();

  const initialCountry = getSellerCountryFromCookie();
  const isVNSeller = initialCountry === 'VN';

  const [sellerCountry, setSellerCountry] = useState<'KR' | 'VN'>(initialCountry);

  useEffect(() => {
    setSellerCountry(getSellerCountryFromCookie());
  }, []);

  const { shippingCompanies, loading: loadingShippingCompanies } = useShippingCompanies(sellerCountry);

  const [marketAddresses, setMarketAddresses] = useState<MarketAddress[]>([]);
  const [loadingMarketAddresses, setLoadingMarketAddresses] = useState(false);

  const baseDefaults: LocalProductFormData = {
    name: '',
    category: '',
    mainCategory: '',
    middleCategory: '',
    subCategory: '',
    brand: '',
    sku: '',
    saleStatus: 'on_sale',
    nationality: isVNSeller ? ['VN'] : ['KR', 'VN'],
    displayChannel: ['app', 'web'],
    country: isVNSeller ? 'VN' : 'KR',
    currency: isVNSeller ? 'VND' : 'KRW',
    isSoldOut: false,

    price: 0,
    discountEnabled: false,
    discountType: 'amount',
    discountRate: 0,
    discountAmount: 0,
    consumerPrice: 0,
    salePrice: 0,
    stockQuantity: 0,
    discountIsPercentage: false,
    discountValue: 0,

    optionType: 'option_product',
    optionGroups: [],
    optionCombinations: [],

    mainImage: null,
    mainImagePreview: '',
    mainImageUrl: '',
    detailImages: [],
    detailImagePreviews: [],
    detailImageUrls: [],

    description: '',
    material: '',
    countryOfOrigin: '',
    manufacturer: '',
    warranty_options: '',

    shippingType: 'free',
    shippingFee: 0,
    shippingCompany: '0',
    marketAddressId: '',
    deliveryPeriod: '',
    remoteAreaFee: 0,

    exchangeReturnPeriod: '',
    returnShippingFee: 0,
    returnPolicy: '',
  };

  const methods = useForm<LocalProductFormData>({
    mode: 'onChange',
    defaultValues: isBeautySeller
      ? ({ ...baseDefaults, meta: { ...BEAUTY_META_DEFAULTS } } as LocalProductFormData & Record<string, unknown>)
      : baseDefaults,
  });

  const { handleSubmit, setValue, getValues, control } = methods;

  const watchedOptionGroups = useWatch({ control, name: 'optionGroups' });
  const watchedOptionCombinations = useWatch({ control, name: 'optionCombinations' });
  const watchedPrice = useWatch({ control, name: 'price' });
  const watchedCountry = useWatch({ control, name: 'country' });

  const memoizedInitValue = useMemo(
    () => ({
      optionGroups: watchedOptionGroups || [],
      optionCombinations: watchedOptionCombinations || [],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(watchedOptionGroups), JSON.stringify(watchedOptionCombinations)]
  );

  const {
    uiState,
    imageUploadState,
    formState: productFormState,
    isSubmittingRef,
    setIsSubmitting,
    setIsEditorUploading,
    setIsFormSubmitted,
    setIsSavingDraft,
    setSubmissionProgress,
    setMainImageUploading,
    setCoverImagesUploading,
    setPriceDisplay,
    setDiscountAmountDisplay,
    setUseDefaultShippingInfo,
    setEstimatedDays,
    setHasDraft,
    setDraftSavedAt,
  } = useProductFormState(DEFAULT_ESTIMATED_DAYS);

  const { isSubmitting, isEditorUploading, isFormSubmitted, isSavingDraft, submissionProgress } = uiState;
  const { mainImageUploading, coverImagesUploading } = imageUploadState;

  useEffect(() => {
    setNavigationLocked(isSubmitting);
  }, [isSubmitting, setNavigationLocked]);
  const { priceDisplay, discountAmountDisplay, useDefaultShippingInfo, estimatedDays, hasDraft, draftSavedAt } =
    productFormState;

  // Use Custom Hooks
  const { handleSaveDraft, loadDraft, checkDraftExists } = useProductDraft({
    getValues,
    setValue,
    setIsSavingDraft,
    setHasDraft,
    setDraftSavedAt,
    setPriceDisplay,
    setDiscountAmountDisplay,
    isFormSubmitted,
    t,
  });

  const objectUrlsRef = useRef<Set<string>>(new Set());

  const {
    handleMainImageUpload,
    handleMainImageDelete,
    handleCoverImagesUpload,
    handleCoverImageDelete,
    handleCoverImageReorder,
  } = useProductImageUpload({
    getValues,
    setValue,
    setMainImageUploading,
    setCoverImagesUploading,
    objectUrlsRef,
    isFormSubmitted,
  });

  const defaultShippingInfoRef = useRef<any>(null);
  const submissionLockRef = useRef<Promise<unknown> | null>(null);

  const { handleSubmitForm, processSingleProductForBulk } = useProductSubmit({
    isSubmittingRef,
    setIsSubmitting,
    setIsFormSubmitted,
    setSubmissionProgress,
    setValue,
    t,
    marketAddress: marketAddress as any,
    useDefaultShippingInfo,
    defaultShippingInfoRef,
    submissionLockRef,
  });

  useEffect(() => {
    checkDraftExists();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const loadMarketAddresses = async () => {
      const marketId = getFirstMarketId();
      if (!marketId) return;

      setLoadingMarketAddresses(true);
      try {
        const [defaultShippingInfoResponse, marketAddressesResponse] = await Promise.all([
          fetch(`/api/products/default-shipping-info?marketId=${marketId}`),
          fetch(`/api/products/market-addresses?marketId=${marketId}`),
        ]);

        const defaultShippingInfoResult = await defaultShippingInfoResponse.json();
        const marketAddressesResult = await marketAddressesResponse.json();

        defaultShippingInfoRef.current = defaultShippingInfoResult.data?.[0];

        if (marketAddressesResult.success && marketAddressesResult.data) {
          const convertedAddresses: MarketAddress[] = marketAddressesResult.data.map((addr: any) => ({
            id: addr.id,
            display_name: addr.displayName || null,
            displayName: addr.displayName || null,
            address: addr.address,
            detailed_address: addr.detailedAddress || undefined,
            detailedAddress: addr.detailedAddress || undefined,
            is_default: addr.is_default || false,
            isDefault: addr.is_default || false,
          }));
          setMarketAddresses(convertedAddresses);
          if (convertedAddresses.length > 0) {
            const defaultAddress = convertedAddresses.find((addr) => addr.is_default);
            const selectedAddressId = defaultAddress ? defaultAddress.id : convertedAddresses[0].id;
            setValue('marketAddressId', String(selectedAddressId));
          }
        }
      } catch (error) {
        console.error('Failed to load market addresses:', error);
      } finally {
        setLoadingMarketAddresses(false);
      }
    };

    loadMarketAddresses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isBeautySeller) {
      methods.reset({
        ...methods.getValues(),
        meta: { ...BEAUTY_META_DEFAULTS },
      } as LocalProductFormData & Record<string, unknown>);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBeautySeller]);

  usePageLeaveWarning(isFormSubmitted, getValues as UseFormGetValues<ProductFormData>, isSubmittingRef, t);
  useDraftProduct(setValue, getValues, t);
  useProductFormAutosave(methods, isSubmittingRef, t);

  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);

  const handleBulkRegister = async (selectedProducts: BulkParsedProduct[]) => {
    const failedItems: Array<{ id: string; error: string }> = [];

    for (let i = 0; i < selectedProducts.length; i++) {
      const item = selectedProducts[i];
      try {
        setSubmissionProgress(`[${i + 1}/${selectedProducts.length}] ${item.data.name || '알 수 없는 상품'} 등록 중...`);
        const result = await processSingleProductForBulk(item.data as LocalProductFormData);
        if (!result.success) {
          console.error('Bulk registration failed for:', item.data.name, result.error);
          failedItems.push({ id: item.id, error: result.error || '등록 실패' });
        }
      } catch (e) {
        console.error('Bulk registration error:', e);
        failedItems.push({ id: item.id, error: e instanceof Error ? e.message : '알 수 없는 오류' });
      }
    }

    setSubmissionProgress('');
    return failedItems;
  };

  useProductTitleUpdater(
    methods.watch('country') as 'KR' | 'VN',
    methods.watch('mainCategory'),
    methods.watch('middleCategory'),
    methods.watch('subCategory'),
    getCategoryDisplayName,
    t
  );

  if (!translationsReady) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="h-8 w-32 bg-gray-200 rounded animate-pulse" />
          <div className="flex gap-3">
            <div className="h-10 w-32 bg-gray-200 rounded animate-pulse" />
            <div className="h-10 w-32 bg-gray-200 rounded animate-pulse" />
          </div>
        </div>
        {[...Array(5)].map((_, i) => (
          <div key={i} className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
            <div className="h-6 w-48 bg-gray-200 rounded animate-pulse" />
            <div className="space-y-3">
              <div className="h-10 w-full bg-gray-200 rounded animate-pulse" />
              <div className="h-10 w-3/4 bg-gray-200 rounded animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <FormProvider {...methods}>
      <div>
        {isSubmitting && mounted ? (createPortal(
          <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backdropFilter: 'blur(5px)' }}>
            <div className="flex flex-col items-center">
              <div className="flex items-center justify-center mb-4">
                <svg className="animate-spin h-8 w-8 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              </div>
              <div className="text-center">
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  {t('messages.submittingProduct', { ns: 'products' }) || '상품을 등록하고 있습니다...'}
                </h3>
              </div>
            </div>
          </div>,
          document.body
        ) as React.ReactNode) : null}
        <div className="px-6 pt-4 pb-2 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">
            {isBeautySeller
              ? t('beautyFields.pageTitle', { ns: 'products' })
              : t('new.pageTitle', { ns: 'products' })}
          </h1>
          <div className="flex items-center gap-3">
            {hasDraft && (
              <button
                type="button"
                onClick={loadDraft}
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-blue-50 text-blue-600 border border-blue-300 rounded-lg hover:bg-blue-100 transition-colors disabled:bg-gray-100 disabled:text-gray-400 disabled:border-gray-300 disabled:cursor-not-allowed font-medium"
                title={draftSavedAt ? `${t('messages.savedAt', { ns: 'products' })}: ${draftSavedAt}` : ''}
              >
                {t('new.loadDraft', { ns: 'products' })}
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={isSavingDraft || isSubmitting}
              className="px-6 py-2.5 bg-white text-[#222222] border border-[#222222] rounded-lg hover:bg-gray-50 transition-colors disabled:bg-gray-100 disabled:text-gray-400 disabled:border-gray-300 disabled:cursor-not-allowed font-medium"
            >
              {isSavingDraft ? t('new.saving', { ns: 'products' }) : t('new.tempSave', { ns: 'products' })}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                if (
                  isSubmittingRef.current ||
                  isSubmitting ||
                  isEditorUploading ||
                  mainImageUploading ||
                  coverImagesUploading
                ) {
                  console.warn('⚠️ [버튼 클릭] 이미 제출 중이거나 업로드 중입니다.');
                  return;
                }
                handleSubmit(
                  handleSubmitForm as (data: LocalProductFormData) => void,
                  (errors) => {
                    const firstError = Object.values(errors)[0];
                    const msg = firstError?.message;
                    toast.error(typeof msg === 'string' && msg ? msg : (t('messages.pleaseCheckRequiredFields', { ns: 'products' }) || '필수 항목을 확인해주세요'));
                  }
                )();
              }}
              disabled={isSubmitting || isEditorUploading || mainImageUploading || coverImagesUploading}
              className="px-6 py-2.5 bg-[#222222] text-white rounded-lg hover:bg-[#333333] transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed font-medium"
            >
              {isSubmitting ? t('new.registering', { ns: 'products' }) : t('new.register', { ns: 'products' })}
            </button>
          </div>
        </div>
        <div className="space-y-4 px-6 pb-6">
          {sellerCountry === 'KR' && <KRAutoCloneNotice />}

          <div className="bg-white rounded-xl shadow-soft border border-gray-200 overflow-hidden">
            <div className="w-full px-6 py-4 flex items-center justify-between transition-colors">
              <div className="flex items-center space-x-3">
                <span className="text-xl">👁️</span>
                <span className="font-semibold text-gray-900">{t('new.displayStatus', { ns: 'products' })}</span>
                <span className="text-red-500 text-sm">*</span>
              </div>
            </div>
            <div className="px-6 py-5 border-t border-gray-200">
              <DisplayStatusSection />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-soft border border-gray-200 overflow-hidden">
            <div className="w-full px-6 py-4 flex items-center justify-between transition-colors">
              <div className="flex items-center space-x-3">
                <span className="text-xl">📝</span>
                <span className="font-semibold text-gray-900">{t('new.basicInfo', { ns: 'products' })}</span>
                <span className="text-red-500 text-sm">*</span>
              </div>
            </div>
            <div className="px-6 py-5 border-t border-gray-200">
              <BasicInfoSectionUpdated isVNProduct={watchedCountry === 'VN'} isVNSeller={sellerCountry === 'VN'} />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-soft border border-gray-200 overflow-hidden">
            <div className="w-full px-6 py-4 flex items-center justify-between transition-colors">
              <div className="flex items-center space-x-3">
                <span className="text-xl">🖼️</span>
                <span className="font-semibold text-gray-900">{t('sections.images', { ns: 'products' })}</span>
                <span className="text-red-500 text-sm">*</span>
              </div>
            </div>
            <div className="px-6 py-5 border-t border-gray-200">
              <ImagesSection
                mainImageUploading={mainImageUploading}
                coverImagesUploading={coverImagesUploading}
                handleMainImageUpload={handleMainImageUpload}
                handleMainImageDelete={handleMainImageDelete}
                handleCoverImagesUpload={handleCoverImagesUpload}
                handleCoverImageDelete={handleCoverImageDelete}
                handleCoverImageReorder={handleCoverImageReorder}
              />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-soft border border-gray-200 overflow-hidden">
            <div className="w-full px-6 py-4 flex items-center justify-between transition-colors">
              <div className="flex items-center space-x-3">
                <span className="text-xl">🗂️</span>
                <span className="font-semibold text-gray-900">{t('sections.category', { ns: 'products' })}</span>
                <span className="text-red-500 text-sm">*</span>
              </div>
            </div>
            <div className="px-6 py-5 border-t border-gray-200">
              <CategorySection
                getMainCategories={getMainCategories}
                getMiddleCategories={getMiddleCategories}
                getSubCategories={getSubCategories}
                getCategoryBreadcrumbs={getCategoryBreadcrumbs}
                getCategoryDisplayName={getCategoryDisplayName}
                categoriesLoading={categoriesLoading}
              />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-soft border border-gray-200 overflow-hidden">
            <div className="w-full px-6 py-4 flex items-center justify-between transition-colors">
              <div className="flex items-center space-x-3">
                <span className="text-xl">💰</span>
                <span className="font-semibold text-gray-900">{t('messages.priceSettings', { ns: 'products' })}</span>
                <span className="text-red-500 text-sm">*</span>
              </div>
            </div>
            <div className="px-6 py-5 border-t border-gray-200">
              <PriceStockSection
                priceDisplay={priceDisplay}
                setPriceDisplay={setPriceDisplay}
                discountAmountDisplay={discountAmountDisplay}
                setDiscountAmountDisplay={setDiscountAmountDisplay}
                isVNProduct={watchedCountry === 'VN'}
              />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-soft border border-gray-200 overflow-hidden">
            <div className="w-full px-6 py-4 flex items-center justify-between transition-colors">
              <div className="flex items-center space-x-3">
                <span className="text-xl">⚙️</span>
                <span className="font-semibold text-gray-900">{t('sections.options', { ns: 'products' })}</span>
                <span className="text-red-500 text-sm">*</span>
              </div>
            </div>
            <div className="px-6 py-5 border-t border-gray-200">
              <ProductOptionsInput
                initValue={memoizedInitValue}
                onOptionCombinationsChange={(optionCombinations: OptionCombination[]) =>
                  setValue('optionCombinations', optionCombinations)
                }
                onOptionGroupsChange={(optionGroups: OptionGroup[]) => setValue('optionGroups', optionGroups)}
                basePrice={watchedPrice || 0}
                isVNProduct={watchedCountry === 'VN'}
                isVNSeller={isVNSeller}
              />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-soft border border-gray-200 overflow-hidden">
            <div className="w-full px-6 py-4 flex items-center justify-between transition-colors">
              <div className="flex items-center space-x-3">
                <span className="text-xl">📋</span>
                <span className="font-semibold text-gray-900">{t('sections.details', { ns: 'products' })}</span>
                <span className="text-red-500 text-sm">*</span>
              </div>
            </div>
            <div className="px-6 py-5 border-t border-gray-200">
              {isBeautySeller ? (
                <BeautyDetailInfoSection setIsEditorUploading={setIsEditorUploading} />
              ) : (
                <DetailInfoSection
                  setIsEditorUploading={setIsEditorUploading}
                  isVNProduct={watchedCountry === 'VN'}
                  isVNSeller={sellerCountry === 'VN'}
                />
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-soft border border-gray-200 overflow-hidden">
            <div className="w-full px-6 py-4 flex items-center justify-between transition-colors">
              <div className="flex items-center space-x-3">
                <span className="text-xl">📍</span>
                <span className="font-semibold text-gray-900">
                  {t('messages.marketAddressInfo', { ns: 'products' })}
                </span>
                <span className="text-red-500 text-sm">*</span>
              </div>
            </div>
            <div className="px-6 py-5 border-t border-gray-200">
              <MarketAddressSection marketAddresses={marketAddresses} loadingMarketAddresses={loadingMarketAddresses} />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-soft border border-gray-200 overflow-hidden">
            <div className="w-full px-6 py-4 flex items-center justify-between transition-colors">
              <div className="flex items-center space-x-3">
                <span className="text-xl">🚚</span>
                <span className="font-semibold text-gray-900">{t('sections.shipping', { ns: 'products' })}</span>
                <span className="text-red-500 text-sm">*</span>
              </div>
            </div>
            <div className="px-6 py-5 border-t border-gray-200">
              <ShippingSection
                shippingCompanies={shippingCompanies}
                loadingShippingCompanies={loadingShippingCompanies}
                useDefaultShippingInfo={useDefaultShippingInfo}
                setUseDefaultShippingInfo={setUseDefaultShippingInfo}
                estimatedDays={estimatedDays}
                setEstimatedDays={setEstimatedDays}
                defaultShippingInfo={defaultShippingInfoRef.current ?? undefined}
                isVNProduct={watchedCountry === 'VN'}
              />
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 shadow-lg z-10">
          <div className="flex justify-start gap-3">
            {hasDraft && (
              <button
                type="button"
                onClick={loadDraft}
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-blue-50 text-blue-600 border border-blue-300 rounded-lg hover:bg-blue-100 transition-colors disabled:bg-gray-100 disabled:text-gray-400 disabled:border-gray-300 disabled:cursor-not-allowed font-medium"
                title={draftSavedAt ? `${t('messages.savedAt', { ns: 'products' })}: ${draftSavedAt}` : ''}
              >
                {t('new.loadDraft', { ns: 'products' })}
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={isSavingDraft || isSubmitting}
              className="px-6 py-2.5 bg-white text-[#222222] border border-[#222222] rounded-lg hover:bg-gray-50 transition-colors disabled:bg-gray-100 disabled:text-gray-400 disabled:border-gray-300 disabled:cursor-not-allowed font-medium"
            >
              {isSavingDraft ? t('new.saving', { ns: 'products' }) : t('new.tempSave', { ns: 'products' })}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                if (
                  isSubmittingRef.current ||
                  isSubmitting ||
                  isEditorUploading ||
                  mainImageUploading ||
                  coverImagesUploading
                ) {
                  console.warn('⚠️ [버튼 클릭] 이미 제출 중이거나 업로드 중입니다.');
                  return;
                }
                handleSubmit(
                  handleSubmitForm as (data: LocalProductFormData) => void,
                  (errors) => {
                    const firstError = Object.values(errors)[0];
                    const msg = firstError?.message;
                    toast.error(typeof msg === 'string' && msg ? msg : (t('messages.pleaseCheckRequiredFields', { ns: 'products' }) || '필수 항목을 확인해주세요'));
                  }
                )();
              }}
              disabled={isSubmitting || isEditorUploading || mainImageUploading || coverImagesUploading}
              className="px-6 py-2.5 bg-[#222222] text-white rounded-lg hover:bg-[#333333] transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed font-medium"
            >
              {isSubmitting ? t('new.registering', { ns: 'products' }) : t('new.register', { ns: 'products' })}
            </button>
          </div>
        </div>
      </div>
      
      <BulkUploadModal 
        isOpen={isBulkModalOpen} 
        onClose={() => setIsBulkModalOpen(false)} 
        onRegisterSelected={handleBulkRegister} 
        isVNSeller={sellerCountry === 'VN'} 
        progressText={submissionProgress}
      />
      
    </FormProvider>
  );
};

export const ProductNew = React.memo(ProductNewComponent);
