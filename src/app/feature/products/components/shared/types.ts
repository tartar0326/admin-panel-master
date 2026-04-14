/**
 * 상품 폼 관련 공통 타입 정의
 * new/types.ts와 edit/types.ts의 중복 타입을 통합
 */

import { ProductFormData } from '@/app/feature/products/actions';

// 옵션 값
export interface OptionValue {
  id: string;
  value: string;
}

// 옵션 그룹
export interface OptionGroup {
  id: string;
  name: string;
  values: OptionValue[];
}

// 옵션 조합
export interface OptionCombination {
  id: string;
  optionItems: string; // 옵션 조합 텍스트 (예: "빨강, XL")
  finalPrice: number;
  stockQuantity: number;
  isDisplayed: boolean;
  isRepresentative: boolean;
  selected: boolean;
}

// 출고지 주소
export interface MarketAddress {
  id: string;
  display_name?: string | null;
  displayName?: string | null;
  address: string;
  detailed_address?: string;
  detailedAddress?: string;
  is_default?: boolean;
  isDefault?: boolean;
}

// 배송사
export interface ShippingCompany {
  id: string | number;
  name: string;
  en_name: string;
  country: string;
}

// 로컬 폼 데이터 (카테고리 필드 포함)
export interface LocalProductFormData extends ProductFormData {
  mainCategory: string;
  middleCategory: string;
  subCategory: string;
  remoteAreaFee?: number;
  countryOfOrigin: string;
  isSoldOut?: boolean;
  productCode?: string; // 상품번호 (자동 생성, 수정 모드에서만 존재)
  nameKR?: string; // 한국어 상품명 (베트남 상품 수정 시 사용)
  nameVN?: string; // 베트남어 상품명 (베트남 상품 수정 시 사용)
}
