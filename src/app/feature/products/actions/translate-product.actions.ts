'use server';

import { translateProductTitle, translateToVietnamese, translateHTMLToVietnamese } from '@/utils/translator';
import { mapOption, detectOptionType } from '@/lib/i18n/optionMaps';

export interface ProductTranslationData {
  name?: string;
  description?: string;
  material?: string;
  manufacturer?: string;
  warranty_options?: string;
  optionGroups?: Array<{
    id: string;
    name: string;
    values: Array<{
      id: string;
      value: string;
    }>;
  }>;
}

/**
 * 상품 데이터를 베트남어로 번역하는 Server Action
 * - 상품명: Vertex AI (Gemini) 사용 - 자연스러운 상품명 생성
 * - 설명/기타: GCP Cloud Translation 사용
 * - 옵션: 정적 매핑 테이블 사용 (AI 미사용)
 */
export async function translateProductToVietnamese(data: ProductTranslationData): Promise<ProductTranslationData> {
  try {
    console.log('🔄 [SERVER] 상품 번역 시작 (Vertex AI + GCP Translate)...');
    console.log('📦 [SERVER] 입력 데이터:', {
      hasName: !!data.name,
      hasDescription: !!data.description,
      hasMaterial: !!data.material,
      hasOptionGroups: !!data.optionGroups,
    });

    const translated: ProductTranslationData = {};

    // 상품명 번역 (Vertex AI - 자연스러운 상품명)
    if (data.name) {
      try {
        console.log('🤖 [SERVER] 상품명 번역 중 (Vertex AI)...');
        translated.name = await translateProductTitle(data.name);
        console.log('✅ [SERVER] 상품명 번역 완료:', translated.name);
      } catch (error) {
        console.error('❌ [SERVER] 상품명 번역 실패:', error);
        translated.name = data.name; // 실패 시 원본 유지
      }
    }

    // 상품 설명 번역 (GCP Translate - HTML)
    if (data.description) {
      try {
        console.log('📝 [SERVER] 상품 설명 번역 중 (GCP Translate)...');
        translated.description = await translateHTMLToVietnamese(data.description);
        console.log('✅ [SERVER] 상품 설명 번역 완료');
      } catch (error) {
        console.error('❌ [SERVER] 상품 설명 번역 실패:', error);
        translated.description = data.description; // 실패 시 원본 유지
      }
    }

    // 소재 번역 (GCP Translate)
    if (data.material) {
      try {
        translated.material = await translateToVietnamese(data.material);
      } catch (error) {
        console.error('❌ [SERVER] 소재 번역 실패:', error);
        translated.material = data.material;
      }
    }

    // 제조사 번역 (GCP Translate)
    if (data.manufacturer) {
      try {
        translated.manufacturer = await translateToVietnamese(data.manufacturer);
      } catch (error) {
        console.error('❌ [SERVER] 제조사 번역 실패:', error);
        translated.manufacturer = data.manufacturer;
      }
    }

    // 품질보증기준 번역 (GCP Translate)
    if (data.warranty_options) {
      try {
        translated.warranty_options = await translateToVietnamese(data.warranty_options);
      } catch (error) {
        console.error('❌ [SERVER] 품질보증기준 번역 실패:', error);
        translated.warranty_options = data.warranty_options;
      }
    }

    // 옵션 그룹 매핑 (정적 매핑 테이블 사용 - AI 미사용)
    if (data.optionGroups && data.optionGroups.length > 0) {
      try {
        console.log('🏷️ [SERVER] 옵션 매핑 중 (정적 매핑)...');
        translated.optionGroups = data.optionGroups.map((group) => {
          // 옵션 그룹명은 번역하지 않고 유지 (색상, 사이즈 등은 보통 그대로 사용)
          const optionType = detectOptionType(group.name);

          return {
            ...group,
            values: group.values.map((val) => {
              // 옵션 타입에 따라 정적 매핑 적용
              const mappedValue = optionType ? mapOption(val.value, optionType) : val.value;

              return {
                ...val,
                value: mappedValue,
              };
            }),
          };
        });
        console.log('✅ [SERVER] 옵션 매핑 완료');
      } catch (error) {
        console.error('❌ [SERVER] 옵션 매핑 실패:', error);
        translated.optionGroups = data.optionGroups;
      }
    }

    console.log('✅ [SERVER] 상품 번역 완료');
    return translated;
  } catch (error) {
    console.error('❌ [SERVER] 상품 번역 실패:', error);
    // 전체 실패 시 빈 객체 반환 (원본 데이터는 클라이언트에 유지)
    return {};
  }
}
