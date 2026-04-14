import { useState, useCallback, useRef } from 'react';

/**
 * ProductNew 컴포넌트의 상태를 통합 관리하는 커스텀 훅
 * 14개의 개별 state를 3개의 그룹으로 통합하여 불필요한 리렌더링 방지
 */

// UI 상태 (제출 관련)
export interface UIState {
  isSubmitting: boolean;
  isEditorUploading: boolean;
  isFormSubmitted: boolean;
  isSavingDraft: boolean;
  submissionProgress: string;
}

// 이미지 업로드 상태
export interface ImageUploadState {
  mainImageUploading: boolean;
  coverImagesUploading: boolean;
}

// 기타 폼 상태
export interface FormState {
  priceDisplay: string;
  discountAmountDisplay: string;
  useDefaultShippingInfo: boolean;
  estimatedDays: number;
  hasDraft: boolean;
  draftSavedAt: string | null;
}

export function useProductFormState(defaultEstimatedDays: number) {
  // UI 상태 통합
  const [uiState, setUIState] = useState<UIState>({
    isSubmitting: false,
    isEditorUploading: false,
    isFormSubmitted: false,
    isSavingDraft: false,
    submissionProgress: '',
  });

  // 이미지 업로드 상태 통합
  const [imageUploadState, setImageUploadState] = useState<ImageUploadState>({
    mainImageUploading: false,
    coverImagesUploading: false,
  });

  // 기타 폼 상태 통합
  const [formState, setFormState] = useState<FormState>({
    priceDisplay: '',
    discountAmountDisplay: '',
    useDefaultShippingInfo: true,
    estimatedDays: defaultEstimatedDays,
    hasDraft: false,
    draftSavedAt: null,
  });

  // 중복 제출 방지용 ref
  const isSubmittingRef = useRef(false);

  // UI 상태 업데이트 헬퍼 함수들
  const setIsSubmitting = useCallback((value: boolean) => {
    setUIState((prev) => ({ ...prev, isSubmitting: value }));
    isSubmittingRef.current = value;
  }, []);

  const setIsEditorUploading = useCallback((value: boolean) => {
    setUIState((prev) => ({ ...prev, isEditorUploading: value }));
  }, []);

  const setIsFormSubmitted = useCallback((value: boolean) => {
    setUIState((prev) => ({ ...prev, isFormSubmitted: value }));
  }, []);

  const setIsSavingDraft = useCallback((value: boolean) => {
    setUIState((prev) => ({ ...prev, isSavingDraft: value }));
  }, []);

  const setSubmissionProgress = useCallback((value: string) => {
    setUIState((prev) => ({ ...prev, submissionProgress: value }));
  }, []);

  // 이미지 업로드 상태 업데이트 헬퍼 함수들
  const setMainImageUploading = useCallback((value: boolean) => {
    setImageUploadState((prev) => ({ ...prev, mainImageUploading: value }));
  }, []);

  const setCoverImagesUploading = useCallback((value: boolean) => {
    setImageUploadState((prev) => ({ ...prev, coverImagesUploading: value }));
  }, []);

  // 폼 상태 업데이트 헬퍼 함수들
  const setPriceDisplay = useCallback((value: string) => {
    setFormState((prev) => ({ ...prev, priceDisplay: value }));
  }, []);

  const setDiscountAmountDisplay = useCallback((value: string) => {
    setFormState((prev) => ({ ...prev, discountAmountDisplay: value }));
  }, []);

  const setUseDefaultShippingInfo = useCallback((value: boolean) => {
    setFormState((prev) => ({ ...prev, useDefaultShippingInfo: value }));
  }, []);

  const setEstimatedDays = useCallback((value: number) => {
    setFormState((prev) => ({ ...prev, estimatedDays: value }));
  }, []);

  const setHasDraft = useCallback((value: boolean) => {
    setFormState((prev) => ({ ...prev, hasDraft: value }));
  }, []);

  const setDraftSavedAt = useCallback((value: string | null) => {
    setFormState((prev) => ({ ...prev, draftSavedAt: value }));
  }, []);

  return {
    // 상태 그룹
    uiState,
    imageUploadState,
    formState,
    isSubmittingRef,

    // 개별 setter 함수들 (기존 코드와의 호환성 유지)
    setIsSubmitting,
    setIsEditorUploading,
    setIsFormSubmitted,
    setIsSavingDraft,
    setSubmissionProgress,
    setMainImageUploading,
    setCoverImagesUploading,
    setPriceDisplay,
    setDiscountAmountDisplay,
    setUseDefaultShippingInfo,
    setEstimatedDays,
    setHasDraft,
    setDraftSavedAt,

    // 그룹 setter 함수들 (일괄 업데이트 시 사용)
    setUIState,
    setImageUploadState,
    setFormState,
  };
}
