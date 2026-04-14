'use client';

import React, { memo } from 'react';
import { useFormContext } from 'react-hook-form';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { LocalProductFormData, MarketAddress } from './types';

interface MarketAddressSectionProps {
  marketAddresses: MarketAddress[];
  loadingMarketAddresses: boolean;
}

// ✅ React.memo로 최적화
export const MarketAddressSection = memo<MarketAddressSectionProps>(({ marketAddresses, loadingMarketAddresses }) => {
  const {
    register,
    formState: { errors },
  } = useFormContext<LocalProductFormData>();

  const { t } = useSafeTranslation('products');

  // 기본 출고지를 맨 앞에 배치
  const sortedAddresses = [...marketAddresses].sort((a, b) => {
    if (a.is_default && !b.is_default) return -1;
    if (!a.is_default && b.is_default) return 1;
    return 0;
  });

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        {t('messages.marketAddress')} <span className="text-red-500">*</span>
      </label>
      <select
        {...register('marketAddressId', {
          required: t('messages.selectMarketAddress') || '출고지를 선택해주세요',
        })}
        className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-brand-primary focus:border-transparent ${
          errors.marketAddressId ? 'border-red-500' : 'border-gray-300'
        }`}
        disabled={loadingMarketAddresses}
      >
        {loadingMarketAddresses ? (
          <option value="">{t('messages.loadingData')}</option>
        ) : sortedAddresses.length === 0 ? (
          <option value="">{t('messages.noMarketAddresses')}</option>
        ) : (
          <>
            <option value="">{t('messages.selectMarketAddress') || '출고지를 선택하세요'}</option>
            {sortedAddresses.map((addr) => (
              <option key={addr.id} value={addr.id}>
                {addr.display_name
                  ? `${addr.display_name} - ${addr.address}`
                  : `${addr.address} ${addr.detailed_address || ''}`}
                {addr.is_default ? ` (${t('common:shippingAddress.default')})` : ''}
              </option>
            ))}
          </>
        )}
      </select>
      {errors.marketAddressId && <p className="text-red-500 text-xs mt-1">{String(errors.marketAddressId.message) || '출고지를 선택해주세요'}</p>}
      {sortedAddresses.length === 0 && !loadingMarketAddresses && (
        <p className="text-blue-600 text-xs mt-1">{t('messages.pleaseRegisterMarketAddress')}</p>
      )}
    </div>
  );
});

MarketAddressSection.displayName = 'MarketAddressSection';
