import { translateToVietnamese } from '@/utils/translator';
import { mapOption, detectOptionType } from '@/lib/i18n/optionMaps';

/**
 * VN 상품 동기화 관련 유틸리티 함수
 */

// ✅ 옵션값 매핑: 정적 매핑 테이블 사용 (오타 교정 포함)
export const mapOptionValue = (text: string, optionType: 'color' | 'size' | 'material' | null): string => {
  if (!text) return text;
  if (optionType) {
    return mapOption(text, optionType);
  }
  // 타입 감지 실패 시 모든 매핑 테이블 순차 시도
  const colorMapped = mapOption(text, 'color');
  if (colorMapped !== text) return colorMapped;
  const sizeMapped = mapOption(text, 'size');
  if (sizeMapped !== text) return sizeMapped;
  const materialMapped = mapOption(text, 'material');
  if (materialMapped !== text) return materialMapped;
  return text;
};

// ✅ 옵션명 번역: GCP Translate 사용 (정적 매핑 테이블에 없는 경우)
export const translateOptionName = async (name: string): Promise<string> => {
  if (!name) return name;

  // 일반적인 옵션명은 그대로 유지 (색상, 사이즈 등은 보통 그대로 사용)
  // TODO: i18n - These Korean option names are used for input matching against Korean product data.
  // When API supports locale detection, use i18n keys from products.json sync.optionLabels instead.
  const commonNames = ['색상', '사이즈', '사이즈', '소재', '재질', '옵션'];
  if (commonNames.includes(name)) {
    // 베트남어로 번역
    try {
      return await translateToVietnamese(name);
    } catch {
      return name;
    }
  }

  // 기타 옵션명은 번역
  try {
    return await translateToVietnamese(name);
  } catch {
    return name;
  }
};
