/**
 * 뷰티 상품 등록 폼 타입
 * 패션 폼(LocalProductFormData)을 확장하여 뷰티 전용 meta 필드 추가
 *
 * - material(=matter) → 전성분으로 사용 (소재 입력칸 제거)
 * - meta.* → 화장품 필수 표시사항
 */

import { LocalProductFormData } from '@/app/feature/products/components/new/types';

export interface BeautyMeta {
  /** 제조업자 혹은 책임판매업자 */
  manufacturer: string;
  /** 중량 */
  weight: string;
  /** 사용기한 */
  best_before: string;
  /** 사용 시 주의사항 */
  warning_content: string;
  /** 제조번호 */
  manufacturing_number: string;
}

export interface BeautyProductFormData extends LocalProductFormData {
  meta: BeautyMeta;
}

export const BEAUTY_META_DEFAULTS: BeautyMeta = {
  manufacturer: '',
  weight: '',
  best_before: '',
  warning_content: '',
  manufacturing_number: '',
};
