'use client';

import React from 'react';
import { useFormContext } from 'react-hook-form';
import { CategoryOption } from '@/types/categories.types';
import { LocalProductFormData } from './types';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';

interface CategorySectionProps {
  getMainCategories: () => CategoryOption[];
  getMiddleCategories: (mainCategory: string) => CategoryOption[];
  getSubCategories: (middleCategory: string) => CategoryOption[];
  getCategoryBreadcrumbs: (subCategory: string) => string[];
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
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<LocalProductFormData>();

  const { t } = useSafeTranslation(['products']);

  const selectedMainCategory = watch('mainCategory');
  const selectedMiddleCategory = watch('middleCategory');
  const selectedSubCategory = watch('subCategory');

  // 선택 가능한 카테고리 목록
  const mainCategories = getMainCategories();
  const middleCategories = selectedMainCategory ? getMiddleCategories(selectedMainCategory) : [];
  const subCategories = selectedMiddleCategory ? getSubCategories(selectedMiddleCategory) : [];

  // 선택 완료 시 경로 표시
  const getCategoryPath = () => {
    if (!selectedSubCategory) return null;
    const breadcrumbs = getCategoryBreadcrumbs(selectedSubCategory);
    return breadcrumbs.join(' > ');
  };

  // 대분류 선택 핸들러
  const handleMainSelect = (tag: string) => {
    setValue('mainCategory', tag);
    setValue('middleCategory', '');
    setValue('subCategory', '');
    setValue('category', '');
  };

  // 중분류 선택 핸들러
  const handleMiddleSelect = (tag: string) => {
    setValue('middleCategory', tag);
    setValue('subCategory', '');
    setValue('category', '');
  };

  // 소분류 선택 핸들러
  const handleSubSelect = (tag: string) => {
    setValue('subCategory', tag);
    setValue('category', tag);
  };

  return (
    <div className="space-y-4">
      {/* 수정 모드: 카테고리 읽기 전용 */}
      <div className="p-4 bg-gray-50 border border-gray-300 rounded-lg">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <p className="text-sm text-gray-500 mb-1">선택된 카테고리 (변경 불가)</p>
            {getCategoryPath() ? (
              <p className="text-base font-medium text-gray-900">{getCategoryPath()}</p>
            ) : (
              <p className="text-sm text-gray-400">카테고리가 선택되지 않았습니다</p>
            )}
          </div>
          <div className="text-gray-400">
            <svg
              className="w-6 h-6"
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
        <p className="text-xs text-gray-500 mt-2">ℹ️ 상품 등록 후 카테고리는 변경할 수 없습니다.</p>
      </div>
    </div>
  );
};
