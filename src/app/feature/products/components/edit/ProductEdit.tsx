'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/Skeleton';
import { FormProvider } from 'react-hook-form';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';

// Import the new separated components
import { BasicInfoSectionUpdated, DisplayStatusSection } from '@/app/feature/products/components/new';
import { CategorySection } from './CategorySection';
import { PriceStockSection } from './PriceStockSection';
import { ImagesSection } from './ImagesSection';
import { DetailInfoSection } from './DetailInfoSection';
import { MarketAddressSection } from './MarketAddressSection';
import { ShippingSection } from './ShippingSection';
import { ProductMarketTabs } from './ProductMarketTabs';
import { VNSyncBanner } from './VNSyncBanner';
import type { OptionGroup, OptionCombination } from './OptionsSection';
import { useProductEdit } from '@/app/feature/products/hooks/useProductEdit';
import { useSidebar } from '@/contexts/SidebarContext';

// ⚠️ ProductOptionsInput은 동적 import로 처리 (무거운 컴포넌트)
const ProductOptionsInput = dynamic(
  () => import('@/components/forms/sections/ProductOptionsInput').then((mod) => mod.ProductOptionsInput),
  {
    loading: () => <Skeleton height="300px" className="rounded-lg" />,
    ssr: false,
  }
);

const ProductEditComponent = () => {
  const { t } = useSafeTranslation(['common', 'categories', 'products']);

  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const { setNavigationLocked } = useSidebar();

  const {
    methods,
    isLoading,
    isSubmitting,
    isFormSubmitted, // Used for page leave warning inside hook? No, hook uses it internally? Wait, page leave warning was in component.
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
    categories,
    watchedCountry,
    productId,
  } = useProductEdit();

  useEffect(() => {
    setNavigationLocked(isSubmitting);
  }, [isSubmitting, setNavigationLocked]);

  const { handleSubmit, getValues, setValue } = methods;

  // 로딩 중일 때 표시 - 스켈레톤 UI
  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        {/* 헤더 스켈레톤 */}
        <div className="flex items-center justify-between">
          <div className="h-8 w-32 bg-gray-200 rounded animate-pulse" />
          <div className="flex gap-3">
            <div className="h-10 w-24 bg-gray-200 rounded animate-pulse" />
            <div className="h-10 w-32 bg-gray-200 rounded animate-pulse" />
          </div>
        </div>
        {/* 폼 섹션 스켈레톤 */}
        {[...Array(6)].map((_, i) => (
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

  // 로드 에러가 있을 때 표시
  if (loadError) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-red-600 text-lg mb-4">{loadError}</p>
          <button
            onClick={() => window.history.back()}
            className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-secondary transition-colors"
          >
            {t('messages.goBack', { ns: 'products' })}
          </button>
        </div>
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
                  {t('messages.submittingProductEdit', { ns: 'products' }) || '상품을 수정하고 있습니다...'}
                </h3>
              </div>
            </div>
          </div>,
          document.body
        ) as React.ReactNode) : null}
        {/* KR/VN 탭 네비게이션 */}
        {pairedProduct && (pairedProduct.krProductId || pairedProduct.vnProductId) && (
          <ProductMarketTabs
            currentMarket={pairedProduct.currentCountry}
            currentProductId={productId}
            krProductId={pairedProduct.krProductId}
            vnProductId={pairedProduct.vnProductId}
            hasPair={pairedProduct.hasPair}
          />
        )}

        {/* 상품 수정 헤더 */}
        <div className="px-6 pt-4 pb-2 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">상품 수정</h1>

          {/* 상품 수정 버튼 */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => window.history.back()}
              disabled={isSubmitting || isEditorUploading || mainImageUploading || coverImagesUploading}
              className="px-6 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              취소
            </button>
            <button
              type="button"
              onClick={() => {
                console.log('🔘 [ProductEdit] Submit button clicked');
                handleSubmit(handleSubmitForm)();
              }}
              disabled={isSubmitting || isEditorUploading || mainImageUploading || coverImagesUploading}
              className="px-6 py-2.5 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              style={{
                backgroundColor:
                  isSubmitting || isEditorUploading || mainImageUploading || coverImagesUploading
                    ? '#9CA3AF'
                    : '#222222',
              }}
            >
              {isSubmitting ? (
                <>
                  <svg
                    className="animate-spin h-4 w-4"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  <span>수정 중...</span>
                </>
              ) : (
                <span>상품 수정 완료</span>
              )}
            </button>
          </div>
        </div>

        {/* 상품 수정 폼 */}
        <div className="space-y-4 px-6 pb-6">
          {/* VN 동기화 배너 (VN 상품일 때만 표시) */}
          {pairedProduct && pairedProduct.currentCountry === 'VN' && pairedProduct.krProductId && (
            <VNSyncBanner vnProductId={productId} onSync={handleVNSync} />
          )}

          {/* 섹션 1: 표시 여부 */}
          <div className="bg-white rounded-xl shadow-soft border border-gray-200 overflow-hidden">
            <div className="w-full px-6 py-4 flex items-center justify-between transition-colors">
              <div className="flex items-center space-x-3">
                <span className="text-xl">👁️</span>
                <span className="font-semibold text-gray-900">표시 여부</span>
                <span className="text-red-500 text-sm">*</span>
              </div>
            </div>
            <div className="px-6 py-5 border-t border-gray-200">
              <DisplayStatusSection />
            </div>
          </div>

          {/* 섹션 2: 기본 정보 */}
          <div className="bg-white rounded-xl shadow-soft border border-gray-200 overflow-hidden">
            <div className="w-full px-6 py-4 flex items-center justify-between transition-colors">
              <div className="flex items-center space-x-3">
                <span className="text-xl">📝</span>
                <span className="font-semibold text-gray-900">{t('sections.basicInfo', { ns: 'products' })}</span>
                <span className="text-red-500 text-sm">*</span>
              </div>
            </div>
            <div className="px-6 py-5 border-t border-gray-200">
              <BasicInfoSectionUpdated isVNProduct={isVNProduct} />
            </div>
          </div>

          {/* 섹션 3: 카테고리 */}
          <div className="bg-white rounded-xl shadow-soft border border-gray-200 overflow-hidden">
            <div className="w-full px-6 py-4 flex items-center justify-between transition-colors">
              <div className="flex items-center space-x-3">
                <span className="text-xl">🗂️</span>
                <span className="font-semibold text-gray-900">{t('messages.category', { ns: 'products' })}</span>
                <span className="text-red-500 text-sm">*</span>
              </div>
            </div>
            <div className="px-6 py-5 border-t border-gray-200">
              <CategorySection
                getMainCategories={categories.getMainCategories}
                getMiddleCategories={categories.getMiddleCategories}
                getSubCategories={categories.getSubCategories}
                getCategoryBreadcrumbs={categories.getCategoryBreadcrumbs}
                getCategoryDisplayName={categories.getCategoryDisplayName}
                categoriesLoading={categories.categoriesLoading}
              />
            </div>
          </div>

          {/* 섹션 4: 가격 설정 */}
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
                isVNProduct={watchedCountry === 'VN'} // ✅ VN 상품 여부 전달
              />
            </div>
          </div>

          {/* 섹션 5: 상품 옵션 */}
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
                key={optionKey}
                initValue={{
                  optionGroups: getValues('optionGroups'),
                  optionCombinations: getValues('optionCombinations'),
                }}
                onOptionGroupsChange={(groups: OptionGroup[]) => setValue('optionGroups', groups)}
                onOptionCombinationsChange={(combinations: OptionCombination[]) => setValue('optionCombinations', combinations)}
                basePrice={getValues('price') || 0}
                isVNProduct={isVNProduct}
              />
            </div>
          </div>

          {/* 섹션 6: 상품 이미지 */}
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
                handleMainImageUpload={handleMainImageUpload}
                handleMainImageDelete={handleMainImageDelete}
                handleCoverImagesUpload={handleCoverImagesUpload}
                handleCoverImageDelete={handleCoverImageDelete}
                handleCoverImageReorder={handleCoverImageReorder}
                mainImageUploading={mainImageUploading}
                coverImagesUploading={coverImagesUploading}
              />
            </div>
          </div>

          {/* 섹션 7: 상품 상세 정보 */}
          <div className="bg-white rounded-xl shadow-soft border border-gray-200 overflow-hidden">
            <div className="w-full px-6 py-4 flex items-center justify-between transition-colors">
              <div className="flex items-center space-x-3">
                <span className="text-xl">📋</span>
                <span className="font-semibold text-gray-900">{t('sections.details', { ns: 'products' })}</span>
                <span className="text-red-500 text-sm">*</span>
              </div>
            </div>
            <div className="px-6 py-5 border-t border-gray-200">
              <DetailInfoSection setIsEditorUploading={setIsEditorUploading} isVNProduct={isVNProduct} />
            </div>
          </div>

          {/* 섹션 8: 출고지 정보 */}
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
              <MarketAddressSection
                marketAddresses={marketAddresses}
                loadingMarketAddresses={loadingMarketAddresses}
                isVNProduct={isVNProduct}
              />
            </div>
          </div>

          {/* 섹션 9: 배송 정보 */}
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
                useDefaultShippingInfo={useDefaultShippingInfo}
                setUseDefaultShippingInfo={setUseDefaultShippingInfo}
                estimatedDays={estimatedDays}
                setEstimatedDays={setEstimatedDays}
                shippingCompanies={shippingCompanies}
                loadingShippingCompanies={loadingShippingCompanies}
                defaultShippingInfo={defaultShippingInfo}
                isVNProduct={isVNProduct}
              />
            </div>
          </div>
        </div>

        {/* 하단 고정 바 */}
        <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 shadow-lg z-10">
          <div className="flex justify-start gap-3">
            <button
              type="button"
              onClick={() => window.history.back()}
              disabled={isSubmitting || isEditorUploading || mainImageUploading || coverImagesUploading}
              className="px-6 py-2.5 bg-white text-[#222222] border border-[#222222] rounded-lg hover:bg-gray-50 transition-colors disabled:bg-gray-100 disabled:text-gray-400 disabled:border-gray-300 disabled:cursor-not-allowed font-medium"
            >
              취소
            </button>
            <button
              type="button"
              onClick={() => {
                console.log('🔘 [ProductEdit] Submit button clicked');
                handleSubmit(handleSubmitForm)();
              }}
              disabled={isSubmitting || isEditorUploading || mainImageUploading || coverImagesUploading}
              className="px-6 py-2.5 bg-[#222222] text-white rounded-lg hover:bg-[#333333] transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed font-medium"
            >
              {isSubmitting ? '수정 중...' : '상품 수정 완료'}
            </button>
          </div>
        </div>
      </div>
    </FormProvider>
  );
};

// ⚠️ React.memo로 불필요한 리렌더링 방지
export const ProductEdit = React.memo(ProductEditComponent);
