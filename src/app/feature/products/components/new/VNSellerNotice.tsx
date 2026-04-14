/**
 * VN 셀러 상품 등록 안내 배너
 * VN 셀러는 베트남 상품만 등록 가능함을 안내
 */

'use client';

import Image from 'next/image';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';

export const VNSellerNotice = () => {
  const { t, i18n } = useSafeTranslation('products');
  const isVietnamese = i18n?.language === 'vi';

  return (
    <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg p-4 mb-6">
      <div className="flex items-start space-x-3">
        <div className="flex-shrink-0 mt-0.5">
          <span className="text-2xl">🇻🇳</span>
        </div>
        <div className="flex-1">
          <div className="flex items-center space-x-2 mb-2">
            <h3 className="text-sm font-semibold text-green-900">{t('new.vnSellerNotice.title')}</h3>
          </div>
          <div className="space-y-1.5">
            <p className="text-sm text-green-800">
              <span className="inline-flex items-center space-x-1">
                <Image
                  src="https://flagcdn.com/20x15/vn.png"
                  alt="VN flag"
                  width={20}
                  height={15}
                  className="w-5 h-3.5 object-cover rounded-sm"
                  unoptimized
                />
                <span className="font-medium">{t('new.vnSellerNotice.description')}</span>
              </span>
            </p>
            <div className="flex items-start space-x-2 text-xs text-green-700 bg-green-100/50 rounded px-3 py-2">
              <span className="flex-shrink-0">💡</span>
              <div className="space-y-1">
                <p>
                  <strong>{t('messages.currencyLabel')}</strong> {t('messages.priceVndNote')}
                </p>
                <p>
                  <strong>{t('messages.marketLabel')}</strong> {t('messages.vietnamOnlyNote')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VNSellerNotice;
