'use client';

import React, { memo } from 'react';
import { useFormContext } from 'react-hook-form';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { MainImageUpload } from '@/components/ui/MainImageUpload';
import { CoverImagesUpload } from '@/components/ui/CoverImagesUpload';
import { LocalProductFormData } from './types';

interface ImagesSectionProps {
  handleMainImageUpload: (file: File) => Promise<void>;
  handleMainImageDelete: () => Promise<void>;
  handleCoverImagesUpload: (files: File[]) => Promise<void>;
  handleCoverImageDelete: (index: number) => Promise<void>;
  handleCoverImageReorder?: (newOrder: string[]) => void;
  mainImageUploading: boolean;
  coverImagesUploading: boolean;
}

// ✅ React.memo로 최적화 - props가 변경되지 않으면 리렌더링 방지
export const ImagesSection = memo<ImagesSectionProps>(
  ({
    handleMainImageUpload,
    handleMainImageDelete,
    handleCoverImagesUpload,
    handleCoverImageDelete,
    handleCoverImageReorder,
    mainImageUploading,
    coverImagesUploading,
  }) => {
    const {
      watch,
      register,
      setValue,
      formState: { errors },
    } = useFormContext<LocalProductFormData>();

    const { t } = useSafeTranslation('products');

    return (
      <div className="space-y-8">
        {/* 대표 이미지 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-3">
            {t('messages.mainImage')} <span className="text-red-500">*</span>
          </label>
          <MainImageUpload
            value={watch('mainImageUrl') || ''}
            onChange={handleMainImageUpload}
            onDelete={handleMainImageDelete}
            uploading={mainImageUploading}
            error={errors.mainImageUrl?.message?.toString()}
          />
          <input
            type="hidden"
            {...register('mainImageUrl', {
              validate: () => (watch('mainImageUrl') ? true : t('messages.mainImageRequired')),
            })}
            readOnly
          />
        </div>

        {/* 커버 이미지 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-3">
            {t('messages.coverImage')} <span className="text-red-500">*</span>
          </label>
          <CoverImagesUpload
            value={watch('detailImageUrls') || []}
            onChange={handleCoverImagesUpload}
            onDelete={handleCoverImageDelete}
            onReorder={handleCoverImageReorder || ((newOrder: string[]) => setValue('detailImageUrls', newOrder))}
            uploading={coverImagesUploading}
            error={errors.detailImageUrls?.message?.toString()}
          />
          <input
            type="hidden"
            {...register('detailImageUrls', {
              validate: (value) => (value && value.length > 0 ? true : t('messages.coverImageMinRequired')),
            })}
            readOnly
          />
        </div>
      </div>
    );
  }
);

ImagesSection.displayName = 'ImagesSection';
