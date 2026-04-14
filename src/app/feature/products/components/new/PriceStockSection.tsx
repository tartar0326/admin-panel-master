'use client';

import React, { useMemo, useEffect, memo } from 'react';
import { useFormContext } from 'react-hook-form';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { formatNumber, parseFormattedNumber } from '@/utils/format';
import { LocalProductFormData } from './types';

interface PriceStockSectionProps {
  priceDisplay: string;
  setPriceDisplay: (value: string) => void;
  discountAmountDisplay: string;
  setDiscountAmountDisplay: (value: string) => void;
  isVNProduct?: boolean;
}

// ✅ React.memo로 최적화
export const PriceStockSection = memo<PriceStockSectionProps>(
  ({ priceDisplay, setPriceDisplay, discountAmountDisplay, setDiscountAmountDisplay, isVNProduct = false }) => {
    const {
      register,
      formState: { errors },
      watch,
      setValue,
    } = useFormContext<LocalProductFormData>();

    const { t } = useSafeTranslation('products');

    // VN 상품일 경우 ₫ (동), KR 상품일 경우 원 표시
    const currencySymbol = isVNProduct ? '₫' : t('messages.won');

    const price = watch('price') || 0;
    const discountEnabled = watch('discountEnabled') || false;
    const discountType = watch('discountType') || 'amount';
    const discountRate = watch('discountRate') || 0;
    const discountAmount = watch('discountAmount') || 0;

    // 이전 할인 타입을 추적하기 위한 ref
    const prevDiscountTypeRef = React.useRef(discountType);

    // ✅ 할인 타입 변경 시만 display 값 초기화 (무한 루프 방지)
    useEffect(() => {
      // 할인 타입이 실제로 변경되었을 때만 실행
      if (prevDiscountTypeRef.current !== discountType) {
        prevDiscountTypeRef.current = discountType;

        if (discountType === 'rate') {
          setDiscountAmountDisplay('');
        } else if (discountType === 'amount') {
          // rate → amount로 변경 시 discountAmount 값이 있으면 표시
          if (discountAmount > 0) {
            setDiscountAmountDisplay(formatNumber(discountAmount));
          }
        }
      }
    }, [discountType, discountAmount, setDiscountAmountDisplay]);

    // 할인 판매가 자동 계산
    const calculateSalePrice = useMemo(() => {
      if (!discountEnabled || price <= 0) return price;

      let calculated = price;
      if (discountType === 'rate') {
        calculated = Math.floor(price * (1 - discountRate / 100));
      } else {
        calculated = price - discountAmount;
      }

      return Math.max(0, calculated);
    }, [price, discountEnabled, discountType, discountRate, discountAmount]);

    // Validation 에러 계산
    const priceError = useMemo(() => {
      if (!discountEnabled) return null;
      if (calculateSalePrice <= 0) return t('messages.discountCannotBeNegative');
      if (calculateSalePrice > price) return t('messages.discountCannotExceedPrice');
      return null;
    }, [calculateSalePrice, price, discountEnabled, t]);

    // ✅ 가격/할인 표시는 사용자 입력(onChange)에서만 처리
    // 임시 저장 불러오기는 ProductNew.tsx의 loadDraft에서 직접 setPriceDisplay 호출
    // 여기서 useEffect로 priceDisplay를 설정하면 사용자 입력을 덮어씀

    return (
      <div className="space-y-6">
        {/* 판매가 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {t('messages.sellingPrice')} <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <input
              type="text"
              value={priceDisplay}
              onChange={(e) => {
                const numValue = parseFormattedNumber(e.target.value);
                setPriceDisplay(formatNumber(numValue));
                setValue('price', numValue);
              }}
              className={`w-full px-4 py-2 pr-10 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                errors.price ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder={t('messages.enterSellingPrice')}
            />
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
              <span className="text-gray-500 text-sm">{currencySymbol}</span>
            </div>
          </div>
          {errors.price && <p className="text-red-500 text-xs mt-1">{String(errors.price.message)}</p>}
        </div>

        {/* 할인 토글 */}
        <div className="flex items-center">
          <input
            type="checkbox"
            {...register('discountEnabled')}
            id="discountEnabled"
            className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
          />
          <label htmlFor="discountEnabled" className="ml-2 text-sm font-medium text-gray-700">
            {t('messages.applyDiscount')}
          </label>
        </div>

        {/* 할인 설정 (토글 활성화 시만 표시) */}
        {discountEnabled && (
          <div className="bg-blue-50 p-4 rounded-lg space-y-4">
            {/* 할인 방식 선택 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('messages.discountMethod')}</label>
              <div className="flex gap-4">
                <label className="flex items-center cursor-pointer">
                  <input
                    type="radio"
                    {...register('discountType')}
                    value="amount"
                    className="w-4 h-4 text-blue-600 focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">{t('messages.enterDiscountAmount')}</span>
                </label>
                <label className="flex items-center cursor-pointer">
                  <input
                    type="radio"
                    {...register('discountType')}
                    value="rate"
                    className="w-4 h-4 text-blue-600 focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">{t('messages.enterDiscountRate')}</span>
                </label>
              </div>
            </div>

            {/* 할인 값 입력 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {discountType === 'rate'
                  ? t('messages.discountRate')
                  : `${t('messages.discountAmount')} (${currencySymbol})`}
              </label>
              <div className="relative">
                {discountType === 'rate' ? (
                  <input
                    type="text"
                    value={discountRate || ''}
                    onChange={(e) => {
                      const value = e.target.value.replace(/[^0-9.]/g, '');
                      const numValue = parseFloat(value) || 0;
                      if (numValue <= 100) {
                        setValue('discountRate', numValue);
                        setValue('discountAmount', 0);
                      }
                    }}
                    className={`w-full px-4 py-2 pr-10 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                      priceError || errors.discountRate ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder={t('messages.enterDiscountRatePlaceholder')}
                  />
                ) : (
                  <input
                    type="text"
                    value={discountAmountDisplay}
                    onChange={(e) => {
                      const numValue = parseFormattedNumber(e.target.value);
                      setDiscountAmountDisplay(formatNumber(numValue));
                      setValue('discountAmount', numValue);
                      setValue('discountRate', 0);
                    }}
                    className={`w-full px-4 py-2 pr-10 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                      priceError || errors.discountAmount ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder={t('messages.enterDiscountAmountPlaceholder')}
                  />
                )}
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">
                    {discountType === 'rate' ? t('messages.percent') : currencySymbol}
                  </span>
                </div>
              </div>
              {priceError && <p className="text-red-500 text-xs mt-1">{priceError}</p>}
              {errors.discountRate && (
                <p className="text-red-500 text-xs mt-1">{String(errors.discountRate.message)}</p>
              )}
              {errors.discountAmount && (
                <p className="text-red-500 text-xs mt-1">{String(errors.discountAmount.message)}</p>
              )}
            </div>

            {/* 할인 판매가 (read-only) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('messages.salePrice')}</label>
              <div className="relative">
                <input
                  type="text"
                  value={calculateSalePrice.toLocaleString(isVNProduct ? 'vi-VN' : 'ko-KR')}
                  readOnly
                  className="w-full px-4 py-2 pr-10 border border-gray-300 rounded-lg bg-gray-100 cursor-not-allowed"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                  <span className="text-gray-500 text-sm">{currencySymbol}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
);

PriceStockSection.displayName = 'PriceStockSection';
