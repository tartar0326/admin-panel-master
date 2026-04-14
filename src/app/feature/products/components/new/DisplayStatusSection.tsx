/**
 * 표시 여부 섹션
 * 진열 상태 및 품절 상태 설정
 */

'use client';

import { memo, useCallback } from 'react';
import { useFormContext } from 'react-hook-form';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';

export const DisplayStatusSection = memo(() => {
  const { t } = useSafeTranslation(['products']);
  const { watch, setValue, register } = useFormContext();

  const saleStatus = watch('saleStatus');
  const isSoldOut = watch('isSoldOut');

  const handleDisplayToggle = useCallback(() => {
    const newStatus = saleStatus === 'on_sale' ? 'suspended' : 'on_sale';
    console.log('🔘 [DisplayStatusSection] Display status toggle:', {
      previous: saleStatus,
      changed: newStatus,
    });
    setValue('saleStatus', newStatus, { shouldDirty: true });
  }, [saleStatus, setValue]);

  const handleSoldOutToggle = useCallback(() => {
    console.log('🔘 [DisplayStatusSection] Sold out status toggle:', {
      previous: isSoldOut,
      changed: !isSoldOut,
    });
    setValue('isSoldOut', !isSoldOut, { shouldDirty: true });
  }, [isSoldOut, setValue]);

  return (
    <div className="space-y-6">
      {/* ================= 진열 상태 ================= */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <label className="text-sm font-medium text-gray-900">
            {t('displayStatus.displayStatusLabel', { ns: 'products' })} <span className="text-red-500">*</span>
          </label>
          <p className="text-xs text-gray-500 mt-1">{t('displayStatus.displayStatusDesc', { ns: 'products' })}</p>
        </div>

        {/* 🔒 오른쪽 컨트롤 영역 (오른쪽 끝 정렬) */}
        <div className="flex items-center gap-3 flex-shrink-0">
          {/* 상태 텍스트 */}
          <span
            className={`text-sm font-medium whitespace-nowrap ${saleStatus === 'on_sale' ? 'text-blue-600' : 'text-gray-500'}`}
          >
            {saleStatus === 'on_sale'
              ? t('displayStatus.displaying', { ns: 'products' })
              : t('displayStatus.notDisplaying', { ns: 'products' })}
          </span>

          {/* 토글 */}
          <button
            type="button"
            onClick={handleDisplayToggle}
            className={`
              relative inline-flex h-6 w-11 items-center rounded-full
              transition-all duration-200 ease-in-out flex-shrink-0
              ${saleStatus === 'on_sale' ? 'bg-blue-600' : 'bg-gray-300'}
            `}
          >
            <span
              className={`
                inline-block h-4 w-4 transform rounded-full bg-white
                transition-transform duration-200 ease-in-out
                ${saleStatus === 'on_sale' ? 'translate-x-6' : 'translate-x-1'}
              `}
            />
          </button>
        </div>
      </div>

      {/* ================= 품절 상태 ================= */}
      <div className="flex items-center justify-between gap-4">
        {/* 왼쪽 설명 영역 */}
        <div>
          <label className="text-sm font-medium text-gray-900">
            {t('displayStatus.soldOutLabel', { ns: 'products' })}
          </label>
          <p className="text-xs text-gray-500 mt-1">{t('displayStatus.soldOutDesc', { ns: 'products' })}</p>
        </div>

        {/* 🔒 오른쪽 컨트롤 영역 (오른쪽 끝 정렬) */}
        <div className="flex items-center gap-3 flex-shrink-0">
          {/* 상태 텍스트 */}
          <span className={`text-sm font-medium whitespace-nowrap ${isSoldOut ? 'text-red-600' : 'text-gray-500'}`}>
            {isSoldOut ? t('displayStatus.soldOut', { ns: 'products' }) : t('displayStatus.onSale', { ns: 'products' })}
          </span>

          {/* 토글 */}
          <button
            type="button"
            onClick={handleSoldOutToggle}
            className={`
              relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0
              ${isSoldOut ? 'bg-red-600' : 'bg-gray-300'}
            `}
          >
            <span
              className={`
                inline-block h-4 w-4 transform rounded-full bg-white transition-transform
                ${isSoldOut ? 'translate-x-6' : 'translate-x-1'}
              `}
            />
          </button>
        </div>
      </div>

      <input type="hidden" {...register('saleStatus')} />
      <input type="hidden" {...register('isSoldOut')} />
    </div>
  );
});

DisplayStatusSection.displayName = 'DisplayStatusSection';

export default DisplayStatusSection;
