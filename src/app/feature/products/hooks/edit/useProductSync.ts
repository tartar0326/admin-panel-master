import { useState, useCallback } from 'react';
import { UseFormSetValue } from 'react-hook-form';
import { LocalProductFormData } from '@/app/feature/products/components/edit/types';
import { OptionGroup, OptionCombination } from '@/app/feature/products/components/new/types';

interface UseProductSyncProps {
  setValue: UseFormSetValue<LocalProductFormData>;
  setEstimatedDays: (val: number) => void;
}

export function useProductSync({ setValue, setEstimatedDays }: UseProductSyncProps) {
  const [optionKey, setOptionKey] = useState(0); // 옵션 컴포넌트 강제 리렌더링용

  // VN 동기화 콜백 (KR 값으로 초기화)
  const handleVNSync = useCallback(
    (syncedData: {
      display_name: string;
      display_price: number;
      discount: number;
      exchangeRate: number;
      nameKR: string;
      nameVN: string;
      material: string;
      countryOfOrigin: string;
      manufacturer: string;
      description: string; // 에디터 내용 (상품 설명)
      shippingCompany: string;
      marketAddressId: string;
      shippingDays: string;
      returnShippingFee: number;
      remoteAreaFee: number;
      optionGroups: unknown;
      optionCombinations: unknown;
    }) => {
      // 폼 필드 업데이트 - 기본 정보
      setValue('name', syncedData.display_name);
      setValue('price', syncedData.display_price);
      setValue('salePrice', syncedData.display_price);

      // 상품명 (한국어/베트남어)
      setValue('nameKR', syncedData.nameKR);
      setValue('nameVN', syncedData.nameVN);

      // 할인 설정
      if (syncedData.discount > 0) {
        setValue('discountEnabled', true);
        setValue('discountAmount', syncedData.discount);
      }

      // 상세 정보
      setValue('material', syncedData.material);
      setValue('countryOfOrigin', syncedData.countryOfOrigin);
      setValue('manufacturer', syncedData.manufacturer);

      // 에디터 내용 (상품 설명)
      if (syncedData.description) {
        setValue('description', syncedData.description);
        console.log('✅ [VN Sync] Editor content initialized:', {
          descriptionLength: syncedData.description.length,
          descriptionPreview: syncedData.description.substring(0, 100),
        });
      }

      // 배송 정보
      if (syncedData.shippingCompany) {
        setValue('shippingCompany', syncedData.shippingCompany);
      }
      if (syncedData.marketAddressId) {
        setValue('marketAddressId', String(syncedData.marketAddressId));
      }
      if (syncedData.shippingDays) {
        setEstimatedDays(Number(syncedData.shippingDays) || 1);
      }
      setValue('returnShippingFee', syncedData.returnShippingFee);
      setValue('remoteAreaFee', syncedData.remoteAreaFee);

      // 옵션 데이터 (KR 값으로 초기화)
      if (syncedData.optionGroups) {
        setValue('optionGroups', syncedData.optionGroups as OptionGroup[]);
        console.log('✅ [VN Sync] Option groups initialized:', syncedData.optionGroups);
      }
      if (syncedData.optionCombinations) {
        const combinations = syncedData.optionCombinations as OptionCombination[];
        // 재고 수량 검증 및 로그
        combinations.forEach((combo, idx) => {
          console.log(`📦 [VN Sync] Option combination ${idx + 1} stock quantity:`, {
            optionItems: combo.optionItems,
            stockQuantity: combo.stockQuantity,
            stockQuantityType: typeof combo.stockQuantity,
          });
        });
        setValue('optionCombinations', combinations);
        console.log('✅ [VN Sync] Option combinations initialized:', combinations.length, 'items');
      }

      // 옵션 컴포넌트 강제 리렌더링
      setOptionKey((prev) => prev + 1);

      console.log('✅ VN form data synchronized with KR values (including options):', syncedData);
    },
    [setValue, setEstimatedDays]
  );

  return {
    optionKey,
    setOptionKey,
    handleVNSync,
  };
}
