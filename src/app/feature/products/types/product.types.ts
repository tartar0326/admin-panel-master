import { Image } from '@/types/common.types';
import type { RenderedDescriptionChunk } from '@/utils/description-rendered-chunks';
import type { PgTransaction } from 'drizzle-orm/pg-core';
import type { PostgresJsQueryResultHKT } from 'drizzle-orm/postgres-js';

// ✅ Drizzle 트랜잭션 타입 정의 (유연한 타입으로 변경)
export type DrizzleTransaction = PgTransaction<PostgresJsQueryResultHKT, any, any>;

export interface ProductListParams {
  category?: string;
  status?: string;
  page?: number;
  limit?: number;
  search?: string;
  createdFrom?: string;
  createdTo?: string;
  country?: string;
}

// 이미지 업로드 관련 타입
export interface ImageUploadResult {
  url: string;
  alt: string;
  width: number;
  height: number;
}

export interface OptionCombination {
  id: string;
  optionItems: string; // 옵션 조합 텍스트 (예: "빨강, XL")
  finalPrice: number;
  stockQuantity: number;
  isDisplayed: boolean;
  isRepresentative: boolean;
  selected: boolean;
}

export interface ProductFormData {
  // 기본 정보 (2-1)
  name: string;
  nameKR?: string; // 한국어 상품명 (베트남 상품 수정 시 사용)
  nameVN?: string; // 베트남어 상품명 (베트남 상품 수정 시 사용)
  productCode?: string; // 상품번호 (자동 생성, 읽기 전용)
  category: { main: string; middle: string; sub: string } | string; // 셀렉트 박스 사용 시 string (최종 선택된 소분류 tag)
  mainCategory?: string; // 대분류 tag
  middleCategory?: string; // 중분류 tag
  subCategory?: string; // 소분류 tag
  brand: string;
  sku: string; // 판매자상품코드 (SKU) - 선택 필드
  saleStatus: string;
  nationality: string[];
  displayChannel: string[];
  country: 'VN' | 'KR' | 'US' | 'JP' | 'CN';
  currency: 'USD' | 'VND' | 'KRW' | 'JPY' | 'CNY';
  isSoldOut?: boolean; // 품절 상태

  // 가격 설정
  price?: number; // 판매가
  discountType?: 'amount' | 'rate'; // 할인 방식
  discountRate?: number; // 할인율 (%)
  discountAmount?: number; // 할인 금액 (원)

  // 가격 및 재고 (2-2) - 기존 필드 유지
  consumerPrice: number;
  salePrice: number;
  stockQuantity: number;
  discountEnabled: boolean;
  discountIsPercentage: boolean;
  discountValue: number;

  // 상품 옵션
  optionType: string;
  optionGroups: Array<{
    id: string;
    name: string;
    values: Array<{ id: string; value: string }>;
  }>;
  optionCombinations: Array<OptionCombination>;

  // 상품 상세 정보 (2-6)
  description: string;
  material: string;
  countryOfOrigin: string;
  manufacturer: string;
  warranty_options: string;
  meta?: {
    manufacturer?: string;
    weight?: string;
    best_before?: string;
    warning_content?: string;
    manufacturing_number?: string;
  };

  // 배송 정보 (2-7)
  shippingType: string;
  shippingFee: number;
  shippingCompany: string;
  marketAddressId?: string; // 출고지 ID
  deliveryPeriod: string;
  remoteAreaFee?: number; // 도서산간 추가배송비
  useDefaultShippingInfo?: boolean; // 기본 배송 정보 사용 여부

  // 교환/반품 정보 (2-8)
  exchangeReturnPeriod: string;
  returnShippingFee: number;
  returnPolicy: string;
  // 상품 이미지
  mainImage: File | null;
  mainImagePreview: string;
  mainImageUrl: string;
  detailImages: File[];
  detailImagePreviews: string[];
  detailImageUrls: string[];

  // 이미지 렌더링 정보
  mainImageWidth?: number;
  mainImageHeight?: number;
  detailImagesMetadata?: Array<{ url: string; width: number; height: number }>;
  renderedDescriptionUrl?: string;
  renderedDescriptionWidth?: number;
  renderedDescriptionHeight?: number;
  renderedDescriptionFormat?: 'webp' | 'jpeg';
  /** description_data.rendered_content 배열 (청크 각각; 저장 시 alt 포함 JSON으로 재기록) */
  renderedDescriptionChunks?: RenderedDescriptionChunk[];
}
