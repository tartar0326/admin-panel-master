'use client';

import { useEffect } from 'react';
import { UseFormGetValues, UseFormSetValue } from 'react-hook-form';
import { LocalProductFormData } from '@/app/feature/products/components/new';

const AUTOSAVE_KEY = 'product_autosave';

/**
 * Side-effect hook: auto-restores the last autosaved form data on mount.
 * Called as: useDraftProduct(setValue, getValues, t)
 */
export function useDraftProduct(
  setValue: UseFormSetValue<LocalProductFormData>,
  getValues: UseFormGetValues<LocalProductFormData>,
  t: (key: string, options?: any) => string
): void {
  useEffect(() => {
    try {
      const saved = localStorage.getItem(AUTOSAVE_KEY);
      if (!saved) return;

      const parsed = JSON.parse(saved) as Partial<LocalProductFormData> & { _savedAt?: number };
      const { _savedAt, ...formData } = parsed;

      // Only restore if saved less than 24 hours ago
      if (_savedAt && Date.now() - _savedAt > 24 * 60 * 60 * 1000) {
        localStorage.removeItem(AUTOSAVE_KEY);
        return;
      }

      const current = getValues();
      // Only restore if form is empty (name not filled)
      if (current.name && current.name.trim() !== '') return;

      Object.entries(formData).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          const formKey = key as keyof LocalProductFormData;
          if (formKey in current) {
            setValue(formKey, value as any, { shouldValidate: false, shouldDirty: false });
          }
        }
      });
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
