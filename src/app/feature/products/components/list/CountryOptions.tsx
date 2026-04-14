import { useTranslation } from 'react-i18next';
import { COUNTRY_OPTIONS } from '@/app/feature/products/constants';

type Props = {
  handleCountryChange: (country: string) => void;
  selectedCountry: string;
};
export const CountryOptions = ({ handleCountryChange, selectedCountry }: Props) => {
  const { t } = useTranslation(['products']);

  const getCountryLabel = (country: string): string => {
    return t(`countries.${country}`);
  };

  return (
    <div className="responsive-content">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-700 mr-2">{t('list.filters.countryFilter')}</span>
          {COUNTRY_OPTIONS.map((country) => (
            <button
              key={country}
              onClick={() => handleCountryChange(country)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                selectedCountry === country ? 'bg-[#222222] text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {getCountryLabel(country)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
