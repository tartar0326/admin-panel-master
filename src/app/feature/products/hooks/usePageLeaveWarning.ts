import { useEffect, useCallback, useRef, RefObject } from 'react';
import { UseFormGetValues } from 'react-hook-form';
import { ProductFormData } from '@/app/feature/products/actions';

export function usePageLeaveWarning(
  isFormSubmitted: boolean,
  getValues: UseFormGetValues<ProductFormData>,
  isSubmittingRef: RefObject<boolean>,
  t?: (key: string, options?: Record<string, unknown>) => string,
  isFormSubmittedRef?: RefObject<boolean>
) {
  const historyPushed = useRef(false);

  const checkSubmitted = useCallback(() => {
    return isFormSubmitted || (isFormSubmittedRef?.current ?? false);
  }, [isFormSubmitted, isFormSubmittedRef]);

  const hasFormChanged = useCallback(() => {
    const formData = getValues();

    const hasBasicInfo = formData.name || formData.category;
    const hasPriceInfo = formData.price !== undefined && formData.price > 0;
    const hasImages = formData.mainImage || (formData.detailImages && formData.detailImages.length > 0);

    return hasBasicInfo || hasPriceInfo || hasImages;
  }, [getValues]);

  const handleBeforeUnload = useCallback(
    (e: BeforeUnloadEvent) => {
      if (checkSubmitted() || (!isSubmittingRef.current && !hasFormChanged())) {
        return;
      }

      e.preventDefault();
      e.returnValue = '';
    },
    [checkSubmitted, isSubmittingRef, hasFormChanged]
  );

  const handlePopState = useCallback(
    (e: PopStateEvent) => {
      if (checkSubmitted() || (!isSubmittingRef.current && !hasFormChanged())) {
        return;
      }

      const message = isSubmittingRef.current
        ? (t?.('messages.leaveWhileSubmitting', { ns: 'products' }) || '상품 등록/수정 중 페이지를 나가면 등록이 완료되지 않을 수 있습니다. 정말 나가시겠습니까?')
        : (t?.('messages.leaveWithUnsavedChanges', { ns: 'products' }) || '작성 중인 내용이 저장되지 않을 수 있습니다. 페이지를 떠나시겠습니까?');
      const shouldLeave = window.confirm(message);

      if (!shouldLeave) {
        e.preventDefault();
        window.history.pushState(null, '', window.location.href);
      } else {
        window.removeEventListener('popstate', handlePopState);
        window.history.back();
      }
    },
    [checkSubmitted, isSubmittingRef, hasFormChanged, t]
  );

  useEffect(() => {
    if (checkSubmitted()) {
      return;
    }

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState);

    if (!historyPushed.current) {
      window.history.pushState(null, '', window.location.href);
      historyPushed.current = true;
    }

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [checkSubmitted, handleBeforeUnload, handlePopState]);

  return {
    hasFormChanged,
  };
}
