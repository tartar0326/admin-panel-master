/**
 * 상품 목록 관리 커스텀 훅
 */

import { useState, useCallback } from 'react';
import { getFirstMarketId } from '@/utils/market-storage';
import { createISODateRange } from '@/utils/product-utils';
import { deleteProducts as deleteProductsAction } from '@/app/feature/products/actions';
import type { ProductListParams } from '@/app/feature/products/actions';
import { dataCache, createCacheKey } from '@/utils/data-cache';

export interface Product {
  id: string;
  name: string;
  brand: string;
  productCode: string; // 상품코드 (자동 생성)
  sku: string; // 판매자 상품코드
  category: {
    main: string;
    middle: string;
    sub: string;
  };
  price: number; // 판매가 (할인 전 원가)
  discountedPrice: number | null; // 할인가 (할인 금액, 현재가 = price - discountedPrice)
  currency: string;
  country: string; // 판매 국가 (KR/VN)
  stock: number;
  status: string;
  image: string;
  isSoldOut: boolean; // 품절 여부 (meta.isSoldOut)
  createdAt: string;
  updatedAt: string;
  hasKRVersion?: boolean; // KR 버전 존재 여부
  hasVNVersion?: boolean; // VN 버전 존재 여부
  // 그룹 정보 (전체 필터일 때 사용)
  isGroup?: boolean; // 그룹화된 상품인지 여부
  krProduct?: Omit<Product, 'isGroup' | 'krProduct' | 'vnProduct'>; // KR 상품 정보
  vnProduct?: Omit<Product, 'isGroup' | 'krProduct' | 'vnProduct'>; // VN 상품 정보
}

export const useProductList = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);

  const fetchProducts = useCallback(
    async (
      currentPage: number,
      itemsPerPage: number,
      selectedCountry: string,
      searchVal: ProductListParams,
      signal?: AbortSignal
    ): Promise<void> => {
      try {
        setLoading(true);

        const marketId = getFirstMarketId();

        if (!marketId) {
          console.error('❌ Market ID not found in session storage');
          setProducts([]);
          return;
        }

        const dateRange = createISODateRange(searchVal.createdFrom, searchVal.createdTo);

        const searchRequest: ProductListParams = {
          page: currentPage,
          limit: itemsPerPage,
          ...searchVal,
          country: selectedCountry,
          ...dateRange,
        };

        // ✅ 캐시 키 생성 (검색 조건 포함)
        const cacheKey = createCacheKey(
          'products',
          marketId,
          selectedCountry,
          currentPage,
          itemsPerPage,
          searchVal.search || '',
          searchVal.category || '',
          searchVal.status || '',
          searchVal.createdFrom || '',
          searchVal.createdTo || ''
        );

        // ✅ 캐시에서 데이터 확인 (2분 TTL)
        const cached = dataCache.get<{ products: Product[]; totalCount: number }>(cacheKey);
        if (cached) {
          setProducts(cached.products);
          setTotalCount(cached.totalCount);
          setLoading(false);
          return;
        }

        // 캐시에 없으면 API 호출
        const queryParams = new URLSearchParams();
        if (marketId) queryParams.append('marketId', marketId);
        if (searchRequest.page) queryParams.append('page', String(searchRequest.page));
        if (searchRequest.limit) queryParams.append('limit', String(searchRequest.limit));
        if (searchRequest.search) queryParams.append('search', searchRequest.search);
        if (searchRequest.category) queryParams.append('category', searchRequest.category);
        if (searchRequest.status) queryParams.append('status', searchRequest.status);
        if (searchRequest.country) queryParams.append('country', searchRequest.country);
        if (searchRequest.createdFrom) queryParams.append('createdFrom', searchRequest.createdFrom);
        if (searchRequest.createdTo) queryParams.append('createdTo', searchRequest.createdTo);

        const response = await fetch(`/api/products?${queryParams.toString()}`, { signal });

        // ✅ 요청이 취소되었는지 확인
        if (signal?.aborted) {
          return;
        }

        if (!response.ok) {
          throw new Error('Failed to fetch products');
        }

        const data = await response.json();

        const productsData = data.products as Product[];
        const totalCountData = data.pagination.count;

        // ✅ 캐시에 저장 (2분 TTL)
        dataCache.set(cacheKey, { products: productsData, totalCount: totalCountData }, 2 * 60 * 1000);

        setProducts(productsData);
        setTotalCount(totalCountData);
      } catch (error) {
        // AbortError는 언마운트/요청 취소 시 정상 동작이므로 로그하지 않음
        if (error instanceof Error && error.name === 'AbortError') {
          return;
        }
        console.error('❌ 상품 조회 오류:', error);
        setProducts([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const deleteProducts = useCallback(async (productIds: string[]): Promise<boolean> => {
    try {
      setLoading(true);

      const marketId = getFirstMarketId();

      if (!marketId) {
        console.error('❌ Market ID not found in session storage');
        return false;
      }

      await deleteProductsAction(productIds, marketId);

      return true;
    } catch (error) {
      console.error('❌ 상품 삭제 오류:', error);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    products,
    loading,
    totalCount,
    fetchProducts,
    deleteProducts,
  };
};
