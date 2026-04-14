/**
 * 상품 국가별 현지화 타입 정의
 * KR 우선 등록 → VN 자동 클론 시스템
 */

import { ProductFormData } from '@/app/feature/products/actions';

// 시장(국가) 타입
export type Market = 'KR' | 'VN';

// 환율 정보
export interface ExchangeRate {
  base: 'KRW';
  quote: 'VND';
  rate: number; // 예: 18.5 (1 KRW = 18.5 VND)
  fetchedAt: string; // ISO 8601 형식
}

// VND 반올림 단위 (천 단위)
export const VND_ROUNDING_UNIT = 1000;

// 상품 공통 필드 (KR/VN 공통)
export interface ProductBase {
  // 기본 정보
  id?: string;
  sellerId?: string;
  marketId?: string;

  // 이미지
  images: string[];
  mainImage: File | null;
  mainImageUrl: string;
  detailImages: File[];
  detailImageUrls: string[];

  // 카테고리
  categoryId: string;
  mainCategory?: string;
  middleCategory?: string;
  subCategory?: string;

  // 상태
  status: 'active' | 'inactive'; // 노출 상태 (검수 없음)
  isSoldOut?: boolean;

  // 옵션
  optionType: string;
  optionGroups: Array<{
    id: string;
    name: string;
    values: Array<{ id: string; value: string }>;
  }>;
  optionCombinations: Array<{
    id: string;
    optionItems: string;
    finalPrice: number;
    stockQuantity: number;
    isDisplayed: boolean;
    isRepresentative: boolean;
    selected: boolean;
  }>;

  // 배송 정보
  shippingType: string;
  shippingCompany: string;
  marketAddressId?: string;
  deliveryPeriod: string;
  remoteAreaFee?: number;

  // 교환/반품
  returnShippingFee: number;
  returnPolicy: string;

  // 메타 정보
  brand: string;
  nationality: string[];
  displayChannel: string[];

  // 상세 정보 (공통)
  material: string;
  manufacturer: string;
  warranty_options: string;

  // 클론 정보
  isClone?: boolean; // VN이 KR 복제본인 경우 true
  originProductId?: string; // VN이 참조하는 KR 상품 ID
}

// KR 상품 필드
export interface KRFields {
  market: 'KR';
  country: 'KR';
  currency: 'KRW';

  // 제목/설명
  titleKR: string;
  descriptionKR: string;
  countryOfOriginKR: string;

  // 가격 (원화 기준)
  priceKR: number;
  discountPriceKR?: number | null;
  discountEnabledKR: boolean;
  discountTypeKR: 'amount' | 'rate';
  discountValueKR: number;

  // 옵션 가격 차이 (원화)
  optionsKR?: Array<{ name: string; priceDiff: number }>;
}

// VN 상품 필드
export interface VNFields {
  market: 'VN';
  country: 'VN';
  currency: 'VND';

  // 제목/설명 (사용자 수정 가능)
  titleVN: string;
  descriptionVN: string;
  countryOfOriginVN: string;

  // 가격 (VND) - 환율 적용 후 기본값, 사용자 수정 가능
  priceVN: number;
  discountPriceVN?: number | null;
  discountEnabledVN: boolean;
  discountTypeVN: 'amount' | 'rate';
  discountValueVN: number;

  // 옵션 가격 차이 (VND)
  optionsVN?: Array<{ name: string; priceDiff: number }>;

  // 클론 시점 환율 (고정 저장)
  exchangeRateAtClone: number;
}

// KR 상품 전체 타입
export interface ProductKR extends Partial<ProductBase>, KRFields {
  // ProductBase는 선택적으로 포함
}

// VN 상품 전체 타입
export interface ProductVN extends Partial<ProductBase>, VNFields {
  // ProductBase는 선택적으로 포함
  isClone: true;
  originProductId: string;
}

// KR/VN 통합 폼 데이터
export interface LocalizedProductFormData extends ProductFormData {
  // 현재 편집 중인 마켓
  currentMarket: Market;

  // KR 데이터
  krData: Partial<ProductKR>;

  // VN 데이터
  vnData: Partial<ProductVN>;

  // 환율 정보
  exchangeRate?: ExchangeRate;

  // VN 자동 생성 여부
  autoGenerateVN: boolean;
}

// 상품 생성 결과
export interface CreateProductResult {
  success: boolean;
  krId?: string;
  vnId?: string;
  error?: string;
  message?: string;
}

// 동기화 옵션
export interface SyncOptions {
  syncTitle: boolean;
  syncDescription: boolean;
  syncPrice: boolean;
  syncOptions: boolean;
  syncImages: boolean;
  useCurrentExchangeRate: boolean; // true면 현재 환율, false면 저장된 환율
}
