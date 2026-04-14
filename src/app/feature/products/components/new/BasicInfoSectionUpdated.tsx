/**
 * 기본 정보 섹션 (재구성)
 * 상품명, 상품번호(자동생성), SKU
 */

'use client';

import React, { memo, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { toast } from '@/utils/toast';
import { LocalProductFormData } from './types';
import { useTranslate } from '@/app/feature/products/hooks/useTranslate';

interface BasicInfoSectionUpdatedProps {
  isVNProduct?: boolean;
  isVNSeller?: boolean; // VN 셀러일 경우 다른 UI 표시
}

export const BasicInfoSectionUpdated = memo<BasicInfoSectionUpdatedProps>(
  ({ isVNProduct = false, isVNSeller = false }) => {
    const {
      register,
      watch,
      setValue,
      formState: { errors },
    } = useFormContext<LocalProductFormData>();

    const { t } = useSafeTranslation('products');

    // 동기화 모드: 한국 셀러가 VN 상품을 수정할 때만 적용 (VN 셀러는 직접 설정 가능)
    const isSyncMode = isVNProduct && !isVNSeller;

    // 상품번호 (수정 모드에서만 존재)
    const productCode = watch('productCode');
    const skuValue = watch('sku');
    const nameKRValue = watch('nameKR');
    const mainCategoryValue = watch('mainCategory');

    // ✅ 번역 함수 중복 제거: useTranslate 훅 사용
    const { translate, isTranslating } = useTranslate();
    const [isTranslatingName, setIsTranslatingName] = useState(false);

    // 한국어를 베트남어로 번역하는 함수 (상품명만 - Vertex AI 사용)
    const handleTranslate = async () => {
      if (!nameKRValue || nameKRValue.trim() === '') {
        toast.error(t('messages.enterKoreanNameFirst'));
        return;
      }

      setIsTranslatingName(true);
      try {
        const response = await fetch('/api/i18n/title-ko-to-vi', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            text: nameKRValue,
            source: 'ko',
            target: 'vi',
            category: mainCategoryValue,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || t('messages.translationError'));
        }

        if (data.translated) {
          setValue('nameVN', data.translated);
          console.log('✅ Product name translation completed (Vertex AI):', data.translated);
        } else {
          throw new Error(t('messages.translationNoResult'));
        }
      } catch (error) {
        console.error('❌ Product name translation failed:', error);
        const errorMessage = error instanceof Error ? error.message : t('messages.translationError');
        toast.error(t('messages.translationFailedRetry', { message: errorMessage }));
      } finally {
        setIsTranslatingName(false);
      }
    };

    return (
      <div className="space-y-6">
        {/* 상품명 */}
        {isVNSeller ? (
          // VN 셀러: 상품명 하나만 입력 (번역 버튼 없음)
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('fields.productName')} <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              {...register('name', {
                required: t('messages.enterProductName') || '상품명을 입력해주세요',
                validate: (value) => (value?.trim() ? true : (t('messages.enterProductName') || '상품명을 입력해주세요')),
              })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                }
              }}
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                errors.name ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder={t('messages.enterProductNamePlaceholder')}
            />
            {errors.name && <p className="text-red-500 text-xs mt-1">{String(errors.name.message) || '상품명을 입력해주세요'}</p>}
          </div>
        ) : isVNProduct ? (
          // KR 셀러가 VN 상품 등록/수정: 한국어와 베트남어 상품명 모두 입력
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('messages.productNameKorean')} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('nameKR', {
                  required: t('messages.enterKoreanName') || '한국어 상품명을 입력해주세요',
                  validate: (value) => (value?.trim() ? true : (t('messages.enterKoreanName') || '한국어 상품명을 입력해주세요')),
                })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                  }
                }}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                  errors.nameKR ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder={t('messages.enterKoreanNamePlaceholder')}
              />
              {errors.nameKR && <p className="text-red-500 text-xs mt-1">{String(errors.nameKR.message) || '한국어 상품명을 입력해주세요'}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('messages.productNameVietnamese')} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  {...register('nameVN', {
                    required: t('messages.enterVietnameseName') || '베트남어 상품명을 입력해주세요',
                    validate: (value) => (value?.trim() ? true : (t('messages.enterVietnameseName') || '베트남어 상품명을 입력해주세요')),
                  })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                    }
                  }}
                  className={`w-full px-4 py-2 pr-24 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    errors.nameVN ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder={t('messages.enterVietnameseNamePlaceholder')}
                />
                <button
                  type="button"
                  onClick={handleTranslate}
                  disabled={isTranslatingName || !nameKRValue || nameKRValue.trim() === ''}
                  className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md border border-blue-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                  title={t('messages.translateProductNameKoToVi')}
                >
                  {isTranslatingName ? (
                    <>
                      <svg
                        className="animate-spin h-3 w-3"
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
                      <span>{t('messages.translating')}</span>
                    </>
                  ) : (
                    <>
                      <svg
                        className="h-3 w-3"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129"
                        />
                      </svg>
                      <span>{t('messages.translate')}</span>
                    </>
                  )}
                </button>
              </div>
              {errors.nameVN && <p className="text-red-500 text-xs mt-1">{String(errors.nameVN.message) || '베트남어 상품명을 입력해주세요'}</p>}
            </div>
          </div>
        ) : (
          // 한국 상품일 때: 기본 상품명 입력
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('fields.productName')} <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              {...register('name', {
                required: t('messages.enterProductName') || '상품명을 입력해주세요',
                validate: (value) => (value?.trim() ? true : (t('messages.enterProductName') || '상품명을 입력해주세요')),
              })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                }
              }}
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                errors.name ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder={t('messages.enterProductNamePlaceholder')}
            />
            {errors.name && <p className="text-red-500 text-xs mt-1">{String(errors.name.message) || '상품명을 입력해주세요'}</p>}
          </div>
        )}

        <div className="grid grid-cols-2 gap-6">
          {/* 상품번호 (자동 생성) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('messages.productCodeLabel')}{' '}
              <span className="text-xs text-gray-500">({t('messages.autoGenerated')})</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={productCode || t('messages.autoGeneratedOnSave')}
                disabled
                className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-500 cursor-not-allowed"
              />
              <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                <svg
                  className="h-5 w-5 text-gray-400"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path>
                </svg>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {productCode ? t('messages.productCodeAutoGenInfo') : t('messages.productCodeAutoGenDesc')}
            </p>
          </div>

          {/* 판매자상품코드 (SKU) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('messages.skuLabel')} <span className="text-xs text-gray-500">({t('fields.optional')})</span>
              {isSyncMode && <span className="ml-2 text-xs text-orange-600">{t('options.syncWithKR')}</span>}
            </label>
            <input
              type="text"
              {...register('sku')}
              value={skuValue || ''}
              disabled={isSyncMode}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                }
              }}
              className={`w-full px-4 py-2 border rounded-lg ${
                isSyncMode
                  ? 'border-gray-300 bg-gray-50 text-gray-500 cursor-not-allowed'
                  : 'border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent'
              }`}
              placeholder={t('messages.skuPlaceholder')}
            />
            <p className="text-xs text-gray-500 mt-1">
              {isSyncMode ? t('messages.skuSyncWithKR') : t('messages.skuDescription')}
            </p>
          </div>
        </div>
      </div>
    );
  }
) as React.FC<BasicInfoSectionUpdatedProps>;

BasicInfoSectionUpdated.displayName = 'BasicInfoSectionUpdated';

export default BasicInfoSectionUpdated;
