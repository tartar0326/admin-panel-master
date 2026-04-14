'use client';

import React from 'react';
import { useFormContext, Controller } from 'react-hook-form';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { formatNumber, parseFormattedNumber } from '@/utils/format';
import { LocalProductFormData } from './types';

interface ShippingCompany {
  id: string | number;
  name: string;
  en_name: string;
  country: string;
}

interface DefaultShippingInfo {
  id: string;
  cost?: number;
  return_cost?: number;
  suburb_extra_cost?: number;
  company_id?: string;
  shipping_days?: number;
  return_policy?: string | null;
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

export const ShippingSection: React.FC<ShippingSectionProps> = ({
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
    formState: { errors },
  } = useFormContext<LocalProductFormData>();

  const { t } = useSafeTranslation('products');

  // 기본 정보의 택배사 이름 찾기
  const defaultCompanyName = (() => {
    if (!defaultShippingInfo?.company_id) {
      return t('messages.noShippingCompanyInfo');
    }

    // company_id가 문자열이거나 숫자일 수 있으므로 안전하게 처리
    const companyIdStr = String(defaultShippingInfo.company_id).trim();
    if (companyIdStr === '' || companyIdStr === '0') {
      return t('messages.noShippingCompanyInfo');
    }

    const companyIdNum = Number(companyIdStr);
    if (isNaN(companyIdNum)) {
      return t('messages.noShippingCompanyInfo');
    }

    // ✅ 타입 안전한 비교: shippingCompanies의 id가 string 또는 number일 수 있으므로 String으로 변환하여 비교
    const foundCompany = shippingCompanies.find((c) => String(c.id) === String(companyIdNum));
    return foundCompany?.name || t('messages.noShippingCompanyInfo');
  })();

  return (
    <div className="space-y-6">
      {/* 예상 발송 소요일 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">
          {t('messages.estimatedShippingDays')} <span className="text-red-500">*</span>
          {isVNProduct && <span className="ml-2 text-xs text-orange-600">(한국 상품과 동기화)</span>}
        </label>
        <div className="relative">
          <select
            value={estimatedDays}
            onChange={(e) => setEstimatedDays(Number(e.target.value))}
            disabled={isVNProduct}
            className={`w-full px-4 py-3 border-2 rounded-lg text-gray-700 font-medium appearance-none ${
              isVNProduct
                ? 'bg-gray-50 border-gray-300 cursor-not-allowed text-gray-500'
                : 'bg-white border-gray-300 focus:ring-2 focus:ring-brand-primary focus:border-brand-primary cursor-pointer'
            }`}
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%23666666'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`,
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'right 0.75rem center',
              backgroundSize: '1.5em 1.5em',
              paddingRight: '2.5rem',
            }}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((day) => (
              <option key={day} value={day}>
                {day}
                {t('messages.days')}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 택배 정보 사용 방식 선택 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">
          {t('messages.shippingInfo')} <span className="text-red-500">*</span>
          {isVNProduct && <span className="ml-2 text-xs text-orange-600">(한국 상품과 동기화)</span>}
        </label>
        <div className="flex gap-4 mb-4">
          <label className={`flex items-center ${isVNProduct ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}>
            <input
              type="radio"
              checked={useDefaultShippingInfo}
              onChange={() => !isVNProduct && setUseDefaultShippingInfo(true)}
              disabled={isVNProduct}
              className="w-4 h-4 text-brand-primary focus:ring-2 focus:ring-brand-primary disabled:cursor-not-allowed"
            />
            <span className="ml-2 text-sm text-gray-700">{t('messages.useDefaultShippingInfo')}</span>
          </label>
          <label className={`flex items-center ${isVNProduct ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}>
            <input
              type="radio"
              checked={!useDefaultShippingInfo}
              onChange={() => !isVNProduct && setUseDefaultShippingInfo(false)}
              disabled={isVNProduct}
              className="w-4 h-4 text-brand-primary focus:ring-2 focus:ring-brand-primary disabled:cursor-not-allowed"
            />
            <span className="ml-2 text-sm text-gray-700">{t('messages.useCustomShippingInfo')}</span>
          </label>
        </div>

        {useDefaultShippingInfo ? (
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg space-y-3">
            <div className="flex items-center space-x-2 mb-2">
              <span className="text-blue-600 font-medium text-sm">✓ 기본 배송 정보 적용</span>
            </div>
            {defaultShippingInfo ? (
              <div className="space-y-3 text-sm">
                <ul className="space-y-2">
                  {/* 택배사 */}
                  <li className="flex items-center justify-between py-2 px-3 bg-white rounded border border-blue-100">
                    <span className="text-gray-600">택배사</span>
                    <span className="font-medium text-gray-900">{defaultCompanyName}</span>
                  </li>

                  {(defaultShippingInfo.cost ?? 0) > 0 && (
                    <li className="flex items-center justify-between py-2 px-3 bg-white rounded border border-blue-100">
                      <span className="text-gray-600">배송비</span>
                      <span className="font-medium text-gray-900">
                        {formatNumber(defaultShippingInfo.cost ?? 0)}원
                      </span>
                    </li>
                  )}

                  {(defaultShippingInfo.return_cost ?? 0) > 0 && (
                    <li className="flex items-center justify-between py-2 px-3 bg-white rounded border border-blue-100">
                      <span className="text-gray-600">반품배송비</span>
                      <span className="font-medium text-gray-900">
                        {formatNumber(defaultShippingInfo.return_cost ?? 0)}원
                      </span>
                    </li>
                  )}

                  {(defaultShippingInfo.suburb_extra_cost ?? 0) > 0 && (
                    <li className="flex items-center justify-between py-2 px-3 bg-white rounded border border-blue-100">
                      <span className="text-gray-600">도서산간 추가배송비</span>
                      <span className="font-medium text-gray-900">
                        {formatNumber(defaultShippingInfo.suburb_extra_cost ?? 0)}원
                      </span>
                    </li>
                  )}
                </ul>
                <p className="text-xs text-gray-500 mt-2">
                  ℹ️ 위 기본 배송 정보가 자동으로 적용됩니다. 변경하려면 &quot;개별 정보 사용&quot;을 선택하세요.
                </p>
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
                    useDefaultShippingInfo || (value && Number(value) !== 0) || t('messages.selectShippingCompany'),
                })}
                className={`w-full px-4 py-2 border rounded-lg ${
                  isVNProduct
                    ? 'bg-gray-50 cursor-not-allowed text-gray-500'
                    : 'focus:ring-2 focus:ring-brand-primary focus:border-transparent'
                } ${errors.shippingCompany ? 'border-red-500' : 'border-gray-300'}`}
                disabled={loadingShippingCompanies || isVNProduct}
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
                <p className="text-red-500 text-xs mt-1">{String(errors.shippingCompany.message)}</p>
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
                        if (isVNProduct) return;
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
                        if (isVNProduct) return;
                        // 0이면 빈 값으로 변경
                        if (field.value === 0 || Number(field.value) === 0) {
                          e.target.value = '';
                        }
                      }}
                      onBlur={(e) => {
                        if (isVNProduct) return;
                        // 빈 값이면 0으로 설정
                        if (e.target.value === '') {
                          field.onChange(0);
                        }
                      }}
                      disabled={isVNProduct}
                      className={`w-full px-4 py-2 pr-10 border rounded-lg ${
                        isVNProduct
                          ? 'bg-gray-50 cursor-not-allowed text-gray-500 border-gray-300'
                          : 'border-gray-300 focus:ring-2 focus:ring-brand-primary focus:border-transparent'
                      }`}
                      placeholder="0"
                    />
                  )}
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">{t('messages.won')}</span>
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
                        if (isVNProduct) return;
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
                        if (isVNProduct) return;
                        // 0이면 빈 값으로 변경
                        if (field.value === 0 || Number(field.value) === 0) {
                          e.target.value = '';
                        }
                      }}
                      onBlur={(e) => {
                        if (isVNProduct) return;
                        // 빈 값이면 0으로 설정
                        if (e.target.value === '') {
                          field.onChange(0);
                        }
                      }}
                      disabled={isVNProduct}
                      className={`w-full px-4 py-2 pr-10 border rounded-lg ${
                        isVNProduct
                          ? 'bg-gray-50 cursor-not-allowed text-gray-500 border-gray-300'
                          : 'border-gray-300 focus:ring-2 focus:ring-brand-primary focus:border-transparent'
                      }`}
                      placeholder="0"
                    />
                  )}
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm">{t('messages.won')}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
