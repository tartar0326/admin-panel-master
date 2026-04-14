'use client';

import { useEffect, useRef } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { LocalProductFormData } from '@/app/feature/products/components/new';

const AUTOSAVE_KEY = 'product_autosave';
const AUTOSAVE_INTERVAL_MS = 30_000;

/**
 * Auto-saves form data to localStorage every 30 seconds while the form is being edited.
 */
export function useProductFormAutosave(
  methods: UseFormReturn<LocalProductFormData>,
  isSubmittingRef: React.MutableRefObject<boolean>,
  _t: (key: string, options?: any) => string
): void {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      if (isSubmittingRef.current) return;

      try {
        const formData = methods.getValues();
        const payload = {
          ...formData,
          mainImage: null,
          detailImages: [],
          _savedAt: Date.now(),
        };
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
      } catch {
        // quota exceeded or serialization error — ignore
      }
    }, AUTOSAVE_INTERVAL_MS);

    return () => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
      }
    };
  }, [methods, isSubmittingRef]);
}
