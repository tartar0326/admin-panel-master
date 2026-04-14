'use client';

import React from 'react';
import { CategoryOption } from '@/types/categories.types';

interface CategorySelectorBoxProps {
  mainCategories: CategoryOption[];
  middleCategories: CategoryOption[];
  subCategories: CategoryOption[];
  selectedMainTag: string;
  selectedMiddleTag: string;
  selectedSubTag: string;
  onMainSelect: (tag: string) => void;
  onMiddleSelect: (tag: string) => void;
  onSubSelect: (tag: string) => void;
  loading: boolean;
  getCategoryDisplayName: (tag: string) => string;
}

const CategoryGroup: React.FC<{
  label: string;
  options: CategoryOption[];
  selected: string;
  onSelect: (tag: string) => void;
  getCategoryDisplayName: (tag: string) => string;
  disabled?: boolean;
}> = ({ label, options, selected, onSelect, getCategoryDisplayName, disabled = false }) => (
  <div>
    <p className="text-sm font-medium text-gray-600 mb-2">{label}</p>
    {options.length === 0 ? (
      <p className="text-sm text-gray-400 italic">
        {disabled ? '상위 카테고리를 먼저 선택하세요' : '카테고리 없음'}
      </p>
    ) : (
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <button
            key={opt.tag}
            type="button"
            onClick={() => onSelect(opt.tag)}
            className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
              selected === opt.tag
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-700 border-gray-300 hover:border-blue-400 hover:text-blue-600'
            }`}
          >
            {getCategoryDisplayName(opt.tag)}
          </button>
        ))}
      </div>
    )}
  </div>
);

export const CategorySelectorBox: React.FC<CategorySelectorBoxProps> = ({
  mainCategories,
  middleCategories,
  subCategories,
  selectedMainTag,
  selectedMiddleTag,
  selectedSubTag,
  onMainSelect,
  onMiddleSelect,
  onSubSelect,
  loading,
  getCategoryDisplayName,
}) => {
  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-10 bg-gray-100 rounded-lg" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <CategoryGroup
        label="대분류"
        options={mainCategories}
        selected={selectedMainTag}
        onSelect={onMainSelect}
        getCategoryDisplayName={getCategoryDisplayName}
      />
      <CategoryGroup
        label="중분류"
        options={middleCategories}
        selected={selectedMiddleTag}
        onSelect={onMiddleSelect}
        getCategoryDisplayName={getCategoryDisplayName}
        disabled={!selectedMainTag}
      />
      {subCategories.length > 0 && (
        <CategoryGroup
          label="소분류"
          options={subCategories}
          selected={selectedSubTag}
          onSelect={onSubSelect}
          getCategoryDisplayName={getCategoryDisplayName}
          disabled={!selectedMiddleTag}
        />
      )}
    </div>
  );
};
