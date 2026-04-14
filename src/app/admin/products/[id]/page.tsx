"use client";

import { useEffect, useState, useCallback, useReducer, useMemo, Component, ErrorInfo, ReactNode } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { showError } from "@/lib/notify";
import {
  extractRenderedChunksFromDescriptionData,
  summaryFromRenderedDescriptionData,
} from "@/utils/description-rendered-chunks";

interface Product {
  // 필수 필드들 (DB에서 notNull)
  id: string;
  market_id: string;
  name: string;
  display_price: number;        // DB에서 notNull, 기본값 10000
  currency: string;             // DB에서 notNull, 기본값 VND
  discount: number;             // DB에서 notNull, 기본값 0
  discount_is_percentage: boolean; // DB에서 notNull, 기본값 true
  thumbnail_image: any;         // DB에서 notNull
  images: any[];               // DB에서 notNull, 기본값 []
  is_active: boolean;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  description: string;
  descriptions: {
    ko: string;
    en: string;
    vi: string;
  };
  description_data: {
    ko: any;
    en: any;
    vi: any;
  };
  
  // 실제 선택 필드 (DB에서 nullable)
  product_code?: string;        // 유일한 실제 선택 필드
  
  // 부가 정보 (필수이지만 값이 있을 수 있음)
  final_price?: number;         // 계산된 값
  display_name_translations?: any;
  product_country?: string;
  product_meta?: any;
  
  // 다국어 필드들 (실제로는 필수이지만 언어별로 누락 가능)
  matter: Partial<Record<'ko' | 'en' | 'vi', string>>;
  manufacturing_company: Partial<Record<'ko' | 'en' | 'vi', string>>;
  manufacturing_country: Partial<Record<'ko' | 'en' | 'vi', string>>;
  warranty_options: Partial<Record<'ko' | 'en' | 'vi', string>>;
  
  // 배송 정보 (실제로는 필수 - 별도 테이블이지만 항상 존재해야 함)
  shipping_info: {
    cost: number;
    return_cost: number;
    suburb_extra_cost: number;
    free_above: number;
    shipping_days: string;
    company_id: number;
    company_name: string;
    market_address: number;
    market_address_name: string;
    market_address_full: string;
    return_policy: string;
    is_international: boolean;
  };
  
  // 마켓 정보 (LEFT JOIN으로 인해 null 가능)
  markets: {
    id: string;
    tag: string;
    descriptions: any;
    country: string;
    is_active: boolean;
  } | null;
}

// 에러 바운더리 컴포넌트
interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onRetry?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center">
            <svg className="w-5 h-5 text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <h3 className="text-sm font-medium text-red-800">섹션 로딩 오류</h3>
          </div>
          <div className="mt-2">
            <p className="text-sm text-red-700">
              이 섹션을 표시하는 중 오류가 발생했습니다.
            </p>
            {this.props.onRetry && (
              <button
                onClick={() => {
                  this.setState({ hasError: false });
                  this.props.onRetry?.();
                }}
                className="mt-2 text-sm bg-red-100 text-red-800 px-3 py-1 rounded hover:bg-red-200 transition-colors"
              >
                다시 시도
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// 재시도 버튼 컴포넌트
interface RetryButtonProps {
  onRetry: () => void;
  loading: boolean;
  className?: string;
}

const RetryButton = ({ onRetry, loading, className = "" }: RetryButtonProps) => (
  <button
    onClick={onRetry}
    disabled={loading}
    className={`px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${className}`}
  >
    {loading ? "재시도 중..." : "다시 시도"}
  </button>
);

// 필수 정보 누락 표시 컴포넌트
const RequiredFieldIndicator = ({ missing }: { missing: boolean }) => (
  missing ? (
    <span className="text-red-500 text-xs ml-1 flex items-center gap-1">
      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
      </svg>
      필수
    </span>
  ) : null
);

// 섹션 완성도 표시 컴포넌트
interface SectionCompletenessProps {
  fields: Record<string, any>;
  requiredFields: string[];
  title: string;
}

const SectionCompleteness = ({ fields, requiredFields, title }: SectionCompletenessProps) => {
  const completedRequired = requiredFields.filter(field => {
    const value = field.split('.').reduce((obj, key) => obj?.[key], fields);
    if (typeof value === 'object' && value !== null) {
      return Object.keys(value).length > 0;
    }
    return value !== null && value !== undefined && value !== '';
  }).length;
  
  const percentage = requiredFields.length > 0 ? (completedRequired / requiredFields.length) * 100 : 100;
  const isComplete = percentage === 100;
  
  return (
    <div className="flex items-center justify-between mb-3">
      <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
        {title}
        {!isComplete && <RequiredFieldIndicator missing={true} />}
      </h3>
      <div className="flex items-center gap-2">
        <div className="w-16 bg-gray-200 rounded-full h-2">
          <div 
            className={`h-2 rounded-full transition-all duration-300 ${
              isComplete ? 'bg-green-500' : percentage > 50 ? 'bg-yellow-500' : 'bg-red-500'
            }`}
            style={{ width: `${percentage}%` }}
          />
        </div>
        <span className={`text-xs font-medium ${
          isComplete ? 'text-green-600' : percentage > 50 ? 'text-yellow-600' : 'text-red-600'
        }`}>
          {percentage.toFixed(0)}%
        </span>
      </div>
    </div>
  );
};

// 스켈레톤 로딩 컴포넌트들
const SkeletonBox = ({ className = "" }: { className?: string }) => (
  <div className={`animate-pulse bg-gray-200 rounded ${className}`}></div>
);

const ProductDetailSkeleton = () => (
  <div className="space-y-6">
    {/* 헤더 스켈레톤 */}
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-4">
        <SkeletonBox className="w-10 h-10" />
        <div>
          <SkeletonBox className="h-8 w-64 mb-2" />
          <SkeletonBox className="h-4 w-32" />
        </div>
      </div>
      <SkeletonBox className="h-10 w-24" />
    </div>

    {/* 탭 스켈레톤 */}
    <div className="bg-white rounded-lg shadow">
      <div className="border-b border-gray-200 px-6 py-4">
        <div className="flex space-x-8">
          {Array.from({ length: 7 }).map((_, i) => (
            <SkeletonBox key={i} className="h-6 w-16" />
          ))}
        </div>
      </div>

      {/* 콘텐츠 스켈레톤 */}
      <div className="p-6 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i}>
              <SkeletonBox className="h-4 w-20 mb-2" />
              <SkeletonBox className="h-6 w-full" />
            </div>
          ))}
        </div>
        
        <div className="space-y-4">
          <SkeletonBox className="h-6 w-32" />
          <SkeletonBox className="h-32 w-full" />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonBox key={i} className="h-32 w-full" />
          ))}
        </div>
      </div>
    </div>
  </div>
);

const SectionSkeleton = ({ title, rows = 3 }: { title?: string; rows?: number }) => (
  <section className="bg-white rounded-lg shadow p-6">
    {title && (
      <div className="mb-4 pb-2 border-b">
        <SkeletonBox className="h-6 w-32" />
      </div>
    )}
    <div className="space-y-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <SkeletonBox className="h-4 w-24 mb-2" />
            <SkeletonBox className="h-6 w-full" />
          </div>
          <div>
            <SkeletonBox className="h-4 w-24 mb-2" />
            <SkeletonBox className="h-6 w-full" />
          </div>
        </div>
      ))}
    </div>
  </section>
);

// 통합 상태 관리를 위한 타입 정의
interface ProductPageState {
  product: Product | null;
  options: any[];
  variants: any[];
  categories: any[];
  loading: {
    product: boolean;
    options: boolean;
    variants: boolean;
    categories: boolean;
  };
  errors: {
    product: string | null;
    options: string | null;
    variants: string | null;
    categories: string | null;
  };
}

type ProductPageAction =
  | { type: 'SET_LOADING'; payload: { key: keyof ProductPageState['loading']; value: boolean } }
  | { type: 'SET_ERROR'; payload: { key: keyof ProductPageState['errors']; value: string | null } }
  | { type: 'SET_PRODUCT'; payload: Product }
  | { type: 'SET_OPTIONS'; payload: any[] }
  | { type: 'SET_VARIANTS'; payload: any[] }
  | { type: 'SET_CATEGORIES'; payload: any[] }
  | { type: 'RESET_ALL_ERRORS' };

// 초기 상태
const initialState: ProductPageState = {
  product: null,
  options: [],
  variants: [],
  categories: [],
  loading: {
    product: true,
    options: false,
    variants: false,
    categories: false,
  },
  errors: {
    product: null,
    options: null,
    variants: null,
    categories: null,
  },
};

// Reducer 함수
function productPageReducer(state: ProductPageState, action: ProductPageAction): ProductPageState {
  switch (action.type) {
    case 'SET_LOADING':
      return {
        ...state,
        loading: {
          ...state.loading,
          [action.payload.key]: action.payload.value,
        },
      };
    case 'SET_ERROR':
      return {
        ...state,
        errors: {
          ...state.errors,
          [action.payload.key]: action.payload.value,
        },
      };
    case 'SET_PRODUCT':
      return {
        ...state,
        product: action.payload,
        errors: {
          ...state.errors,
          product: null,
        },
      };
    case 'SET_OPTIONS':
      return {
        ...state,
        options: action.payload,
        errors: {
          ...state.errors,
          options: null,
        },
      };
    case 'SET_VARIANTS':
      return {
        ...state,
        variants: action.payload,
        errors: {
          ...state.errors,
          variants: null,
        },
      };
    case 'SET_CATEGORIES':
      return {
        ...state,
        categories: action.payload,
        errors: {
          ...state.errors,
          categories: null,
        },
      };
    case 'RESET_ALL_ERRORS':
      return {
        ...state,
        errors: {
          product: null,
          options: null,
          variants: null,
          categories: null,
        },
      };
    default:
      return state;
  }
}

// 유틸리티 함수들 (호이스팅 문제 해결을 위해 컴포넌트 외부로 이동)
const FALLBACK_TEXTS = {
  NO_INFO: "정보 없음",
  NOT_SET: "설정되지 않음", 
  NO_PRICE: "가격 정보 없음",
  NO_IMAGE: "이미지 없음",
  NO_DESCRIPTION: "설명 없음"
} as const;

// 가격 표시 함수
const formatPrice = (price: number | null | undefined, currency: string = 'KRW') => {
  if (price === null || price === undefined) return FALLBACK_TEXTS.NO_PRICE;
  return `${price.toLocaleString()} ${currency}`;
};

// 이미지 URL 추출 함수
const getImageUrl = (image: any): string | null => {
  if (!image) return null;
  if (typeof image === 'string') return image;
  if (typeof image === 'object' && image.url) return image.url;
  return null;
};

// 안전한 텍스트 표시 함수
const safeText = (value: any, fallback: string = FALLBACK_TEXTS.NO_INFO): string => {
  if (value === null || value === undefined || value === '') return fallback;
  return String(value);
};

// 다국어 필드 처리 함수
const getMultilingualText = (
  multilingualObj: Record<string, string> | null | undefined,
  language: string,
  fallback: string = FALLBACK_TEXTS.NO_INFO
): string => {
  if (!multilingualObj || !multilingualObj[language]) return fallback;
  return multilingualObj[language];
};

// 할인 적용 가격 계산 함수
const calculateDiscountedPrice = (
  originalPrice: number | null | undefined,
  discount: number | null | undefined,
  isPercentage: boolean | undefined
): number | null => {
  if (!originalPrice || !discount) return originalPrice || null;
  
  if (isPercentage) {
    return originalPrice * (1 - discount / 100);
  } else {
    return originalPrice - discount;
  }
};

// 배송비 표시 함수
const formatShippingCost = (cost: number | null | undefined): string => {
  if (cost === null || cost === undefined) return FALLBACK_TEXTS.NO_INFO;
  if (cost === 0) return "무료";
  return `${cost.toLocaleString()}원`;
};

// 필수 필드용 - 값이 없으면 경고 표시
const formatRequiredField = (value: any, formatter?: (v: any) => string): string => {
  if (value === null || value === undefined) {
    return "⚠️ 필수 정보 누락";
  }
  return formatter ? formatter(value) : String(value);
};

// 선택 필드용 - 값이 없으면 일반적인 fallback
const formatOptionalField = (value: any, fallback: string = FALLBACK_TEXTS.NO_INFO): string => {
  if (value === null || value === undefined || value === '') {
    return fallback;
  }
  return String(value);
};

// 필수 다국어 필드 처리
const getRequiredMultilingualText = (
  multilingualObj: Record<string, string> | null | undefined,
  language: string
): string => {
  if (!multilingualObj || !multilingualObj[language]) {
    return "⚠️ 필수 정보 누락";
  }
  return multilingualObj[language];
};

// 필수 배송 정보 처리
const formatRequiredShippingInfo = (shippingInfo: any): string => {
  if (!shippingInfo) {
    return "⚠️ 배송 정보 설정 필요";
  }
  return "배송 정보 완료";
};

// HTML 콘텐츠 렌더링 함수
const renderHtmlContent = (htmlContent: any) => {
  if (!htmlContent) return null;
  
  // HTML 문자열인 경우 직접 렌더링
  if (typeof htmlContent === 'string' && htmlContent.includes('<')) {
    return (
      <div 
        className="prose prose-sm max-w-none prose-img:rounded-lg prose-img:shadow-md"
        dangerouslySetInnerHTML={{ __html: htmlContent }}
      />
    );
  }
  
  // JSON 객체인 경우 HTML 필드 찾아서 렌더링
  if (typeof htmlContent === 'object') {
    const htmlField = htmlContent.html || htmlContent.content || htmlContent.description;
    if (htmlField && typeof htmlField === 'string' && htmlField.includes('<')) {
      return (
        <div 
          className="prose prose-sm max-w-none prose-img:rounded-lg prose-img:shadow-md"
          dangerouslySetInnerHTML={{ __html: htmlField }}
        />
      );
    }
  }
  
  // 그 외의 경우 JSON으로 표시
  return (
    <div className="bg-gray-50 rounded-lg p-4">
      <pre className="text-sm text-gray-700 whitespace-pre-wrap overflow-x-auto">
        {JSON.stringify(htmlContent, null, 2)}
      </pre>
    </div>
  );
};

// HTML에서 이미지 추출 함수 (개선된 버전)
const extractImagesFromHtml = (htmlContent: any): string[] => {
  if (!htmlContent) return [];
  
  const images: string[] = [];
  let htmlString = '';
  
  if (typeof htmlContent === 'string') {
    htmlString = htmlContent;
  } else if (typeof htmlContent === 'object') {
    htmlString = htmlContent.html || htmlContent.content || JSON.stringify(htmlContent);
  }
  
  // HTML에서 img 태그의 src 추출
  const imgRegex = /<img[^>]+src="([^">]+)"/g;
  let match;
  while ((match = imgRegex.exec(htmlString)) !== null) {
    images.push(match[1]);
  }
  
  return images;
};

// 필수 항목 검증 함수 (다국어 필드 검증 제거)
const validateRequiredFields = (product: any): string[] => {
  const missingFields: string[] = [];
  
  // 기본 필수 항목들만 검증
  if (!product.name || product.name.trim() === '') {
    missingFields.push('상품명');
  }
  if (product.display_price === null || product.display_price === undefined) {
    missingFields.push('판매가');
  }
  if (!product.currency || product.currency.trim() === '') {
    missingFields.push('통화');
  }
  if (product.discount === null || product.discount === undefined) {
    missingFields.push('할인');
  }
  if (product.discount_is_percentage === null || product.discount_is_percentage === undefined) {
    missingFields.push('할인 유형');
  }
  
  // 이미지 필수 항목들
  if (!product.thumbnail_image) {
    missingFields.push('썸네일 이미지');
  }
  if (!product.images || !Array.isArray(product.images) || product.images.length === 0) {
    missingFields.push('상품 이미지');
  }
  
  // 배송 정보 필수 항목들
  if (!product.shipping_info) {
    missingFields.push('배송 정보 (전체)');
  } else {
    const shipping = product.shipping_info;
    if (shipping.cost === null || shipping.cost === undefined) {
      missingFields.push('배송비');
    }
    if (shipping.return_cost === null || shipping.return_cost === undefined) {
      missingFields.push('반품비');
    }
    if (!shipping.company_name || shipping.company_name.trim() === '') {
      missingFields.push('배송사명');
    }
  }
  
  return missingFields;
};

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.id as string;

  // 통합 상태 관리
  const [state, dispatch] = useReducer(productPageReducer, initialState);
  
  // UI 상태 (reducer로 관리할 필요 없는 단순한 상태들)
  const [activeTab, setActiveTab] = useState<'overview' | 'basic' | 'options' | 'details' | 'images' | 'category' | 'shipping'>('overview');
  const [activeLanguageTab, setActiveLanguageTab] = useState<'ko' | 'en' | 'vi'>('ko');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  // 메모이제이션된 계산 값들
  const isAnyLoading = useMemo(() => {
    return Object.values(state.loading).some(Boolean);
  }, [state.loading]);

  const hasAnyError = useMemo(() => {
    return Object.values(state.errors).some(error => error !== null);
  }, [state.errors]);

  // 메모이제이션된 계산 값들
  const allImages = useMemo(() => {
    if (!state.product) return [];
    
    const images: string[] = [];
    
    // 썸네일 이미지
    const thumbnailUrl = getImageUrl(state.product.thumbnail_image);
    if (thumbnailUrl) images.push(thumbnailUrl);
    
    // 기본 이미지들
    if (state.product.images && Array.isArray(state.product.images)) {
      state.product.images.forEach(image => {
        const url = getImageUrl(image);
        if (url) images.push(url);
      });
    }
    
    // HTML 콘텐츠에서 추출한 이미지들
    const htmlImages = [
      ...extractImagesFromHtml(state.product.description_data.ko),
      ...extractImagesFromHtml(state.product.description_data.en),
      ...extractImagesFromHtml(state.product.description_data.vi),
    ];
    
    images.push(...htmlImages);
    
    // 중복 제거
    return [...new Set(images)];
  }, [state.product]);

  const finalPrice = useMemo(() => {
    if (!state.product) return null;
    return calculateDiscountedPrice(
      state.product.display_price,
      state.product.discount,
      state.product.discount_is_percentage
    );
  }, [state.product?.display_price, state.product?.discount, state.product?.discount_is_percentage]);

  // 병렬 데이터 로딩 함수
  const fetchAllData = useCallback(async () => {
    // 모든 로딩 상태를 true로 설정
    dispatch({ type: 'SET_LOADING', payload: { key: 'product', value: true } });
    dispatch({ type: 'SET_LOADING', payload: { key: 'options', value: true } });
    dispatch({ type: 'SET_LOADING', payload: { key: 'variants', value: true } });
    dispatch({ type: 'SET_LOADING', payload: { key: 'categories', value: true } });
    
    // 모든 에러 상태 초기화
    dispatch({ type: 'RESET_ALL_ERRORS' });

    // 병렬로 모든 API 호출
    const promises = [
      fetch(`/api/products/${productId}`),
      fetch(`/api/products/${productId}/options`),
      fetch(`/api/products/${productId}/variants`),
      fetch(`/api/products/${productId}/categories`)
    ];

    const results = await Promise.allSettled(promises);
    
    // 각 결과를 개별적으로 처리
    // 1. 상품 정보
    const productResult = results[0];
    if (productResult.status === 'fulfilled' && productResult.value.ok) {
      try {
        const productData = await productResult.value.json();
        dispatch({ type: 'SET_PRODUCT', payload: productData });
      } catch (err) {
        console.error("상품 데이터 파싱 오류:", err);
        dispatch({ type: 'SET_ERROR', payload: { key: 'product', value: '상품 정보를 처리하는데 실패했습니다.' } });
      }
    } else {
      const errorMessage = productResult.status === 'fulfilled' && productResult.value.status === 404
        ? "상품을 찾을 수 없습니다."
        : "상품 정보를 불러오는데 실패했습니다.";
      dispatch({ type: 'SET_ERROR', payload: { key: 'product', value: errorMessage } });
    }
    dispatch({ type: 'SET_LOADING', payload: { key: 'product', value: false } });

    // 2. 옵션 정보
    const optionsResult = results[1];
    if (optionsResult.status === 'fulfilled' && optionsResult.value.ok) {
      try {
        const optionsData = await optionsResult.value.json();
        dispatch({ type: 'SET_OPTIONS', payload: optionsData });
      } catch (err) {
        console.error("옵션 데이터 파싱 오류:", err);
        dispatch({ type: 'SET_ERROR', payload: { key: 'options', value: '옵션 정보를 처리하는데 실패했습니다.' } });
      }
    } else {
      dispatch({ type: 'SET_ERROR', payload: { key: 'options', value: '옵션 정보를 불러오는데 실패했습니다.' } });
    }
    dispatch({ type: 'SET_LOADING', payload: { key: 'options', value: false } });

    // 3. 변형 정보
    const variantsResult = results[2];
    if (variantsResult.status === 'fulfilled' && variantsResult.value.ok) {
      try {
        const variantsData = await variantsResult.value.json();
        dispatch({ type: 'SET_VARIANTS', payload: variantsData });
      } catch (err) {
        console.error("변형 데이터 파싱 오류:", err);
        dispatch({ type: 'SET_ERROR', payload: { key: 'variants', value: '변형 정보를 처리하는데 실패했습니다.' } });
      }
    } else {
      dispatch({ type: 'SET_ERROR', payload: { key: 'variants', value: '변형 정보를 불러오는데 실패했습니다.' } });
    }
    dispatch({ type: 'SET_LOADING', payload: { key: 'variants', value: false } });

    // 4. 카테고리 정보
    const categoriesResult = results[3];
    if (categoriesResult.status === 'fulfilled' && categoriesResult.value.ok) {
      try {
        const categoriesData = await categoriesResult.value.json();
        dispatch({ type: 'SET_CATEGORIES', payload: categoriesData });
      } catch (err) {
        console.error("카테고리 데이터 파싱 오류:", err);
        dispatch({ type: 'SET_ERROR', payload: { key: 'categories', value: '카테고리 정보를 처리하는데 실패했습니다.' } });
      }
    } else {
      dispatch({ type: 'SET_ERROR', payload: { key: 'categories', value: '카테고리 정보를 불러오는데 실패했습니다.' } });
    }
    dispatch({ type: 'SET_LOADING', payload: { key: 'categories', value: false } });
  }, [productId]);

  // 개별 재시도 함수들
  const retryOptions = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: { key: 'options', value: true } });
    dispatch({ type: 'SET_ERROR', payload: { key: 'options', value: null } });
    
    try {
      const response = await fetch(`/api/products/${productId}/options`);
      if (response.ok) {
        const data = await response.json();
        dispatch({ type: 'SET_OPTIONS', payload: data });
      } else {
        dispatch({ type: 'SET_ERROR', payload: { key: 'options', value: '옵션 정보를 불러오는데 실패했습니다.' } });
      }
    } catch (err) {
      dispatch({ type: 'SET_ERROR', payload: { key: 'options', value: '옵션 정보를 불러오는데 실패했습니다.' } });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: { key: 'options', value: false } });
    }
  }, [productId]);

  const retryVariants = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: { key: 'variants', value: true } });
    dispatch({ type: 'SET_ERROR', payload: { key: 'variants', value: null } });
    
    try {
      const response = await fetch(`/api/products/${productId}/variants`);
      if (response.ok) {
        const data = await response.json();
        dispatch({ type: 'SET_VARIANTS', payload: data });
      } else {
        dispatch({ type: 'SET_ERROR', payload: { key: 'variants', value: '변형 정보를 불러오는데 실패했습니다.' } });
      }
    } catch (err) {
      dispatch({ type: 'SET_ERROR', payload: { key: 'variants', value: '변형 정보를 불러오는데 실패했습니다.' } });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: { key: 'variants', value: false } });
    }
  }, [productId]);

  const retryCategories = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: { key: 'categories', value: true } });
    dispatch({ type: 'SET_ERROR', payload: { key: 'categories', value: null } });
    
    try {
      const response = await fetch(`/api/products/${productId}/categories`);
      if (response.ok) {
        const data = await response.json();
        dispatch({ type: 'SET_CATEGORIES', payload: data });
      } else {
        dispatch({ type: 'SET_ERROR', payload: { key: 'categories', value: '카테고리 정보를 불러오는데 실패했습니다.' } });
      }
    } catch (err) {
      dispatch({ type: 'SET_ERROR', payload: { key: 'categories', value: '카테고리 정보를 불러오는데 실패했습니다.' } });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: { key: 'categories', value: false } });
    }
  }, [productId]);

  const retryProduct = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: { key: 'product', value: true } });
    dispatch({ type: 'SET_ERROR', payload: { key: 'product', value: null } });
    
    try {
      const response = await fetch(`/api/products/${productId}`);
      if (response.ok) {
        const data = await response.json();
        dispatch({ type: 'SET_PRODUCT', payload: data });
      } else {
        const errorMessage = response.status === 404 
          ? "상품을 찾을 수 없습니다." 
          : "상품 정보를 불러오는데 실패했습니다.";
        dispatch({ type: 'SET_ERROR', payload: { key: 'product', value: errorMessage } });
      }
    } catch (err) {
      dispatch({ type: 'SET_ERROR', payload: { key: 'product', value: '상품 정보를 불러오는데 실패했습니다.' } });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: { key: 'product', value: false } });
    }
  }, [productId]);

  // 페이지 로드 시 모든 데이터를 병렬로 로드
  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // 필수 항목 검증 및 토스트 알림 (비활성화)
  // useEffect(() => {
  //   if (state.product && !state.loading.product && !state.errors.product) {
  //     const missingFields = validateRequiredFields(state.product);
  //     if (missingFields.length > 0) {
  //       const message = `필수 정보가 누락되었습니다: ${missingFields.slice(0, 5).join(', ')}${missingFields.length > 5 ? ` 외 ${missingFields.length - 5}개` : ''}`;
  //       showError(message);
  //     }
  //   }
  // }, [state.product, state.loading.product, state.errors.product]);

  // 탭 변경 핸들러 (단순화됨 - 모든 데이터가 이미 병렬로 로드됨)
  const handleTabChange = useCallback((newTab: 'overview' | 'basic' | 'options' | 'details' | 'images' | 'category' | 'shipping') => {
    setActiveTab(newTab);
  }, []);

  const getStatusBadge = (product: Product) => {
    if (!product.is_active) {
      return (
        <span className="px-3 py-1 bg-gray-100 text-gray-700 text-sm rounded-full font-medium">
          비활성
        </span>
      );
    }

    if (!product.is_published) {
      return (
        <span className="px-3 py-1 bg-yellow-100 text-yellow-700 text-sm rounded-full font-medium">
          미게시
        </span>
      );
    }

    return (
      <span className="px-3 py-1 bg-green-100 text-green-700 text-sm rounded-full font-medium">
        활성
      </span>
    );
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString("ko-KR");
  };


  const extractImagesFromData = (data: any): string[] => {
    if (!data) return [];
    
    const images: string[] = [];
    
    const extractFromObject = (obj: any) => {
      if (typeof obj === 'string' && (obj.includes('.jpg') || obj.includes('.png') || obj.includes('.jpeg') || obj.includes('.webp'))) {
        images.push(obj);
      } else if (Array.isArray(obj)) {
        obj.forEach(item => extractFromObject(item));
      } else if (typeof obj === 'object' && obj !== null) {
        Object.values(obj).forEach(value => extractFromObject(value));
      }
    };

    extractFromObject(data);
    return images;
  };

  if (state.loading.product) {
    return <ProductDetailSkeleton />;
  }

  if (state.errors.product) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">오류 발생</h2>
          <p className="text-gray-600 mb-4">{state.errors.product}</p>
          <div className="space-x-4">
            <button
              onClick={retryProduct}
              className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
              disabled={state.loading.product}
            >
              {state.loading.product ? "재시도 중..." : "다시 시도"}
            </button>
            <Link
              href="/admin/products"
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
            >
              목록으로 돌아가기
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!state.product) {
    return null;
  }

  const product = state.product;

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/admin/products"
            className="p-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
          >
            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-2xl font-bold text-dark">{product.name}</h1>
              {getStatusBadge(product)}
            </div>
            <p className="text-sm text-gray-500">상품 ID: {product.id}</p>
          </div>
        </div>
        <button
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
          onClick={() => {
            // TODO: 수정 페이지로 이동 (향후 구현)
            alert("수정 기능은 향후 구현 예정입니다.");
          }}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
          수정
        </button>
      </div>

      {/* 탭 네비게이션 */}
      <div className="bg-white rounded-lg shadow-md border border-gray-100">
        <div className="border-b border-gray-200">
          <div className="flex overflow-x-auto">
            {[
              { key: 'overview', label: '전체보기', icon: '📄' },
              { key: 'basic', label: '기본 정보', icon: '📋' },
              { key: 'options', label: '상품 옵션', icon: '⚙️' },
              { key: 'details', label: '상세 정보', icon: '📝' },
              { key: 'images', label: '이미지', icon: '🖼️' },
              { key: 'category', label: '카테고리', icon: '🏷️' },
              { key: 'shipping', label: '배송 정보', icon: '🚚' }
            ].map(({ key, label, icon }) => (
              <button
                key={key}
                onClick={() => handleTabChange(key as any)}
                className={`px-6 py-3 font-medium text-sm border-b-2 transition-colors whitespace-nowrap flex items-center gap-2 ${
                  activeTab === key
                    ? "border-primary text-primary"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
              >
                <span>{icon}</span>
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* 탭 콘텐츠 */}
        <div className="p-6">
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* 기본 정보 섹션 */}
              <ErrorBoundary onRetry={retryProduct}>
                <section className="bg-white rounded-lg shadow p-6">
                <SectionCompleteness 
                  fields={product}
                  requiredFields={['name', 'display_price', 'currency', 'thumbnail_image', 'images']}
                  title="📋 기본 정보"
                />
                <div className="border-b mb-4"></div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">상품명</label>
                    <p className="text-gray-900 font-medium">{product.name}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">상품 코드</label>
                    <p className="text-gray-900">{safeText(product.product_code, FALLBACK_TEXTS.NOT_SET)}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">가격</label>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-bold text-gray-900">
                        {formatPrice(product.display_price, product.currency)}
                      </span>
                      {finalPrice && finalPrice !== product.display_price && (
                        <span className="text-sm text-red-600 font-medium">
                          → {formatPrice(finalPrice, product.currency)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">상태</label>
                    {getStatusBadge(product)}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">마켓</label>
                    <p className="text-gray-900">{safeText(product.markets?.tag)}</p>
                    {product.markets?.country && (
                      <p className="text-xs text-gray-500">국가: {product.markets.country}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">등록일</label>
                    <p className="text-gray-900">{formatDate(product.created_at)}</p>
                  </div>
                </div>
                </section>
              </ErrorBoundary>

              {/* 상세 정보 섹션 */}
              <ErrorBoundary onRetry={retryProduct}>
                <section className="bg-white rounded-lg shadow p-6">
                <SectionCompleteness 
                  fields={product}
                  requiredFields={['description_data.ko', 'matter.ko', 'manufacturing_company.ko', 'manufacturing_country.ko', 'warranty_options.ko']}
                  title="📝 상세 정보"
                />
                <div className="border-b mb-4"></div>
                <div className="space-y-6">
                  {/* 한국어 상세 내용 */}
                  {product.description_data.ko && (
                    <div>
                      <h4 className="font-medium text-gray-700 mb-3">한국어 상세 내용</h4>
                      <div className="bg-gray-50 rounded-lg p-4">
                        {renderHtmlContent(product.description_data.ko)}
                      </div>
                    </div>
                  )}
                  
                  {/* 상세 정보 그리드 */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-2 flex items-center">
                        재질/소재
                        <RequiredFieldIndicator missing={!product.matter?.ko} />
                      </label>
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className={`${!product.matter?.ko ? 'text-red-600' : 'text-gray-900'}`}>
                          {getRequiredMultilingualText(product.matter, 'ko')}
                        </p>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-2 flex items-center">
                        원산지
                        <RequiredFieldIndicator missing={!product.manufacturing_country?.ko} />
                      </label>
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className={`${!product.manufacturing_country?.ko ? 'text-red-600' : 'text-gray-900'}`}>
                          {getRequiredMultilingualText(product.manufacturing_country, 'ko')}
                        </p>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-2 flex items-center">
                        제조사
                        <RequiredFieldIndicator missing={!product.manufacturing_company?.ko} />
                      </label>
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className={`${!product.manufacturing_company?.ko ? 'text-red-600' : 'text-gray-900'}`}>
                          {getRequiredMultilingualText(product.manufacturing_company, 'ko')}
                        </p>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-2 flex items-center">
                        보증 옵션
                        <RequiredFieldIndicator missing={!product.warranty_options?.ko} />
                      </label>
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className={`${!product.warranty_options?.ko ? 'text-red-600' : 'text-gray-900'}`}>
                          {getRequiredMultilingualText(product.warranty_options, 'ko')}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
                </section>
              </ErrorBoundary>

              {/* 상품 옵션 섹션 */}
              <ErrorBoundary onRetry={retryOptions}>
                {(state.loading.options || state.options.length > 0) && (
                <section className="bg-white rounded-lg shadow p-6">
                  <h3 className="text-lg font-semibold mb-4 text-gray-800 border-b pb-2">⚙️ 상품 옵션</h3>
                  {state.loading.options ? (
                    <div className="space-y-4">
                      {Array.from({ length: 2 }).map((_, i) => (
                        <div key={i} className="border rounded-lg p-4">
                          <SkeletonBox className="h-5 w-24 mb-3" />
                          <div className="flex flex-wrap gap-2">
                            {Array.from({ length: 4 }).map((_, j) => (
                              <SkeletonBox key={j} className="h-8 w-16" />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : state.errors.options ? (
                    <div className="text-center py-8">
                      <p className="text-red-600 mb-4">{state.errors.options}</p>
                      <RetryButton onRetry={retryOptions} loading={state.loading.options} />
                    </div>
                  ) : state.options.length === 0 ? (
                    <p className="text-gray-500 text-center py-8">등록된 옵션이 없습니다.</p>
                  ) : (
                    <div className="space-y-4">
                      {state.options.map((option, index) => (
                        <div key={index} className="border rounded-lg p-4">
                          <h4 className="font-medium text-gray-800 mb-2">{option.option_name}</h4>
                          <div className="flex flex-wrap gap-2">
                            {option.values.map((value: any, valueIndex: number) => (
                              <span
                                key={valueIndex}
                                className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm"
                              >
                                {value.value_name}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
                )}
              </ErrorBoundary>

              {/* 이미지 섹션 */}
              <ErrorBoundary onRetry={retryProduct}>
                <section className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-semibold mb-4 text-gray-800 border-b pb-2">🖼️ 이미지</h3>
                <div className="space-y-6">
                  {/* 썸네일 이미지 */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">썸네일 이미지</h4>
                    {product.thumbnail_image ? (
                      <div className="w-32 h-32 relative">
                        <img
                          src={product.thumbnail_image}
                          alt="썸네일"
                          className="w-full h-full object-cover rounded-lg border"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                        <span className="absolute top-1 left-1 bg-blue-500 text-white text-xs px-1 py-0.5 rounded">
                          썸네일
                        </span>
                      </div>
                    ) : (
                      <div className="w-32 h-32 bg-gray-100 rounded-lg border-2 border-dashed border-red-300 flex items-center justify-center">
                        <div className="text-center">
                          <svg className="w-8 h-8 text-red-400 mx-auto mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          <p className="text-xs text-red-600 font-medium">⚠️ 필수</p>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {/* 기본 이미지들 */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">상품 이미지</h4>
                    {product.images && Array.isArray(product.images) && product.images.length > 0 ? (
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {product.images.map((image, index) => (
                          <div key={index} className="relative">
                            <img
                              src={image}
                              alt={`상품 이미지 ${index + 1}`}
                              className="w-full h-32 object-cover rounded-lg border"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                            <span className="absolute bottom-1 right-1 bg-gray-800 text-white text-xs px-1 py-0.5 rounded">
                              {index + 1}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="w-full h-32 bg-gray-100 rounded-lg border-2 border-dashed border-red-300 flex items-center justify-center">
                        <div className="text-center">
                          <svg className="w-8 h-8 text-red-400 mx-auto mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          <p className="text-red-600 font-medium">⚠️ 상품 이미지 필요</p>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {/* HTML 콘텐츠에서 추출한 이미지들 */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">설명 이미지</h4>
                    {(() => {
                      const descKo = product.description_data.ko;
                      const renderedChunks = extractRenderedChunksFromDescriptionData(descKo);
                      
                      if (renderedChunks.length > 0) {
                        const totalH = summaryFromRenderedDescriptionData(descKo).height;
                        const fmt = renderedChunks[0]?.format ?? "webp";
                        return (
                          <div className="space-y-4">
                            <div>
                              <div className="flex items-center gap-2 mb-2 flex-wrap">
                                <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                                  렌더 상세 ({renderedChunks.length}장)
                                </span>
                                <span className="text-xs text-gray-500">
                                  합산 높이 약 {totalH}px · {fmt}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                                {renderedChunks.map((chunk, idx) => (
                                  <div key={`${chunk.url}-${idx}`} className="relative">
                                    <img
                                      src={chunk.url}
                                      alt={`렌더 청크 ${idx + 1}`}
                                      className="w-full h-auto max-h-96 object-contain rounded-lg border shadow-sm cursor-pointer bg-white"
                                      onClick={() => setSelectedImage(chunk.url)}
                                      onError={(e) => {
                                        e.currentTarget.style.display = "none";
                                      }}
                                    />
                                    <span className="absolute bottom-1 right-1 bg-gray-800 text-white text-xs px-1 py-0.5 rounded">
                                      {idx + 1} · {chunk.width}×{chunk.height}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                            {(() => {
                              const htmlImages = extractImagesFromHtml(product.description_data.ko);
                              return htmlImages.length > 0 ? (
                                <div>
                                  <h5 className="text-xs font-medium text-gray-600 mb-2">HTML 내 이미지 (참고)</h5>
                                  <div className="grid grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
                                    {htmlImages.map((image, index) => (
                                      <div key={`html-${index}`} className="relative">
                                        <img
                                          src={image}
                                          alt={`HTML 이미지 ${index + 1}`}
                                          className="w-full h-16 object-cover rounded border cursor-pointer"
                                          onClick={() => setSelectedImage(image)}
                                          onError={(e) => {
                                            e.currentTarget.style.display = "none";
                                          }}
                                        />
                                        <span className="absolute bottom-0 right-0 bg-gray-800 text-white text-xs px-1 rounded-tl">
                                          {index + 1}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ) : null;
                            })()}
                          </div>
                        );
                      } else {
                        // 합쳐진 이미지가 없으면 개별 이미지들 표시
                        const htmlImages = extractImagesFromHtml(product.description_data.ko);
                        return htmlImages.length > 0 ? (
                          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                            {htmlImages.map((image, index) => (
                              <div key={`html-${index}`} className="relative">
                                <img
                                  src={image}
                                  alt={`상세 이미지 ${index + 1}`}
                                  className="w-full h-32 object-cover rounded-lg border cursor-pointer"
                                  onClick={() => setSelectedImage(image)}
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                />
                                <span className="absolute top-1 left-1 bg-green-500 text-white text-xs px-1 py-0.5 rounded">
                                  상세
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="w-full h-20 bg-gray-50 rounded-lg border border-gray-200 flex items-center justify-center">
                            <p className="text-gray-500 text-sm">설명 콘텐츠에서 추출된 이미지가 없습니다</p>
                          </div>
                        );
                      }
                    })()}
                  </div>
                </div>
                </section>
              </ErrorBoundary>

              {/* 카테고리 섹션 */}
              <ErrorBoundary onRetry={retryCategories}>
                {(state.loading.categories || state.categories.length > 0) && (
                <section className="bg-white rounded-lg shadow p-6">
                  <h3 className="text-lg font-semibold mb-4 text-gray-800 border-b pb-2">🏷️ 카테고리</h3>
                  {state.loading.categories ? (
                    <div className="flex flex-wrap gap-2">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <SkeletonBox key={i} className="h-10 w-24" />
                      ))}
                    </div>
                  ) : state.errors.categories ? (
                    <div className="text-center py-8">
                      <p className="text-red-600 mb-4">{state.errors.categories}</p>
                      <RetryButton onRetry={retryCategories} loading={state.loading.categories} />
                    </div>
                  ) : state.categories.length === 0 ? (
                    <p className="text-gray-500 text-center py-8">등록된 카테고리가 없습니다.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {state.categories.map((category, index) => (
                        <span
                          key={index}
                          className={`px-3 py-2 rounded-lg text-sm font-medium ${
                            category.category_is_active
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {category.category_name}
                          {category.level > 0 && (
                            <span className="ml-1 text-xs opacity-75">L{category.level}</span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </section>
                )}
              </ErrorBoundary>

              {/* 배송 정보 섹션 */}
              <ErrorBoundary onRetry={retryProduct}>
                <section className="bg-white rounded-lg shadow p-6">
                <SectionCompleteness 
                  fields={product}
                  requiredFields={['shipping_info.cost', 'shipping_info.return_cost', 'shipping_info.shipping_days', 'shipping_info.company_name']}
                  title="🚚 배송 정보"
                />
                <div className="border-b mb-4"></div>
                {product.shipping_info ? (
                  <div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">배송비</label>
                        <p className="text-gray-900 font-medium">
                          {formatShippingCost(product.shipping_info.cost)}
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">반품비</label>
                        <p className="text-gray-900">
                          {formatShippingCost(product.shipping_info.return_cost)}
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">무료배송 기준</label>
                        <p className="text-gray-900">
                          {product.shipping_info.free_above 
                            ? `${product.shipping_info.free_above.toLocaleString()}원 이상`
                            : FALLBACK_TEXTS.NOT_SET
                          }
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">배송 기간</label>
                        <p className="text-gray-900">{safeText(product.shipping_info.shipping_days)}</p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">배송사</label>
                        <p className="text-gray-900">{safeText(product.shipping_info.company_name)}</p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">국제배송</label>
                        <span className={`px-2 py-1 rounded text-sm ${
                          product.shipping_info.is_international
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-gray-100 text-gray-600'
                        }`}>
                          {product.shipping_info.is_international ? '지원' : '미지원'}
                        </span>
                      </div>
                    </div>
                    {product.shipping_info.return_policy && (
                      <div className="mt-4">
                        <label className="block text-sm font-medium text-gray-600 mb-2">반품 정책</label>
                        <div className="bg-gray-50 rounded-lg p-3">
                          <p className="text-gray-900 text-sm whitespace-pre-wrap">
                            {product.shipping_info.return_policy}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <p>배송 정보가 설정되지 않았습니다.</p>
                  </div>
                )}
                </section>
              </ErrorBoundary>
            </div>
          )}

          {activeTab === 'basic' && (
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-dark mb-4">기본 정보</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">상품명</label>
                    <p className="text-gray-900">{product.name}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">상품번호</label>
                    <p className="text-gray-900">{safeText(product.product_code, FALLBACK_TEXTS.NOT_SET)}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">판매가</label>
                    <p className="text-gray-900 text-lg font-semibold">
                      {formatPrice(product.display_price, product.currency)}
                    </p>
                    {finalPrice && finalPrice !== product.display_price && (
                      <p className="text-red-600 text-sm mt-1">
                        할인 후: {formatPrice(finalPrice, product.currency)}
                      </p>
                    )}
                  </div>
                  {product.discount && product.discount > 0 && (
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">할인 정보</label>
                      <div className="space-y-1">
                        <p className="text-red-600">
                          {product.discount_is_percentage 
                            ? `${product.discount}% 할인` 
                            : `${new Intl.NumberFormat('ko-KR').format(product.discount)} ${product.currency} 할인`
                          }
                        </p>
                        <p className="text-lg font-semibold text-green-600">
                          최종가: {new Intl.NumberFormat('ko-KR').format(product.final_price || 0)} {product.currency}
                        </p>
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">상품 상태</label>
                    <div className="flex items-center gap-2">
                      {getStatusBadge(product)}
                      <span className="text-sm text-gray-500">
                        {product.is_active ? "활성" : "비활성"} / {product.is_published ? "게시됨" : "미게시"}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">마켓 정보</label>
                    {product.markets ? (
                      <div>
                        <p className="text-gray-900 font-medium">
                          {product.markets.descriptions?.ko || product.markets.tag}
                        </p>
                        <p className="text-sm text-gray-500">
                          {product.markets.country} • {product.markets.is_active ? "활성" : "비활성"}
                        </p>
                      </div>
                    ) : (
                      <p className="text-gray-500">마켓 정보 없음</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">등록일</label>
                    <p className="text-gray-900">{formatDate(product.created_at)}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">마지막 수정일</label>
                    <p className="text-gray-900">{formatDate(product.updated_at)}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'options' && (
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-dark mb-4">상품 옵션 및 재고</h2>
              
              {state.loading.options ? (
                <div className="flex items-center justify-center py-8">
                  <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                  <span className="ml-2 text-gray-600">옵션 정보를 불러오는 중...</span>
                </div>
              ) : state.errors.options ? (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                  </div>
                  <p className="text-red-600 mb-4">{state.errors.options}</p>
                  <button
                    onClick={retryOptions}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    다시 시도
                  </button>
                </div>
              ) : state.options.length > 0 ? (
                <div className="space-y-6">
                  {/* 옵션 그룹 */}
                  <div>
                    <h3 className="text-md font-medium text-gray-800 mb-3">옵션 그룹</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {state.options.map((option) => (
                        <div key={option.id} className="border border-gray-200 rounded-lg p-4">
                          <h4 className="font-medium text-gray-900 mb-2">{option.name} ({option.type})</h4>
                          <div className="flex flex-wrap gap-2">
                            {option.values.map((value: any) => (
                              <span key={value.id} className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm">
                                {value.value}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 변형 테이블 */}
                  {state.variants.length > 0 && (
                    <div>
                      <h3 className="text-md font-medium text-gray-800 mb-3">옵션 조합 및 재고</h3>
                      <div className="overflow-x-auto">
                        <table className="min-w-full bg-white border border-gray-200 rounded-lg">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">옵션 조합</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">SKU</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">추가 금액</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">재고</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">상태</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {state.variants.map((variant) => (
                              <tr key={variant.id} className="hover:bg-gray-50">
                                <td className="px-4 py-3 text-sm text-gray-900">{variant.option_combination || "기본"}</td>
                                <td className="px-4 py-3 text-sm text-gray-900">{variant.sku || "-"}</td>
                                <td className="px-4 py-3 text-sm text-gray-900">
                                  {variant.price_modifier > 0 ? `+${new Intl.NumberFormat('ko-KR').format(variant.price_modifier)}` : 
                                   variant.price_modifier < 0 ? new Intl.NumberFormat('ko-KR').format(variant.price_modifier) : "0"}
                                </td>
                                <td className="px-4 py-3 text-sm">
                                  <span className={`font-medium ${variant.stock > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                    {variant.stock}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-sm">
                                  <span className={`px-2 py-1 rounded-full text-xs ${
                                    variant.is_active && variant.is_published 
                                      ? 'bg-green-100 text-green-700' 
                                      : 'bg-gray-100 text-gray-700'
                                  }`}>
                                    {variant.is_active && variant.is_published ? '활성' : '비활성'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <p>등록된 옵션이 없습니다.</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'details' && (
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-dark mb-4">상세 정보</h2>
              
              {/* 다국어 탭 */}
              <div className="border-b border-gray-200">
                <div className="flex">
                  {[
                    { key: 'ko', label: '한국어' },
                    { key: 'en', label: 'English' },
                    { key: 'vi', label: 'Tiếng Việt' }
                  ].map(({ key, label }) => (
                    <button
                      key={key}
                      onClick={() => setActiveLanguageTab(key as 'ko' | 'en' | 'vi')}
                      className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${
                        activeLanguageTab === key
                          ? "border-primary text-primary"
                          : "border-transparent text-gray-500 hover:text-gray-700"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-2">재질/소재</label>
                    <div className="bg-gray-50 rounded-lg p-4">
                      <p className="text-gray-900">
                        {product.matter?.[activeLanguageTab] || "정보 없음"}
                      </p>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-2">원산지</label>
                    <div className="bg-gray-50 rounded-lg p-4">
                      <p className="text-gray-900">
                        {product.manufacturing_country?.[activeLanguageTab] || "정보 없음"}
                      </p>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-2">제조사</label>
                    <div className="bg-gray-50 rounded-lg p-4">
                      <p className="text-gray-900">
                        {product.manufacturing_company?.[activeLanguageTab] || "정보 없음"}
                      </p>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-2">보증 옵션</label>
                    <div className="bg-gray-50 rounded-lg p-4">
                      <p className="text-gray-900">
                        {product.warranty_options?.[activeLanguageTab] || "정보 없음"}
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-2">상품 설명</label>
                  <div className="bg-gray-50 rounded-lg p-4">
                    {(() => {
                      const raw = product.description_data[activeLanguageTab];
                      let parsed: unknown = raw;
                      if (typeof raw === "string") {
                        try {
                          parsed = JSON.parse(raw);
                        } catch {
                          parsed = null;
                        }
                      }
                      const sum = summaryFromRenderedDescriptionData(parsed);
                      const renderedImageInfo = sum.url
                        ? {
                            url: sum.url,
                            width: sum.width,
                            height: sum.height,
                            format: "webp" as const,
                          }
                        : null;

                      if (renderedImageInfo) {
                        return (
                          <div className="space-y-3">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                                렌더링된 상품 설명
                              </span>
                              <span className="text-xs text-gray-500">
                                {renderedImageInfo.width} × {renderedImageInfo.height}px
                              </span>
                            </div>
                            <img
                              src={renderedImageInfo.url}
                              alt="상품 설명 이미지"
                              className="max-w-full h-auto rounded-lg cursor-pointer"
                              onClick={() => renderedImageInfo && setSelectedImage(renderedImageInfo.url)}
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          </div>
                        );
                      }
                      
                      // fallback: 기존 텍스트 설명 표시
                      if (product.descriptions[activeLanguageTab]) {
                        return (
                          <p className="text-gray-900 whitespace-pre-wrap">
                            {product.descriptions[activeLanguageTab]}
                          </p>
                        );
                      }
                      
                      return <p className="text-gray-500 italic">설명이 없습니다.</p>;
                    })()}
                  </div>
                </div>

              </div>
            </div>
          )}

          {activeTab === 'images' && (
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-dark mb-4">이미지 관리</h2>
              
              {/* 대표 이미지 */}
              {product.thumbnail_image && (
                <div>
                  <h3 className="text-md font-medium text-gray-800 mb-3">대표 이미지</h3>
                  <div className="w-48 h-48 bg-gray-100 rounded-lg overflow-hidden">
                    <img
                      src={product.thumbnail_image.url || product.thumbnail_image}
                      alt="대표 이미지"
                      className="w-full h-full object-cover cursor-pointer"
                      loading="lazy"
                      onClick={() => setSelectedImage(product.thumbnail_image.url || product.thumbnail_image)}
                    />
                  </div>
                </div>
              )}

              {/* 상품 이미지들 */}
              <div>
                <h3 className="text-md font-medium text-gray-800 mb-3">상품 이미지</h3>
                {product.images && product.images.length > 0 ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {product.images.map((image: any, index: number) => (
                      <div
                        key={index}
                        className="aspect-square bg-gray-100 rounded-lg overflow-hidden cursor-pointer hover:shadow-lg transition-shadow"
                        onClick={() => setSelectedImage(image.url || image)}
                      >
                        <img
                          src={image.url || image}
                          alt={`상품 이미지 ${index + 1}`}
                          className="w-full h-full object-cover"
                          loading="lazy"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.style.display = "none";
                          }}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-200">
                    <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-4">
                      <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <p className="text-red-600 font-medium">⚠️ 상품 이미지가 설정되지 않았습니다</p>
                    <p className="text-sm text-gray-500 mt-1">이미지를 추가해주세요</p>
                  </div>
                )}
              </div>

              {/* description_data의 이미지들 */}
              <div>
                <h3 className="text-md font-medium text-gray-800 mb-3">설명 이미지</h3>
                {(() => {
                  const descKo = product.description_data.ko;
                  const renderedChunks = extractRenderedChunksFromDescriptionData(descKo);
                  
                  if (renderedChunks.length > 0) {
                    const totalH = summaryFromRenderedDescriptionData(descKo).height;
                    return (
                      <div className="space-y-6">
                        <div>
                          <div className="flex items-center gap-2 mb-3 flex-wrap">
                            <h4 className="text-sm font-medium text-gray-700">렌더 상세</h4>
                            <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                              {renderedChunks.length}장
                            </span>
                            <span className="text-xs text-gray-500">
                              합산 높이 약 {totalH}px
                            </span>
                          </div>
                          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                            {renderedChunks.map((chunk, idx) => (
                              <div
                                key={`${chunk.url}-${idx}`}
                                className="relative bg-gray-50 rounded-lg overflow-hidden cursor-pointer hover:shadow-lg transition-shadow border"
                                onClick={() => setSelectedImage(chunk.url)}
                              >
                                <img
                                  src={chunk.url}
                                  alt={`렌더 청크 ${idx + 1}`}
                                  className="w-full h-auto max-h-80 object-contain mx-auto"
                                  loading="lazy"
                                  onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.style.display = "none";
                                  }}
                                />
                                <span className="absolute bottom-1 right-1 bg-gray-800 text-white text-xs px-1 py-0.5 rounded">
                                  {idx + 1}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                        {allImages.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-gray-700 mb-3">HTML 내 이미지 (참고)</h4>
                            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                              {allImages.map((image, index) => (
                                <div
                                  key={index}
                                  className="aspect-square bg-gray-100 rounded-lg overflow-hidden cursor-pointer hover:shadow-lg transition-shadow"
                                  onClick={() => setSelectedImage(image)}
                                >
                                  <img
                                    src={image}
                                    alt={`참고 이미지 ${index + 1}`}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                    onError={(e) => {
                                      const target = e.target as HTMLImageElement;
                                      target.style.display = "none";
                                    }}
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  } else if (allImages.length > 0) {
                    // 합쳐진 이미지가 없으면 개별 이미지들만 표시
                    return (
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {allImages.map((image, index) => (
                          <div
                            key={index}
                            className="aspect-square bg-gray-100 rounded-lg overflow-hidden cursor-pointer hover:shadow-lg transition-shadow"
                            onClick={() => setSelectedImage(image)}
                          >
                            <img
                              src={image}
                              alt={`설명 이미지 ${index + 1}`}
                              className="w-full h-full object-cover"
                              loading="lazy"
                              onError={(e) => {
                                const target = e.target as HTMLImageElement;
                                target.style.display = "none";
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    );
                  } else {
                    return (
                      <div className="text-center py-6 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                        <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-3">
                          <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                        </div>
                        <p className="text-gray-600">설명 콘텐츠에서 추출된 이미지가 없습니다</p>
                      </div>
                    );
                  }
                })()}
              </div>

              {!product.thumbnail_image && (!product.images || product.images.length === 0) && allImages.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <p>등록된 이미지가 없습니다.</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'category' && (
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-dark mb-4">카테고리 정보</h2>
              
              {state.loading.categories ? (
                <div className="flex items-center justify-center py-8">
                  <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                  <span className="ml-2 text-gray-600">카테고리 정보를 불러오는 중...</span>
                </div>
              ) : state.errors.categories ? (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                  </div>
                  <p className="text-red-600 mb-4">{state.errors.categories}</p>
                  <button
                    onClick={retryCategories}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    다시 시도
                  </button>
                </div>
              ) : state.categories.length > 0 ? (
                <div className="space-y-4">
                  {state.categories.map((category) => (
                    <div key={category.id} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-medium text-gray-900">{category.name}</h3>
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          category.is_active 
                            ? 'bg-green-100 text-green-700' 
                            : 'bg-gray-100 text-gray-700'
                        }`}>
                          {category.is_active ? '활성' : '비활성'}
                        </span>
                      </div>
                      <div className="text-sm text-gray-600 space-y-1">
                        <p>레벨: {category.level}</p>
                        <p>정렬 순서: {category.sort_order}</p>
                        {category.parent_id && (
                          <p>부모 카테고리 ID: {category.parent_id}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <p>등록된 카테고리가 없습니다.</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'shipping' && (
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-dark mb-4">배송 정보</h2>
              {product.shipping_info ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">배송비</label>
                      <p className="text-gray-900">
                        {new Intl.NumberFormat('ko-KR').format(product.shipping_info.cost)} {product.currency}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">반품 배송비</label>
                      <p className="text-gray-900">
                        {new Intl.NumberFormat('ko-KR').format(product.shipping_info.return_cost)} {product.currency}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">도서산간 추가비</label>
                      <p className="text-gray-900">
                        {new Intl.NumberFormat('ko-KR').format(product.shipping_info.suburb_extra_cost)} {product.currency}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">무료배송 기준</label>
                      <p className="text-gray-900">
                        {new Intl.NumberFormat('ko-KR').format(product.shipping_info.free_above)} {product.currency} 이상
                      </p>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">발송 소요일</label>
                      <p className="text-gray-900">{product.shipping_info.shipping_days}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">택배사</label>
                      <p className="text-gray-900">{product.shipping_info.company_name || "정보 없음"}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">출고지</label>
                      <div className="text-gray-900">
                        <p className="font-medium">{product.shipping_info.market_address_name}</p>
                        <p className="text-sm text-gray-600">{product.shipping_info.market_address_full}</p>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">반품 정책</label>
                      <p className="text-gray-900">{product.shipping_info.return_policy}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-1">국제배송</label>
                      <span className={`px-2 py-1 rounded-full text-xs ${
                        product.shipping_info.is_international 
                          ? 'bg-green-100 text-green-700' 
                          : 'bg-gray-100 text-gray-700'
                      }`}>
                        {product.shipping_info.is_international ? '지원' : '미지원'}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <p>배송 정보가 없습니다.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 이미지 모달 */}
      {selectedImage && (
        <div
          className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4"
          onClick={() => setSelectedImage(null)}
        >
          <div className="max-w-4xl max-h-full relative">
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute top-4 right-4 text-white hover:text-gray-300 z-10"
            >
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <img
              src={selectedImage}
              alt="확대된 상품 이미지"
              className="max-w-full max-h-full object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  );
}