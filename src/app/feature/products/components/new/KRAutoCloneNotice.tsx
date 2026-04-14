/**
 * 상품 등록 안내 배너
 * KR 상품 등록 시 VN 자동 생성 안내
 */

'use client';

import Image from 'next/image';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';

export const KRAutoCloneNotice = () => {
  const { t } = useSafeTranslation('products');

  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4 mb-6">
      <div className="flex items-start space-x-3">
        <div className="flex-shrink-0 mt-0.5">
          <span className="text-2xl">ℹ️</span>
        </div>
        <div className="flex-1">
          <div className="flex items-center space-x-2 mb-2">
            <h3 className="text-sm font-semibold text-blue-900">{t('new.krAutoCloneNotice.title')}</h3>
          </div>
          <div className="space-y-1.5">
            <p className="text-sm text-blue-800">
              <span className="inline-flex items-center space-x-1">
                <Image
                  src="https://flagcdn.com/20x15/kr.png"
                  alt="KR flag"
                  width={20}
                  height={15}
                  className="w-5 h-3.5 object-cover rounded-sm"
                  unoptimized
                />
                <span className="font-medium">{t('new.krAutoCloneNotice.description')}</span>
              </span>
            </p>
            <div className="flex items-start space-x-2 text-xs text-blue-700 bg-blue-100/50 rounded px-3 py-2">
              <span className="flex-shrink-0">✨</span>
              <div className="space-y-1">
                <p>
                  <strong>{t('new.krAutoCloneNotice.note')}</strong>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default KRAutoCloneNotice;
