import React from 'react';
import { useNotification } from '@/context/NotificationContext';
import { parseDepartmentCategories, parseDepartmentCategory } from '../api/departmentAdapters';
import {
  createDepartmentCategoryResponse,
  fetchDepartmentCategoriesResponse,
  type NewDepartmentCategory,
} from '../api/departmentApi';
import type { DepartmentCategory } from '../types';

export function useDepartmentCategories(productId: number | null, fetchError: string) {
  const { addNotification } = useNotification();
  const [categories, setCategories] = React.useState<DepartmentCategory[]>([]);

  const fetchCategories = React.useCallback(async (): Promise<DepartmentCategory[]> => {
    if (!productId) return [];
    try {
      const response = await fetchDepartmentCategoriesResponse(productId);
      if (!response.ok) throw new Error('Failed to fetch department categories');
      const loaded = parseDepartmentCategories(await response.json().catch(() => []));
      setCategories(loaded);
      return loaded;
    } catch {
      addNotification(fetchError, 'error');
      return [];
    }
  }, [addNotification, fetchError, productId]);

  /** Null when the category neither could be created nor exists already. */
  const createCategory = async (category: NewDepartmentCategory): Promise<DepartmentCategory | null> => {
    if (!productId) return null;
    const response = await createDepartmentCategoryResponse(productId, category);
    const data = await response.json().catch(() => null);
    const created = response.ok && data?.category ? parseDepartmentCategory(data.category) : null;
    // A conflict means the category already exists (for example created in another tab): reuse it.
    const current = await fetchCategories();
    if (created && created.id > 0) return created;
    const wantedCode = (category.code || category.name).toLowerCase();
    return (
      current.find(
        item => item.code.toLowerCase() === wantedCode || item.name.toLowerCase() === category.name.toLowerCase(),
      ) ?? null
    );
  };

  return { categories, fetchCategories, createCategory };
}
