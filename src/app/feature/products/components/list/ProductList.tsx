import DataTable, { PaginationProps } from '@/components/DataTable';
import DialogInfo from '@/components/ui/ConfirmDialog';
import { useCountry, type Country } from '@/contexts/CountryContext';
import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import {
  ProductListParams,
  checkLinkedProducts,
  bulkUpdateDisplayStatus,
  bulkUpdateSoldOutStatus,
  bulkRetranslateVNProducts,
  generateProductExcel,
  getProductDescriptionsForRerender,
  updateProductRenderedImage,
} from '@/app/feature/products/actions';
import {
  inspectDetailImages,
  getMarketsForInspect,
  getProductIdsByMarkets,
  type InspectResult,
  type MarketForInspect,
} from '@/app/feature/products/actions/inspect-detail-images';
import {
  inspectOptionTranslations,
  type OptionInspectResult,
} from '@/app/feature/products/actions/inspect-option-translations';
import { useProductList, type Product } from '@/app/feature/products/hooks/useProductList';
import { DEFAULT_SEARCH_VALUES, DEFAULT_PAGINATION } from '@/app/feature/products/constants';
import { ProductsFilter } from './ProductsFilter';
import { ProductsAction } from './ProductsAction';
import { ProductsHeader } from './ProductsHeader';
import { ProductListContext } from './ProductListContext';
import { useProductColumns } from './hooks/useProductColumns';
import { toast } from '@/utils/toast';
import { dataCache } from '@/utils/data-cache';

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

const ProductListComponent = (): React.ReactElement => {
  const { selectedCountry: contextCountry, setSelectedCountry } = useCountry();
  const [sellerCountry, setSellerCountry] = useState<'KR' | 'VN'>('KR');

  // 셀러 국가 감지 (컴포넌트 마운트 시)
  useEffect(() => {
    setSellerCountry(getSellerCountryFromCookie());
  }, []);

  // 상품 목록에서는 'all'을 'korea'로 변환 (기본값)
  // VN 셀러는 항상 'vietnam' 상품만 표시
  // 타입 안전성을 위해 명시적 변환
  const selectedCountry: 'korea' | 'vietnam' = useMemo(() => {
    // VN 셀러는 항상 베트남 상품만 표시
    if (sellerCountry === 'VN') {
      return 'vietnam';
    }
    // KR 셀러는 선택된 국가 사용 (all은 korea로 변환)
    return (contextCountry === 'all' ? 'korea' : contextCountry) as 'korea' | 'vietnam';
  }, [sellerCountry, contextCountry]);
  //const { flattenCategories, loading: categoriesLoading } = useCategory();
  const { t, ready: translationsReady } = useSafeTranslation('products');

  // 커스텀 훅 사용
  const {
    products,
    loading,
    totalCount,
    fetchProducts: fetchProductsFromHook,
    deleteProducts: deleteProductsFromHook,
  } = useProductList();

  // 상태
  const [currentPage, setCurrentPage] = useState<number>(DEFAULT_PAGINATION.currentPage);
  const [itemsPerPage, setItemsPerPage] = useState<number>(DEFAULT_PAGINATION.itemsPerPage);
  const [selectedProducts, setSelectedProducts] = useState<Product[]>([]);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showInfoDialog, setShowInfoDialog] = useState(false);
  const [searchVal, setSearchVal] = useState<ProductListParams>(DEFAULT_SEARCH_VALUES);
  const [actionLoading, setActionLoading] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [selectedProductEmpty, setSelectedProductEmpty] = useState<boolean>(false);
  const [fetchTrigger, setFetchTrigger] = useState(0);

  // ✅ AbortController를 위한 ref
  const abortControllerRef = useRef<AbortController | null>(null);
  const isFirstRender = useRef(true);

  // ⚡ Performance: Cache for expanded row wrappers to maintain referential stability
  // This prevents unnecessary re-renders of expanded rows when other groups are toggled
  const expandedRowCache = useRef<Map<string, { wrapper: Product & { originalId: string }; originalRef: unknown }>>(
    new Map()
  );
  const prevProductsRef = useRef(products);

  // Clear cache if products array reference changes (e.g., new fetch)
  if (prevProductsRef.current !== products) {
    expandedRowCache.current.clear();
    prevProductsRef.current = products;
  }

  // Reset selectedProductEmpty flag after DataTable has cleared selection
  useEffect(() => {
    if (selectedProductEmpty && selectedProducts.length === 0) {
      setSelectedProductEmpty(false);
    }
  }, [selectedProductEmpty, selectedProducts]);

  // 상품 데이터 불러오기 (useCallback으로 최적화)
  // ⚠️ fetchProductsFromHook은 useProductList에서 useCallback으로 안정적으로 관리됨
  const fetchProducts = useCallback(async () => {
    // ✅ 이전 요청 취소
    if (abortControllerRef.current) {
      abortControllerRef.current.abort(new DOMException('Request superseded', 'AbortError'));
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await fetchProductsFromHook(currentPage, itemsPerPage, selectedCountry, searchVal, controller.signal);
      if (!controller.signal.aborted) {
        setSelectedProducts([]);
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        return; // 취소된 요청은 무시
      }
      throw error;
    }
  }, [currentPage, itemsPerPage, selectedCountry, searchVal, fetchProductsFromHook]);

  // ✅ Pagination & Country change: Fetch immediately (no debounce)
  // fetchTrigger: 액션 핸들러 완료 후 최신 selectedCountry로 재조회하기 위한 트리거
  useEffect(() => {
    fetchProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, itemsPerPage, selectedCountry, fetchTrigger]);

  // ✅ Search change: Fetch immediately (debouncing handled in ProductsFilter)
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    fetchProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchVal]);

  // ✅ 컴포넌트 언마운트 시 요청 취소 (reason 전달 시 "aborted without reason" 콘솔 에러 방지)
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort(new DOMException('Component unmounted', 'AbortError'));
      }
    };
  }, []);

  // 삭제 버튼 클릭 핸들러 (useCallback으로 최적화)
  const handleDeleteClick = useCallback(() => {
    if (selectedProducts.length > 0) {
      setShowDeleteDialog(true);
    }
  }, [selectedProducts.length]);

  // ✅ 선택된 상품들의 실제 ID 추출 (그룹 상품 포함) - flatMap으로 최적화
  const extractProductIds = useCallback((selectedProds: Product[]): string[] => {
    return selectedProds.flatMap((prod) => {
      // 확장된 상품인 경우 originalId 사용
      if (prod.id.startsWith('expanded-')) {
        const originalId = (prod as Product & { originalId?: string }).originalId;
        return originalId ? [originalId] : [];
      }
      // 그룹 상품인 경우 내부의 모든 상품 ID 추출
      if (prod.isGroup) {
        return [...(prod.krProduct ? [prod.krProduct.id] : []), ...(prod.vnProduct ? [prod.vnProduct.id] : [])];
      }
      // 일반 상품
      return [prod.id];
    });
  }, []);

  // 실제 선택된 상품의 개수 계산 (그룹 내 상품 포함)
  const actualSelectedCount = useMemo(() => {
    return extractProductIds(selectedProducts).length;
  }, [selectedProducts, extractProductIds]);

  // 선택된 상품 삭제 (useCallback으로 최적화)
  const deleteSelectedProducts = useCallback(async () => {
    setShowDeleteDialog(false);

    // 삭제 전 연동 상품 확인
    const idsToDelete = extractProductIds(selectedProducts);
    const checkResult = await checkLinkedProducts(idsToDelete);

    if (!checkResult.success) {
      toast.error(checkResult.error || t('messages.errorOccurred'));
      return;
    }

    if (!checkResult.canDelete) {
      toast.error(checkResult.message || t('messages.cannotDeleteLinkedProducts'));
      return;
    }

    const success = await deleteProductsFromHook(idsToDelete);

    if (success) {
      setSelectedProductEmpty(true);
      dataCache.deletePattern(/^products:/);
      setFetchTrigger((prev) => prev + 1);
      setShowInfoDialog(true);
    }
  }, [t, selectedProducts, deleteProductsFromHook, extractProductIds]);

  // 검색 초기화 핸들러 (useCallback으로 최적화)
  const handleResetSearch = useCallback(async () => {
    setSearchVal(DEFAULT_SEARCH_VALUES);
    setCurrentPage(1);
    // 명시적으로 초기화된 값으로 즉시 fetch
    await fetchProductsFromHook(1, itemsPerPage, selectedCountry, DEFAULT_SEARCH_VALUES);
    setSelectedProducts([]);
  }, [fetchProductsFromHook, itemsPerPage, selectedCountry]);

  // 국가 변경 핸들러 (useCallback으로 최적화)
  const handleCountryChange = useCallback(
    (country: string) => {
      // 'all'은 'korea'로 변환
      const normalizedCountry = country === 'all' ? 'korea' : country;
      setSelectedCountry(normalizedCountry as Country);
      setCurrentPage(1);
    },
    [setSelectedCountry]
  );

  // 상품 복제 핸들러 (임시 비활성화)
  // const handleCloneProduct = useCallback(
  //   async (productId: string, targetCountry: 'KR' | 'VN') => {
  //     ...
  //   },
  //   [fetchProducts]
  // );

  // 상품번호 초기화 핸들러 (제거됨)
  // const handleResetProductCodes = useCallback(async () => {
  //   ...
  // }, [fetchProducts]);

  // 그룹 확장/축소 핸들러
  const toggleGroup = useCallback((groupId: string) => {
    setExpandedGroups((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(groupId)) {
        newSet.delete(groupId);
      } else {
        newSet.add(groupId);
      }
      return newSet;
    });
  }, []);

  const contextValue = useMemo(
    () => ({
      expandedGroups,
      toggleGroup,
    }),
    [expandedGroups, toggleGroup]
  );

  // 진열 상태 일괄 변경
  const handleDisplayStatusChange = useCallback(
    async (isActive: boolean) => {
      if (selectedProducts.length === 0) return;

      setActionLoading(true);
      const productIds = extractProductIds(selectedProducts);
      const result = await bulkUpdateDisplayStatus(productIds, isActive);

      if (result.success) {
        toast.success(t('messages.displayStatusChanged', { count: productIds.length }));
        setSelectedProducts([]);
        setSelectedProductEmpty(true);
        dataCache.deletePattern(/^products:/);
        setFetchTrigger((prev) => prev + 1);
      } else {
        toast.error(result.error || t('messages.displayStatusChangeFailed'));
      }
      setActionLoading(false);
    },
    [t, selectedProducts, extractProductIds]
  );

  // 품절 상태 일괄 변경
  const handleSoldOutStatusChange = useCallback(
    async (isSoldOut: boolean) => {
      if (selectedProducts.length === 0) return;

      setActionLoading(true);
      const productIds = extractProductIds(selectedProducts);
      const result = await bulkUpdateSoldOutStatus(productIds, isSoldOut);

      if (result.success) {
        toast.success(t('messages.soldOutStatusChanged', { count: productIds.length }));
        setSelectedProducts([]);
        setSelectedProductEmpty(true);
        dataCache.deletePattern(/^products:/);
        setFetchTrigger((prev) => prev + 1);
      } else {
        toast.error(result.error || t('messages.soldOutStatusChangeFailed'));
      }
      setActionLoading(false);
    },
    [t, selectedProducts, extractProductIds]
  );

  // 엑셀 다운로드
  const handleExcelDownload = useCallback(async () => {
    if (selectedProducts.length === 0) return;

    setActionLoading(true);
    const productIds = extractProductIds(selectedProducts);
    const result = await generateProductExcel(productIds);

    if (result.success && result.data) {
      // CSV 형식으로 다운로드
      const headers = Object.keys(result.data[0]);
      const csvContent = [
        headers.join(','),
        ...result.data.map((row) =>
          headers
            .map((header) => {
              const value = (row as Record<string, unknown>)[header];
              return typeof value === 'string' && value.includes(',') ? `"${value}"` : value;
            })
            .join(',')
        ),
      ].join('\n');

      // BOM 추가하여 한글 깨짐 방지
      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `products_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // 메모리 누수 방지: Blob URL 해제
      URL.revokeObjectURL(url);

      toast.success(t('messages.downloadComplete', { count: productIds.length }));
    } else {
      toast.error(result.error || t('messages.excelDownloadFailed'));
    }
    setActionLoading(false);
  }, [t, selectedProducts, extractProductIds]);

  // 렌더링 갱신 (HTML → 이미지 다시 렌더링)
  const handleMigrateImages = useCallback(async () => {
    if (selectedProducts.length === 0) return;

    setActionLoading(true);
    const productIds = extractProductIds(selectedProducts);

    toast.info(t('messages.renderStart', { count: productIds.length }));

    // 1. 서버에서 상품들의 HTML 콘텐츠 조회
    const fetchResult = await getProductDescriptionsForRerender(productIds);

    if (!fetchResult.success || !fetchResult.products || fetchResult.products.length === 0) {
      toast.error(fetchResult.error || t('messages.loadProductInfoFailed'));
      setActionLoading(false);
      return;
    }

    const sellerId = fetchResult.sellerId;
    let successCount = 0;
    let failedCount = 0;
    let skippedCount = 0;

    // ⚡ Dynamic import for better performance
    const { renderHTMLToImage } = await import('@/utils/render-html-to-image');

    // 2. 각 상품에 대해 클라이언트에서 렌더링 수행
    for (const product of fetchResult.products) {
      try {
        if (!product.htmlContent) {
          skippedCount++;
          continue;
        }

        toast.info(`${t('messages.rendering')}: ${product.productId.slice(-6)}...`);

        // 클라이언트에서 HTML → 이미지 렌더링
        const rendered = await renderHTMLToImage(product.htmlContent, sellerId || '');

        if (rendered && rendered.url) {
          // 서버에서 DB 업데이트 및 이미지 마이그레이션
          const updateResult = await updateProductRenderedImage(
            product.productId,
            rendered.url,
            rendered.width,
            rendered.height,
            product.marketId,
            rendered.format
          );

          if (updateResult.success) {
            successCount++;
          } else {
            failedCount++;
            console.error(`Failed to update ${product.productId}:`, updateResult.error);
          }
        } else {
          failedCount++;
        }
      } catch (error) {
        console.error(`Render error for ${product.productId}:`, error);
        failedCount++;
      }
    }

    // 3. 결과 표시
    if (successCount > 0) {
      toast.success(t('messages.renderComplete', { count: successCount }));
      // 캐시 무효화 및 목록 새로고침
      dataCache.deletePattern(/^products:/);
      await fetchProducts();
    }
    if (skippedCount > 0) {
      toast.info(t('messages.noHtmlContent', { count: skippedCount }));
    }
    if (failedCount > 0) {
      toast.error(t('messages.renderFailed', { count: failedCount }));
    }

    setActionLoading(false);
  }, [t, selectedProducts, extractProductIds, fetchProducts]);

  // VN 상품 일괄 재번역
  const [isBulkRetranslating, setIsBulkRetranslating] = useState(false);

  // 상세 이미지 검사
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectResults, setInspectResults] = useState<InspectResult[] | null>(null);
  const [showInspectMarketModal, setShowInspectMarketModal] = useState(false);
  const [inspectMarkets, setInspectMarkets] = useState<MarketForInspect[]>([]);
  const [selectedMarketIds, setSelectedMarketIds] = useState<Set<string>>(new Set());
  const [marketsLoading, setMarketsLoading] = useState(false);

  // 옵션 번역 체크
  const [isInspectingOptions, setIsInspectingOptions] = useState(false);
  const [optionInspectResults, setOptionInspectResults] = useState<OptionInspectResult[] | null>(null);
  const [showOptionInspectMarketModal, setShowOptionInspectMarketModal] = useState(false);
  const [optionInspectMarkets, setOptionInspectMarkets] = useState<MarketForInspect[]>([]);
  const [selectedOptionMarketIds, setSelectedOptionMarketIds] = useState<Set<string>>(new Set());
  const [optionMarketsLoading, setOptionMarketsLoading] = useState(false);

  const handleBulkRetranslate = useCallback(async () => {
    if (selectedProducts.length === 0) return;

    const vnProducts = selectedProducts.filter(
      (p) => p.country === 'VN' || p.productCode?.endsWith('-VN')
    );

    if (vnProducts.length === 0) {
      toast.error(t('messages.noVNProductsSelected'));
      return;
    }

    setIsBulkRetranslating(true);
    setActionLoading(true);

    toast.info(t('messages.bulkRetranslateStart', { count: vnProducts.length }));

    const productIds = vnProducts.map((p) => {
      const expanded = p as Product & { originalId?: string };
      return expanded.originalId || p.id;
    });

    const result = await bulkRetranslateVNProducts(productIds);

    if (result.successCount > 0) {
      toast.success(t('messages.bulkRetranslateSuccess', { count: result.successCount }));
    }
    if (result.skippedCount > 0) {
      toast.info(t('messages.bulkRetranslateSkipped', { count: result.skippedCount }));
    }
    if (result.failedCount > 0) {
      toast.error(t('messages.bulkRetranslateFailed', { count: result.failedCount }));
    }

    setSelectedProducts([]);
    setSelectedProductEmpty(true);
    dataCache.deletePattern(/^products:/);
    setFetchTrigger((prev) => prev + 1);
    setIsBulkRetranslating(false);
    setActionLoading(false);
  }, [t, selectedProducts, extractProductIds]);

  // 상세 이미지 검사
  const handleInspectImages = useCallback(async () => {
    setMarketsLoading(true);
    setShowInspectMarketModal(true);
    try {
      const markets = await getMarketsForInspect();
      setInspectMarkets(markets);
      setSelectedMarketIds(new Set(markets.map((m) => m.id)));
    } catch {
      toast.error('마켓 목록을 불러오지 못했습니다.');
      setShowInspectMarketModal(false);
    } finally {
      setMarketsLoading(false);
    }
  }, []);

  const handleStartInspect = useCallback(async () => {
    setShowInspectMarketModal(false);
    setIsInspecting(true);

    try {
      let targetIds: string[];

      if (selectedProducts.length > 0) {
        // 선택된 상품 중 해당 마켓 필터 (Product에 marketId 없으므로 서버에서 재조회)
        const allSelected = extractProductIds(selectedProducts);
        // 선택된 마켓의 전체 상품 ID 조회 후 교집합
        const marketProductIds = await getProductIdsByMarkets([...selectedMarketIds]);
        const marketSet = new Set(marketProductIds);
        targetIds = allSelected.filter((id) => marketSet.has(id));
        if (targetIds.length === 0) {
          // 마켓 필터 적용 불가 시 선택된 상품 전체 검사
          targetIds = allSelected;
        }
      } else {
        targetIds = await getProductIdsByMarkets([...selectedMarketIds]);
      }

      if (targetIds.length === 0) {
        toast.info('검사할 상품이 없습니다.');
        setIsInspecting(false);
        return;
      }

      toast.info(`${targetIds.length}개 상품 검사 중...`);
      const results = await inspectDetailImages(targetIds);
      setInspectResults(results);
    } catch (e) {
      toast.error(`검사 중 오류: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setIsInspecting(false);
    }
  }, [selectedProducts, selectedMarketIds, extractProductIds]);

  // 옵션 번역 체크
  const handleInspectOptions = useCallback(async () => {
    setOptionMarketsLoading(true);
    setShowOptionInspectMarketModal(true);
    try {
      const markets = await getMarketsForInspect();
      setOptionInspectMarkets(markets);
      setSelectedOptionMarketIds(new Set(markets.map((m) => m.id)));
    } catch {
      toast.error('마켓 목록을 불러오지 못했습니다.');
      setShowOptionInspectMarketModal(false);
    } finally {
      setOptionMarketsLoading(false);
    }
  }, []);

  const handleStartOptionInspect = useCallback(async () => {
    setShowOptionInspectMarketModal(false);
    setIsInspectingOptions(true);

    try {
      let targetIds: string[];

      if (selectedProducts.length > 0) {
        const allSelected = extractProductIds(selectedProducts);
        const marketProductIds = await getProductIdsByMarkets([...selectedOptionMarketIds]);
        const marketSet = new Set(marketProductIds);
        targetIds = allSelected.filter((id) => marketSet.has(id));
        if (targetIds.length === 0) {
          targetIds = allSelected;
        }
      } else {
        targetIds = await getProductIdsByMarkets([...selectedOptionMarketIds]);
      }

      if (targetIds.length === 0) {
        toast.info('체크할 상품이 없습니다.');
        setIsInspectingOptions(false);
        return;
      }

      toast.info(`${targetIds.length}개 상품 옵션 번역 체크 중...`);
      const results = await inspectOptionTranslations(targetIds);
      setOptionInspectResults(results);
    } catch (e) {
      toast.error(`체크 중 오류: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setIsInspectingOptions(false);
    }
  }, [selectedProducts, selectedOptionMarketIds, extractProductIds]);

  // 테이블 컬럼 - useProductColumns 훅 사용 (코드 재사용 및 memo 최적화)
  const columns = useProductColumns({
    t,
    selectedCountry,
  });

  // 행 스타일 클래스 결정 (useCallback으로 최적화)
  const getRowClassName = useCallback((row: Product) => {
    // 그룹화된 상품인 경우
    if (row.isGroup) {
      return 'bg-gradient-to-r from-blue-50/50 to-indigo-50/30 border-l-4 border-l-blue-600 font-medium';
    }
    // 확장된 하위 상품인 경우
    if (row.id.startsWith('expanded-')) {
      return 'bg-blue-50/20';
    }
    // 품절 상품인 경우 미묘한 빨간색 힌트
    if (row.isSoldOut) {
      return 'bg-red-50/20';
    }
    // 진열 중지 상품인 경우 미묘한 회색 힌트
    if (row.status === 'stopped') {
      return 'bg-gray-50/30';
    }
    return '';
  }, []);

  // 페이지 변경 핸들러 (useCallback으로 최적화)
  const handlePageChange = useCallback((p: PaginationProps) => {
    setCurrentPage(p.currentPage);
    setItemsPerPage(p.rowsPerPage || 10);
  }, []);

  // 선택 변경 핸들러 (useCallback으로 최적화)
  const handleSelectionChange = useCallback((rows: Product[]) => {
    setSelectedProducts(rows);
  }, []);

  // 페이지네이션 객체 메모이제이션 (DataTable 리렌더링 방지)
  const paginationProps = useMemo(
    () => ({
      total: totalCount,
      currentPage,
      rowsPerPage: itemsPerPage,
      onPageChange: handlePageChange,
    }),
    [totalCount, currentPage, itemsPerPage, handlePageChange]
  );

  // 확장된 상품들을 포함한 dataSource 생성
  const expandedDataSource = useMemo(() => {
    const result: Product[] = [];

    products.forEach((product) => {
      result.push(product);

      // 그룹화된 상품이고 확장된 경우, 하위 상품들 추가
      if (product.isGroup && expandedGroups.has(product.id)) {
        if (product.krProduct) {
          const cacheKey = `expanded-${product.id}-kr`;
          const subProduct = product.krProduct;
          let cached = expandedRowCache.current.get(cacheKey);

          // If cache miss or underlying object changed, create new wrapper
          if (!cached || cached.originalRef !== subProduct) {
            const wrapper = {
              ...subProduct,
              id: cacheKey, // 테이블 행 구분용 ID
              originalId: subProduct.id, // 실제 상품 ID 저장
            } as Product & { originalId: string };
            cached = { wrapper, originalRef: subProduct };
            expandedRowCache.current.set(cacheKey, cached);
          }
          result.push(cached.wrapper);
        }
        if (product.vnProduct) {
          const cacheKey = `expanded-${product.id}-vn`;
          const subProduct = product.vnProduct;
          let cached = expandedRowCache.current.get(cacheKey);

          if (!cached || cached.originalRef !== subProduct) {
            const wrapper = {
              ...subProduct,
              id: cacheKey, // 테이블 행 구분용 ID
              originalId: subProduct.id, // 실제 상품 ID 저장
            } as Product & { originalId: string };
            cached = { wrapper, originalRef: subProduct };
            expandedRowCache.current.set(cacheKey, cached);
          }
          result.push(cached.wrapper);
        }
      }
    });

    return result;
  }, [products, expandedGroups]);

  // 번역 파일 로딩 중 - 스켈레톤 UI
  if (!translationsReady) {
    return (
      <div className="px-6 pt-4 pb-6 space-y-4">
        {/* 헤더 스켈레톤 */}
        <div className="flex items-center justify-between">
          <div className="h-8 w-32 bg-gray-200 rounded animate-pulse" />
          <div className="flex gap-2">
            <div className="h-10 w-16 bg-gray-200 rounded animate-pulse" />
            <div className="h-10 w-16 bg-gray-200 rounded animate-pulse" />
          </div>
        </div>
        {/* 필터 스켈레톤 */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex gap-4">
            <div className="h-10 flex-1 bg-gray-200 rounded animate-pulse" />
            <div className="h-10 w-24 bg-gray-200 rounded animate-pulse" />
          </div>
        </div>
        {/* 테이블 스켈레톤 */}
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="bg-gray-50 border-b border-gray-200 p-4 grid grid-cols-6 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-4 bg-gray-200 rounded animate-pulse" />
            ))}
          </div>
          {[...Array(8)].map((_, rowIndex) => (
            <div key={rowIndex} className="p-4 grid grid-cols-6 gap-4 border-b border-gray-100">
              {[...Array(6)].map((_, colIndex) => (
                <div key={colIndex} className="h-4 bg-gray-200 rounded animate-pulse" />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <ProductListContext.Provider value={contextValue}>
      <div className="px-6 pt-4 pb-6 space-y-4">
        <ProductsHeader handleCountryChange={handleCountryChange} selectedCountry={selectedCountry} />
        <ProductsFilter
          fetchProducts={fetchProducts}
          handleResetSearch={handleResetSearch}
          searchVal={searchVal}
          setSearchVal={setSearchVal}
        />
        <ProductsAction
          selectedProducts={selectedProducts}
          actualSelectedCount={actualSelectedCount}
          handleDeleteClick={handleDeleteClick}
          handleDisplayStatusChange={handleDisplayStatusChange}
          handleSoldOutStatusChange={handleSoldOutStatusChange}
          handleExcelDownload={handleExcelDownload}
          handleMigrateImages={handleMigrateImages}
          handleBulkRetranslate={handleBulkRetranslate}
          isBulkRetranslating={isBulkRetranslating}
          selectedCountry={selectedCountry}
          handleInspectImages={handleInspectImages}
          isInspecting={isInspecting}
          handleInspectOptions={handleInspectOptions}
          isInspectingOptions={isInspectingOptions}
        />
        {actionLoading && (
          <div className="flex items-center justify-center py-4">
            <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
            <span className="ml-2 text-sm text-gray-600">{t('new.processing')}</span>
          </div>
        )}
        <div>
          <DataTable
            enableSelection
            loading={loading}
            dataSource={expandedDataSource}
            columns={columns}
            rowHeight="large"
            pagination={paginationProps}
            onSelectionChange={handleSelectionChange}
            selectedRows={selectedProducts}
            clearSelection={selectedProductEmpty}
            getRowClassName={getRowClassName}
          />
        </div>

        <DialogInfo
          isOpen={showDeleteDialog}
          type="confirm"
          handleCancel={() => setShowDeleteDialog(false)}
          message={t('list.confirmDelete', { count: selectedProducts.length })}
          handleOk={deleteSelectedProducts}
          cancelText={t('buttons.cancel')}
          confirmText={t('buttons.ok')}
        />
        <DialogInfo
          isOpen={showInfoDialog}
          type="info"
          handleOk={() => setShowInfoDialog(false)}
          message={t('list.deleteSuccess')}
          confirmText={t('buttons.ok')}
        />

        {/* 마켓 선택 모달 */}
        {showInspectMarketModal && (
          <InspectMarketModal
            markets={inspectMarkets}
            loading={marketsLoading}
            selectedMarketIds={selectedMarketIds}
            onToggleMarket={(id) =>
              setSelectedMarketIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onSelectAll={() => setSelectedMarketIds(new Set(inspectMarkets.map((m) => m.id)))}
            onDeselectAll={() => setSelectedMarketIds(new Set())}
            onConfirm={handleStartInspect}
            onClose={() => setShowInspectMarketModal(false)}
          />
        )}

        {/* 검사 결과 모달 */}
        {inspectResults !== null && (
          <InspectResultModal
            results={inspectResults}
            onClose={() => setInspectResults(null)}
          />
        )}

        {/* 옵션 번역 체크 - 마켓 선택 모달 */}
        {showOptionInspectMarketModal && (
          <InspectMarketModal
            markets={optionInspectMarkets}
            loading={optionMarketsLoading}
            selectedMarketIds={selectedOptionMarketIds}
            onToggleMarket={(id) =>
              setSelectedOptionMarketIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onSelectAll={() => setSelectedOptionMarketIds(new Set(optionInspectMarkets.map((m) => m.id)))}
            onDeselectAll={() => setSelectedOptionMarketIds(new Set())}
            onConfirm={handleStartOptionInspect}
            onClose={() => setShowOptionInspectMarketModal(false)}
          />
        )}

        {/* 옵션 번역 체크 결과 모달 */}
        {optionInspectResults !== null && (
          <OptionInspectResultModal
            results={optionInspectResults}
            onClose={() => setOptionInspectResults(null)}
          />
        )}
      </div>
    </ProductListContext.Provider>
  );
};

// ⚠️ React.memo로 불필요한 리렌더링 방지
export const ProductList = React.memo(ProductListComponent);

// ────────────────────────────────────────────────
// 마켓 선택 모달
// ────────────────────────────────────────────────
interface InspectMarketModalProps {
  markets: MarketForInspect[];
  loading: boolean;
  selectedMarketIds: Set<string>;
  onToggleMarket: (id: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onConfirm: () => void;
  onClose: () => void;
}

function InspectMarketModal({
  markets,
  loading,
  selectedMarketIds,
  onToggleMarket,
  onSelectAll,
  onDeselectAll,
  onConfirm,
  onClose,
}: InspectMarketModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-gray-900">검사할 마켓 선택</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
        </div>
        {loading ? (
          <div className="flex justify-center py-6">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" />
          </div>
        ) : (
          <>
            <div className="flex gap-2 text-sm">
              <button onClick={onSelectAll} className="text-blue-600 hover:underline">전체 선택</button>
              <span className="text-gray-300">|</span>
              <button onClick={onDeselectAll} className="text-gray-500 hover:underline">전체 해제</button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-2 border border-gray-200 rounded-lg p-3">
              {markets.map((m) => (
                <label key={m.id} className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 rounded px-2 py-1">
                  <input
                    type="checkbox"
                    checked={selectedMarketIds.has(m.id)}
                    onChange={() => onToggleMarket(m.id)}
                    className="w-4 h-4 text-blue-600 rounded border-gray-300"
                  />
                  <span className="text-sm text-gray-800">{m.enName}</span>
                  <span className="text-xs text-gray-400 font-mono ml-auto">{m.id.slice(-8)}</span>
                </label>
              ))}
            </div>
            <p className="text-xs text-gray-500">
              {selectedMarketIds.size}개 마켓 선택됨
            </p>
          </>
        )}
        <div className="flex gap-2 justify-end pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            취소
          </button>
          <button
            onClick={onConfirm}
            disabled={selectedMarketIds.size === 0 || loading}
            className="px-4 py-2 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
          >
            검사 시작
          </button>
        </div>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────
// 검사 결과 모달
// ────────────────────────────────────────────────
interface InspectResultModalProps {
  results: InspectResult[];
  onClose: () => void;
}

function InspectResultModal({ results, onClose }: InspectResultModalProps) {
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());

  const okCount = results.filter((r) => r.status === 'ok').length;
  const failCount = results.length - okCount;

  // 마켓별 그룹핑
  const byMarket = React.useMemo(() => {
    const map = new Map<string, { name: string; results: InspectResult[] }>();
    for (const r of results) {
      const key = r.marketId || 'unknown';
      if (!map.has(key)) map.set(key, { name: r.marketName || key, results: [] });
      map.get(key)!.results.push(r);
    }
    return [...map.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));
  }, [results]);

  const toggleExpand = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        {/* 헤더 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h3 className="text-lg font-bold text-gray-900">
              상세 이미지 검사 결과 ({results.length}개 상품)
            </h3>
            <div className="flex gap-2 mt-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full font-medium">
                ✅ 정상 {okCount}개
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full font-medium">
                ❌ 문제 {failCount}개
              </span>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
        </div>

        {/* 본문 */}
        <div className="overflow-y-auto flex-1 px-6 py-4 space-y-6">
          {byMarket.map(([marketId, { name, results: mResults }]) => {
            const mOk = mResults.filter((r) => r.status === 'ok').length;
            const mFail = mResults.length - mOk;
            return (
              <div key={marketId}>
                <div className="flex items-center gap-3 mb-2">
                  <h4 className="font-semibold text-gray-800">{name}</h4>
                  <span className="text-xs text-gray-500">
                    정상 {mOk} / 문제 {mFail}
                  </span>
                </div>
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium text-gray-600 w-52">상품 ID</th>
                        <th className="px-3 py-2 text-center font-medium text-gray-600 w-20">청크 수</th>
                        <th className="px-3 py-2 text-center font-medium text-gray-600 w-24">상태</th>
                        <th className="px-3 py-2 text-left font-medium text-gray-600">상세</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mResults.map((r) => (
                        <React.Fragment key={r.productId}>
                          <tr className={`border-t border-gray-100 ${r.status === 'ok' ? '' : 'bg-red-50/30'}`}>
                            <td className="px-3 py-2 font-mono text-xs text-gray-700 select-all">
                              {r.productId}
                            </td>
                            <td className="px-3 py-2 text-center text-gray-600">{r.chunkCount}</td>
                            <td className="px-3 py-2 text-center">
                              {r.status === 'ok' ? (
                                <span className="text-green-600 font-medium">✅ 정상</span>
                              ) : (
                                <span className="text-red-600 font-medium">❌ 문제</span>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              {r.status !== 'ok' && (
                                <button
                                  onClick={() => toggleExpand(r.productId)}
                                  className="text-xs text-blue-600 hover:underline"
                                >
                                  {expanded.has(r.productId) ? '▲ 접기' : '▼ 펼치기'}
                                  {' '}({r.issues.length}개 이슈)
                                </button>
                              )}
                            </td>
                          </tr>
                          {r.status !== 'ok' && expanded.has(r.productId) && (
                            <tr className="border-t border-gray-100 bg-red-50/20">
                              <td colSpan={4} className="px-4 py-3 space-y-3">
                                {/* 이슈 목록 */}
                                <ul className="space-y-1">
                                  {r.issues.map((issue, i) => (
                                    <li key={i} className="flex items-start gap-2 text-xs">
                                      <span className="font-mono bg-red-100 text-red-700 px-1.5 py-0.5 rounded shrink-0">
                                        {issue.code}
                                      </span>
                                      <span className="text-gray-700">{issue.message}</span>
                                    </li>
                                  ))}
                                </ul>
                                {/* 원본 JSON */}
                                {r.rawDescriptionData != null && (
                                  <details className="text-xs">
                                    <summary className="cursor-pointer text-gray-500 hover:text-gray-700 font-medium">
                                      description_data 원본 보기
                                    </summary>
                                    <pre className="mt-2 p-3 bg-gray-900 text-green-400 rounded-lg overflow-x-auto text-[11px] leading-relaxed max-h-64">
                                      {JSON.stringify(r.rawDescriptionData, null, 2)}
                                    </pre>
                                  </details>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>

        {/* 푸터 */}
        <div className="border-t border-gray-200 px-6 py-4 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 text-sm text-white bg-gray-800 rounded-lg hover:bg-gray-700"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────
// 옵션 번역 체크 결과 모달
// ────────────────────────────────────────────────
interface OptionInspectResultModalProps {
  results: OptionInspectResult[];
  onClose: () => void;
}

function OptionInspectResultModal({ results, onClose }: OptionInspectResultModalProps) {
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());

  const okCount = results.filter((r) => r.status === 'ok').length;
  const warnCount = results.filter((r) => r.status === 'warning').length;
  const errCount = results.filter((r) => r.status === 'error').length;

  const byMarket = React.useMemo(() => {
    const map = new Map<string, { name: string; results: OptionInspectResult[] }>();
    for (const r of results) {
      const key = r.marketId || 'unknown';
      if (!map.has(key)) map.set(key, { name: r.marketName || key, results: [] });
      map.get(key)!.results.push(r);
    }
    return [...map.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));
  }, [results]);

  const toggleExpand = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        {/* 헤더 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h3 className="text-lg font-bold text-gray-900">
              옵션 번역 체크 결과 ({results.length}개 상품)
            </h3>
            <div className="flex gap-2 mt-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full font-medium">
                ✅ 정상 {okCount}개
              </span>
              {warnCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs rounded-full font-medium">
                  ⚠ 경고 {warnCount}개
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full font-medium">
                ❌ 오류 {errCount}개
              </span>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
        </div>

        {/* 본문 */}
        <div className="overflow-y-auto flex-1 px-6 py-4 space-y-6">
          {byMarket.map(([marketId, { name, results: mResults }]) => {
            const mOk = mResults.filter((r) => r.status === 'ok').length;
            const mFail = mResults.length - mOk;
            return (
              <div key={marketId}>
                <div className="flex items-center gap-3 mb-2">
                  <h4 className="font-semibold text-gray-800">{name}</h4>
                  <span className="text-xs text-gray-500">정상 {mOk} / 이슈 {mFail}</span>
                </div>
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium text-gray-600 w-44">상품 ID</th>
                        <th className="px-3 py-2 text-left font-medium text-gray-600">상품명</th>
                        <th className="px-3 py-2 text-center font-medium text-gray-600 w-24">상태</th>
                        <th className="px-3 py-2 text-left font-medium text-gray-600 w-32">상세</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mResults.map((r) => {
                        const isOk = r.status === 'ok';
                        const rowBg = r.status === 'error' ? 'bg-red-50/30' : r.status === 'warning' ? 'bg-yellow-50/30' : '';
                        return (
                          <React.Fragment key={r.productId}>
                            <tr className={`border-t border-gray-100 ${rowBg}`}>
                              <td className="px-3 py-2 font-mono text-xs text-gray-700 select-all">
                                {r.productId}
                              </td>
                              <td className="px-3 py-2 text-xs text-gray-800 max-w-xs truncate" title={r.productName}>
                                {r.productName || '-'}
                              </td>
                              <td className="px-3 py-2 text-center">
                                {isOk ? (
                                  <span className="text-green-600 font-medium">✅ 정상</span>
                                ) : r.status === 'warning' ? (
                                  <span className="text-yellow-600 font-medium">⚠ 경고</span>
                                ) : (
                                  <span className="text-red-600 font-medium">❌ 오류</span>
                                )}
                              </td>
                              <td className="px-3 py-2">
                                {!isOk && (
                                  <button
                                    onClick={() => toggleExpand(r.productId)}
                                    className="text-xs text-blue-600 hover:underline"
                                  >
                                    {expanded.has(r.productId) ? '▲ 접기' : '▼ 펼치기'}
                                    {' '}({r.issues.length}개)
                                  </button>
                                )}
                              </td>
                            </tr>
                            {!isOk && expanded.has(r.productId) && (
                              <tr className={`border-t border-gray-100 ${rowBg}`}>
                                <td colSpan={4} className="px-4 py-3">
                                  <ul className="space-y-1">
                                    {r.issues.map((issue, i) => (
                                      <li key={i} className="flex items-start gap-2 text-xs">
                                        <span
                                          className={`font-mono px-1.5 py-0.5 rounded shrink-0 ${
                                            issue.severity === 'error'
                                              ? 'bg-red-100 text-red-700'
                                              : 'bg-yellow-100 text-yellow-700'
                                          }`}
                                        >
                                          {issue.code}
                                        </span>
                                        <span className="text-gray-700">{issue.message}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>

        {/* 푸터 */}
        <div className="border-t border-gray-200 px-6 py-4 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 text-sm text-white bg-gray-800 rounded-lg hover:bg-gray-700"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
