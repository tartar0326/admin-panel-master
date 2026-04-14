'use client';

import React, { useMemo, useCallback } from 'react';
import { useFormContext } from 'react-hook-form';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { CategorySelectorBox } from '@/components/products/CategorySelectorBox';
import { CategoryOption } from '@/types/categories.types';
import { LocalProductFormData } from './types';

interface CategorySectionProps {
  getMainCategories: () => CategoryOption[];
  getMiddleCategories: (mainTag: string) => CategoryOption[];
  getSubCategories: (middleTag: string) => CategoryOption[];
  getCategoryBreadcrumbs: (subTag: string) => string[];
  getCategoryDisplayName: (tag: string) => string;
  categoriesLoading: boolean;
}

export const CategorySection: React.FC<CategorySectionProps> = ({
  getMainCategories,
  getMiddleCategories,
  getSubCategories,
  getCategoryBreadcrumbs,
  getCategoryDisplayName,
  categoriesLoading,
}) => {
  const {
    formState: { errors },
    watch,
    setValue,
  } = useFormContext<LocalProductFormData>();

  const { t } = useSafeTranslation('products');

  const selectedMainCategory = watch('mainCategory');
  const selectedMiddleCategory = watch('middleCategory');
  const selectedSubCategory = watch('subCategory');

  // ✅ 선택 가능한 카테고리 목록 (useMemo로 최적화)
  const mainCategories = useMemo(() => getMainCategories(), [getMainCategories]);

  const middleCategories = useMemo(
    () => (selectedMainCategory ? getMiddleCategories(selectedMainCategory) : []),
    [selectedMainCategory, getMiddleCategories]
  );

  const subCategories = useMemo(
    () => (selectedMiddleCategory ? getSubCategories(selectedMiddleCategory) : []),
    [selectedMiddleCategory, getSubCategories]
  );

  // ✅ 선택 완료 시 경로 표시 (useMemo로 최적화)
  const categoryPath = useMemo(() => {
    if (!selectedSubCategory) return null;
    const breadcrumbs = getCategoryBreadcrumbs(selectedSubCategory);
    return breadcrumbs.join(' > ');
  }, [selectedSubCategory, getCategoryBreadcrumbs]);

  // ✅ 대분류 선택 핸들러 (useCallback으로 최적화)
  const handleMainSelect = useCallback(
    (tag: string) => {
      setValue('mainCategory', tag);
      setValue('middleCategory', '');
      setValue('subCategory', '');
      setValue('category', '');
    },
    [setValue]
  );

  // ✅ 중분류 선택 핸들러 (useCallback으로 최적화)
  const handleMiddleSelect = useCallback(
    (tag: string) => {
      setValue('middleCategory', tag);
      setValue('subCategory', '');
      const subs = getSubCategories(tag);
      if (subs.length === 0) {
        setValue('category', tag);
      } else {
        setValue('category', '');
      }
    },
    [setValue, getSubCategories]
  );

  // ✅ 소분류 선택 핸들러 (useCallback으로 최적화)
  const handleSubSelect = useCallback(
    (tag: string) => {
      setValue('subCategory', tag);
      setValue('category', tag);
    },
    [setValue]
  );

  return (
    <div className="space-y-4">
      <CategorySelectorBox
        mainCategories={mainCategories}
        middleCategories={middleCategories}
        subCategories={subCategories}
        selectedMainTag={selectedMainCategory}
        selectedMiddleTag={selectedMiddleCategory}
        selectedSubTag={selectedSubCategory}
        onMainSelect={handleMainSelect}
        onMiddleSelect={handleMiddleSelect}
        onSubSelect={handleSubSelect}
        loading={categoriesLoading}
        getCategoryDisplayName={getCategoryDisplayName}
      />

      {/* 선택된 카테고리 경로 요약 표시 */}
      {categoryPath && (
        <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-sm text-gray-700">
            <span className="font-medium">{t('messages.selectedCategory')}</span>{' '}
            <span className="text-blue-600">{categoryPath}</span>
          </p>
        </div>
      )}

      {/* 에러 메시지 표시 */}
      {(errors.mainCategory || errors.middleCategory || errors.subCategory) && (
        <div className="text-red-500 text-xs mt-2">
          {errors.mainCategory && <p>{String(errors.mainCategory.message)}</p>}
          {errors.middleCategory && <p>{String(errors.middleCategory.message)}</p>}
          {errors.subCategory && <p>{String(errors.subCategory.message)}</p>}
        </div>
      )}
    </div>
  );
};
