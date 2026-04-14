/**
 * 택배사 목록 관리 커스텀 훅
 */

import { useState, useEffect } from 'react';

export interface ShippingCompany {
  id: string | number;
  name: string;
  en_name: string;
  country: string;
}

export const useShippingCompanies = (country?: 'KR' | 'VN' | 'US' | 'JP' | 'CN') => {
  const [shippingCompanies, setShippingCompanies] = useState<ShippingCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadShippingCompanies = async () => {
      try {
        setLoading(true);
        // Replace Server Action with API call
        const response = await fetch(`/api/products/shipping-companies${country ? `?country=${country}` : ''}`);
        const result = await response.json();

        if (result.success && result.data) {
          setShippingCompanies(result.data);
        } else {
          setError(result.error || 'Failed to load shipping companies');
          console.error('Failed to load shipping companies:', result.error);
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Error loading shipping companies';
        setError(errorMessage);
        console.error('Error loading shipping companies:', err);
      } finally {
        setLoading(false);
      }
    };

    loadShippingCompanies();
  }, [country]);

  return {
    shippingCompanies,
    loading,
    error,
  };
};
