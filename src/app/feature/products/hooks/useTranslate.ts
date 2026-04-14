import { useState, useCallback } from 'react';
import { toast } from '@/utils/toast';

/**
 * 번역 API를 사용하는 커스텀 훅
 * - BasicInfoSectionUpdated, DetailInfoSection에서 중복 제거
 * - 130줄 이상의 중복 코드를 단일 훅으로 통합
 */

export interface TranslateOptions {
  from?: string;
  to?: string;
  onSuccess?: (translatedText: string) => void;
  onError?: (error: Error) => void;
}

export function useTranslate() {
  const [translatingField, setTranslatingField] = useState<string | null>(null);

  const translate = useCallback(async (text: string, fieldName: string, options: TranslateOptions = {}) => {
    const { from = 'ko', to = 'vi', onSuccess, onError } = options;

    // 입력 검증
    if (!text || text.trim() === '') {
      toast.error('번역할 내용을 먼저 입력해주세요.');
      return null;
    }

    setTranslatingField(fieldName);

    try {
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          from,
          to,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}: 번역 요청 실패`);
      }

      if (!data.success || !data.translatedText) {
        throw new Error('번역 결과가 없습니다.');
      }

      const translatedText = data.translatedText;

      // 성공 콜백 호출
      onSuccess?.(translatedText);

      return translatedText;
    } catch (error) {
      console.error('[번역 오류]', error);

      const errorMessage = error instanceof Error ? error.message : '번역 중 오류가 발생했습니다.';

      toast.error(`번역 실패: ${errorMessage} 다시 시도해주세요.`);

      // 에러 콜백 호출
      if (onError && error instanceof Error) {
        onError(error);
      }

      return null;
    } finally {
      setTranslatingField(null);
    }
  }, []);

  const isTranslating = useCallback(
    (fieldName?: string) => {
      if (fieldName) {
        return translatingField === fieldName;
      }
      return translatingField !== null;
    },
    [translatingField]
  );

  return {
    translate,
    translatingField,
    isTranslating,
  };
}
