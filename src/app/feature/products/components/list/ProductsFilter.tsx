import { memo, useState, useEffect, useCallback } from 'react';
import { ProductListParams } from '@/app/feature/products/actions';
import { STATUS_OPTIONS } from '@/app/feature/products/constants';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { useDebouncedCallback } from '@/hooks/use-debounced-callback';
import { LocalizedDateInput } from '@/components/ui/LocalizedDateInput';
import { DatePresetButtons } from '@/components/ui/DatePresetButtons';

type Props = {
  fetchProducts: () => void;
  handleResetSearch: () => void;
  searchVal: ProductListParams;
  setSearchVal: (params: ProductListParams) => void;
};

export const ProductsFilter = memo(({ fetchProducts, handleResetSearch, setSearchVal, searchVal }: Props) => {
  const { t, i18n } = useSafeTranslation(['common', 'categories', 'products']);
  const [localSearch, setLocalSearch] = useState(searchVal.search || '');
  const dateInputLang = i18n?.language === 'vi' ? 'vi-VN' : i18n?.language === 'en' ? 'en-US' : 'ko-KR';

  // 외부에서 검색어 변경 시 (예: 초기화) 로컬 상태 동기화
  useEffect(() => {
    setLocalSearch(searchVal.search || '');
  }, [searchVal.search]);

  // 검색어 입력 디바운싱 (300ms)
  const debouncedUpdateSearch = useDebouncedCallback(
    (value: any) => {
      setSearchVal({ ...searchVal, search: value });
    },
    300,
    [searchVal, setSearchVal]
  );

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setLocalSearch(value);
      debouncedUpdateSearch(value);
    },
    [debouncedUpdateSearch]
  );

  const handleSearchClick = useCallback(() => {
    // 현재 입력된 검색어로 즉시 업데이트 (디바운스 무시)
    setSearchVal({ ...searchVal, search: localSearch });

    // 검색어가 변경되지 않았더라도 강제 검색 (새로고침)
    // 검색어가 변경되었다면 ProductList의 useEffect가 자동으로 fetchProducts를 호출함
    if (searchVal.search === localSearch) {
      fetchProducts();
    }
  }, [searchVal, localSearch, setSearchVal, fetchProducts]);

  return (
    <div className="responsive-content bg-white p-6 rounded-xl shadow-soft border border-gray-200">
      <div className="grid grid-cols-2 gap-x-8 gap-y-4">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('fields.productName', { ns: 'products' })}
            </label>
            <input
              type="text"
              placeholder={t('list.searchPlaceholder', { ns: 'products' })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={localSearch}
              onChange={handleSearchChange}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('list.columns.registrationDate', { ns: 'products' })}
            </label>
            <div className="flex gap-2 items-center max-[1190px]:flex-col max-[1190px]:gap-3">
              <LocalizedDateInput
                className="flex-1 min-[1191px]:flex-1 w-full px-4 py-2 h-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                value={searchVal.createdFrom || ''}
                max={searchVal.createdTo || undefined}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchVal({ ...searchVal, createdFrom: e.target.value })}
              />
              <span className="text-gray-500 min-[1191px]:block hidden">~</span>
              <LocalizedDateInput
                className="flex-1 min-[1191px]:flex-1 w-full px-4 py-2 h-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                value={searchVal.createdTo || ''}
                min={searchVal.createdFrom || undefined}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchVal({ ...searchVal, createdTo: e.target.value })}
              />
            </div>
            <DatePresetButtons
              onApply={(start: string, end: string) => setSearchVal({ ...searchVal, createdFrom: start, createdTo: end })}
            />
          </div>
        </div>
        <div className="flex flex-col justify-between space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('list.columns.status', { ns: 'products' })}
            </label>
            <div className="flex gap-4 h-10 items-center">
              {STATUS_OPTIONS.map((option) => (
                <label key={option.value} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="status"
                    value={option.value}
                    checked={searchVal.status === option.value}
                    onChange={(e) => setSearchVal({ ...searchVal, status: e.target.value })}
                    className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700">{t(option.labelKey, { ns: 'products' })}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">&nbsp;</label>
            <div className="flex gap-2">
              <button className="flex-1 btn-primary px-6 py-2 rounded-lg h-10" onClick={handleSearchClick}>
                {t('buttons.search', { ns: 'common' }) || 'Search'}
              </button>
              <button
                className="flex-1 px-6 py-2 rounded-lg h-10 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50"
                onClick={handleResetSearch}
              >
                {t('buttons.reset', { ns: 'common' })}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
ProductsFilter.displayName = 'ProductsFilter';
