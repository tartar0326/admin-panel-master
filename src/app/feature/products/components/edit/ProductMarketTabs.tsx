/**
 * 상품 수정 페이지용 KR/VN 탭 네비게이션
 * 쌍 상품 간 전환을 위한 간단한 탭 UI
 */

'use client';

import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Market } from '@/app/feature/products/types/market-localization.types';
import Image from 'next/image';

interface ProductMarketTabsProps {
  currentMarket: Market;
  currentProductId: string;
  krProductId?: string;
  vnProductId?: string;
  hasPair: boolean;
}

export const ProductMarketTabs = ({
  currentMarket,
  currentProductId,
  krProductId,
  vnProductId,
  hasPair,
}: ProductMarketTabsProps) => {
  const router = useRouter();
  const { t } = useTranslation('products');

  const handleTabClick = (market: Market) => {
    if (market === currentMarket) return; // 현재 탭이면 무시

    const targetProductId = market === 'KR' ? krProductId : vnProductId;

    if (!targetProductId) {
      alert(t('messages.noProductForCountry'));
      return;
    }

    // 상품 수정 페이지로 이동
    router.push(`/products/edit/${targetProductId}`);
  };

  return (
    <div className="bg-white border-b border-gray-200 px-6">
      <nav className="-mb-px flex space-x-8" aria-label="Tabs">
        <button
          type="button"
          onClick={() => handleTabClick('KR')}
          disabled={!krProductId}
          className={`
            whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors
            ${
              currentMarket === 'KR'
                ? 'border-[#222222] text-[#222222]'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }
            ${!krProductId ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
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
          onClick={() => handleTabClick('VN')}
          disabled={!vnProductId}
          className={`
            whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors
            ${
              currentMarket === 'VN'
                ? 'border-[#222222] text-[#222222]'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }
            ${!vnProductId ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
          `}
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
            {!vnProductId && hasPair === false && <span className="text-xs text-gray-400">(없음)</span>}
          </span>
        </button>
      </nav>

    </div>
  );
};

export default ProductMarketTabs;
