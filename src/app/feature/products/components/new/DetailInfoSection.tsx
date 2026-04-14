'use client';

import React, { memo, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useFormContext, Controller } from 'react-hook-form';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { LocalProductFormData } from './types';
import { useTranslate } from '@/app/feature/products/hooks/useTranslate';
import { Skeleton } from '@/components/ui/Skeleton';

// ⚠️ 동적 import로 코드 스플리팅 (TiptapEditor는 무거운 라이브러리)
// ✅ 동적 import 수정: named export를 직접 사용
const ProductEditor = dynamic(() => import('@/components/products/ProductEditor').then((mod) => mod.ProductEditor), {
  loading: () => <Skeleton height="400px" className="rounded-lg" />,
  ssr: false,
});

interface DetailInfoSectionProps {
  setIsEditorUploading: (uploading: boolean) => void;
  isVNProduct?: boolean;
  isVNSeller?: boolean; // VN 셀러일 경우 번역 버튼 숨김
}

// ✅ React.memo로 최적화
export const DetailInfoSection = memo<DetailInfoSectionProps>(
  ({ setIsEditorUploading, isVNProduct = false, isVNSeller = false }) => {
    // VN 셀러는 번역 버튼 숨김 (베트남어로 직접 입력)
    // KR 셀러가 VN 상품 등록/수정 시에만 번역 버튼 표시
    const showTranslateButton = isVNProduct && !isVNSeller;
    const {
      register,
      control,
      watch,
      setValue,
      formState: { errors },
    } = useFormContext<LocalProductFormData>();

    const { t } = useSafeTranslation('products');

    const materialValue = watch('material');
    const countryOfOriginValue = watch('countryOfOrigin');
    const manufacturerValue = watch('manufacturer');

    // ✅ 번역 함수 중복 제거: useTranslate 훅 사용 (55줄 → 15줄)
    const { translate, isTranslating } = useTranslate();

    // 번역 함수
    const handleTranslate = async (fieldName: 'material' | 'countryOfOrigin' | 'manufacturer') => {
      const sourceTextMap = {
        material: materialValue || '',
        countryOfOrigin: countryOfOriginValue || '',
        manufacturer: manufacturerValue || '',
      };

      const sourceText = sourceTextMap[fieldName];

      await translate(sourceText, fieldName, {
        onSuccess: (translatedText) => setValue(fieldName, translatedText),
      });
    };

    return (
      <div className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {t('fields.description', { ns: 'products' })}
          </label>
          <Controller
            control={control}
            name="description"
            render={({ field }) => (
              <ProductEditor
                content={field.value}
                onChange={field.onChange}
                placeholder={t('fields.description', { ns: 'products' })}
                onUploadStateChange={setIsEditorUploading}
              />
            )}
          />
          {errors.description && <p className="text-red-500 text-xs mt-1">{String(errors.description.message)}</p>}
          <p className="text-xs text-gray-500 mt-1">{t('fields.description', { ns: 'products' })}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('fields.material', { ns: 'products' })} <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                {...register('material')}
                type="text"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                  }
                }}
                className={`w-full px-4 py-2 ${showTranslateButton ? 'pr-24' : ''} border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                  errors.material ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder={t('fields.material', { ns: 'products' })}
              />
              {showTranslateButton && (
                <button
                  type="button"
                  onClick={() => handleTranslate('material')}
                  disabled={isTranslating('material') || !materialValue || materialValue.trim() === ''}
                  className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md border border-blue-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                  title="한국어를 베트남어로 번역"
                >
                  {isTranslating('material') ? (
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
                      <span>번역 중...</span>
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
                      <span>번역</span>
                    </>
                  )}
                </button>
              )}
            </div>
            {errors.material && <p className="text-red-500 text-xs mt-1">{String(errors.material.message)}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('fields.countryOfOrigin', { ns: 'products' })} <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                {...register('countryOfOrigin')}
                type="text"
                placeholder={t('messages.countryOfOriginPlaceholder')}
                className={`w-full px-4 py-2 ${showTranslateButton ? 'pr-24' : ''} border rounded-lg focus:ring-2 focus:ring-brand-primary focus:border-transparent ${
                  errors.countryOfOrigin ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              {showTranslateButton && (
                <button
                  type="button"
                  onClick={() => handleTranslate('countryOfOrigin')}
                  disabled={
                    isTranslating('countryOfOrigin') || !countryOfOriginValue || countryOfOriginValue.trim() === ''
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md border border-blue-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                  title="한국어를 베트남어로 번역"
                >
                  {isTranslating('countryOfOrigin') ? (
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
                      <span>번역 중...</span>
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
                      <span>번역</span>
                    </>
                  )}
                </button>
              )}
            </div>
            {errors.countryOfOrigin && (
              <p className="text-red-500 text-xs mt-1">{String(errors.countryOfOrigin.message)}</p>
            )}
            <p className="text-xs text-gray-500 mt-1">{t('messages.countryOfOriginDescription')}</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('fields.manufacturer', { ns: 'products' })}{' '}
              <span className="text-xs text-gray-500">({t('fields.optional', { ns: 'products' })})</span>
            </label>
            <div className="relative">
              <input
                {...register('manufacturer')}
                type="text"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                  }
                }}
                className={`w-full px-4 py-2 ${showTranslateButton ? 'pr-24' : ''} border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent`}
                placeholder={t('fields.manufacturer', { ns: 'products' })}
              />
              {showTranslateButton && (
                <button
                  type="button"
                  onClick={() => handleTranslate('manufacturer')}
                  disabled={isTranslating('manufacturer') || !manufacturerValue || manufacturerValue.trim() === ''}
                  className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md border border-blue-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                  title="한국어를 베트남어로 번역"
                >
                  {isTranslating('manufacturer') ? (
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
                      <span>번역 중...</span>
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
                      <span>번역</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }
);

DetailInfoSection.displayName = 'DetailInfoSection';
