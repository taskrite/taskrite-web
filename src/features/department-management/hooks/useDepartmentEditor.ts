import React from 'react';
import { useNotification } from '@/context/NotificationContext';
import { useTheme } from '@/context/ThemeContext';
import { useDraftDismiss } from '@/hooks/useDraftDismiss';
import { createDepartmentResponse, updateDepartmentResponse, type NewDepartmentCategory } from '../api/departmentApi';
import type { Department, DepartmentCategory, DepartmentForm } from '../types';
import {
  defaultCategoryValue,
  departmentCategoryValue,
  findCategoryChoice,
  NEW_CATEGORY_VALUE,
} from '../utils/departmentCategoryChoices';
import type { DepartmentManagementCopy } from '../utils/departmentManagementCopy';

const DEFAULT_SORT_ORDER = 100;
const EMPTY_FORM: DepartmentForm = {
  name: '',
  categoryId: '',
  description: '',
  sortOrder: String(DEFAULT_SORT_ORDER),
};

/** Dialog that creates a department or edits an existing one. */
export function useDepartmentEditor({
  productId,
  categories,
  createCategory,
  copy,
  fetchDepartments,
}: {
  productId: number | null;
  categories: DepartmentCategory[];
  createCategory: (category: NewDepartmentCategory) => Promise<DepartmentCategory | null>;
  copy: DepartmentManagementCopy;
  fetchDepartments: () => Promise<void>;
}) {
  const { theme } = useTheme();
  const { addNotification } = useNotification();
  const [open, setOpen] = React.useState(false);
  const [editingDepartment, setEditingDepartment] = React.useState<Department | null>(null);
  const [form, setForm] = React.useState<DepartmentForm>(EMPTY_FORM);
  const [newCategoryName, setNewCategoryName] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const saveLock = React.useRef(false);

  const dismiss = useDraftDismiss({
    open,
    value: form,
    busy: saving,
    onClose: () => setOpen(false),
    theme,
    scope: String(productId),
  });
  const selectedCategory = findCategoryChoice(form.categoryId, categories);
  const customCategoryName = form.categoryId === NEW_CATEGORY_VALUE ? newCategoryName.trim() : '';
  const categoryExists = selectedCategory !== null && categories.includes(selectedCategory);

  const openCreate = () => {
    setEditingDepartment(null);
    setNewCategoryName('');
    setForm({ ...EMPTY_FORM, categoryId: defaultCategoryValue(categories) });
    setOpen(true);
  };

  const openEdit = (department: Department) => {
    setEditingDepartment(department);
    setNewCategoryName('');
    setForm({
      name: department.name,
      categoryId: departmentCategoryValue(department, categories),
      description: department.description,
      sortOrder: String(department.sortOrder ?? DEFAULT_SORT_ORDER),
    });
    setOpen(true);
  };

  /** Adds the chosen standard category, or the one the manager named, to the product. */
  const createChosenCategory = () => {
    if (!selectedCategory) return createCategory({ name: customCategoryName });
    const { name, code, description, dashboardTemplateKey } = selectedCategory;
    return createCategory({ name, code, description, dashboardTemplateKey });
  };

  const save = async () => {
    if (!productId || !form.name.trim()) {
      addNotification(copy.fillRequired, 'error');
      return;
    }
    if (!selectedCategory && !customCategoryName) {
      addNotification(copy.categoryRequired, 'error');
      return;
    }
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    try {
      const category = categoryExists ? selectedCategory : await createChosenCategory();
      if (!category) {
        addNotification(copy.categoryCreateError, 'error');
        return;
      }
      const payload = {
        name: form.name,
        categoryId: category.id,
        categoryCode: category.code,
        categoryName: category.name,
        dashboardTemplateKey: category.dashboardTemplateKey ?? null,
        description: form.description,
        sortOrder: Number(form.sortOrder) || DEFAULT_SORT_ORDER,
        productId,
      };
      const response = await (editingDepartment
        ? updateDepartmentResponse(productId, editingDepartment.id, payload)
        : createDepartmentResponse(productId, payload));
      if (!response.ok) throw new Error('Failed to save department');
      addNotification(editingDepartment ? copy.departmentUpdated : copy.departmentCreated, 'success');
      setOpen(false);
      setEditingDepartment(null);
      setForm(EMPTY_FORM);
      await fetchDepartments();
    } catch {
      addNotification(copy.saveError, 'error');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  return {
    open,
    editingDepartment,
    form,
    changeForm: (changes: Partial<DepartmentForm>) => setForm(current => ({ ...current, ...changes })),
    categories,
    selectedCategory,
    newCategoryName,
    setNewCategoryName,
    saving,
    canSave: Boolean(form.name.trim() && (selectedCategory || customCategoryName)),
    openCreate,
    openEdit,
    save,
    dismiss,
  };
}

export type DepartmentEditor = ReturnType<typeof useDepartmentEditor>;
