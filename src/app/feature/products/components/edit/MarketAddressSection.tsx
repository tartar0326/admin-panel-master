'use client';

import React from 'react';
import { useFormContext, Controller } from 'react-hook-form';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { LocalProductFormData, MarketAddress } from './types';

interface MarketAddressSectionProps {
  marketAddresses: MarketAddress[];
  loadingMarketAddresses: boolean;
  isVNProduct?: boolean;
}

export const MarketAddressSection: React.FC<MarketAddressSectionProps> = ({
  marketAddresses,
  loadingMarketAddresses,
  isVNProduct = false,
}) => {
  const {
    control,
    formState: { errors },
  } = useFormContext<LocalProductFormData>();

  const { t } = useSafeTranslation('products');

  const sortedAddresses = [...marketAddresses].sort((a, b) => {
    if (a.is_default && !b.is_default) return -1;
    if (!a.is_default && b.is_default) return 1;
    return 0;
  });

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        {t('messages.marketAddressInfo')} <span className="text-red-500">*</span>
        {isVNProduct && <span className="ml-2 text-xs text-orange-600">({t('messages.syncedWithKoreanProduct')})</span>}
      </label>
      <Controller
        name="marketAddressId"
        control={control}
        rules={{ required: t('fields.selectMarketAddress') }}
        render={({ field }) => (
          <select
            ref={field.ref}
            name={field.name}
            value={field.value || ''}
            onChange={field.onChange}
            onBlur={field.onBlur}
            className={`w-full px-4 py-2 border rounded-lg ${
              isVNProduct
                ? 'bg-gray-50 text-gray-500 cursor-not-allowed border-gray-300'
                : 'focus:ring-2 focus:ring-brand-primary focus:border-transparent'
            } ${errors.marketAddressId ? 'border-red-500' : 'border-gray-300'}`}
            disabled={loadingMarketAddresses || isVNProduct}
          >
            {loadingMarketAddresses ? (
              <option value={field.value || ''}>
                {t('messages.loadingData')}
              </option>
            ) : sortedAddresses.length === 0 ? (
              <option value="">{t('messages.noMarketAddresses')}</option>
            ) : (
              <>
                {!field.value && (
                  <option value="">{t('fields.selectMarketAddress')}</option>
                )}
                {sortedAddresses.map((addr) => (
                  <option key={String(addr.id)} value={String(addr.id)}>
                    {addr.display_name
                      ? `${addr.display_name} - ${addr.address}`
                      : `${addr.address} ${addr.detailed_address || ''}`}
                    {addr.is_default ? ` (${t('common:shippingAddress.default')})` : ''}
                  </option>
                ))}
              </>
            )}
          </select>
        )}
      />
      {errors.marketAddressId && <p className="text-red-500 text-xs mt-1">{String(errors.marketAddressId.message)}</p>}
      {sortedAddresses.length === 0 && !loadingMarketAddresses && (
        <p className="text-blue-600 text-xs mt-1">{t('messages.pleaseRegisterMarketAddress')}</p>
      )}
    </div>
  );
};
