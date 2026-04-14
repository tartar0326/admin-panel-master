'use client';

import { useEffect } from 'react';

/**
 * Updates the document title when country/category selection changes.
 */
export function useProductTitleUpdater(
  country: 'KR' | 'VN' | string,
  mainCategory: string,
  middleCategory: string,
  subCategory: string,
  getCategoryDisplayName: (tag: string) => string,
  _t: (key: string, options?: any) => string
): void {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const parts: string[] = ['상품 등록'];

    if (country === 'VN') {
      parts.push('VN');
    }

    if (subCategory) {
      parts.push(getCategoryDisplayName(subCategory));
    } else if (middleCategory) {
      parts.push(getCategoryDisplayName(middleCategory));
    } else if (mainCategory) {
      parts.push(getCategoryDisplayName(mainCategory));
    }

    document.title = parts.join(' | ');

    return () => {
      document.title = 'TEENZ Admin';
    };
  }, [country, mainCategory, middleCategory, subCategory, getCategoryDisplayName]);
}
