'use client';

import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { formatNumber, parseFormattedNumber } from '@/utils/format';
import React, { memo } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { LocalProductFormData, ShippingCompany } from './types';

interface DefaultShippingInfo {
  id: string;
  cost?: number;
  return_cost?: number;
  returnCost?: number;
  suburb_extra_cost?: number;
  suburbExtraCost?: number;
  company_id?: string | number;
  companyId?: string | number;
  shipping_days?: number | string;
  shippingDays?: number | string;
  return_policy?: string | null;
  returnPolicy?: string | null;
}

interface ShippingSectionProps {
  useDefaultShippingInfo: boolean;
  setUseDefaultShippingInfo: (value: boolean) => void;
  estimatedDays: number;
  setEstimatedDays: (value: number) => void;
  shippingCompanies: ShippingCompany[];
  loadingShippingCompanies: boolean;
  defaultShippingInfo?: DefaultShippingInfo | null;
  isVNProduct?: boolean;
}

// ✅ React.memo로 최적화
export const ShippingSection = memo<ShippingSectionProps>(
  ({
    useDefaultShippingInfo,
    setUseDefaultShippingInfo,
    estimatedDays,
    setEstimatedDays,
    shippingCompanies,
    loadingShippingCompanies,
    defaultShippingInfo,
    isVNProduct = false,
  }) => {
    const {
      register,
      control,
      setValue,
      formState: { errors },
    } = useFormContext<LocalProductFormData>();

    const { t } = useSafeTranslation('products');

    // VN 상품일 경우 ₫ (동), KR 상품일 경우 원 표시
    const currencySymbol = isVNProduct ? '₫' : t('messages.won');
    const currencyLocale = isVNProduct ? 'vi-VN' : 'ko-KR';

    // 기본 정보의 택배사 이름 찾기
    const defaultCompanyName = (() => {
      console.log('🔍 [ShippingSection] defaultShippingInfo:', defaultShippingInfo);
      console.log('🔍 [ShippingSection] defaultShippingInfo.company_id:', defaultShippingInfo?.company_id);
      console.log('🔍 [ShippingSection] shippingCompanies:', shippingCompanies);
      console.log('🔍 [ShippingSection] shippingCompanies.length:', shippingCompanies?.length);

      const noInfoText = t('messages.noShippingCompanyInfo');

      if (!defaultShippingInfo?.company_id) {
        console.log('🔍 [ShippingSection] company_id 없음');
        return noInfoText;
      }

      // company_id가 문자열이거나 숫자일 수 있으므로 안전하게 처리
      const companyIdStr = String(defaultShippingInfo.company_id).trim();
      if (companyIdStr === '' || companyIdStr === '0') {
        console.log('🔍 [ShippingSection] company_id가 빈 문자열 또는 0');
        return noInfoText;
      }

      const companyIdNum = Number(companyIdStr);
      if (isNaN(companyIdNum)) {
        console.log('🔍 [ShippingSection] company_id가 NaN');
        return noInfoText;
      }

      // ✅ 타입 안전한 비교: shippingCompanies의 id가 string 또는 number일 수 있으므로 String으로 변환하여 비교
      const foundCompany = shippingCompanies.find((c) => String(c.id) === String(companyIdNum));
      return foundCompany?.name || noInfoText;
    })();

    return (
      <div className="space-y-6">
        {/* 예상 발송 소요일 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-3">
            {t('messages.estimatedShippingDays')} <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <select
              {...register('deliveryPeriod', {
                required: (t('messages.selectEstimatedShippingDays') || '예상 배송일을 선택해주세요') as string,
              })}
              value={estimatedDays}
              onChange={(e) => setEstimatedDays(Number(e.target.value))}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-primary focus:border-brand-primary text-gray-700 font-medium bg-white cursor-pointer appearance-none"
              style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%23666666'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`,
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 0.75rem center',
                backgroundSize: '1.5em 1.5em',
                paddingRight: '2.5rem',
              }}
            >
              <option value={0} disabled>
                {t('messages.selectEstimatedShippingDays') || '예상 발송 소요일을 선택하세요'}
              </option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((day) => (
                <option key={day} value={day}>
                  {day} {t('messages.days')}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 택배 정보 사용 방식 선택 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-3">
            {t('messages.shippingInfo')} <span className="text-red-500">*</span>
          </label>
          <div className="flex gap-4 mb-4">
            <label className="flex items-center cursor-pointer">
              <input
                type="radio"
                checked={useDefaultShippingInfo}
                onChange={() => setUseDefaultShippingInfo(true)}
                className="w-4 h-4 text-brand-primary focus:ring-2 focus:ring-brand-primary"
              />
              <span className="ml-2 text-sm text-gray-700">{t('messages.useDefaultShippingInfo')}</span>
            </label>
            <label className="flex items-center cursor-pointer">
              <input
                type="radio"
                checked={!useDefaultShippingInfo}
                onChange={() => {
                  setUseDefaultShippingInfo(false);
                  setValue('shippingCompany', '0');
                }}
                className="w-4 h-4 text-brand-primary focus:ring-2 focus:ring-brand-primary"
              />
              <span className="ml-2 text-sm text-gray-700">{t('messages.useCustomShippingInfo')}</span>
            </label>
          </div>

          {useDefaultShippingInfo ? (
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg space-y-3">
              <div className="flex items-center space-x-2 mb-2">
                <span className="text-blue-600 font-medium text-sm">{t('messages.defaultShippingInfoApplied')}</span>
              </div>
              {defaultShippingInfo ? (
                <div className="space-y-3 text-sm">
                  <ul className="space-y-2">
                    {/* 택배사 */}
                    <li className="flex items-center justify-between py-2 px-3 bg-white rounded border border-blue-100">
                      <span className="text-gray-600">{t('messages.shippingCompany')}</span>
                      <span className="font-medium text-gray-900">{defaultCompanyName}</span>
                    </li>

                    {(defaultShippingInfo.return_cost ?? 0) > 0 && (
                      <li className="flex items-center justify-between py-2 px-3 bg-white rounded border border-blue-100">
                        <span className="text-gray-600">{t('messages.returnShippingFee')}</span>
                        <span className="font-medium text-gray-900">
                          {formatNumber(defaultShippingInfo.return_cost ?? 0)}
                          {currencySymbol}
                        </span>
                      </li>
                    )}

                    {(defaultShippingInfo.suburb_extra_cost ?? 0) > 0 && (
                      <li className="flex items-center justify-between py-2 px-3 bg-white rounded border border-blue-100">
                        <span className="text-gray-600">{t('messages.remoteAreaFee')}</span>
                        <span className="font-medium text-gray-900">
                          {formatNumber(defaultShippingInfo.suburb_extra_cost ?? 0)}
                          {currencySymbol}
                        </span>
                      </li>
                    )}
                  </ul>
                  <p className="text-xs text-gray-500 mt-2">{t('messages.defaultShippingInfoDesc')}</p>
                </div>
              ) : (
                <p className="text-sm text-gray-600">{t('messages.defaultShippingInfoNotice')}</p>
              )}
            </div>
          ) : (
            <div className="space-y-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              {/* 택배사 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('messages.shippingCompany')} <span className="text-red-500">*</span>
                </label>
                <select
                  {...register('shippingCompany', {
                    validate: (value) =>
                      useDefaultShippingInfo || (value && Number(value) !== 0) || (t('messages.selectShippingCompany') || '택배사를 선택해주세요'),
                  })}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-brand-primary focus:border-transparent ${
                    errors.shippingCompany ? 'border-red-500' : 'border-gray-300'
                  }`}
                  disabled={loadingShippingCompanies}
                >
                  <option value={0}>
                    {loadingShippingCompanies
                      ? t('messages.loadingShippingCompanies')
                      : t('messages.selectShippingCompanyOption')}
                  </option>
                  {shippingCompanies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name} {company.en_name && `(${company.en_name})`}
                    </option>
                  ))}
                </select>
                {errors.shippingCompany && (
                  <p className="text-red-500 text-xs mt-1">{String(errors.shippingCompany.message) || '택배사를 선택해주세요'}</p>
                )}
              </div>

              {/* 반품배송비 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('messages.returnShippingFee')} <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Controller
                    name="returnShippingFee"
                    control={control}
                    render={({ field }) => (
                      <input
                        type="text"
                        value={field.value ? formatNumber(field.value) : ''}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (value === '' || value === '0') {
                            field.onChange(0);
                          } else {
                            const numValue = parseFormattedNumber(value);
                            if (!isNaN(numValue)) {
                              field.onChange(numValue);
                            }
                          }
                        }}
                        onFocus={(e) => {
                          // 0이면 빈 값으로 변경
                          if (field.value === 0 || Number(field.value) === 0) {
                            e.target.value = '';
                          }
                        }}
                        onBlur={(e) => {
                          // 빈 값이면 0으로 설정
                          if (e.target.value === '') {
                            field.onChange(0);
                          }
                        }}
                        className="w-full px-4 py-2 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                        placeholder="0"
                      />
                    )}
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <span className="text-gray-500 text-sm">{currencySymbol}</span>
                  </div>
                </div>
              </div>

              {/* 도서산간 추가배송비 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('messages.remoteAreaFee')} <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Controller
                    name="remoteAreaFee"
                    control={control}
                    render={({ field }) => (
                      <input
                        type="text"
                        value={field.value ? formatNumber(field.value) : ''}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (value === '' || value === '0') {
                            field.onChange(0);
                          } else {
                            const numValue = parseFormattedNumber(value);
                            if (!isNaN(numValue)) {
                              field.onChange(numValue);
                            }
                          }
                        }}
                        onFocus={(e) => {
                          // 0이면 빈 값으로 변경
                          if (field.value === 0 || Number(field.value) === 0) {
                            e.target.value = '';
                          }
                        }}
                        onBlur={(e) => {
                          // 빈 값이면 0으로 설정
                          if (e.target.value === '') {
                            field.onChange(0);
                          }
                        }}
                        className="w-full px-4 py-2 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                        placeholder="0"
                      />
                    )}
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <span className="text-gray-500 text-sm">{currencySymbol}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
);

ShippingSection.displayName = 'ShippingSection';
