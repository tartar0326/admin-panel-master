'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useFormContext } from 'react-hook-form';
import { LocalProductFormData } from './types';
import { Skeleton } from '@/components/ui/Skeleton';

// ⚠️ ProductOptionsInput은 동적 import로 처리 (무거운 컴포넌트)
// ✅ 동적 import 수정: named export를 직접 사용
const ProductOptionsInput = dynamic(
  () => import('@/components/forms/sections/ProductOptionsInput').then((mod) => mod.ProductOptionsInput),
  {
    loading: () => <Skeleton height="300px" className="rounded-lg" />,
    ssr: false,
  }
);

export interface OptionValue {
  id: string;
  value: string;
}

export interface OptionGroup {
  id: string;
  name: string;
  values: OptionValue[];
}

export interface OptionCombination {
  id: string;
  optionItems: string; // 옵션 조합 텍스트 (예: "빨강, XL")
  finalPrice: number;
  stockQuantity: number;
  isDisplayed: boolean;
  isRepresentative: boolean;
  selected: boolean;
}

interface OptionsSectionProps {
  optionInitValue: {
    optionGroups: OptionGroup[];
    optionCombinations: OptionCombination[];
  };
  basePrice: number;
}

export const OptionsSection: React.FC<OptionsSectionProps> = ({ optionInitValue, basePrice }) => {
  const { setValue } = useFormContext<LocalProductFormData>();

  // 초기값 로그 출력
  console.log('🔧 [OptionsSection] ProductOptionsInput에 전달되는 초기값:', {
    optionGroups: optionInitValue.optionGroups,
    optionCombinations: optionInitValue.optionCombinations,
    optionCombinations_재고확인: optionInitValue.optionCombinations?.map((c) => ({
      id: c.id,
      optionItems: c.optionItems,
      stockQuantity: c.stockQuantity,
      finalPrice: c.finalPrice,
    })),
    basePrice,
  });

  return (
    <ProductOptionsInput
      onOptionCombinationsChange={(optionCombinations: OptionCombination[]) => setValue('optionCombinations', optionCombinations)}
      onOptionGroupsChange={(optionGroups: OptionGroup[]) => setValue('optionGroups', optionGroups)}
      initValue={optionInitValue}
      basePrice={basePrice}
    />
  );
};
