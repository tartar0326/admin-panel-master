/**
 * VN 상품 동기화 배너
 * VN 상품 수정 시 KR 값으로 초기화하는 기능 제공
 */

'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';
import { SyncVNFromKRResult } from '@/app/feature/products/types/sync.types';

interface VNSyncBannerProps {
  vnProductId: string;
  onSync: (syncedData: {
    display_name: string;
    display_price: number;
    discount: number;
    exchangeRate: number;
    nameKR: string;
    nameVN: string;
    material: string;
    countryOfOrigin: string;
    manufacturer: string;
    description: string;
    shippingCompany: string;
    marketAddressId: string;
    shippingDays: string;
    returnShippingFee: number;
    remoteAreaFee: number;
    optionGroups: unknown;
    optionCombinations: unknown;
  }) => void;
}

export const VNSyncBanner = ({ vnProductId, onSync }: VNSyncBannerProps) => {
  const { t } = useTranslation('products');
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSync = async () => {
    const confirmed = window.confirm(t('messages.confirmSyncMessage'));

    if (!confirmed) return;

    setIsSyncing(true);
    try {
      // API 호출로 변경
      const response = await fetch(`/api/products/${vnProductId}/sync-vn?useCurrentExchangeRate=true`);
      const result: SyncVNFromKRResult = await response.json();

      if (result.success && result.vnData) {
        onSync(result.vnData);
        alert(t('messages.syncSuccessMessage', { message: result.message || '' }));
      } else {
        alert(t('messages.syncFailedMessage', { error: result.error || '' }));
      }
    } catch (error) {
      console.error('동기화 에러:', error);
      alert(t('messages.syncError'));
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4 mb-6">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center space-x-2 mb-2">
            <Image
              src="https://flagcdn.com/24x18/vn.png"
              alt="VN flag"
              width={24}
              height={18}
              className="w-6 h-4.5 object-cover rounded"
              unoptimized
            />
            <h3 className="text-sm font-semibold text-blue-900">베트남 상품</h3>
          </div>
          <p className="text-sm text-blue-800 mb-1">이 상품은 한국(KR) 상품에서 복제되었습니다.</p>
          <p className="text-xs text-blue-600">KR 상품의 최신 정보를 반영하려면 아래 버튼을 클릭하세요.</p>
        </div>

        <button
          type="button"
          onClick={handleSync}
          disabled={isSyncing}
          className={`
            ml-4 px-4 py-2 text-sm font-medium rounded-md border transition-all
            ${
              isSyncing
                ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                : 'bg-white text-blue-700 border-blue-300 hover:bg-blue-50 hover:border-blue-400 shadow-sm'
            }
          `}
        >
          {isSyncing ? t('messages.syncing') : t('messages.krResetButton')}
        </button>
      </div>

      <div className="mt-3 pt-3 border-t border-blue-200">
        <p className="text-xs text-blue-700">
          <strong>주의:</strong> 초기화 시 제목, 가격, 할인액이 현재 환율 기준으로 재계산됩니다. 현지화된 내용(수동 수정
          사항)은 모두 초기화됩니다.
        </p>
      </div>
    </div>
  );
};

export default VNSyncBanner;
