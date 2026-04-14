'use client';

import React, { useState } from 'react';
import type { UseFormGetValues, UseFormSetValue } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { LocalProductFormData } from './types';
import { mapOption, detectOptionType } from '@/lib/i18n/optionMaps';

interface VNTranslateAllButtonProps {
  getValues: UseFormGetValues<LocalProductFormData>;
  setValue: UseFormSetValue<LocalProductFormData>;
  setOptionKey: React.Dispatch<React.SetStateAction<number>>;
}

/**
 * 한국어 → 베트남어 전체 번역 버튼 컴포넌트
 * VN 상품 수정 시에만 표시됩니다.
 */
export const VNTranslateAllButton = React.memo(function VNTranslateAllButton({
  getValues,
  setValue,
  setOptionKey,
}: VNTranslateAllButtonProps) {
  const { t } = useTranslation('products');
  const [isTranslatingAll, setIsTranslatingAll] = useState(false);

  // 상품명은 Vertex AI, 나머지는 GCP Translate 사용
  const translateTitle = async (text: string, category?: string): Promise<string> => {
    const response = await fetch('/api/i18n/title-ko-to-vi', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        source: 'ko',
        target: 'vi',
        category,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      const errorMessage = data.error || t('messages.translationError');
      console.error('상품명 번역 API 오류:', errorMessage, data);
      throw new Error(errorMessage);
    }

    if (data.translated) {
      return data.translated;
    } else {
      throw new Error(t('messages.translationNoResult'));
    }
  };

  const translateText = async (text: string): Promise<string> => {
    const response = await fetch('/api/i18n/desc-ko-to-vi', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        source: 'ko',
        target: 'vi',
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      const errorMessage = data.error || t('messages.translationError');
      console.error('번역 API 오류:', errorMessage, data);
      throw new Error(errorMessage);
    }

    if (data.translated) {
      return data.translated;
    } else {
      throw new Error(t('messages.translationNoResult'));
    }
  };

  // HTML 설명 번역 (GCP Translate HTML 지원)
  const translateHTML = async (html: string): Promise<string> => {
    const response = await fetch('/api/i18n/desc-ko-to-vi', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: html,
        source: 'ko',
        target: 'vi',
        mimeType: 'text/html',
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      const errorMessage = data.error || t('messages.translationError');
      console.error('HTML 번역 API 오류:', errorMessage, data);
      throw new Error(errorMessage);
    }

    if (data.translated) {
      return data.translated;
    } else {
      throw new Error(t('messages.translationNoResult'));
    }
  };

  const handleTranslateAll = async () => {
    const nameKRValue = getValues('nameKR');
    const mainCategoryValue = getValues('mainCategory');
    const materialValue = getValues('material');
    const countryOfOriginValue = getValues('countryOfOrigin');
    const manufacturerValue = getValues('manufacturer');
    const descriptionValue = getValues('description');
    const warrantyOptionsValue = getValues('warranty_options');

    console.log('🌐 [전체 번역] 버튼 클릭됨');
    console.log('📋 [전체 번역] 현재 폼 값:', {
      nameKR: nameKRValue,
      material: materialValue,
      countryOfOrigin: countryOfOriginValue,
      manufacturer: manufacturerValue,
      description: descriptionValue ? `${descriptionValue.substring(0, 50)}...` : t('messages.none'),
      warranty: warrantyOptionsValue,
    });

    if (!nameKRValue || nameKRValue.trim() === '') {
      alert(t('messages.enterKoreanNameFirst'));
      return;
    }

    setIsTranslatingAll(true);
    try {
      console.log('🌐 [전체 번역] 시작');

      const translationPromises: Promise<void>[] = [];

      // 1. 상품명 번역 (Vertex AI 사용)
      if (nameKRValue && nameKRValue.trim() !== '') {
        translationPromises.push(
          translateTitle(nameKRValue, mainCategoryValue).then((translated) => {
            setValue('nameVN', translated);
            console.log('✅ 상품명 번역 완료 (Vertex AI):', translated);
          })
        );
      }

      // 2. 소재 번역
      if (materialValue && materialValue.trim() !== '') {
        translationPromises.push(
          translateText(materialValue).then((translated) => {
            setValue('material', translated);
            console.log('✅ 소재 번역 완료:', translated);
          })
        );
      }

      // 3. 제조국 번역
      if (countryOfOriginValue && countryOfOriginValue.trim() !== '') {
        translationPromises.push(
          translateText(countryOfOriginValue).then((translated) => {
            setValue('countryOfOrigin', translated);
            console.log('✅ 제조국 번역 완료:', translated);
          })
        );
      }

      // 4. 제조사 번역
      if (manufacturerValue && manufacturerValue.trim() !== '') {
        translationPromises.push(
          translateText(manufacturerValue).then((translated) => {
            setValue('manufacturer', translated);
            console.log('✅ 제조사 번역 완료:', translated);
          })
        );
      }

      // 5. 상품 설명 번역 (HTML 지원 - GCP Translate)
      if (descriptionValue && descriptionValue.trim() !== '') {
        translationPromises.push(
          translateHTML(descriptionValue).then((translated) => {
            setValue('description', translated);
            console.log('✅ 상품 설명 번역 완료 (GCP Translate HTML)');
          })
        );
      }

      // 6. 품질보증기준 번역
      if (warrantyOptionsValue && warrantyOptionsValue.trim() !== '') {
        translationPromises.push(
          translateText(warrantyOptionsValue).then((translated) => {
            setValue('warranty_options', translated);
            console.log('✅ 품질보증기준 번역 완료:', translated);
          })
        );
      }

      // 7. 옵션 그룹 및 옵션 값 매핑 (정적 매핑 테이블 사용 - AI 미사용)
      const optionGroupsValue = getValues('optionGroups');
      const optionCombinationsValue = getValues('optionCombinations');

      if (optionGroupsValue && Array.isArray(optionGroupsValue) && optionGroupsValue.length > 0) {
        console.log('🔄 [전체 번역] 옵션 그룹 매핑 시작:', optionGroupsValue.length, '개');

        translationPromises.push(
          (async () => {
            const mappingMap = new Map<string, string>();

            const mappedGroups = optionGroupsValue.map((group) => {
              const optionType = detectOptionType(group.name);

              // 옵션명은 보통 그대로 유지 (색상, 사이즈 등)
              const mappedName = group.name;

              // 옵션 값들 정적 매핑
              const mappedValues = (group.values || []).map((valueObj) => {
                if (valueObj.value && valueObj.value.trim() !== '') {
                  const mappedValue = optionType ? mapOption(valueObj.value, optionType) : valueObj.value;
                  mappingMap.set(valueObj.value, mappedValue);
                  return {
                    ...valueObj,
                    value: mappedValue,
                  };
                }
                return valueObj;
              });

              console.log('✅ 옵션 그룹 매핑 완료:', {
                원본: group.name,
                값개수: mappedValues.length,
              });

              return {
                ...group,
                name: mappedName,
                values: mappedValues,
              };
            });

            setValue('optionGroups', mappedGroups);
            console.log('✅ 모든 옵션 그룹 매핑 완료:', mappedGroups.length, '개 (정적 매핑)');

            if (
              optionCombinationsValue &&
              Array.isArray(optionCombinationsValue) &&
              optionCombinationsValue.length > 0
            ) {
              const mappedCombinations = optionCombinationsValue.map((combo) => {
                const mappedOptionItems = combo.optionItems
                  .split(',')
                  .map((item) => {
                    const [key, value] = item.split(':').map((s) => s.trim());
                    const keyType = detectOptionType(key);
                    const mappedKey = keyType ? mapOption(key, keyType) : key;
                    const mappedValue = mappingMap.get(value) || (keyType ? mapOption(value, keyType) : value);
                    return `${mappedKey}:${mappedValue}`;
                  })
                  .join(', ');

                return {
                  ...combo,
                  optionItems: mappedOptionItems,
                };
              });

              setValue('optionCombinations', mappedCombinations);
              console.log('✅ 옵션 조합 매핑 완료:', mappedCombinations.length, '개 (정적 매핑)');

              setOptionKey((prev) => prev + 1);
              console.log('✅ 옵션 컴포넌트 리렌더링 트리거');
            }
          })()
        );
      }

      await Promise.all(translationPromises);

      console.log('✅ [전체 번역] 완료');
      alert(t('messages.fullTranslationComplete'));
    } catch (error) {
      console.error('전체 번역 오류:', error);
      const errorMessage = error instanceof Error ? error.message : t('messages.translationError');
      alert(t('messages.translationFailedRetry', { message: errorMessage }));
    } finally {
      setIsTranslatingAll(false);
    }
  };

  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
            <svg
              className="h-6 w-6 text-blue-600"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-900">한국어 → 베트남어 자동 번역</h3>
            <p className="text-xs text-gray-600 mt-0.5">KR 상품에서 가져온 한국어 데이터를 베트남어로 번역합니다</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleTranslateAll}
          disabled={isTranslatingAll}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-lg shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          {isTranslatingAll ? (
            <>
              <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
              <span>번역 중...</span>
            </>
          ) : (
            <span>전체 번역</span>
          )}
        </button>
      </div>
    </div>
  );
});
