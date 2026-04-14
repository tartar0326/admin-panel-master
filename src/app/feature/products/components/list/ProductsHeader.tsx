import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import Link from 'next/link';
import { memo, useEffect, useState } from 'react';
import { COUNTRY_OPTIONS } from '@/app/feature/products/constants';
import { KR, VN } from 'country-flag-icons/react/3x2';

// 쿠키에서 셀러 국가 읽기
const getSellerCountryFromCookie = (): 'KR' | 'VN' => {
  if (typeof window === 'undefined') return 'KR';
  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const [name, value] = cookie.trim().split('=');
    if (name === 'SELLER_COUNTRY') {
      return value === 'VN' ? 'VN' : 'KR';
    }
  }
  return 'KR';
};

type ProductsHeaderProps = {
  handleCountryChange: (country: string) => void;
  selectedCountry: string;
};

const COUNTRY_FLAGS: Record<string, React.ReactNode> = {
  korea: <KR className="w-5 h-3.5 !rounded-none" />,
  vietnam: <VN className="w-5 h-3.5 !rounded-none" />,
};

export const ProductsHeader = memo(({ handleCountryChange, selectedCountry }: ProductsHeaderProps) => {
  const { t } = useSafeTranslation(['products']);
  const [sellerCountry, setSellerCountry] = useState<'KR' | 'VN'>('KR');

  useEffect(() => {
    setSellerCountry(getSellerCountryFromCookie());
  }, []);

  const getCountryLabel = (country: string): string => {
    return t(`countries.${country}`);
  };

  // VN 셀러일 경우 표시할 국가 옵션 (베트남만)
  const visibleCountryOptions =
    sellerCountry === 'VN' ? COUNTRY_OPTIONS.filter((c) => c === 'vietnam') : COUNTRY_OPTIONS;

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div className="responsive-content flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold text-black">{t('titles.productManagement')}</h1>
          {/* VN 셀러는 국가 선택 탭 숨김 (베트남 상품만 표시) */}
          {sellerCountry === 'KR' && (
            <div className="flex items-center gap-0 bg-gray-50 rounded-lg p-1">
              {visibleCountryOptions.map((country) => {
                const isSelected = selectedCountry === country;
                return (
                  <button
                    key={country}
                    onClick={() => handleCountryChange(country)}
                    className={`relative flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium transition-all ${
                      isSelected
                        ? 'text-gray-900 bg-white shadow-sm'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-white'
                    }`}
                  >
                    <span className="flex items-center justify-center">{COUNTRY_FLAGS[country]}</span>
                    <span>{getCountryLabel(country)}</span>
                    {isSelected && (
                      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 rounded-t-full"></div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <Link href="/products/new" className="btn-primary px-4 py-2 rounded-lg inline-flex items-center gap-2 w-fit">
          {t('buttons.register', { ns: 'products' })}
        </Link>
      </div>
    </div>
  );
});

ProductsHeader.displayName = 'ProductsHeader';
