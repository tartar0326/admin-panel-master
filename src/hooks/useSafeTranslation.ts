import { useTranslation, UseTranslationOptions } from 'react-i18next';
import type { TFunction, i18n } from 'i18next';

interface UseSafeTranslationResult {
  t: TFunction;
  ready: boolean;
  i18n: i18n;
}

export function useSafeTranslation(
  ns?: string | string[],
  options?: UseTranslationOptions<undefined>
): UseSafeTranslationResult {
  const { t, ready, i18n } = useTranslation(ns, options);
  return { t, ready, i18n };
}
