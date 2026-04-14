'use client';

import React from 'react';
import { useFormContext } from 'react-hook-form';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { LocalProductFormData } from './types';

export const BasicInfoSection: React.FC = () => {
  const {
    register,
    formState: { errors },
    watch,
    setValue,
  } = useFormContext<LocalProductFormData>();

  const { t } = useSafeTranslation('products');

  const selectedCountry = watch('country');

  React.useEffect(() => {
    if (selectedCountry === 'KR') {
      setValue('currency', 'KRW');
    } else if (selectedCountry === 'VN') {
      setValue('currency', 'VND');
    }
  }, [selectedCountry, setValue]);

  return (
    <div className="space-y-6">
      {/* 상품명 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          {t('messages.productName')} <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          {...register('name', {
            required: t('messages.enterProductName'),
            validate: (value) => (value?.trim() ? true : t('messages.enterProductName')),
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
        {errors.name && <p className="text-red-500 text-xs mt-1">{String(errors.name.message)}</p>}
      </div>

      <div className="grid grid-cols-4 gap-6">
        {/* SKU - 50% (2칸) */}
        <div className="col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            SKU <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            {...register('sku', { required: t('messages.skuRequired') })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
              }
            }}
            className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
              errors.sku ? 'border-red-500' : 'border-gray-300'
            }`}
            placeholder={t('messages.enterSkuPlaceholder')}
          />
          {errors.sku && <p className="text-red-500 text-xs mt-1">{String(errors.sku.message)}</p>}
        </div>

        {/* 판매 상태 - 25% (1칸) */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">{t('messages.saleStatus')}</label>
          <div className="flex items-center h-10">
            <label className="flex items-center cursor-pointer">
              <input
                type="checkbox"
                {...register('isSoldOut')}
                className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
              />
              <span className="ml-2 text-sm text-gray-700">{t('messages.outOfStock')}</span>
            </label>
          </div>
          <p className="text-xs text-gray-500 mt-1">{t('messages.outOfStockDescription')}</p>
        </div>

        {/* 국가 선택 - 25% (1칸) */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">{t('messages.country')}</label>
          <div className="space-y-2">
            <label className="flex items-center cursor-pointer">
              <input
                type="radio"
                {...register('country')}
                value="KR"
                className="w-4 h-4 text-blue-600 focus:ring-2 focus:ring-blue-500"
              />
              <span className="ml-2 text-sm text-gray-700">{t('messages.southKorea')}</span>
            </label>
            <label className="flex items-center cursor-pointer">
              <input
                type="radio"
                {...register('country')}
                value="VN"
                className="w-4 h-4 text-blue-600 focus:ring-2 focus:ring-blue-500"
              />
              <span className="ml-2 text-sm text-gray-700">{t('messages.vietnam')}</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
