import { useCallback, useEffect } from 'react';
import { UseFormGetValues, UseFormSetValue } from 'react-hook-form';
import { toast } from '@/utils/toast';
import { LocalProductFormData } from '@/app/feature/products/components/new';

interface UseProductDraftProps {
  getValues: UseFormGetValues<LocalProductFormData>;
  setValue: UseFormSetValue<LocalProductFormData>;
  setIsSavingDraft: (value: boolean) => void;
  setHasDraft: (value: boolean) => void;
  setDraftSavedAt: (value: string | null) => void;
  setPriceDisplay: (value: string) => void;
  setDiscountAmountDisplay: (value: string) => void;
  isFormSubmitted: boolean;
  t: (key: string, options?: any) => string;
}

export function useProductDraft({
  getValues,
  setValue,
  setIsSavingDraft,
  setHasDraft,
  setDraftSavedAt,
  setPriceDisplay,
  setDiscountAmountDisplay,
  isFormSubmitted,
  t,
}: UseProductDraftProps) {
  const DRAFT_STORAGE_KEY = 'product_draft';

  // 임시 저장 함수
  const handleSaveDraft = useCallback(() => {
    setIsSavingDraft(true);

    const saveDraftAsync = () => {
      try {
        const formData = getValues();
        const savedAt = new Date().toISOString();

        console.log('📦 [Temp Save] Option data to save:', {
          optionGroups: formData.optionGroups,
          optionCombinations: formData.optionCombinations,
        });

        const draftData = {
          ...formData,
          mainImage: null,
          detailImages: [],
          optionGroups: formData.optionGroups || [],
          optionCombinations: formData.optionCombinations || [],
          savedAt,
        };

        try {
          localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draftData));
        } catch (storageError) {
          if (storageError instanceof Error && storageError.name === 'QuotaExceededError') {
            try {
              localStorage.removeItem(DRAFT_STORAGE_KEY);
              localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draftData));
              toast.warning('저장 공간이 부족하여 이전 임시 저장 데이터를 삭제했습니다.');
            } catch (retryError) {
              const minimalData = {
                name: formData.name,
                price: formData.price,
                savedAt,
              };
              localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(minimalData));
              toast.warning('저장 공간이 부족하여 최소한의 데이터만 저장했습니다.');
            }
          } else {
            throw storageError;
          }
        }

        setHasDraft(true);
        setDraftSavedAt(new Date(savedAt).toLocaleString('ko-KR'));
        toast.success(t('messages.tempSaveSuccess', { ns: 'products' }));
      } catch (error) {
        console.error('Temp save failed:', error);
        toast.error(t('messages.tempSaveFailed', { ns: 'products' }));
      } finally {
        setIsSavingDraft(false);
      }
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      requestIdleCallback(saveDraftAsync, { timeout: 1000 });
    } else {
      setTimeout(saveDraftAsync, 0);
    }
  }, [getValues, setHasDraft, setDraftSavedAt, setIsSavingDraft, t]);

  // 임시 저장 데이터 확인
  const checkDraftExists = useCallback(() => {
    try {
      const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (savedDraft) {
        const draftData = JSON.parse(savedDraft);
        const savedAt = new Date(draftData.savedAt).toLocaleString('ko-KR');
        setHasDraft(true);
        setDraftSavedAt(savedAt);
      } else {
        setHasDraft(false);
        setDraftSavedAt(null);
      }
    } catch (error) {
      console.error('Failed to check temp save data:', error);
      setHasDraft(false);
      setDraftSavedAt(null);
    }
  }, [setHasDraft, setDraftSavedAt]);

  // 임시 저장 데이터 불러오기
  const loadDraft = useCallback(() => {
    try {
      const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (savedDraft) {
        const draftData = JSON.parse(savedDraft);
        const { savedAt: _, ...formData } = draftData;

        console.log('📦 [Load Temp Save] Saved option data:', {
          optionGroups: formData.optionGroups,
          optionCombinations: formData.optionCombinations,
        });

        Object.entries(formData).forEach(([key, value]) => {
          if (value !== null && value !== undefined) {
            const formKey = key as keyof LocalProductFormData;
            const currentValues = getValues();
            if (formKey in currentValues) {
              if (key === 'optionGroups' || key === 'optionCombinations') {
                setValue(formKey, (Array.isArray(value) ? value : []) as any, {
                  shouldValidate: false,
                  shouldDirty: false,
                });
                console.log(`✅ [Load Temp Save] ${key} set complete:`, value);
              } else {
                setValue(formKey, value as any);
              }
            }
          }
        });

        if (formData.price) {
          setPriceDisplay(formData.price.toLocaleString());
        }
        if (formData.discountAmount) {
          setDiscountAmountDisplay(formData.discountAmount.toLocaleString());
        }

        setTimeout(() => {
          const loadedOptionGroups = getValues('optionGroups');
          const loadedOptionCombinations = getValues('optionCombinations');
          console.log('🔍 [Load Temp Save] Verification after setting:', {
            optionGroups: loadedOptionGroups,
            optionCombinations: loadedOptionCombinations,
          });
        }, 100);

        console.log('✅ Temp save data loaded successfully');
        setHasDraft(false);
        toast.success(t('messages.tempLoadSuccess', { ns: 'products' }));
      } else {
        toast.info(t('messages.noTempData', { ns: 'products' }));
      }
    } catch (error) {
      console.error('Failed to load temp save data:', error);
      toast.error(t('messages.tempLoadFailed', { ns: 'products' }));
    }
  }, [setValue, getValues, setPriceDisplay, setDiscountAmountDisplay, setHasDraft, t]);

  // 임시 저장 데이터 삭제
  const clearDraft = useCallback(() => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  }, []);

  // 초기 로드 시 확인
  useEffect(() => {
    checkDraftExists();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 제출 성공 시 삭제
  useEffect(() => {
    if (isFormSubmitted) {
      clearDraft();
    }
  }, [isFormSubmitted, clearDraft]);

  return {
    handleSaveDraft,
    loadDraft,
    checkDraftExists,
    clearDraft,
  };
}
