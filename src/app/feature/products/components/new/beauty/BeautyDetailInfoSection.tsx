'use client';

import React, { memo } from 'react';
import dynamic from 'next/dynamic';
import { useFormContext, Controller } from 'react-hook-form';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { Skeleton } from '@/components/ui/Skeleton';
import { BeautyProductFormData } from './types';

const ProductEditor = dynamic(() => import('@/components/products/ProductEditor').then((mod) => mod.ProductEditor), {
  loading: () => <Skeleton height="400px" className="rounded-lg" />,
  ssr: false,
});

interface BeautyDetailInfoSectionProps {
  setIsEditorUploading: (uploading: boolean) => void;
}

/**
 * 뷰티 필수 표시사항 필드 정의
 * - meta.* : DB meta 칼럼 하위 필드
 * - material(=matter) : 전성분 (별도 처리)
 */
const BEAUTY_REQUIRED_FIELDS = [
  { name: 'meta.manufacturer' as const, labelKey: 'beautyFields.manufacturer', isTextarea: false },
  { name: 'meta.weight' as const, labelKey: 'beautyFields.weight', isTextarea: false },
  { name: 'meta.best_before' as const, labelKey: 'beautyFields.bestBefore', isTextarea: false },
  { name: 'meta.manufacturing_number' as const, labelKey: 'beautyFields.manufacturingNumber', isTextarea: false },
  { name: 'material' as const, labelKey: 'beautyFields.fullIngredients', isTextarea: true },
  { name: 'meta.warning_content' as const, labelKey: 'beautyFields.warningContent', isTextarea: true },
] as const;

export const BeautyDetailInfoSection = memo<BeautyDetailInfoSectionProps>(({ setIsEditorUploading }) => {
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<BeautyProductFormData>();

  const { t } = useSafeTranslation('products');

  return (
    <div className="space-y-6">
      {/* 상세 설명 에디터 */}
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
      </div>

      {/* 원산지, 제조사 (패션 공통 필드 중 소재 제외) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {t('fields.countryOfOrigin', { ns: 'products' })}
          </label>
          <input
            {...register('countryOfOrigin')}
            type="text"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            placeholder={t('messages.countryOfOriginPlaceholder')}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {t('fields.manufacturer', { ns: 'products' })}{' '}
            <span className="text-xs text-gray-500">({t('fields.optional', { ns: 'products' })})</span>
          </label>
          <input
            {...register('manufacturer')}
            type="text"
            onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder={t('fields.manufacturer', { ns: 'products' })}
          />
        </div>
      </div>

      {/* 뷰티 필수 표시사항 */}
      <div className="border-t border-gray-200 pt-6 mt-2">
        <div className="flex items-center gap-2 mb-5">
          <span className="text-lg">🧴</span>
          <h4 className="text-base font-bold text-gray-900">{t('beautyFields.sectionTitle', { ns: 'products' })}</h4>
          <span className="text-red-500 text-sm font-medium">*</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {BEAUTY_REQUIRED_FIELDS.map((field) => (
            <div key={field.name} className={field.isTextarea ? 'md:col-span-2' : ''}>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t(field.labelKey, { ns: 'products' })}
                <span className="text-red-500 ml-1">*</span>
              </label>
              {field.isTextarea ? (
                <textarea
                  {...register(field.name)}
                  rows={4}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical"
                  placeholder={t(`${field.labelKey}Placeholder`, { ns: 'products' })}
                />
              ) : (
                <input
                  {...register(field.name)}
                  type="text"
                  onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder={t(`${field.labelKey}Placeholder`, { ns: 'products' })}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

BeautyDetailInfoSection.displayName = 'BeautyDetailInfoSection';
