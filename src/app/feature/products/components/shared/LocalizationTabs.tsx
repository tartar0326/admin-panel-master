/**
 * KR/VN 탭 컴포넌트
 * 상품 등록/수정 시 국가별 현지화 데이터 편집을 위한 탭 UI
 */

'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Market, ExchangeRate } from '@/app/feature/products/types/market-localization.types';
import { formatExchangeRate, formatExchangeRateDate } from '@/app/feature/products/utils/exchange-rate.utils';
import Image from 'next/image';

interface LocalizationTabsProps {
  currentMarket: Market;
  onMarketChange: (market: Market) => void;
  exchangeRate?: ExchangeRate;
  onRefreshExchangeRate?: () => Promise<void>;
  showExchangeRateBox?: boolean;
  isVNCreated?: boolean; // VN 상품이 이미 생성되었는지
  children: React.ReactNode;
}

export const LocalizationTabs = ({
  currentMarket,
  onMarketChange,
  exchangeRate,
  onRefreshExchangeRate,
  showExchangeRateBox = true,
  isVNCreated = false,
  children,
}: LocalizationTabsProps) => {
  const { t } = useTranslation('products');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    if (!onRefreshExchangeRate) return;
    setIsRefreshing(true);
    try {
      await onRefreshExchangeRate();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 탭 버튼 */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8" aria-label="Tabs">
          <button
            type="button"
            onClick={() => onMarketChange('KR')}
            className={`
              whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors
              ${
                currentMarket === 'KR'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }
            `}
          >
            <span className="inline-flex items-center space-x-2">
              <Image
                src="https://flagcdn.com/20x15/kr.png"
                alt="KR flag"
                width={20}
                height={15}
                className="w-5 h-3.5 object-cover rounded-sm"
                unoptimized
              />
              <span>한국 (KR)</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => onMarketChange('VN')}
            className={`
              whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors
              ${
                currentMarket === 'VN'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }
              ${!isVNCreated ? 'opacity-50 cursor-not-allowed' : ''}
            `}
            disabled={!isVNCreated}
          >
            <span className="inline-flex items-center space-x-2">
              <Image
                src="https://flagcdn.com/20x15/vn.png"
                alt="VN flag"
                width={20}
                height={15}
                className="w-5 h-3.5 object-cover rounded-sm"
                unoptimized
              />
              <span>베트남 (VN)</span>
              {!isVNCreated && <span className="text-xs text-gray-400">(저장 후 생성됨)</span>}
            </span>
          </button>
        </nav>
      </div>

      {/* VN 탭일 때 환율 정보 박스 */}
      {currentMarket === 'VN' && showExchangeRateBox && exchangeRate && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-blue-900 mb-2">📊 환율 정보</h3>
              <div className="space-y-1 text-sm text-blue-800">
                <p>
                  <span className="font-medium">현재 환율:</span> {formatExchangeRate(exchangeRate)}
                </p>
                <p className="text-xs text-blue-600">조회 시간: {formatExchangeRateDate(exchangeRate.fetchedAt)}</p>
              </div>
            </div>

            {onRefreshExchangeRate && (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className={`
                  ml-4 px-3 py-2 text-sm font-medium rounded-md border transition-colors
                  ${
                    isRefreshing
                      ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                      : 'bg-white text-blue-600 border-blue-300 hover:bg-blue-50'
                  }
                `}
              >
                {isRefreshing ? t('messages.refreshing') : t('messages.exchangeRateRefresh')}
              </button>
            )}
          </div>

          <div className="mt-3 pt-3 border-t border-blue-200">
            <p className="text-xs text-blue-700">
              💡 <strong>도움말:</strong> VN 가격은 환율 기반으로 자동 계산되었습니다. 직접 수정할 수 있습니다.
            </p>
            <p className="text-xs text-blue-600 mt-1">
              ⚠️ <strong>주의:</strong> KR 상품 수정 내용은 VN에 자동 반영되지 않습니다. 필요 시 &apos;동기화
              도우미&apos;를 사용하세요.
            </p>
          </div>
        </div>
      )}

      {/* 탭 컨텐츠 */}
      <div className="py-4">{children}</div>
    </div>
  );
};

export default LocalizationTabs;
