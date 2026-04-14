'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { CategoryOption } from '@/types/categories.types';

interface CategoryRow {
  id: string;
  tag: string;
  level: number;
  sort_order: number;
  is_active: boolean;
  parent: string | null;
}

interface UseCategoryResult {
  getMainCategories: () => CategoryOption[];
  getMiddleCategories: (mainTag: string) => CategoryOption[];
  getSubCategories: (middleTag: string) => CategoryOption[];
  getCategoryBreadcrumbs: (tag: string) => string[];
  getCategoryDisplayName: (tag: string) => string;
  loading: boolean;
  marketAddress: null;
}

export function useCategory(): UseCategoryResult {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const { t } = useTranslation('categories');
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;

    const fetchCategories = async () => {
      try {
        const { createClient } = await import('@supabase/supabase-js');
        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
        );

        const { data, error } = await supabase
          .from('categories')
          .select('id, tag, level, sort_order, is_active, parent')
          .eq('is_active', true)
          .order('level', { ascending: true })
          .order('sort_order', { ascending: true });

        if (!error && data) {
          setCategories(
            data.map((row: any) => ({
              id: String(row.id),
              tag: row.tag,
              level: row.level,
              sort_order: row.sort_order ?? 0,
              is_active: row.is_active,
              parent: row.parent ? String(row.parent) : null,
            }))
          );
        }
      } catch (err) {
        console.error('[useCategory] Failed to fetch categories:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, []);

  const getCategoryDisplayName = useCallback(
    (tag: string): string => {
      const translated = t(tag, { defaultValue: '' });
      if (translated && translated !== tag) return translated;
      // Fallback: humanize the tag
      return tag
        .split(/[-_]/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    },
    [t]
  );

  const getMainCategories = useCallback((): CategoryOption[] => {
    return categories
      .filter((c) => c.level === 0)
      .map((c) => ({ tag: c.tag, name: getCategoryDisplayName(c.tag) }));
  }, [categories, getCategoryDisplayName]);

  const getMiddleCategories = useCallback(
    (mainTag: string): CategoryOption[] => {
      const parent = categories.find((c) => c.tag === mainTag && c.level === 0);
      if (!parent) return [];
      return categories
        .filter((c) => c.level === 1 && c.parent === parent.id)
        .map((c) => ({ tag: c.tag, name: getCategoryDisplayName(c.tag) }));
    },
    [categories, getCategoryDisplayName]
  );

  const getSubCategories = useCallback(
    (middleTag: string): CategoryOption[] => {
      const parent = categories.find((c) => c.tag === middleTag && c.level === 1);
      if (!parent) return [];
      return categories
        .filter((c) => c.level === 2 && c.parent === parent.id)
        .map((c) => ({ tag: c.tag, name: getCategoryDisplayName(c.tag) }));
    },
    [categories, getCategoryDisplayName]
  );

  const getCategoryBreadcrumbs = useCallback(
    (tag: string): string[] => {
      const target = categories.find((c) => c.tag === tag);
      if (!target) return [getCategoryDisplayName(tag)];

      const breadcrumbs: string[] = [];
      let current: CategoryRow | undefined = target;

      while (current) {
        breadcrumbs.unshift(getCategoryDisplayName(current.tag));
        if (!current.parent) break;
        current = categories.find((c) => c.id === current!.parent);
      }

      return breadcrumbs;
    },
    [categories, getCategoryDisplayName]
  );

  return {
    getMainCategories,
    getMiddleCategories,
    getSubCategories,
    getCategoryBreadcrumbs,
    getCategoryDisplayName,
    loading,
    marketAddress: null,
  };
}
